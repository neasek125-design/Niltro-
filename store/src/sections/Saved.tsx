"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { price } from "@/lib/i18n";
import { bySlug } from "@/lib/products";
import { useShop, useUI } from "@/lib/store";
import { useTileWorlds } from "@/lib/useTileWorlds";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { CalmTop } from "@/components/Shell";
import { Save, Spin } from "@/components/Shoe2D";
import { TLink } from "@/components/TLink";
import { Print } from "@/components/Print";

export function Saved() {
  const t = useT(), lang = useLang(), ids = useShop((s) => s.saved), look = useUI((s) => s.look), [up, setUp] = useState(false);
  useEffect(() => setUp(true), []);
  const list = ids.map(bySlug).filter((p) => !!p);
  const ref = useRef<HTMLElement>(null);
  useTileWorlds(ref, up ? ids.join() : "");
  return (
    <section className="act front wrap pt-[calc(88px+var(--sat))] pb-[12svh] min-h-[92svh]" ref={ref}>
      <CalmTop />
      <h1 className="d d-xl border-b-[3px] border-ink pb-5">{t.saved.title}</h1>
      {up && !list.length ? (
        <div className="grid md:grid-cols-[auto_1fr] gap-10 items-center py-[8svh]"><Print className="h-[42svh] w-auto opacity-25" /><div className="grid gap-5 justify-items-start"><p className="d d-m">{t.saved.empty}</p><p className="lead">{t.saved.hint}</p><TLink href={`/${lang}/shop/`} className="btn">{t.saved.go}</TLink></div></div>
      ) : (
        <ul className="mt-[3svh] grid gap-y-[5svh] md:grid-cols-2 gap-x-[3vw]">
          <AnimatePresence mode="popLayout">
            {up && list.map((p, i) => (
              <motion.li key={p.slug} layout exit={{ opacity: 0, y: -60, rotate: -5 }} transition={{ duration: 0.45 }} className={i % 3 === 0 ? "md:col-span-2 md:w-[74%]" : i % 3 === 1 ? "" : "md:mt-16"} data-world={p.world} onPointerEnter={(e) => e.pointerType === "mouse" && setWorld(p.world)}>
                <TLink href={`/${lang}/shoe/${p.slug}/`} to={p.world} className="block border-b-[3px] border-ink"><Spin p={p} hint className="mb-[-9%]" /></TLink>
                <div className="flex justify-between pt-3"><div><h2 className="d d-s"><span className="lat">{p.silhouette.name}</span> {p.colour[lang]}</h2><p className="num mt-1">{price(p.price, lang)}</p></div><div className="flex gap-3 -mt-1"><button type="button" className="min-h-[44px] font-semibold underline underline-offset-4" onClick={() => look(p.slug)}>{t.shop.quick}</button><Save slug={p.slug} /></div></div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
