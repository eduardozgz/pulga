import { cn } from "~/lib/cn";

export default function PosterContainer({
  className,
  children,
  onClick,
}: {
  className?: string;
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <div
      className={cn(
        "h-[300px] w-[200px] min-w-[200px] overflow-hidden rounded-md bg-primary/20",
        className,
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
