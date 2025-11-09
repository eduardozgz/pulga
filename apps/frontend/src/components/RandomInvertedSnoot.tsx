import { useEffect, useMemo, useState } from "react";

import { cn } from "~/lib/cn";

const snootModules = import.meta.glob<{ default: string }>(
  "../assets/snoots/*.svg",
  { eager: false },
);

const snootPaths = [
  "02",
  "03",
  "04",
  "10",
  "11",
  "12",
  "15",
  "16",
  "17",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
].map((n) => `../assets/snoots/${n}.svg`);

export default function RandomInvertedSnoot({
  className,
}: {
  className?: string;
}) {
  const [snootSrc, setSnootSrc] = useState<string>();

  const randomSnootPath = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity, @typescript-eslint/no-non-null-assertion
    return snootPaths[Math.floor(Math.random() * snootPaths.length)]!;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const loader = snootModules[randomSnootPath]!;

    void loader()
      .then((module: { default: string }) => {
        setSnootSrc(module.default);
      })
      .catch((err: unknown) => {
        console.error("Failed to load snoot:", err);
      });
  }, [randomSnootPath]);

  if (!snootSrc) {
    return <div className={className}></div>;
  }

  return <img src={snootSrc} alt="" className={cn("invert", className)} />;
}
