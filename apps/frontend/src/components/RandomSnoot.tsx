import { useMemo } from "react";

import snoot01 from "~/assets/snoots/01.svg";
import snoot02 from "~/assets/snoots/02.svg";
import snoot03 from "~/assets/snoots/03.svg";
import snoot04 from "~/assets/snoots/04.svg";
import snoot05 from "~/assets/snoots/05.svg";
import snoot06 from "~/assets/snoots/06.svg";
import snoot07 from "~/assets/snoots/07.svg";
import snoot08 from "~/assets/snoots/08.svg";
import snoot09 from "~/assets/snoots/09.svg";
import snoot10 from "~/assets/snoots/10.svg";
import snoot11 from "~/assets/snoots/11.svg";
import snoot12 from "~/assets/snoots/12.svg";
import snoot13 from "~/assets/snoots/13.svg";
import snoot14 from "~/assets/snoots/14.svg";
import snoot15 from "~/assets/snoots/15.svg";
import snoot16 from "~/assets/snoots/16.svg";
import snoot17 from "~/assets/snoots/17.svg";
import snoot18 from "~/assets/snoots/18.svg";
import snoot19 from "~/assets/snoots/19.svg";
import snoot20 from "~/assets/snoots/20.svg";
import snoot21 from "~/assets/snoots/21.svg";
import snoot22 from "~/assets/snoots/22.svg";
import snoot23 from "~/assets/snoots/23.svg";
import snoot24 from "~/assets/snoots/24.svg";
import snoot25 from "~/assets/snoots/25.svg";
import snoot26 from "~/assets/snoots/26.svg";
import snoot27 from "~/assets/snoots/27.svg";
import snoot28 from "~/assets/snoots/28.svg";
import snoot29 from "~/assets/snoots/29.svg";
import snoot30 from "~/assets/snoots/30.svg";
import snoot31 from "~/assets/snoots/31.svg";
import snoot32 from "~/assets/snoots/32.svg";
import snoot33 from "~/assets/snoots/33.svg";
import snoot34 from "~/assets/snoots/34.svg";
import snoot35 from "~/assets/snoots/35.svg";
import snoot36 from "~/assets/snoots/36.svg";

const snoots = [
  snoot01,
  snoot02,
  snoot03,
  snoot04,
  snoot05,
  snoot06,
  snoot07,
  snoot08,
  snoot09,
  snoot10,
  snoot11,
  snoot12,
  snoot13,
  snoot14,
  snoot15,
  snoot16,
  snoot17,
  snoot18,
  snoot19,
  snoot20,
  snoot21,
  snoot22,
  snoot23,
  snoot24,
  snoot25,
  snoot26,
  snoot27,
  snoot28,
  snoot29,
  snoot30,
  snoot31,
  snoot32,
  snoot33,
  snoot34,
  snoot35,
  snoot36,
];

export default function RandomSnoot({ className }: { className?: string }) {
  const randomSnoot = useMemo(
    // eslint-disable-next-line react-hooks/purity
    () => snoots[Math.floor(Math.random() * snoots.length)],
    [],
  );
  return <img src={randomSnoot} alt="" className={className} />;
}
