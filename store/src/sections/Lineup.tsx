"use client";
import { useRef } from "react";
import { price } from "@/lib/i18n";
import { shot, trending } from "@/lib/products";
import { setPose } from "@/lib/stage";
import { gsap, useCross, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { TLink } from "@/components/TLink";

export function useDragScroll() {
  const s = useRef({ on: false, x: 0, v: 0, moved: 0 });
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (e.pointerType !== "mouse") return; s.current = { on: true, x: e.clientX, v: 0, moved: 0 }; },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => { const q = s.current; if (!q.on) return; const d = e.clientX - q.x; q.x = e.clientX; q.v = d; q.moved += Math.abs(d); if (q.moved > 5 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.scrollLeft -= d; },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => { const q = s.current; if (!q.on) return; q.on = false; gsap.to(e.currentTarget, { scrollLeft: e.currentTarget.scrollLeft - q.v * 14, duration: 0.9, ease: "power3.out" }); },
    onPointerLeave: () => { s.current.on = false; },
    onClickCapture: (e: React.MouseEvent) => { if (s.current.moved > 8) { e.preventDefault(); e.stopPropagation(); } s.current.moved = 0; },
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
  };
}

/** Rank is drawn as size: five shoes on one floor line, biggest seller biggest. */
export function Lineup() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), row = useRef<HTMLUListElement>(null), drag = useDragScroll();
  useSection(ref, () => {}, () => { setPose({ alpha: 0 }); setWorld("#e9e4d8"); });
  useCross(ref, (p) => { row.current?.style.setProperty("--par", String((0.5 - p) * 2)); });
  const W = [58, 44, 34, 27, 21];
  return (
    <section ref={ref} className="act pt-[14svh] pb-[12svh] overflow-clip" aria-labelledby="tr">
      <div className="wrap grid md:grid-cols-2 gap-4 items-end"><h2 id="tr" className="d d-l max-w-[8em]">{t.trending.title}</h2><p className="lead md:justify-self-end">{t.trending.body}</p></div>
      <ul ref={row} {...drag} data-cursor={t.product.drag.split(" ")[0]} className="scroller mt-[4svh] flex items-end ps-[var(--gut)] pb-[84px] -mb-[84px]">
        {trending.map((p, i) => (
          <li key={p.slug} className="shrink-0 relative border-b-[3px] border-ink max-md:!w-[var(--m)]" style={{ width: `${W[i]}vw`, "--m": `${W[i] * 1.55}vw` } as React.CSSProperties}>
            <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} draggable={false} className="group block">
              <span className="block" style={{ transform: `translateX(calc(var(--par, 0) * ${(i - 1) * 3}vw))` }}>
                <img src={shot(p.slug, "side")} alt="" width={1200} height={900} loading="lazy" draggable={false} className="w-full mb-[-14.5%] transition-transform duration-700 origin-[40%_82%] group-hover:-translate-y-[7%] group-hover:-rotate-[7deg]" style={{ transitionTimingFunction: "var(--out)" }} />
              </span>
              <span className="absolute top-full pt-3 start-0 end-3 flex flex-wrap gap-x-4 items-baseline"><span className="d d-s"><span className="lat">{p.silhouette.name}</span> {p.colour[lang]}</span><span className="num">{price(p.price, lang)}</span></span>
            </TLink>
          </li>
        ))}
        <li aria-hidden="true" className="shrink-0 w-[var(--gut)] self-stretch border-b-[3px] border-ink" />
      </ul>
      <div className="h-[84px]" />
    </section>
  );
}
