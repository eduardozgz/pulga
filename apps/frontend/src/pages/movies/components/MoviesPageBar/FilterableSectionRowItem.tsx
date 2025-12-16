import { cn } from "~/lib/cn";

export default function FilterableSectionRowItem({
  children,
  onClick,
  className,
  active,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  active?: boolean;
}) {
  return (
    <button
      className={cn(
        "cursor-pointer rounded-md bg-white/10 p-1 px-3 text-nowrap hover:bg-white/20",
        className,
        active && "bg-white/20 outline-1 -outline-offset-1",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
