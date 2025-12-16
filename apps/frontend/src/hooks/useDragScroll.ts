import { useEffect, useRef, useState } from "react";

export function useDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const containerRef = useRef<T>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);
  const dragDistance = useRef(0);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const checkOverflow = () => {
      const overflowing = container.scrollWidth > container.clientWidth;
      setIsOverflowing(overflowing);
      container.style.cursor = overflowing ? "grab" : "auto";
    };

    checkOverflow();

    // Re-check on window resize
    window.addEventListener("resize", checkOverflow);

    // Use ResizeObserver to detect when children change
    const resizeObserver = new ResizeObserver(checkOverflow);
    resizeObserver.observe(container);

    // Mouse event handlers
    const handleMouseDown = (e: MouseEvent) => {
      if (!isOverflowing) return;

      isDragging.current = true;
      startX.current = e.pageX;
      scrollLeft.current = container.scrollLeft;
      dragDistance.current = 0;
      container.style.cursor = "grabbing";
      container.style.userSelect = "none";
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      container.style.cursor = isOverflowing ? "grab" : "auto";
      container.style.userSelect = "auto";
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;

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

    // Intercept clicks during drag using capture
    const handleClick = (e: MouseEvent) => {
      // Consider it a drag if the mouse moved more than 5 pixels
      if (dragDistance.current > 5) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    container.addEventListener("mousedown", handleMouseDown);
    container.addEventListener("mouseup", handleMouseUp);
    container.addEventListener("mousemove", handleMouseMove);
    container.addEventListener("mouseleave", handleMouseLeave);
    // Use capture to intercept clicks before they reach children
    container.addEventListener("click", handleClick, { capture: true });

    return () => {
      window.removeEventListener("resize", checkOverflow);
      resizeObserver.disconnect();
      container.removeEventListener("mousedown", handleMouseDown);
      container.removeEventListener("mouseup", handleMouseUp);
      container.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mouseleave", handleMouseLeave);
      container.removeEventListener("click", handleClick, { capture: true });
    };
  }, [isOverflowing]);

  return containerRef;
}
