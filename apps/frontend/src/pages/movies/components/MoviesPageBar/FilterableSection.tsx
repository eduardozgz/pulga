import { Typography } from "@mui/material";

export default function FilterableSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 py-3">
      <Typography variant="overline" className="px-6 font-bold">
        {title}
      </Typography>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}
