import { forwardRef, useCallback } from "react";
import { Typography } from "@mui/material";

import { useDragScroll } from "~/lib/hooks/useDragScroll";

const Section = forwardRef<
  HTMLDivElement,
  {
    children: React.ReactNode;
    title: string;
    endPadding?: number;
  }
>(function Section({ children, title, endPadding = 0 }, forwardedRef) {
  const localRef = useDragScroll();

  // Merge the refs
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      localRef.current = node;

      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef, localRef],
  );

  return (
    <article className="flex h-[348px] w-full flex-col gap-4 overflow-hidden">
      <Typography variant="h6" className="px-6">
        {title}
      </Typography>
      <div
        ref={setRefs}
        className="scrollbar-hide flex gap-4 overflow-auto overflow-x-auto px-6"
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          paddingRight: `${endPadding + 16}px`,
        }}
      >
        {children}
      </div>
    </article>
  );
});

export default Section;
