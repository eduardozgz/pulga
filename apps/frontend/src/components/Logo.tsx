import { cn } from "~/lib/cn";
import RandomInvertedSnoot from "./RandomInvertedSnoot";

export default function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <RandomInvertedSnoot className="h-10 w-10" />
      <span className="font-logo text-2xl tracking-[0.5em]">PULGA</span>
    </div>
  );
}
