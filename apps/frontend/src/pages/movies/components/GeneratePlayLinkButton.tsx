import { useMemo, useState } from "react";
import { ContentCopy as CopyIcon, Link as LinkIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { useTranslation } from "react-i18next";

import type { Transcoding } from "@app/common/schemas/transcodings";

import { useTranslatedTrackLanguage } from "~/components/player/hooks/use-translated-track-language";
import { api, rawApi } from "~/lib/api";
import { useSet } from "~/lib/hooks/useSet";

interface GeneratePlayLinkButtonProps {
  movieId: string;
}

interface GroupedTranscodings {
  video: Transcoding[];
  audio: Transcoding[];
  subtitles: Transcoding[];
}

function groupTranscodingsByType(
  transcodings: Transcoding[],
): GroupedTranscodings {
  const groups: GroupedTranscodings = {
    video: [],
    audio: [],
    subtitles: [],
  };

  for (const transcoding of transcodings) {
    if (transcoding.type === "VIDEO") {
      groups.video.push(transcoding);
    } else if (transcoding.type === "AUDIO") {
      groups.audio.push(transcoding);
    } else {
      groups.subtitles.push(transcoding);
    }
  }

  return groups;
}

export function GeneratePlayLinkButton({
  movieId,
}: GeneratePlayLinkButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [selectedIds, selectedIdsActions] = useSet<string>();

  const getTranslatedTrackLanguage = useTranslatedTrackLanguage();

  // Fetch transcodings
  const {
    data: transcodings,
    isLoading,
    error,
  } = useQuery({
    ...api.transcoding.get.queryOptions(movieId),
    enabled: open,
  });

  const handleOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    selectedIdsActions.reset();
  };

  const handleToggleAll = (ids: string[], allSelected: boolean) => {
    if (allSelected) {
      // Deselect all
      ids.forEach((id) => selectedIdsActions.remove(id));
    } else {
      // Select all
      ids.forEach((id) => selectedIdsActions.add(id));
    }
  };

  const handleCopyToClipboard = () => {
    if (
      ![...grouped.video, ...grouped.audio].some((transcoding) =>
        selectedIds.has(transcoding.id),
      )
    ) {
      enqueueSnackbar(
        t("page.movies.details.playLink.noPlayableStreamSelected"),
        { variant: "warning" },
      );
      return;
    }

    const url = rawApi.movies.generatePlaylistUrl(
      movieId,
      Array.from(selectedIds),
    );

    // Copy to clipboard
    void navigator.clipboard.writeText(url);
    enqueueSnackbar(t("page.movies.details.playLink.linkCopied"), {
      variant: "success",
    });
  };

  // Filter ready transcodings and group them
  const readyTranscodings = transcodings?.filter((t) => t.ready) ?? [];
  const grouped = groupTranscodingsByType(readyTranscodings);

  // Check if all in a group are selected
  const isGroupFullySelected = (group: Transcoding[]) => {
    return group.length > 0 && group.every((t) => selectedIds.has(t.id));
  };
  const isGroupPartiallySelected = (group: Transcoding[]) => {
    return (
      group.length > 0 &&
      group.some((t) => selectedIds.has(t.id)) &&
      !isGroupFullySelected(group)
    );
  };

  // Generate the URL in real-time based on selected IDs
  const generatedUrl = useMemo(() => {
    return rawApi.movies.generatePlaylistUrl(movieId, Array.from(selectedIds));
  }, [movieId, selectedIds]);

  return (
    <>
      <Tooltip title={t("page.movies.details.playLink.button")}>
        <IconButton onClick={handleOpen}>
          <LinkIcon />
        </IconButton>
      </Tooltip>

      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>{t("page.movies.details.playLink.title")}</DialogTitle>
        <DialogContent>
          {isLoading && (
            <Box className="flex justify-center p-4">
              <CircularProgress />
            </Box>
          )}

          {error && (
            <Alert severity="error">
              {t("page.movies.details.playLink.error")}: {error.message}
            </Alert>
          )}

          {!isLoading && !error && readyTranscodings.length === 0 && (
            <Alert severity="info">
              {t("page.movies.details.playLink.noStreamsAvailable")}
            </Alert>
          )}

          {!isLoading && !error && readyTranscodings.length > 0 && (
            <Box className="flex flex-col gap-4">
              <Typography variant="body2" color="text.secondary">
                {t("page.movies.details.playLink.description")}
              </Typography>

              {/* Generated Link Display */}
              {
                <TextField
                  fullWidth
                  value={generatedUrl}
                  label={t("page.movies.details.playLink.generatedLink")}
                  variant="outlined"
                  disabled
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            edge="end"
                            onClick={handleCopyToClipboard}
                            size="small"
                          >
                            <CopyIcon fontSize="small" />
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                  sx={{
                    "& .MuiInputBase-input": {
                      fontFamily: "monospace",
                    },
                  }}
                />
              }

              {/* Video Streams */}
              {grouped.video.length > 0 && (
                <>
                  <Box>
                    <Typography variant="h6" className="mb-2 font-semibold">
                      {t("page.movies.details.playLink.videoStreams")}
                    </Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell padding="checkbox">
                              <Checkbox
                                checked={isGroupFullySelected(grouped.video)}
                                indeterminate={isGroupPartiallySelected(
                                  grouped.video,
                                )}
                                onChange={() =>
                                  handleToggleAll(
                                    grouped.video.map((t) => t.id),
                                    isGroupFullySelected(grouped.video),
                                  )
                                }
                              />
                            </TableCell>
                            <TableCell>
                              {t("page.movies.details.playLink.table.name")}
                            </TableCell>
                            <TableCell>
                              {t(
                                "page.movies.details.playLink.table.resolution",
                              )}
                            </TableCell>
                            <TableCell>
                              {t("page.movies.details.playLink.table.bitrate")}
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {grouped.video.map((transcoding) => (
                            <TableRow
                              key={transcoding.id}
                              hover
                              onClick={() =>
                                selectedIdsActions.toggle(transcoding.id)
                              }
                              sx={{ cursor: "pointer" }}
                            >
                              <TableCell padding="checkbox">
                                <Checkbox
                                  checked={selectedIds.has(transcoding.id)}
                                />
                              </TableCell>
                              <TableCell>{transcoding.name}</TableCell>
                              <TableCell>
                                {transcoding.settings.width &&
                                transcoding.settings.height
                                  ? `${transcoding.settings.width}x${transcoding.settings.height}`
                                  : "—"}
                              </TableCell>
                              <TableCell>
                                {transcoding.settings.bitrate
                                  ? `${Math.round(transcoding.settings.bitrate / 1000 / 1000)} Mbps`
                                  : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                </>
              )}

              {/* Audio Streams */}
              {grouped.audio.length > 0 && (
                <>
                  <Box>
                    <Typography variant="h6" className="mb-2 font-semibold">
                      {t("page.movies.details.playLink.audioStreams")}
                    </Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell padding="checkbox">
                              <Checkbox
                                checked={isGroupFullySelected(grouped.audio)}
                                indeterminate={isGroupPartiallySelected(
                                  grouped.audio,
                                )}
                                onChange={() =>
                                  handleToggleAll(
                                    grouped.audio.map((t) => t.id),
                                    isGroupFullySelected(grouped.audio),
                                  )
                                }
                              />
                            </TableCell>
                            <TableCell>
                              {t("page.movies.details.playLink.table.name")}
                            </TableCell>
                            <TableCell>
                              {t("page.movies.details.playLink.table.language")}
                            </TableCell>
                            <TableCell>
                              {t("page.movies.details.playLink.table.channels")}
                            </TableCell>
                            <TableCell>
                              {t(
                                "page.movies.details.playLink.table.normalized",
                              )}
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {grouped.audio.map((transcoding) => (
                            <TableRow
                              key={transcoding.id}
                              hover
                              onClick={() =>
                                selectedIdsActions.toggle(transcoding.id)
                              }
                              sx={{ cursor: "pointer" }}
                            >
                              <TableCell padding="checkbox">
                                <Checkbox
                                  checked={selectedIds.has(transcoding.id)}
                                />
                              </TableCell>
                              <TableCell>{transcoding.name}</TableCell>
                              <TableCell>
                                {getTranslatedTrackLanguage(
                                  transcoding.language,
                                )}
                              </TableCell>
                              <TableCell>
                                {transcoding.settings.audioChannels ?? "—"}
                              </TableCell>
                              <TableCell>
                                {transcoding.settings.audioNormalize
                                  ? "Yes"
                                  : "No"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                </>
              )}

              {/* Subtitle Streams */}
              {grouped.subtitles.length > 0 && (
                <Box>
                  <Typography variant="h6" className="mb-2 font-semibold">
                    {t("page.movies.details.playLink.subtitleStreams")}
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={isGroupFullySelected(grouped.subtitles)}
                              indeterminate={isGroupPartiallySelected(
                                grouped.subtitles,
                              )}
                              onChange={() =>
                                handleToggleAll(
                                  grouped.subtitles.map((t) => t.id),
                                  isGroupFullySelected(grouped.subtitles),
                                )
                              }
                            />
                          </TableCell>
                          <TableCell>
                            {t("page.movies.details.playLink.table.name")}
                          </TableCell>
                          <TableCell>
                            {t("page.movies.details.playLink.table.language")}
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {grouped.subtitles.map((transcoding) => (
                          <TableRow
                            key={transcoding.id}
                            hover
                            onClick={() =>
                              selectedIdsActions.toggle(transcoding.id)
                            }
                            sx={{ cursor: "pointer" }}
                          >
                            <TableCell padding="checkbox">
                              <Checkbox
                                checked={selectedIds.has(transcoding.id)}
                              />
                            </TableCell>
                            <TableCell>{transcoding.name}</TableCell>
                            <TableCell>
                              {getTranslatedTrackLanguage(transcoding.language)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>
            {t("page.movies.details.playLink.close")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
