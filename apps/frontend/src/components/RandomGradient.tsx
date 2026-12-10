import { useMemo } from "react";

import {
  RANDOM_GRADIENT_BASE_COLOR,
  randomGradient,
} from "~/lib/randomGradient";

const BLUR_PX = 18;

/**
 * A blurred random gradient that fills its parent. The parent must be
 * positioned and must hide its overflow.
 */
export default function RandomGradient({ seed }: { seed?: number | string }) {
  const backgroundImage = useMemo(() => randomGradient(seed), [seed]);

  return (
    <div
      aria-hidden
      className="absolute bg-no-repeat"
      style={{
        // The layer is larger than its parent, and the image keeps the size of
        // the parent. So the blur fades the image into the base colour at the
        // borders, and its own faded border stays outside.
        inset: -2 * BLUR_PX,
        padding: 2 * BLUR_PX,
        backgroundColor: RANDOM_GRADIENT_BASE_COLOR,
        backgroundImage,
        backgroundOrigin: "content-box",
        backgroundClip: "content-box",
        filter: `blur(${BLUR_PX}px)`,
      }}
    />
  );
}
