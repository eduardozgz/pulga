import { Typography } from "@mui/material";

export type DetailRow = [label: string, value: string];

export function DetailRows({ rows }: { rows: DetailRow[] }) {
  return (
    <>
      {rows.map(([label, value], i) => (
        <Typography
          key={`${label}-${i}`}
          variant="caption"
          color="text.secondary"
        >
          <b>{label}:</b> {value}
        </Typography>
      ))}
    </>
  );
}
