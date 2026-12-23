"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useLayoutEffect } from "react";
import { useShop, useUI } from "@/lib/store";
import { gsap } from "@/lib/useSection";
import { useLang, useT } from "./Ctx";
import { Magnetic } from "./Magnetic";
import { Print } from "./Print";
import { TLink } from "./TLink";

export const useNav = () => {
  const lang = useLang(), t = useT();
  return [["shop", t.nav.shop], ["drops", t.nav.drops], ["compare", t.nav.compare], ["story", t.nav.story]].map(([p, n]) => ({ href: `/${lang}/${p}/`, name: n }));
};
export function LangSwitch({ className }: { className?: string }) {
  const lang = useLang(), t = useT(), path = usePathname(), router = useRouter();
  const other = lang === "he" ? "en" : "he";
  return (
    <button type="button" lang={other} aria-label={t.nav.langLabel} className={className} onClick={() => {
      localStorage.setItem("neither-lang", other);
      router.push(path.replace(/^\/(en|he)/, `/${other}`) + location.search, { scroll: false });
    }}>{t.nav.lang}</button>
  );
}
const Count = ({ n }: { n: number }) => (n ? <span className="num inline-grid min-w-[1.35em] h-[1.35em] place-items-center px-[.3em] text-[.82em] font-bold bg-ink text-world">{n}</span> : null);

export function Header() {
  const t = useT(), lang = useLang(), path = usePathname(), nav = useNav();
  const { open, bump } = useUI(), bag = useShop((s) => s.bag.reduce((a, l) => a + l.qty, 0)), saved = useShop((s) => s.saved.length);
  const refs = [useRef<HTMLButtonElement>(null), useRef<HTMLButtonElement>(null)];
  useEffect(() => {
    if (!bump) return;
    for (const r of refs) if (r.current) gsap.fromTo(r.current, { y: 9, scaleY: 0.72 }, { y: 0, scaleY: 1, duration: 0.9, ease: "elastic.out(1.1,.35)" });
  }, [bump]); // eslint-disable-line react-hooks/exhaustive-deps
  // out of the way while walking down the page, back as soon as you turn round
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    let last = scrollY, acc = 0;
    const f = () => {
      const y = scrollY, d = y - last; last = y; acc = Math.sign(d) === Math.sign(acc) ? acc + d : d;
      if (y < 60) { bar.current!.dataset.s = "top"; acc = 0; } else if (acc > 24) bar.current!.dataset.s = "off"; else if (acc < -24) bar.current!.dataset.s = "on";
    };
    f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f);
  }, [path]);
  const tab = "relative flex-1 min-h-[54px] flex items-center justify-center gap-1.5 text-[15px] font-semibold";
  return (
    <>
      <a href="#main" className="fixed top-2 start-2 z-[100] -translate-y-24 focus:translate-y-0 bg-ink text-world px-4 py-3 font-semibold">{t.nav.skip}</a>
      <header ref={bar} className="bar fixed inset-x-0 top-0 z-50 wrap flex items-center justify-between pt-[var(--sat)] h-[calc(64px+var(--sat))] md:h-[76px] pointer-events-none [&>*]:pointer-events-auto text-[17px] font-semibold">
        <TLink href={`/${lang}/`} aria-label={t.nav.home} className="flex items-center gap-2.5 min-h-[44px]">
          <Print className="h-[34px] w-auto" width={9} />
          <span className="lat d logo text-[27px] leading-none" style={{ lineHeight: 1 }}>NEITHER</span>
        </TLink>
        <nav className="hidden md:flex gap-8 absolute start-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2" aria-label={t.nav.menu}>
          {nav.map((n) => { const on = path.startsWith(n.href.slice(0, -1)); return (
            <Magnetic key={n.href}><TLink href={n.href} aria-current={on ? "page" : undefined} className={`block py-3 ${on ? "lnk" : ""}`}>{n.name}</TLink></Magnetic>
          ); })}
        </nav>
        <div className="flex items-center gap-5 md:gap-6">
          <button type="button" className="hidden md:block py-3" onClick={() => open("search")}>{t.nav.search}</button>
          <TLink href={`/${lang}/saved/`} className="hidden md:flex items-center gap-1.5 py-3">{t.nav.saved} <Count n={saved} /></TLink>
          <button type="button" ref={refs[0]} data-bag onClick={() => open("bag")} className="hidden md:flex items-center gap-1.5 py-3 origin-bottom">{t.nav.bag} <Count n={bag} /></button>
          <LangSwitch className="py-3 px-1 min-w-[44px]" />
          <button type="button" className="md:hidden min-h-[44px] px-1" onClick={() => open("menu")}>{t.nav.menu}</button>
        </div>
      </header>
      {/* phones: everything within thumb reach */}
      <nav aria-label={t.nav.shop} className="md:hidden fixed inset-x-0 bottom-0 z-50 flex bg-ink text-world pb-[max(0px,calc(var(--sab)-10px))] [&_.bg-ink]:bg-world [&_.text-world]:text-ink">
        <TLink href={`/${lang}/shop/`} className={tab}>{t.nav.shop}</TLink>
        <button type="button" className={tab} onClick={() => open("search")}>{t.nav.search}</button>
        <TLink href={`/${lang}/saved/`} className={tab}>{t.nav.saved} <Count n={saved} /></TLink>
        <button type="button" ref={refs[1]} data-bag className={`${tab} origin-bottom`} onClick={() => open("bag")}>{t.nav.bag} <Count n={bag} /></button>
      </nav>
    </>
  );
}
