import type { ReactNode } from "react";
import { useCallback, useMemo, useState } from "react";
import {
  ChevronRight as ChevronRightIcon,
  HighQuality as HighQualityIcon,
  Subtitles as SubtitlesIcon,
  VolumeUp as VolumeUpIcon,
} from "@mui/icons-material";
import {
  Box,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Popover,
  ThemeProvider,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import { usePlayerContext } from "../player-context";
import { AudioTrackSettings } from "./AudioTrackSettings";
import { SettingsHeader } from "./SettingsHeader";
import { SubtitleSettings } from "./SubtitleSettings";
import { settingsTheme } from "./theme";
import { VideoQualitySettings } from "./VideoQualitySettings";

export interface SettingsMenuItem {
  id: string;
  icon: ReactNode;
  label: string;
  slot: (onNavigate: (menuId: string) => void) => ReactNode;
  showInMainMenu?: boolean;
}

interface PlayerSettingsProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  onClose: () => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  menuItems?: SettingsMenuItem[];
}

export function PlayerSettings({
  open,
  anchorEl,
  onClose,
  containerRef,
  menuItems = [],
}: PlayerSettingsProps) {
  const { t } = useTranslation();
  const { noVideo } = usePlayerContext();
  const [menuStack, setMenuStack] = useState<string[]>(["main"]);

  // Current menu is the last item in the stack
  const currentMenu = menuStack[menuStack.length - 1];

  // Default built-in menu items
  const defaultMenuItems: SettingsMenuItem[] = useMemo(
    () => [
      {
        id: "subtitle",
        icon: <SubtitlesIcon />,
        label: t("player.settings.subtitles"),
        slot: () => <SubtitleSettings />,
      },
      {
        id: "audioTrack",
        icon: <VolumeUpIcon />,
        label: t("player.settings.audioTrack"),
        slot: () => <AudioTrackSettings />,
      },
      {
        id: "videoQuality",
        icon: <HighQualityIcon />,
        label: t("player.settings.videoQuality"),
        slot: () => <VideoQualitySettings />,
        showInMainMenu: !noVideo,
      },
    ],
    [t, noVideo],
  );

  // Merge default and custom menu items
  const allMenuItems = useMemo(() => {
    return [...defaultMenuItems, ...menuItems];
  }, [defaultMenuItems, menuItems]);

  const handleNavigate = useCallback((menu: string) => {
    setMenuStack((prev) => [...prev, menu]);
  }, []);

  const handleBack = useCallback(() => {
    setMenuStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const handleClose = useCallback(() => {
    onClose();
    // Reset to main menu after closing animation
    setTimeout(() => {
      setMenuStack(["main"]);
    }, 200);
  }, [onClose]);

  // Find current menu item by id
  const currentMenuItem = allMenuItems.find((item) => item.id === currentMenu);

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={handleClose}
      anchorOrigin={{
        vertical: "top",
        horizontal: "right",
      }}
      transformOrigin={{
        vertical: "bottom",
        horizontal: "right",
      }}
      slotProps={{
        root: {
          container: () => containerRef.current,
        },
        paper: {
          sx: {
            backgroundColor: "rgba(0, 0, 0, 0.8)",
            backdropFilter: "blur(10px)",
            overflow: "hidden",
          },
        },
      }}
    >
      <ThemeProvider theme={settingsTheme}>
        <Box
          sx={{
            width: currentMenu === "main" ? 280 : 320,
          }}
        >
          {currentMenu === "main" ? (
            <List sx={{ py: 1 }}>
              {allMenuItems
                .filter((item) => item.showInMainMenu !== false)
                .map((item) => (
                  <ListItemButton
                    key={item.id}
                    onClick={() => {
                      handleNavigate(item.id);
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText primary={item.label} />
                    <ChevronRightIcon />
                  </ListItemButton>
                ))}
            </List>
          ) : (
            <>
              {currentMenuItem && (
                <Box>
                  <SettingsHeader
                    title={currentMenuItem.label}
                    onBack={handleBack}
                  />
                  {currentMenuItem.slot(handleNavigate)}
                </Box>
              )}
            </>
          )}
        </Box>
      </ThemeProvider>
    </Popover>
  );
}
