import { useMemo } from "react";

export const randomGradient = (seed?: number | string) => {
  const seedNumber =
    typeof seed === "string"
      ? seed.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
      : seed;

  let seedCounter = 0;

  const randomNumber = () => {
    if (!seedNumber) return Math.random();

    const x = Math.sin(seedNumber * ++seedCounter);
    return x - Math.floor(x);
  };

  const randomHexColor = (disabledChannel: number) => {
    return `#${Math.floor((randomNumber() * 0xffffff) & ~disabledChannel)
      .toString(16)
      .padStart(6, "0")}`;
  };

  const randomAngle = () => Math.floor(randomNumber() * 360);

  return `linear-gradient(${randomAngle()}deg, ${randomHexColor(0xff0000)}, ${randomHexColor(0x00ff00)}),
  linear-gradient(${randomAngle()}deg, ${randomHexColor(0x0000ff)}, ${randomHexColor(0x0000ff)}),
  linear-gradient(${randomAngle()}deg, ${randomHexColor(0xff0000)}, ${randomHexColor(0x0000ff)})`;
};

export const useRandomGradient = (seed?: number | string) => {
  return useMemo(() => randomGradient(seed), [seed]);
};
