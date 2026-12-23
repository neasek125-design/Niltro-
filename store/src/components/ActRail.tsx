"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/useSection";
import { useT } from "./Ctx";
import { scroller } from "./Shell";

/** A walked path down the side of the homepage: footprints fill as you pass, and jump when pressed. Desktop only. */
export function ActRail() {
  const t = useT(), ref = useRef<HTMLElement>(null), [at, setAt] = useState(0);
  const acts = () => Array.from(document.querySelectorAll<HTMLElement>("main > .act"));
  useEffect(() => {
    let n = 0;
    const f = () => { if (n++ % 8) return; const y = innerHeight / 2; const i = acts().findIndex((a) => { const b = a.getBoundingClientRect(); return b.top <= y && b.bottom > y; }); setAt(i); };
    gsap.ticker.add(f); return () => gsap.ticker.remove(f);
  }, []);
  return (
    <nav ref={ref} aria-label={t.misc.progress} className="fixed z-30 end-1 top-1/2 -translate-y-1/2 max-lg:hidden transition-opacity duration-500" style={{ opacity: at < 0 ? 0 : 1 }} inert={at < 0}>
      {t.acts.map((a, i) => (
        <button key={a} type="button" aria-label={a} aria-current={at === i ? "true" : undefined} className="group relative flex w-8 h-9 items-center justify-center" onClick={() => { const e = acts()[i]; if (e) scroller.lenis?.scrollTo(e, { duration: 1.6 }); }}>
          <span className="block bg-ink transition-all duration-500" style={{ width: at === i ? 5 : 3, height: at === i ? 30 : 12, opacity: at === i ? 1 : 0.55 }} />
          <span className="absolute end-9 whitespace-nowrap bg-ink text-world px-2.5 py-1 font-semibold text-[15px] opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">{a}</span>
        </button>
      ))}
    </nav>
  );
}
