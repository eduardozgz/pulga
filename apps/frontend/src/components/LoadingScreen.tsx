import { Box, CircularProgress } from "@mui/material";

export default function LoadingScreen() {
  return (
    <Box className="flex h-screen grow items-center justify-center">
      <CircularProgress size={60} />
    </Box>
  );
}
