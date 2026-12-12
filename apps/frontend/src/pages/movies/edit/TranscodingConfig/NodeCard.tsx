/* eslint-disable react-refresh/only-export-components */
import { Card, Stack } from "@mui/material";

import type { mediaTypeMeta } from "./mediaTypeMeta";

type Meta = (typeof mediaTypeMeta)[keyof typeof mediaTypeMeta];

export function NodeCard({
  side,
  meta,
  header,
  banner,
  children,
}: {
  side: "input" | "output";
  meta: Meta;
  header: React.ReactNode;
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const stripeSide = side === "input" ? "borderLeft" : "borderRight";

  return (
    <Card
      variant="outlined"
      sx={{ [stripeSide]: `4px solid ${meta.color}`, minWidth: 240 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 1.5,
          py: 0.75,
          bgcolor: `${meta.color}14`,
          color: meta.color,
        }}
      >
        {header}
      </Stack>
      {banner}

      <Stack spacing={0.25} sx={{ px: 1.5, py: 1 }}>
        {children}
      </Stack>
    </Card>
  );
}

export const HANDLE_STYLE = {
  width: 14,
  height: 14,
  border: "none",
} as const;
