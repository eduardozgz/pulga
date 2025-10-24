import { useMemo } from "react";

import snoot02 from "~/assets/snoots/02.svg";
import snoot03 from "~/assets/snoots/03.svg";
import snoot04 from "~/assets/snoots/04.svg";
import snoot10 from "~/assets/snoots/10.svg";
import snoot11 from "~/assets/snoots/11.svg";
import snoot12 from "~/assets/snoots/12.svg";
import snoot15 from "~/assets/snoots/15.svg";
import snoot16 from "~/assets/snoots/16.svg";
import snoot17 from "~/assets/snoots/17.svg";
import snoot22 from "~/assets/snoots/22.svg";
import snoot23 from "~/assets/snoots/23.svg";
import snoot24 from "~/assets/snoots/24.svg";
import snoot25 from "~/assets/snoots/25.svg";
import snoot26 from "~/assets/snoots/26.svg";
import snoot27 from "~/assets/snoots/27.svg";
import { cn } from "~/lib/cn";

const snoots = [
  snoot02,
  snoot03,
  snoot04,
  snoot10,
  snoot11,
  snoot12,
  snoot15,
  snoot16,
  snoot17,
  snoot22,
  snoot23,
  snoot24,
  snoot25,
  snoot26,
  snoot27,
];

export default function RandomInvertedSnoot({
  className,
}: {
  className?: string;
}) {
  const randomSnoot = useMemo(
    // eslint-disable-next-line react-hooks/purity
    () => snoots[Math.floor(Math.random() * snoots.length)],
    [],
  );
  return <img src={randomSnoot} alt="" className={cn("invert", className)} />;
}
