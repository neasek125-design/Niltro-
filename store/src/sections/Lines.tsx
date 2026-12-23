"use client";
import { useRef, useState } from "react";
import { fmt, price } from "@/lib/i18n";
import { bySlug, products, type ShoeId } from "@/lib/products";
import { live, portrait, setPose, useStage } from "@/lib/stage";
import { useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { preloadShoe } from "@/components/preload";
import { TLink } from "@/components/TLink";

const PANELS: { shoe: ShoeId; slug: string; yaw: number }[] = [
  { shoe: "interval", slug: "interval-flare", yaw: 0.55 }, { shoe: "idle", slug: "idle-chalk", yaw: 0.75 },
  { shoe: "apogee", slug: "apogee-cobalt", yaw: 0.5 }, { shoe: "scree", slug: "scree-khamsin", yaw: 0.7 },
];

/** Vertical scroll moves four worlds sideways. The names pass; the one shoe on stage turns into each silhouette. */
export function Lines() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), back = useRef<HTMLDivElement>(null), [i, setI] = useState(0), last = useRef(-1);
  const show = (n: number) => { if (last.current === n) return; last.current = n; const p = bySlug(PANELS[n].slug)!; setWorld(p.world); useStage.getState().show(p.shoe, p.palette, p.slug); setI(n); if (PANELS[n + 1]) preloadShoe(PANELS[n + 1].shoe); };
  useSection(ref, (p) => {
    const f = p * (PANELS.length - 1), n = Math.round(f), m = portrait(), d = f - n;
    if (back.current) back.current.style.transform = `translate3d(${(lang === "he" ? 1 : -1) * f * 100}vw,0,0)`;
    show(n);
    setPose({ x: (m ? 0 : 0) - d * 0.16 * (lang === "he" ? -1 : 1), y: m ? 0.04 : 0.0, s: m ? 0.88 : 0.46, yaw: PANELS[n].yaw + d * 1.1, pitch: 0.16 + Math.abs(d) * 0.3, roll: -d * 0.22, explode: 0, alpha: 1, lift: 0.5 + Math.abs(d), shadow: 0.6, tilt: 0.9 });
  }, () => { live.k = 6.5; last.current = -1; });
  const q = PANELS[i], P = bySlug(q.slug)!, from = Math.min(...products.filter((x) => x.shoe === q.shoe).map((x) => x.price));
  return (
    <section ref={ref} className="act h-[480svh]" aria-labelledby="lin">
      <div className="pin back">
        <div ref={back} className="absolute inset-y-0 start-0 flex will-change-transform" aria-hidden="true">
          {PANELS.map((x) => <div key={x.shoe} className="w-screen h-full grid place-items-center overflow-visible"><span className="lat d big whitespace-nowrap" style={{ fontSize: "min(43vw,96svh)", fontWeight: 900, lineHeight: 0.8 }}>{bySlug(x.slug)!.silhouette.name}</span></div>)}
        </div>
      </div>
      <div className="pin fore !pointer-events-none">
        <h2 id="lin" className="absolute top-[calc(80px+var(--sat))] md:top-[96px] start-[var(--gut)] d d-s max-w-[14ch]">{t.lines.title}</h2>
        <div className="wrap absolute inset-x-0 bottom-[calc(78px+var(--sab))] md:bottom-9 flex max-md:flex-col md:items-end justify-between gap-4 !pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          <div className="max-w-[36ch]" aria-live="polite">
            <p className="d d-s"><span className="lat">{P.silhouette.name}</span></p>
            <p className="lead mt-1">{P.silhouette.line[lang]}</p>
          </div>
          <div className="flex items-center gap-6 flex-wrap">
            <span className="num font-semibold">{fmt(t.lines.from, { p: price(from, lang) })}</span>
            <TLink href={`/${lang}/shoe/${P.slug}/`} to={P.world} className="btn">{fmt(t.lines.view, { n: P.silhouette.name })}</TLink>
          </div>
        </div>
      </div>
    </section>
  );
}
