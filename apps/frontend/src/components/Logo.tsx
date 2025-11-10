import { cn } from "~/lib/cn";
import RandomInvertedSnoot from "./RandomInvertedSnoot";

export default function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <RandomInvertedSnoot className="h-10 w-10" />
      <span className="font-logo text-2xl font-bold tracking-[0.08em] select-none">
        PULGA
      </span>
    </div>
  );
}
