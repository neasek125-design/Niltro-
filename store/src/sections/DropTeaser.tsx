"use client";
import { useEffect, useRef, useState } from "react";
import { day, fmt, price } from "@/lib/i18n";
import { drops, type Product } from "@/lib/products";
import { downloadIcs, dropAt, nextDrop } from "@/lib/drop";
import { ease, reduced, seg, setPose } from "@/lib/stage";
import { useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { Countdown } from "@/components/Countdown";
import { useLang, useT } from "@/components/Ctx";
import { TLink } from "@/components/TLink";
import print from "@/data/print.json";

/** A footprint opens in the page and becomes the picture. */
export function DropTeaser() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), clip = useRef<SVGGElement>(null), txt = useRef<HTMLDivElement>(null), im = useRef<SVGImageElement>(null);
  const [p, setP] = useState<Product>(drops[0]), [live, setLive] = useState(false);
  const refresh = () => { const n = nextDrop(); setP(n ?? drops[drops.length - 1]); setLive(!n); };
  useEffect(refresh, []);
  useSection(ref, (q) => {
    const calm = reduced(), k = calm ? 1 : ease(seg(q, 0, 0.62)), s = 0.55 + k * k * 17;
    clip.current?.setAttribute("transform", `translate(500 500) rotate(${28 - k * 40}) scale(${s}) translate(-58 -${155 - k * 62})`);
    im.current?.setAttribute("transform", `translate(500 500) scale(${1.25 - k * 0.25}) translate(-500 -500)`);
    if (txt.current) { const a = calm ? 1 : ease(seg(q, 0.55, 0.78)); txt.current.style.opacity = String(a); txt.current.style.transform = `translateY(${(1 - a) * 40}px)`; txt.current.inert = a < 0.5; }
  }, () => { setPose({ alpha: 0 }); setWorld("#e9d3a4"); });
  return (
    <section ref={ref} className="act h-[300svh]" aria-labelledby="dr">
      <div className="pin">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
          <defs><clipPath id="foot"><g ref={clip}><path d={print.outline} /></g></clipPath></defs>
          <g clipPath="url(#foot)"><image ref={im} href="/shots/ed-sand.webp" x="-140" y="-30" width="1280" height="1060" preserveAspectRatio="xMidYMid slice" /></g>
        </svg>
        <div ref={txt} className="absolute inset-0 wrap flex flex-col justify-between pt-[calc(88px+var(--sat))] pb-[calc(84px+var(--sab))] md:pb-9" style={{ color: "#1d1306", "--ink": "#1d1306", "--world": "#f0dcb0" } as React.CSSProperties}>
          <div className="flex justify-between items-start gap-6"><h2 id="dr" className="d d-l">{t.drops.title}</h2><p className="lead text-end max-md:hidden">{t.drops.lead}</p></div>
          <div className="grid md:grid-cols-[auto_1fr] gap-x-10 gap-y-5 items-end">
            <div><p className="font-semibold mb-3 text-[19px]">{live ? t.drops.live : t.drops.next}: <span dir="ltr">{p.silhouette.name}</span> {p.colour[lang]}, {live ? price(p.price, lang) : day(p.released, lang)}, {fmt(t.drops.pairs, { n: p.edition! })}</p>
              {!live && <Countdown to={dropAt(p)} small onDone={refresh} />}</div>
            <div className="flex gap-3 flex-wrap md:justify-end">
              {!live && <button type="button" className="btn ghost" onClick={() => downloadIcs(p, `NEITHER ${p.silhouette.name} ${p.colour[lang]}`, `${location.origin}/${lang}/shoe/${p.slug}/`)}>{t.drops.ics}</button>}
              <TLink href={`/${lang}/drops/`} className="btn">{t.drops.title}</TLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
