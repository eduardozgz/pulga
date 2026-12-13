import type { TFunction } from "i18next";
import type z from "zod";
import { useTranslation } from "react-i18next";

import type { transcodingSchema } from "@app/common/schemas/transcodings";
import { defaultAudioBitrate } from "@app/common/schemas/transcodings";

import type { DetailRow } from "../DetailRows";
import { DetailRows } from "../DetailRows";

type TranscodingSchema = z.infer<typeof transcodingSchema.object>;

export function Details({ data }: { data: TranscodingSchema }) {
  const { t } = useTranslation();
  return <DetailRows rows={transcodingRows(data, t)} />;
}

function transcodingRows(data: TranscodingSchema, t: TFunction): DetailRow[] {
  const { settings } = data;
  const rows: DetailRow[] = [
    [t("page.movies.edit.transcoding.fields.codec"), settings.codec],
  ];

  if (data.language)
    rows.push([
      t("page.movies.edit.transcoding.fields.language"),
      data.language,
    ]);
  if (data.type !== "SUBTITLES") {
    const bitrate =
      settings.bitrate ??
      (data.type === "AUDIO" && settings.audioChannels
        ? defaultAudioBitrate(settings.audioChannels)
        : null);
    rows.push([
      t("page.movies.edit.transcoding.fields.bitrate"),
      bitrate === null
        ? t("page.movies.edit.transcoding.fields.bitrateAuto")
        : `${Math.round(bitrate / 1000)} kbps`,
    ]);
  }

  if (data.type === "VIDEO") {
    if (settings.width != null && settings.height != null)
      rows.push([
        t("page.movies.edit.transcoding.fields.resolution"),
        `${settings.width}×${settings.height}`,
      ]);
    if (settings.hdrToSdr)
      rows.push([
        t("page.movies.edit.transcoding.fields.toneMapping"),
        t("page.movies.edit.transcoding.fields.yes"),
      ]);
  }

  if (data.type === "AUDIO") {
    if (settings.audioChannels != null)
      rows.push([
        t("page.movies.edit.transcoding.fields.channels"),
        String(settings.audioChannels),
      ]);
    if (settings.audioNormalize)
      rows.push([
        t("page.movies.edit.transcoding.fields.normalized"),
        t("page.movies.edit.transcoding.fields.yes"),
      ]);
  }

  return rows;
}
