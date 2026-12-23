"use client";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/products";
import { shot, spin } from "@/lib/products";
import { useShop } from "@/lib/store";
import { gsap } from "@/lib/useSection";
import { tick } from "@/lib/sound";
import { useLang, useT } from "./Ctx";
import { Print } from "./Print";

/** Photographed turntable. The strip (16 angles) loads on first intent; dragging scrubs it, a flick keeps it turning. */
export function Spin({ p, className, eager, hint }: { p: Product; className?: string; eager?: boolean; hint?: boolean }) {
  const box = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), t = useT(), lang = useLang();
  const [want, setWant] = useState(!!eager), [ok, setOk] = useState(false);
  const s = useRef({ f: 0, v: 0, x: 0, on: false, moved: 0 });
  useEffect(() => { if (!want) return; const i = new Image(); i.onload = () => setOk(true); i.src = spin(p.slug); }, [want, p.slug]);
  useEffect(() => {
    if (!ok) return;
    const tickr = () => {
      const q = s.current; if (!q.on) { q.f += q.v; q.v *= 0.94; if (Math.abs(q.v) < 0.004) q.v = 0; }
      const i = ((Math.round(q.f) % 16) + 16) % 16;
      if (strip.current) strip.current.style.backgroundPosition = `${(i % 4) * 33.3333}% ${Math.floor(i / 4) * 33.3333}%`;
    };
    gsap.ticker.add(tickr); return () => gsap.ticker.remove(tickr);
  }, [ok]);
  return (
    <div ref={box} data-cursor={hint ? t.shop.spin : undefined} className={`relative aspect-[4/3] touch-pan-y select-none ${className ?? ""}`} onPointerEnter={() => setWant(true)}
      onPointerDown={(e) => { setWant(true); s.current.on = true; s.current.x = e.clientX; s.current.moved = 0; s.current.v = 0; }}
      onPointerMove={(e) => { const q = s.current; if (!q.on) return; const d = e.clientX - q.x; q.x = e.clientX; q.moved += Math.abs(d); if (q.moved > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId); const k = -d / (box.current!.offsetWidth / 14); q.f += k; q.v = k * 0.6; }}
      onPointerUp={() => (s.current.on = false)} onPointerCancel={() => (s.current.on = false)} onClickCapture={(e) => { if (s.current.moved > 8) { e.preventDefault(); e.stopPropagation(); } }}>
      <img src={shot(p.slug)} alt={`${p.silhouette.name}, ${p.colour[lang]}`} width={1200} height={900} loading={eager ? "eager" : "lazy"} draggable={false} className="absolute inset-0 w-full h-full object-contain" style={{ opacity: ok ? 0 : 1 }} />
      <div ref={strip} aria-hidden="true" className="absolute inset-0" style={{ opacity: ok ? 1 : 0, backgroundImage: ok ? `url(${spin(p.slug)})` : undefined, backgroundSize: "400% 400%" }} />
    </div>
  );
}

/** Saving leaves a footprint. */
export function Save({ slug, label, className }: { slug: string; label?: boolean; className?: string }) {
  const t = useT(), on = useShop((s) => s.saved.includes(slug)), toggle = useShop((s) => s.toggle), g = useRef<SVGGElement>(null);
  return (
    <button type="button" aria-pressed={on} aria-label={label ? undefined : on ? t.shop.unsave : t.shop.save} className={`inline-flex items-center justify-center gap-2.5 min-w-[44px] min-h-[44px] font-semibold ${className ?? ""}`}
      onClick={() => { toggle(slug); if (!on) { tick(); gsap.fromTo(g.current!.ownerSVGElement, { scale: 1.7, rotation: -14 }, { scale: 1, rotation: 0, duration: 0.7, ease: "back.out(2.6)" }); } }}>
      <span className="relative block h-[30px] w-[12px]">
        <span className="absolute inset-0 transition-opacity duration-300" style={{ opacity: on ? 1 : 0.72 }}><Print ringRef={(e) => { g.current = e; }} className="h-full w-auto" width={on ? 14 : 5} /></span>
      </span>
      {label && (on ? t.product.saved : t.product.save)}
    </button>
  );
}
