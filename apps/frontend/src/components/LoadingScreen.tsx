import { Box, CircularProgress } from "@mui/material";

import { cn } from "~/lib/cn";

export default function LoadingScreen({ className }: { className?: string }) {
  return (
    <Box
      className={cn(
        "flex h-screen grow items-center justify-center",
        className,
      )}
    >
      <CircularProgress size={60} />
    </Box>
  );
}
