import { Box, CircularProgress } from "@mui/material";

export default function LoadingScreen() {
  return (
    <Box className="flex min-h-[50vh] grow items-center justify-center">
      <CircularProgress size={60} />
    </Box>
  );
}
