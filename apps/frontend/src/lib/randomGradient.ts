// From the teal of the brand to its coral, through the blue and pink side of
// the colour wheel. Neighbours in this list mix well.
const COLORS = [
  [0, 179, 179],
  [45, 125, 210],
  [94, 96, 206],
  [155, 93, 229],
  [241, 91, 181],
  [255, 127, 80],
  [255, 179, 71],
] as const;
const SPOTS = 3;
const SPOT_OPACITY = 0.9;

/** The colour under the spots of a random gradient */
export const RANDOM_GRADIENT_BASE_COLOR = "#0e1a20";

/**
 * A CSS background image: soft spots of neighbour colours at random places.
 * The same seed always gives the same image.
 */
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

  const percent = (from: number, to: number) =>
    `${Math.round(from + randomNumber() * (to - from))}%`;

  const firstColor = Math.floor(randomNumber() * (COLORS.length - SPOTS + 1));

  return COLORS.slice(firstColor, firstColor + SPOTS)
    .map((color) => {
      const rgb = color.join(", ");
      const size = `${percent(70, 120)} ${percent(50, 90)}`;
      const position = `${percent(0, 100)} ${percent(0, 100)}`;

      return `radial-gradient(ellipse ${size} at ${position}, rgba(${rgb}, ${SPOT_OPACITY}), rgba(${rgb}, 0))`;
    })
    .join(", ");
};
