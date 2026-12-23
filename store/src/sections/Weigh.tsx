"use client";
import { motion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { fmt, price } from "@/lib/i18n";
import { bySlug, products, shot, type Product } from "@/lib/products";
import { setPose } from "@/lib/stage";
import { thud } from "@/lib/sound";
import { useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { TLink } from "@/components/TLink";

function Pan({ p, side, onPick, label }: { p: Product; side: "a" | "b"; onPick: (s: string) => void; label: string }) {
  const lang = useLang(), i = products.indexOf(p), step = (d: number) => onPick(products[(i + d + products.length) % products.length].slug);
  return (
    <div className="grid gap-1 justify-items-center text-center">
      <div className="flex items-center w-full max-w-[420px]">
        <button type="button" aria-label="-" className="size-12 text-3xl font-light shrink-0" onClick={() => step(-1)}><span className="rtl:hidden">&lsaquo;</span><span className="ltr:hidden">&rsaquo;</span></button>
        <label className="relative flex-1 min-w-0"><span className="sr-only">{label}</span>
          <span className="block d d-s pointer-events-none"><span className="lat">{p.silhouette.name}</span> <span className="block">{p.colour[lang]}</span></span>
          <select id={`pan-${side}`} value={p.slug} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 text-black">
            {products.map((x) => <option key={x.slug} value={x.slug}>{x.silhouette.name}, {x.colour[lang]}</option>)}
          </select>
        </label>
        <button type="button" aria-label="+" className="size-12 text-3xl font-light shrink-0" onClick={() => step(1)}><span className="rtl:hidden">&rsaquo;</span><span className="ltr:hidden">&lsaquo;</span></button>
      </div>
    </div>
  );
}

export function Weigh({ page, initial }: { page?: boolean; initial?: [string, string] }) {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null);
  const [a, setA] = useState(initial?.[0] ?? "interval-flare"), [b, setB] = useState(initial?.[1] ?? "apogee-ink");
  const A = bySlug(a)!, B = bySlug(b)!, d = B.silhouette.weight - A.silhouette.weight;
  const hue = (d > 0 ? B : A).world, on = useRef(false);
  const ang = useSpring(0, { stiffness: 60, damping: 7, mass: 1.4 }), anti = useTransform(ang, (v) => -v * 0.55);
  // slot 1 is drawn on the inline-start side
  useEffect(() => { ang.set(Math.max(-9, Math.min(9, (d / 170) * 9)) * (lang === "he" ? -1 : 1)); }, [d, ang, lang]);
  useSection(ref, () => {}, () => { on.current = true; setPose({ alpha: 0 }); setWorld(hue); });
  useEffect(() => { if (page || on.current) setWorld(hue); }, [hue, page]);
  const pick = (f: (s: string) => void) => (s: string) => { f(s); setTimeout(() => thud(0.35), 260); };
  const rows: [string, number, number, (n: number) => string][] = [
    [t.weigh.weight, A.silhouette.weight, B.silhouette.weight, (n) => `${n} ${t.product.g}`], [t.weigh.heel, A.silhouette.heel, B.silhouette.heel, (n) => `${n} ${t.product.mm}`],
    [t.weigh.drop, A.silhouette.drop, B.silhouette.drop, (n) => `${n} ${t.product.mm}`], [t.weigh.gap, A.silhouette.gap, B.silhouette.gap, (n) => `${n} ${t.product.mm}`], [t.weigh.price, A.price, B.price, (n) => price(n, lang)],
  ];
  const H = page ? "h1" : "h2";
  const img = (p: Product, start: boolean) => (
    <motion.div key={p.slug + start} className={`absolute bottom-full w-[47%] ${start ? "start-0" : "end-0"}`} style={{ rotate: anti, transformOrigin: "50% 100%" }}>
      <motion.img src={shot(p.slug, "side")} alt="" width={1200} height={900} initial={{ y: "-90%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 170, damping: 14 }} className="w-full mb-[-14%]" draggable={false} />
    </motion.div>
  );
  return (
    <section ref={ref} className={`act overflow-clip ${page ? "pt-[calc(96px+var(--sat))] pb-[12svh]" : "py-[14svh]"}`} aria-labelledby="wg">
      <div className="wrap grid md:grid-cols-2 gap-4 items-end"><H id="wg" className="d d-l">{t.weigh.title}</H><p className="lead md:justify-self-end">{t.weigh.body}</p></div>
      <div className="wrap mt-[clamp(150px,27vw,400px)] relative" aria-hidden="true">
        <motion.div className="relative h-[7px] bg-ink" style={{ rotate: ang }}>
          {img(A, true)}{img(B, false)}
        </motion.div>
        <div className="mx-auto w-0 h-0 border-x-[34px] border-x-transparent border-b-[64px] border-b-ink md:border-x-[52px] md:border-b-[clamp(96px,8.6vw,170px)]" />
      </div>
      <div className="wrap">
        <div className="h-[3px] bg-ink mb-6" />
        <p className="d d-m text-center" role="status">{d === 0 ? t.weigh.equal : fmt(t.weigh.heavier, { n: (d > 0 ? B : A).silhouette.name, g: Math.abs(d) })}</p>
        <div className="grid grid-cols-2 gap-2 mt-6"><Pan p={A} side="a" onPick={pick(setA)} label={t.weigh.left} /><Pan p={B} side="b" onPick={pick(setB)} label={t.weigh.right} /></div>
        <div className="flex justify-center mt-3"><button type="button" className="min-h-[44px] font-semibold underline underline-offset-4" onClick={() => { setA(b); setB(a); }}>{t.weigh.swap}</button></div>
        <dl className="mt-6 grid gap-1">
          {rows.map(([k, x, y, f]) => { const mx = Math.max(x, y); return (
            <div key={k} className="grid grid-cols-[1fr_minmax(92px,auto)_1fr] items-center gap-3 md:gap-6 min-h-[54px]">
              <dd className="flex items-center justify-end gap-3"><span className={`num text-[clamp(18px,1.9vw,30px)] whitespace-nowrap ${x === mx ? "font-bold" : ""}`}>{f(x)}</span><motion.span className="h-[18px] bg-ink max-md:hidden" initial={false} animate={{ width: `${(x / mx) * 22}vw` }} transition={{ type: "spring", stiffness: 120, damping: 15 }} /></dd>
              <dt className="text-center font-semibold order-none">{k}</dt>
              <dd className="flex items-center gap-3"><motion.span className="h-[18px] bg-ink max-md:hidden" initial={false} animate={{ width: `${(y / mx) * 22}vw` }} transition={{ type: "spring", stiffness: 120, damping: 15 }} /><span className={`num text-[clamp(18px,1.9vw,30px)] whitespace-nowrap ${y === mx ? "font-bold" : ""}`}>{f(y)}</span></dd>
            </div>
          ); })}
        </dl>
        <div className="mt-6 flex flex-wrap justify-between gap-4 items-center"><p className="soft">{t.weigh.note}</p><div className="flex gap-6 flex-wrap">{[A, B].map((p, i) => <TLink key={i} href={`/${lang}/shoe/${p.slug}/`} to={p.world} className="lnk">{fmt(t.lines.view, { n: `${p.silhouette.name} ${p.colour[lang]}` })}</TLink>)}</div></div>
      </div>
    </section>
  );
}
