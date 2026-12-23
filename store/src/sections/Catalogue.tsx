"use client";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useRef } from "react";
import { fmt, price } from "@/lib/i18n";
import { products, shot, SIZES, type Product } from "@/lib/products";
import { useUI } from "@/lib/store";
import { useTileWorlds } from "@/lib/useTileWorlds";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { useDialog } from "@/components/Panels";
import { Save, Spin } from "@/components/Shoe2D";
import { CalmTop } from "@/components/Shell";
import { TLink } from "@/components/TLink";

const USES = ["run", "street", "trail"], TONES = ["red", "white", "black", "green", "blue", "sand"], SORTS = ["featured", "newest", "low", "high", "light"];
const TONE_HEX: Record<string, string> = { red: "#c4281a", white: "#efece4", black: "#1a191c", green: "#1f5a3c", blue: "#2342c4", sand: "#c9a467" };
const MAX = 1290, MIN = 690;
interface Q { use: string[]; tone: string[]; size: string[]; max: number; limited: boolean; sort: string; view: string }
const parse = (s: URLSearchParams): Q => ({
  use: (s.get("use") ?? "").split(",").filter((x) => USES.includes(x)), tone: (s.get("tone") ?? "").split(",").filter((x) => TONES.includes(x)), size: (s.get("size") ?? "").split(",").filter((x) => SIZES.includes(Number(x))),
  max: Math.min(MAX, Math.max(MIN, Number(s.get("max")) || MAX)), limited: s.has("limited"), sort: SORTS.includes(s.get("sort") ?? "") ? s.get("sort")! : "featured", view: s.get("view") === "index" ? "index" : "floor",
});
const write = (q: Q) => { const s = new URLSearchParams(); for (const k of ["use", "tone", "size"] as const) if (q[k].length) s.set(k, q[k].join(",")); if (q.max < MAX) s.set("max", String(q.max)); if (q.limited) s.set("limited", "1"); if (q.sort !== "featured") s.set("sort", q.sort); if (q.view !== "floor") s.set("view", q.view); const u = s.toString(); window.history.replaceState(null, "", location.pathname + (u ? `?${u}` : "")); };

// widths on a 12-column floor; every row stands on one line and no two neighbouring rows share a rhythm
const RHYTHM = [7, 5, 4, 4, 4, 5, 7, 6, 6, 3, 5, 4];

function Tile({ p, span, i }: { p: Product; span: number; i: number }) {
  const lang = useLang(), t = useT(), look = useUI((s) => s.look);
  return (
    <motion.li layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ layout: { type: "spring", stiffness: 210, damping: 27 }, opacity: { duration: 0.3 } }} className="group relative flex flex-col justify-end max-md:!col-span-full" style={{ gridColumn: `span ${span}` }}
      data-world={p.world} onPointerEnter={(e) => e.pointerType === "mouse" && setWorld(p.world)}>
      <div className="border-b-[3px] border-ink">
        <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} draggable={false} aria-label={`${p.silhouette.name}, ${p.colour[lang]}, ${price(p.price, lang)}`} className="block" onFocus={() => setWorld(p.world)}>
          <Spin p={p} hint className={`mb-[-9%] ${i % 5 === 1 ? "md:mt-10" : ""}`} />
        </TLink>
      </div>
      <div className="flex justify-between gap-3 pt-3 items-start">
        <div><h2 className="d d-s"><span className="lat">{p.silhouette.name}</span> {p.colour[lang]}</h2><p className="num mt-1">{price(p.price, lang)}{p.edition && <span className="soft ms-3">{fmt(t.drops.pairs, { n: p.edition })}</span>}</p></div>
        <div className="flex items-center gap-2 -mt-2"><button type="button" className="min-h-[44px] px-1 font-semibold underline underline-offset-4 md:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity" onClick={() => look(p.slug)}>{t.shop.quick}</button><Save slug={p.slug} /></div>
      </div>
    </motion.li>
  );
}
function Row({ p }: { p: Product }) {
  const lang = useLang(), t = useT(), look = useUI((s) => s.look);
  return (
    <motion.li layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="group relative border-b-[1.5px] border-line grid grid-cols-[1fr_auto] items-center" style={{ borderColor: "var(--line)" }} data-world={p.world} onPointerEnter={(e) => e.pointerType === "mouse" && setWorld(p.world)}>
      <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} className="grid grid-cols-[96px_1fr_auto] md:grid-cols-[15vw_2fr_1fr_1fr_1fr] items-center gap-4 min-h-[88px]" onFocus={() => setWorld(p.world)}>
        <img src={shot(p.slug, "side")} alt="" width={1200} height={900} loading="lazy" className="w-full transition-transform duration-500 group-hover:scale-110" />
        <span className="d d-m max-md:text-[30px]"><span className="lat">{p.silhouette.name}</span> {p.colour[lang]}</span>
        <span className="max-md:hidden">{t.shop.uses[p.silhouette.use]}</span><span className="num max-md:hidden">{p.silhouette.weight} {t.product.g}</span><span className="num font-semibold">{price(p.price, lang)}</span>
      </TLink>
      <span className="flex gap-1 ps-2"><button type="button" className="min-h-[44px] px-2 font-semibold underline underline-offset-4 max-md:hidden" onClick={() => look(p.slug)}>{t.shop.quick}</button><Save slug={p.slug} /></span>
    </motion.li>
  );
}

function Filters({ q, set, n }: { q: Q; set: (p: Partial<Q>) => void; n: number }) {
  const t = useT(), lang = useLang();
  const flip = (k: "use" | "tone" | "size", v: string) => set({ [k]: q[k].includes(v) ? q[k].filter((x) => x !== v) : [...q[k], v] });
  return (
    <div className="grid gap-7 md:grid-cols-[1fr_1.1fr_1.5fr_1.1fr] md:gap-10">
      <fieldset><legend className="font-semibold mb-3">{t.shop.use}</legend><div className="flex flex-wrap gap-2">{USES.map((u) => <button key={u} type="button" aria-pressed={q.use.includes(u)} className="chip" onClick={() => flip("use", u)}>{t.shop.uses[u]}</button>)}</div></fieldset>
      <fieldset><legend className="font-semibold mb-3">{t.shop.tone}</legend><div className="flex">{TONES.map((c) => <button key={c} type="button" aria-pressed={q.tone.includes(c)} aria-label={t.shop.tones[c]} title={t.shop.tones[c]} className="relative h-[52px] flex-1 max-w-[56px]" onClick={() => flip("tone", c)}><span className="absolute inset-x-0 bottom-0 transition-[height] duration-400" style={{ height: q.tone.includes(c) ? "100%" : "60%", background: TONE_HEX[c] }} />{q.tone.includes(c) && <span className="absolute inset-x-0 -bottom-[7px] h-1 bg-ink" />}</button>)}</div></fieldset>
      <fieldset><legend className="font-semibold mb-3">{t.shop.size}</legend><div className="grid grid-cols-6 md:grid-cols-12 border-b-[3px] border-ink max-md:gap-y-1" dir="ltr">{SIZES.map((s) => { const on = q.size.includes(String(s)); return <button key={s} type="button" aria-pressed={on} className="num h-[49px] font-semibold transition-colors duration-200" style={{ background: on ? "var(--ink)" : undefined, color: on ? "var(--world)" : undefined }} onClick={() => flip("size", String(s))}>{s}</button>; })}</div></fieldset>
      <fieldset><legend className="font-semibold mb-3">{t.shop.price} <span className="num">{price(q.max, lang)}</span></legend>
        <input type="range" min={MIN} max={MAX} step={10} value={q.max} aria-label={t.shop.price} onChange={(e) => set({ max: Number(e.target.value) })} className="rng w-full" style={{ "--v": `${((q.max - MIN) / (MAX - MIN)) * 100}%` } as React.CSSProperties} />
        <label className="flex items-center gap-3 min-h-[44px] mt-1 font-semibold"><input type="checkbox" className="size-6 accent-[var(--ink)]" checked={q.limited} onChange={(e) => set({ limited: e.target.checked })} />{t.shop.limited}</label></fieldset>
      <p className="sr-only" role="status">{fmt(n === 1 ? t.shop.one : t.shop.results, { n })}</p>
      <style>{`.rng{appearance:none;height:44px;background:linear-gradient(var(--ink),var(--ink)) center/100% 3px no-repeat}.rng::-webkit-slider-thumb{appearance:none;width:14px;height:38px;background:var(--ink)}.rng::-moz-range-thumb{width:14px;height:38px;border:0;border-radius:0;background:var(--ink)}`}</style>
    </div>
  );
}

export function Catalogue() {
  const t = useT(), sp = useSearchParams(), [q, setQ] = useState<Q>(() => parse(new URLSearchParams(sp.toString()))), [open, setOpen] = useState(false), [mob, setMob] = useState(false);
  useEffect(() => { const f = () => setMob(innerWidth < 768); f(); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const set = (p: Partial<Q>) => { const n = { ...q, ...p }; setQ(n); write(n); };
  const list = useMemo(() => {
    const l = products.filter((p) => (!q.use.length || q.use.includes(p.silhouette.use)) && (!q.tone.length || q.tone.includes(p.tone)) && (!q.size.length || q.size.some((s) => !p.soldOut.includes(Number(s)))) && p.price <= q.max && (!q.limited || p.edition));
    const by: Record<string, (a: Product, b: Product) => number> = { featured: () => 0, newest: (a, b) => b.released.localeCompare(a.released), low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, light: (a, b) => a.silhouette.weight - b.silhouette.weight };
    return [...l].sort(by[q.sort]);
  }, [q]);
  const active = q.use.length + q.tone.length + q.size.length + (q.max < MAX ? 1 : 0) + (q.limited ? 1 : 0);
  const clear = () => set({ use: [], tone: [], size: [], max: MAX, limited: false });
  const floor = useRef<HTMLElement>(null);
  useTileWorlds(floor, q.view + list.map((p) => p.slug).join());
  const ref = useDialog(open && mob, () => setOpen(false));
  return (
    <section ref={floor} className="act front pt-[calc(88px+var(--sat))] pb-[10svh] min-h-[100svh]">
      <CalmTop />
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b-[3px] border-ink pb-5">
          <h1 className="d d-xl">{t.shop.title}</h1>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold">
            <span className="num soft">{fmt(list.length === 1 ? t.shop.one : t.shop.results, { n: list.length })}</span>
            <button type="button" aria-expanded={open} className="chip" onClick={() => setOpen(!open)}>{t.shop.filter}{active > 0 && ` (${active})`}</button>
            <label className="relative flex items-center min-h-[44px]"><span className="sr-only">{t.shop.sort}</span><span aria-hidden="true" className="underline underline-offset-4">{t.shop.sorts[q.sort]}</span>
              <select id="sort" value={q.sort} onChange={(e) => set({ sort: e.target.value })} className="absolute inset-0 w-full opacity-0 text-black">{SORTS.map((s) => <option key={s} value={s}>{t.shop.sorts[s]}</option>)}</select></label>
            <span role="group" className="flex">{["floor", "index"].map((v) => <button key={v} type="button" aria-pressed={q.view === v} className="chip first:border-e-0" onClick={() => set({ view: v })}>{v === "floor" ? t.shop.floor : t.shop.index}</button>)}</span>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {open && !mob && <motion.div key="f" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }} className="overflow-clip"><div className="py-7 border-b-[3px] border-ink"><Filters q={q} set={set} n={list.length} /></div></motion.div>}
        </AnimatePresence>
        {active > 0 && <button type="button" className="mt-4 min-h-[44px] font-semibold underline underline-offset-4" onClick={clear}>{t.shop.clear}</button>}
        {list.length === 0 ? <div className="py-[12svh] grid gap-3"><p className="d d-l">{t.shop.none}</p><p className="lead">{t.shop.noneHint}</p></div> : q.view === "floor" ? (
          <motion.ul layout className="grid grid-cols-12 gap-x-[2.2vw] gap-y-[7svh] mt-[3svh]"><AnimatePresence mode="popLayout">{list.map((p, i) => <Tile key={p.slug} p={p} i={i} span={list.length < 3 ? 6 : RHYTHM[i % 12]} />)}</AnimatePresence></motion.ul>
        ) : <ul className="mt-2"><AnimatePresence>{list.map((p) => <Row key={p.slug} p={p} />)}</AnimatePresence></ul>}
      </div>
      {mob && createPortal(
      <AnimatePresence>
        {open && mob && (
          <motion.div key="fm" ref={ref} role="dialog" aria-modal="true" aria-label={t.shop.filter} data-lenis-prevent initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }} className="fixed inset-x-0 bottom-0 z-[70] sheet border-t-[3px] border-ink max-h-[88svh] overflow-y-auto wrap pt-5 pb-[calc(20px+var(--sab))] grid gap-6">
            <div className="flex justify-between items-center"><h2 className="d d-m">{t.shop.filter}</h2><button type="button" className="min-h-[44px] font-semibold" onClick={() => setOpen(false)}>{t.nav.close}</button></div>
            <Filters q={q} set={set} n={list.length} />
            <button type="button" className="btn w-full" onClick={() => setOpen(false)}>{fmt(t.shop.apply, { n: list.length })}</button>
          </motion.div>
        )}
      </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}
