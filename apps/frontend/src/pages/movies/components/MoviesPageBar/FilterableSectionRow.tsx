import { useDragScroll } from "~/lib/hooks/useDragScroll";

export default function FilterableSectionRow({
  children,
}: {
  children: React.ReactNode;
}) {
  const ref = useDragScroll();

  return (
    <div ref={ref} className="scrollbar-hide flex overflow-x-auto">
      <div className="shrink pl-6"></div>
      <div className="flex grow gap-3">{children}</div>
      <div className="shrink pl-6"></div>
    </div>
  );
}
