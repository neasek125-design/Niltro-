"use client";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { day, fmt, price } from "@/lib/i18n";
import { bySlug, shot } from "@/lib/products";
import { flyImage } from "@/lib/fly";
import { useShop, useUI } from "@/lib/store";
import { inkFor } from "@/lib/world";
import { isLocked } from "@/lib/drop";
import { useLang, useT } from "./Ctx";
import { useDialog } from "./Panels";
import { Save, Spin } from "./Shoe2D";
import { SizeRuler } from "./SizeRuler";
import { TLink } from "./TLink";

function Look({ slug }: { slug: string }) {
  const p = bySlug(slug)!, t = useT(), lang = useLang(), { look, open } = useUI(), add = useShop((s) => s.add);
  const [size, setSize] = useState<number | null>(null), pic = useRef<HTMLDivElement>(null), ref = useDialog(true, () => look(null));
  const [locked, setLocked] = useState(false);
  useEffect(() => setLocked(isLocked(p)), [p]);
  return (
    <div className="fixed inset-0 z-[70] grid items-end md:items-center md:justify-items-center" style={{ "--world": p.world, "--ink": inkFor(p.world) } as React.CSSProperties}>
      <motion.button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0 bg-black/45" onClick={() => look(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={`${t.misc.quick}: ${p.silhouette.name}, ${p.colour[lang]}`} data-lenis-prevent className="sheet relative w-full md:w-[min(1080px,92vw)] max-h-[92svh] overflow-y-auto grid md:grid-cols-[1.25fr_1fr]"
        initial={{ clipPath: "inset(100% 0 0 0)" }} animate={{ clipPath: "inset(0% 0 0 0)" }} exit={{ clipPath: "inset(100% 0 0 0)" }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <div className="relative overflow-clip md:min-h-[540px] grid items-center">
          <span aria-hidden="true" className="lat d absolute top-2 start-3 text-[clamp(120px,19vw,270px)] opacity-[.16] whitespace-nowrap">{p.silhouette.name}</span>
          <div ref={pic}><Spin p={p} eager hint /></div>
        </div>
        <div className="p-[var(--gut)] md:py-12 grid gap-6 content-center">
          <div>
            <h2 className="d d-m"><span className="lat">{p.silhouette.name}</span> {p.colour[lang]}</h2>
            <p className="num text-xl mt-2">{price(p.price, lang)}</p>
            <p className="mt-3 max-w-[40ch]">{p.silhouette.line[lang]}</p>
          </div>
          <SizeRuler value={size} onChange={setSize} gone={p.soldOut} compact />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="button" className="btn grow" disabled={locked || !size} onClick={() => { add({ slug, size: size! }); flyImage(pic.current, shot(slug), () => { look(null); open("bag"); }); }}>
              {locked ? fmt(t.product.locked, { d: day(p.released, lang) }) : size ? t.product.add : t.product.choose}
            </button>
            <Save slug={slug} label />
          </div>
          <TLink href={`/${lang}/shoe/${slug}/`} to={p.world} onClick={() => look(null)} className="lnk justify-self-start">{t.misc.full}</TLink>
        </div>
        <button type="button" className="absolute top-3 end-4 min-h-[44px] min-w-[44px] font-semibold" onClick={() => look(null)}>{t.nav.close}</button>
      </motion.div>
    </div>
  );
}
export function QuickLook() {
  const { quick, look } = useUI(), path = usePathname();
  useEffect(() => look(null), [path, look]);
  return <AnimatePresence>{quick && <Look key={quick} slug={quick} />}</AnimatePresence>;
}
