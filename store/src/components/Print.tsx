import print from "@/data/print.json";
/** The tread. Used as the mark, the loader and the save toggle. */
export function Print({ className, width = 7.4, ringRef }: { className?: string; width?: number; ringRef?: (el: SVGGElement | null) => void }) {
  return (
    <svg viewBox="0 0 120 310" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={width} strokeLinejoin="round">
      <g ref={ringRef}>{print.rings.map((d, i) => <path key={i} d={d} pathLength={1} data-k={print.order[i]} />)}</g>
    </svg>
  );
}
