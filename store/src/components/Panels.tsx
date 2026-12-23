"use client";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmt, price } from "@/lib/i18n";
import { bySlug, products, shot, trending } from "@/lib/products";
import { useShop, useUI } from "@/lib/store";
import { live } from "@/lib/stage";
import { useLang, useT } from "./Ctx";
import { LangSwitch, useNav } from "./Header";
import { TLink } from "./TLink";

const EASE = [0.16, 1, 0.3, 1] as const;
/** focus trap + escape, shared by every dialog */
export function useDialog(on: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const back = document.activeElement as HTMLElement | null;
    const q = () => Array.from(ref.current?.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input,select,[tabindex='0']") ?? []);
    const id = setTimeout(() => (ref.current?.querySelector<HTMLElement>("[data-autofocus]") ?? q()[0])?.focus({ preventScroll: true }), 60);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key !== "Tab") return;
      const l = q(); if (!l.length) return;
      if (e.shiftKey && document.activeElement === l[0]) { e.preventDefault(); l.at(-1)!.focus(); }
      else if (!e.shiftKey && document.activeElement === l.at(-1)) { e.preventDefault(); l[0].focus(); }
    };
    addEventListener("keydown", key);
    return () => { clearTimeout(id); removeEventListener("keydown", key); back?.focus?.({ preventScroll: true }); };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

function Bag() {
  const t = useT(), lang = useLang(), { open } = useUI(), { bag, qty, remove } = useShop();
  const total = bag.reduce((a, l) => a + (bySlug(l.slug)?.price ?? 0) * l.qty, 0);
  const grams = bag.reduce((a, l) => a + (bySlug(l.slug)?.silhouette.weight ?? 0) * 2 * l.qty, 0);
  const [mob, setMob] = useState(false);
  useEffect(() => setMob(innerWidth < 768), []);
  const ref = useDialog(true, () => open(null)), rtl = lang === "he";
  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={t.bag.title} data-lenis-prevent
      drag={mob ? "y" : false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.7 }} dragSnapToOrigin onDragEnd={(_, i) => (i.offset.y > 110 || i.velocity.y > 600) && open(null)}
      className="fixed z-[70] bottom-0 inset-x-0 max-h-[88svh] md:max-h-none md:inset-x-auto md:end-0 md:top-0 md:w-[min(560px,46vw)] flex flex-col bg-ink text-world"
      initial={mob ? { y: "100%" } : { x: rtl ? "-100%" : "100%" }} animate={{ x: 0, y: 0 }} exit={mob ? { y: "100%" } : { x: rtl ? "-100%" : "100%" }} transition={{ duration: 0.6, ease: EASE }}>
      <span className="md:hidden mx-auto mt-3 h-1 w-11 bg-current opacity-50" />
      <div className="flex items-end justify-between px-[var(--gut)] pt-5 pb-4">
        <h2 className="d d-l">{t.bag.title}</h2>
        <button type="button" className="min-h-[44px] font-semibold" onClick={() => open(null)}>{t.nav.close}</button>
      </div>
      {bag.length === 0 ? (
        <div className="px-[var(--gut)] pb-12 pt-6 grid gap-5 justify-items-start">
          <p className="lead">{t.bag.empty}</p>
          <TLink href={`/${lang}/shop/`} className="lnk text-[20px]">{t.bag.emptyHint}</TLink>
        </div>
      ) : (<>
        <ul className="scroller overflow-y-auto flex-1 px-[var(--gut)]">
          <AnimatePresence initial={false}>
            {bag.map((l) => { const p = bySlug(l.slug); if (!p) return null; return (
              <motion.li key={l.key} layout exit={{ opacity: 0, x: rtl ? 90 : -90 }} transition={{ duration: 0.35, ease: EASE }} className="grid grid-cols-[132px_1fr] gap-4 items-center py-4 border-t border-current/25">
                <motion.img src={l.thumb ?? shot(p.slug)} alt="" width={132} height={99} className="w-full aspect-[4/3] object-contain" initial={{ y: -46, rotate: -10 }} animate={{ y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 13 }} />
                <div className="grid gap-1">
                  <div className="flex justify-between gap-3 font-semibold"><TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world}><span dir="ltr">{p.silhouette.name}</span> {p.colour[lang]}</TLink><span className="num">{price(p.price * l.qty, lang)}</span></div>
                  <p className="opacity-80">{fmt(t.bag.size, { n: l.size })}{l.build && <>, {t.bag.custom}</>}</p>
                  <div className="flex items-center gap-1 -ms-3">
                    <button type="button" aria-label={t.bag.less} disabled={l.qty < 2} onClick={() => qty(l.key, -1)} className="size-11 text-2xl disabled:opacity-30">&minus;</button>
                    <span className="num w-6 text-center font-semibold" aria-live="polite">{l.qty}</span>
                    <button type="button" aria-label={t.bag.more} disabled={l.qty > 8} onClick={() => qty(l.key, 1)} className="size-11 text-2xl disabled:opacity-30">+</button>
                    <button type="button" onClick={() => remove(l.key)} className="ms-auto min-h-11 opacity-80 hover:opacity-100 underline underline-offset-4">{t.bag.remove}</button>
                  </div>
                </div>
              </motion.li>
            ); })}
          </AnimatePresence>
        </ul>
        <div className="px-[var(--gut)] pt-4 pb-[calc(20px+var(--sab))] border-t-2 border-current grid gap-3">
          <div className="flex justify-between items-end"><span className="font-semibold text-lg">{t.bag.total}</span><span className="d d-m num">{price(total, lang)}</span></div>
          <p className="opacity-80 text-[15px]">{t.bag.vat} {fmt(t.bag.weightless, { g: grams.toLocaleString("en") })}</p>
          <TLink href={`/${lang}/checkout/`} className="btn w-full !bg-world !text-ink after:!hidden before:!bg-[color-mix(in_srgb,var(--world)_80%,var(--ink))]">{t.bag.checkout}</TLink>
        </div>
      </>)}
    </motion.div>
  );
}

const norm = (s: string) => s.toLowerCase().replace(/[\u0591-\u05c7'"\u05f3\u05f4]/g, "").trim();
const index = products.map((p) => ({ p, s: norm([p.silhouette.name, p.colour.en, p.colour.he, p.silhouette.use, { run: "running road ריצה כביש", street: "street court city רחוב מגרש", trail: "trail hiking שטח טיולים" }[p.silhouette.use], p.tone, { red: "אדום", white: "לבן", black: "שחור", green: "ירוק", blue: "כחול", sand: "חול בז beige brown חום" }[p.tone], p.silhouette.materials.en.join(" "), p.silhouette.materials.he.join(" "), p.edition ? "limited drop השקה מוגבלת" : "", p.shoe === "apogee" ? "high top גבוהה" : ""].join(" ")) }));
export const searchShoes = (q: string) => { const w = norm(q).split(/\s+/).filter(Boolean); return w.length ? index.filter((x) => w.every((k) => x.s.includes(k))).map((x) => x.p) : []; };

function Search() {
  const t = useT(), lang = useLang(), { open } = useUI(), nav = useNav();
  const [q, setQ] = useState("");
  const res = useMemo(() => (q ? searchShoes(q) : trending), [q]), pages = q ? nav.filter((n) => norm(n.name).includes(norm(q))) : [];
  const ref = useDialog(true, () => open(null));
  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={t.nav.search} data-lenis-prevent className="fixed inset-0 z-[70] bg-ink text-world overflow-y-auto wrap pt-[calc(20px+var(--sat))] pb-24"
      initial={{ clipPath: "inset(0 0 100% 0)" }} animate={{ clipPath: "inset(0 0 0% 0)" }} exit={{ clipPath: "inset(0 0 100% 0)" }} transition={{ duration: 0.65, ease: EASE }}>
      <div className="flex justify-end"><button type="button" className="min-h-[44px] font-semibold text-[17px]" onClick={() => open(null)}>{t.nav.close}</button></div>
      <input data-autofocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search.ph} aria-label={t.search.ph} autoComplete="off" enterKeyHint="search"
        className="d d-l w-full bg-transparent border-b-[3px] border-current outline-none pt-2 pb-2 !leading-[1.1] placeholder:text-current placeholder:opacity-35 [&::-webkit-search-cancel-button]:hidden" style={{ fontSize: "clamp(38px,8vw,140px)" }} />
      <p className="sr-only" role="status">{q ? fmt(res.length === 1 ? t.shop.one : t.shop.results, { n: res.length }) : ""}</p>
      {!q && <div className="flex flex-wrap items-center gap-3 mt-7"><span className="opacity-80">{t.search.try}</span>{t.search.tries.map((x) => <button key={x} type="button" className="chip !border-current/40" onClick={() => setQ(x)}>{x}</button>)}</div>}
      {q && !res.length && !pages.length && <div className="mt-8 grid gap-2"><p className="d d-m">{fmt(t.search.none, { q })}</p><p className="lead opacity-80">{t.search.hint}</p></div>}
      {!q && <h2 className="d d-s mt-10">{t.trending.title}</h2>}
      <ul className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {res.map((p) => (
            <motion.li key={p.slug} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}>
              <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} className="group flex items-center gap-4 py-2">
                <span className="relative block w-[44%] shrink-0"><span className="absolute inset-x-0 bottom-0 h-[56%] transition-[height] duration-500 group-hover:h-full" style={{ background: p.world }} /><img src={shot(p.slug)} alt="" width={600} height={450} className="relative w-full" /></span>
                <span><span className="d d-s block"><span className="lat">{p.silhouette.name}</span></span><span className="block mt-1">{p.colour[lang]}</span><span className="num block opacity-80">{price(p.price, lang)}</span></span>
              </TLink>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {pages.length > 0 && <div className="mt-8 flex gap-6 text-xl"><span className="opacity-80">{t.search.pages}</span>{pages.map((n) => <TLink key={n.href} href={n.href} className="lnk !p-0">{n.name}</TLink>)}</div>}
    </motion.div>
  );
}

function Menu() {
  const t = useT(), { open, sound, setSound } = useUI(), nav = useNav();
  const ref = useDialog(true, () => open(null));
  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={t.nav.menu} data-lenis-prevent className="fixed inset-0 z-[70] bg-ink text-world flex flex-col wrap pt-[var(--sat)] pb-[calc(28px+var(--sab))]"
      initial={{ y: "-100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ duration: 0.65, ease: EASE }}>
      <div className="flex justify-between items-center h-16 text-[17px] font-semibold"><LangSwitch className="min-h-[44px]" /><button type="button" className="min-h-[44px]" onClick={() => open(null)}>{t.nav.close}</button></div>
      <ul className="mt-auto grid gap-1">
        {nav.map((n, i) => <motion.li key={n.href} initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 190, damping: 13, delay: 0.32 - i * 0.05 }}><TLink href={n.href} className="d block py-1 text-[clamp(72px,24vw,150px)]">{n.name}</TLink></motion.li>)}
      </ul>
      <button type="button" aria-pressed={sound} onClick={() => setSound(!sound)} className="mt-8 self-start min-h-[44px] font-semibold">{t.nav.sound}: {sound ? t.nav.on : t.nav.off}</button>
    </motion.div>
  );
}

export function Panels() {
  const { panel, open } = useUI(), path = usePathname();
  useEffect(() => { live.hold.on = false; }, [path]);
  return (
    <AnimatePresence>
      {(panel === "bag") && <motion.button key="veil" type="button" tabIndex={-1} aria-hidden="true" onClick={() => open(null)} className="fixed inset-0 z-[69] bg-ink/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}
      {panel === "bag" && <Bag key="bag" />}
      {panel === "search" && <Search key="search" />}
      {panel === "menu" && <Menu key="menu" />}
    </AnimatePresence>
  );
}
