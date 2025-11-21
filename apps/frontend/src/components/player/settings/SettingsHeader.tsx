import { ArrowBack as ArrowBackIcon } from "@mui/icons-material";
import { Box, IconButton, Typography } from "@mui/material";

interface SettingsHeaderProps {
  title: string;
  onBack: () => void;
}

export function SettingsHeader({ title, onBack }: SettingsHeaderProps) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 2,
        py: 2,
        borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
      }}
    >
      <IconButton size="small" onClick={onBack}>
        <ArrowBackIcon fontSize="small" />
      </IconButton>
      <Typography
        variant="subtitle2"
        sx={{ fontWeight: 600, cursor: "pointer" }}
        onClick={onBack}
      >
        {title}
      </Typography>
    </Box>
  );
}
