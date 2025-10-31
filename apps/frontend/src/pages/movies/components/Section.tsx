import { useEffect, useRef, useState } from "react";
import { Typography } from "@mui/material";

import { DragContext } from "~/lib/drag-context";

export default function Section({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);
  const dragDistance = useRef(0);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const container = scrollContainerRef.current;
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
    const container = scrollContainerRef.current;
    if (!container || !isOverflowing) return;

    isDragging.current = true;
    startX.current = e.pageX;
    scrollLeft.current = container.scrollLeft;
    dragDistance.current = 0;
    container.style.cursor = "grabbing";
    container.style.userSelect = "none";
  };

  const handleMouseUp = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    isDragging.current = false;
    container.style.cursor = isOverflowing ? "grab" : "auto";
    container.style.userSelect = "auto";
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const container = scrollContainerRef.current;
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
      <article className="flex w-full flex-col gap-4 overflow-hidden">
        <Typography variant="h6" className="px-6">
          {title}
        </Typography>
        <div
          ref={scrollContainerRef}
          className="flex scrollbar-hide gap-4 overflow-auto overflow-x-auto px-6"
          style={{
            scrollbarWidth: "none",
            msOverflowStyle: "none",
            cursor: isOverflowing ? "grab" : "auto",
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
}
