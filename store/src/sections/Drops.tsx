"use client";
import { useEffect, useRef, useState } from "react";
import { day, fmt, price } from "@/lib/i18n";
import { drops, shot, type Product } from "@/lib/products";
import { downloadIcs, dropAt, isLocked, nextDrop } from "@/lib/drop";
import { EMBED, keyPose, live, portrait, setPose, useStage } from "@/lib/stage";
import { useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { Countdown } from "@/components/Countdown";
import { useLang, useT } from "@/components/Ctx";
import { Save } from "@/components/Shoe2D";
import { TLink } from "@/components/TLink";

function Release({ p, flip }: { p: Product; flip: boolean }) {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), back = useRef<HTMLDivElement>(null), [locked, setLocked] = useState(true);
  useEffect(() => setLocked(isLocked(p)), [p]);
  useSection(ref, (q) => {
    const m = portrait(), X = (flip ? 1 : -1) * (lang === "he" ? -1 : 1);
    setPose({ ...keyPose(q, [[0, { x: m ? 0 : 0.13 * X, y: m ? 0.09 : 0, s: m ? 0.86 : 0.46, yaw: 0.2, pitch: 0.1, roll: 0.1 * X }], [1, { x: m ? 0 : 0.16 * X, y: m ? 0.09 : 0, s: m ? 0.86 : 0.46, yaw: 0.2 + Math.PI * 1.25, pitch: 0.26, roll: -0.1 * X }]]), explode: 0, alpha: 1, shadow: 0.7, lift: 0.5, tilt: 0.9 });
    if (back.current) back.current.style.transform = `translate3d(0,${(0.5 - q) * 16}svh,0)`;
  }, () => { setWorld(p.world); useStage.getState().show(p.shoe, p.palette, p.slug); live.k = 5; });
  return (
    <section ref={ref} className="act h-[210svh]" aria-labelledby={p.slug}>
      <div className="pin back"><div ref={back} aria-hidden="true" className="lat d ghosted absolute inset-0 grid place-items-center whitespace-nowrap" style={{ fontSize: "min(58vw,125svh)", fontWeight: 900, lineHeight: 0.8 }}>{p.edition}</div></div>
      <div className="pin fore !pointer-events-none">
        <div className={`wrap absolute bottom-[calc(80px+var(--sab))] md:bottom-10 grid gap-3 !pointer-events-auto md:max-w-[460px] ${flip ? "start-0" : "end-0"} max-md:inset-x-0`}>
          <h2 id={p.slug} className="d d-l"><span className="block"><span className="lat">{p.silhouette.name}</span></span>{p.colour[lang]}</h2>
          <p className="font-semibold num">{fmt(t.drops.pairs, { n: p.edition! })}, {price(p.price, lang)}. {locked ? fmt(t.drops.locked, { d: day(p.released, lang) }) : t.drops.live}</p>
          <p className="max-md:hidden">{t.drops.unlocked}</p>
          <div className="flex flex-wrap items-center gap-3 mt-1"><TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} className="btn">{t.drops.see}</TLink>{locked && !EMBED && <button type="button" className="btn ghost" onClick={() => downloadIcs(p, `NEITHER ${p.silhouette.name} ${p.colour[lang]}`, `${location.origin}/${lang}/shoe/${p.slug}/`)}>{t.drops.ics}</button>}<Save slug={p.slug} /></div>
        </div>
      </div>
    </section>
  );
}
export function Drops() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), [n, setN] = useState<Product | undefined>(drops[0]);
  useEffect(() => setN(nextDrop()), []);
  useSection(ref, () => {}, () => { setPose({ alpha: 0, y: 0.5 }); setWorld("#151417"); });
  return (
    <>
      <section ref={ref} className="act min-h-[100svh] wrap flex flex-col justify-between gap-8 pt-[calc(92px+var(--sat))] pb-[calc(90px+var(--sab))] md:pb-10">
        <div className="flex flex-wrap justify-between gap-5 items-start"><h1 className="d d-l">{t.drops.title}</h1><p className="lead">{t.drops.lead}</p></div>
        {n ? <><Countdown to={dropAt(n)} onDone={() => setN(nextDrop())} />
          <div className="grid grid-cols-[42%_1fr] md:grid-cols-[300px_1fr] items-center gap-5"><img src={shot(n.slug)} alt="" width={1200} height={900} className="w-full" /><p className="text-[clamp(18px,1.6vw,26px)]"><span className="font-semibold block">{t.drops.next}: {n.silhouette.name} {n.colour[lang]}</span>{day(n.released, lang)}, 20:00. {fmt(t.drops.pairs, { n: n.edition! })}.</p></div></>
          : <p className="d d-xl">{t.drops.live}</p>}
      </section>
      {drops.map((p, i) => <Release key={p.slug} p={p} flip={i % 2 === 1} />)}
    </>
  );
}
