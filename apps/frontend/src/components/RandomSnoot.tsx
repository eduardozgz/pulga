import { useEffect, useMemo, useState } from "react";

const snootModules = import.meta.glob<{ default: string }>(
  "../assets/snoots/*.svg",
  { eager: false },
);

const snootPaths = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
].map((n) => `../assets/snoots/${n}.svg`);

export default function RandomSnoot({ className }: { className?: string }) {
  const [snootSrc, setSnootSrc] = useState<string>();

  const randomSnootPath = useMemo(
    // eslint-disable-next-line react-hooks/purity, @typescript-eslint/no-non-null-assertion
    () => snootPaths[Math.floor(Math.random() * snootPaths.length)]!,
    [],
  );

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

  return <img src={snootSrc} alt="" className={className} />;
}
