"use client";
import { motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { price } from "@/lib/i18n";
import { arrivals, shot, type Product } from "@/lib/products";
import { setPose } from "@/lib/stage";
import { gsap, useSection } from "@/lib/useSection";
import { mix, setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { TLink } from "@/components/TLink";
import { Save } from "@/components/Shoe2D";
import { useUI } from "@/lib/store";

/** Phones: a loose stack of pairs. Flick the top one away in any direction. */
function Deck() {
  const [o, setO] = useState(arrivals.map((_, i) => i)), t = useT();
  const top = arrivals[o[0]];
  useEffect(() => { if (deckLive.on) setWorld(top.world); }, [top]);
  const next = () => setO((a) => [...a.slice(1), a[0]]);
  return (
    <div className="md:hidden mt-6">
      <div className="relative h-[58svh]">
        {o.map((k, i) => <Slip key={arrivals[k].slug} p={arrivals[k]} depth={i} onGone={next} />).reverse()}
      </div>
      <button type="button" onClick={next} className="mx-auto mt-[70px] block min-h-[44px] font-semibold underline underline-offset-4">{t.arrivals.hint}</button>
    </div>
  );
}
const deckLive = { on: false };
function Slip({ p, depth, onGone }: { p: Product; depth: number; onGone: () => void }) {
  const lang = useLang(), x = useMotionValue(0), r = useTransform(x, [-220, 220], [-16, 16]), kick = useTransform(x, [-200, 200], [34, -34]);
  const end = (_: unknown, i: PanInfo) => { if (Math.abs(i.offset.x) > 90 || Math.abs(i.velocity.x) > 520) { onGone(); } };
  return (
    <motion.article className="absolute inset-0 touch-pan-y overflow-clip" drag={depth === 0 ? "x" : false} dragSnapToOrigin dragElastic={0.9} dragConstraints={{ left: 0, right: 0 }} onDragEnd={end}
      style={{ x, rotate: r, zIndex: 10 - depth, background: mix(p.world, "#ffffff", 0.0), color: "var(--ink)" }} animate={{ scale: 1 - depth * 0.05, y: depth * 22, filter: `brightness(${1 - depth * 0.07})` }} transition={{ type: "spring", stiffness: 260, damping: 24 }} inert={depth > 0} aria-hidden={depth > 0}>
      <span aria-hidden="true" className="lat d absolute inset-x-0 top-3 text-center leading-none" style={{ fontSize: "46vw", fontWeight: 900 }}>{p.silhouette.name}</span>
      <motion.img src={shot(p.slug)} alt={`${p.silhouette.name}, ${p.colour[lang]}`} width={1200} height={900} draggable={false} className="absolute left-[-6%] w-[112%] max-w-none top-[17%]" style={{ x: kick }} />
      <div className="absolute inset-x-4 bottom-4 flex justify-between items-end">
        <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} className="block"><span className="d d-s block">{p.colour[lang]}</span><span className="num">{price(p.price, lang)}</span></TLink>
        <Save slug={p.slug} />
      </div>
    </motion.article>
  );
}

/** Desktop: names only. Point at one and its world floods the page while the shoe trails the pointer. */
export function Arrivals() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), fl = useRef<HTMLDivElement>(null), { look } = useUI();
  const [on, setOn] = useState(0);
  const m = useRef({ x: 0, y: 0, tx: 0, ty: 0, r: 0 });
  useSection(ref, () => {}, () => { setPose({ alpha: 0 }); setWorld(arrivals[on].world); });
  useSection(ref, () => { deckLive.on = true; });
  useEffect(() => {
    const el = ref.current!; if (!matchMedia("(hover: hover)").matches) return;
    const b0 = () => { m.current.tx = innerWidth * (lang === "he" ? 0.28 : 0.72); m.current.ty = innerHeight * 0.52; };
    b0(); m.current.x = m.current.tx; m.current.y = m.current.ty;
    const mv = (e: PointerEvent) => { const b = el.getBoundingClientRect(); m.current.tx = e.clientX * 0.45 + innerWidth * (lang === "he" ? 0.17 : 0.40); m.current.ty = e.clientY - b.y; };
    const f = () => { const q = m.current, dx = q.tx - q.x; q.x += dx * 0.09; q.y += (q.ty - q.y) * 0.09; q.r += (dx * 0.03 - q.r) * 0.1; if (fl.current) fl.current.style.transform = `translate3d(${q.x}px,${q.y}px,0) translate(-50%,-50%) rotate(${q.r}deg)`; };
    el.addEventListener("pointermove", mv); gsap.ticker.add(f);
    return () => { el.removeEventListener("pointermove", mv); gsap.ticker.remove(f); };
  }, [lang]);
  return (
    <section ref={ref} className="act py-[14svh] overflow-clip" aria-labelledby="arr">
      <div className="wrap flex justify-between items-end gap-6 relative z-20">
        <h2 id="arr" className="d d-m">{t.arrivals.title}</h2>
        <TLink href={`/${lang}/shop/`} className="lnk">{t.arrivals.all}</TLink>
      </div>
      <div ref={fl} aria-hidden="true" className="max-md:hidden absolute left-0 top-0 w-[min(48vw,820px)] pointer-events-none z-[6]">
        {arrivals.map((p, i) => <img key={p.slug} src={shot(p.slug)} alt="" width={1200} height={900} loading="lazy" className={`w-full transition-[opacity,clip-path,scale] duration-500 ${i ? "absolute inset-0" : ""}`} style={{ opacity: on === i ? 1 : 0, clipPath: on === i ? "inset(0 0 0 0)" : "inset(46% 0 46% 0)", scale: on === i ? "1" : ".9", transitionTimingFunction: "var(--out)" }} />)}
      </div>
      <ul className="max-md:hidden mt-[5svh] relative">
        {arrivals.map((p, i) => (
          <li key={p.slug} className="group relative" onPointerEnter={() => { setOn(i); setWorld(p.world); }}>
            <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} onFocus={() => { setOn(i); setWorld(p.world); }} className="wrap flex items-baseline gap-[2vw] py-[1.2svh]">
              <span className="lat d transition-[font-stretch,opacity] duration-500" style={{ fontSize: "min(17vw,29svh)", lineHeight: 0.78, opacity: on === i ? 1 : 0.3, fontWeight: 900, fontStretch: on === i ? "78%" : "50%", transitionTimingFunction: "var(--out)" } as React.CSSProperties}>{p.silhouette.name}</span>
              <span className="relative z-20 grid text-[clamp(18px,1.5vw,24px)] font-semibold transition-opacity duration-300" style={{ opacity: on === i ? 1 : 0.6 }}><span>{p.colour[lang]}</span><span className="num font-normal">{price(p.price, lang)}</span></span>
            </TLink>
            <span className="absolute z-20 end-[var(--gut)] bottom-[2.2svh] flex gap-4 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"><button type="button" className="min-h-[44px] font-semibold underline underline-offset-4" onClick={() => look(p.slug)}>{t.shop.quick}</button><Save slug={p.slug} /></span>
          </li>
        ))}
      </ul>
      <div className="wrap relative z-20"><Deck /></div>
    </section>
  );
}
