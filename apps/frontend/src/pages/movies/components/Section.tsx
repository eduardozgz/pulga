import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { Typography } from "@mui/material";

import { DragContext } from "~/lib/drag-context";

const Section = forwardRef<
  HTMLDivElement,
  {
    children: React.ReactNode;
    title: string;
    endPadding?: number;
  }
>(function Section({ children, title, endPadding = 0 }, forwardedRef) {
  const localRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);
  const dragDistance = useRef(0);
  const [isOverflowing, setIsOverflowing] = useState(false);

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
    [forwardedRef],
  );

  useEffect(() => {
    const container = localRef.current;
    if (!container) return;

    const checkOverflow = () => {
      setIsOverflowing(container.scrollWidth > container.clientWidth);
    };

    checkOverflow();

    // Re-check on window resize
    window.addEventListener("resize", checkOverflow);

    // Use ResizeObserver to detect when children change
    const resizeObserver = new ResizeObserver(checkOverflow);
    resizeObserver.observe(container);

    return () => {
      window.removeEventListener("resize", checkOverflow);
      resizeObserver.disconnect();
    };
  }, [children]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const container = localRef.current;
    if (!container || !isOverflowing) return;

    isDragging.current = true;
    startX.current = e.pageX;
    scrollLeft.current = container.scrollLeft;
    dragDistance.current = 0;
    container.style.cursor = "grabbing";
    container.style.userSelect = "none";
  };

  const handleMouseUp = () => {
    const container = localRef.current;
    if (!container) return;

    isDragging.current = false;
    container.style.cursor = isOverflowing ? "grab" : "auto";
    container.style.userSelect = "auto";
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const container = localRef.current;
    if (!container) return;

    e.preventDefault();
    const x = e.pageX;
    const walk = x - startX.current;
    dragDistance.current = Math.abs(walk);
    container.scrollLeft = scrollLeft.current - walk;
  };

  const handleMouseLeave = () => {
    if (isDragging.current) {
      handleMouseUp();
    }
  };

  const wasDragged = () => {
    // Consider it a drag if the mouse moved more than 5 pixels
    return dragDistance.current > 5;
  };

  return (
    <DragContext.Provider value={{ wasDragged }}>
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
            cursor: isOverflowing ? "grab" : "auto",
            paddingRight: `${endPadding + 16}px`,
          }}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {children}
        </div>
      </article>
    </DragContext.Provider>
  );
});

export default Section;
