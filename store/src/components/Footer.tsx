"use client";
import { useEffect, useRef } from "react";
import { bySlug } from "@/lib/products";
import { live, portrait, reduced, setPose, useStage } from "@/lib/stage";
import { thud } from "@/lib/sound";
import { useUI } from "@/lib/store";
import { gsap, ScrollTrigger, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "./Ctx";
import { useNav } from "./Header";
import { scroller } from "./Shell";
import { TLink } from "./TLink";

/** The landing. Letters and shoe fall out of the air and hit the last line of the page. */
export function Footer() {
  const t = useT(), lang = useLang(), nav = useNav(), { sound, setSound } = useUI();
  const ref = useRef<HTMLElement>(null), word = useRef<HTMLDivElement>(null), floor = useRef<HTMLDivElement>(null), down = useRef(false);

  const place = () => {
    if (!floor.current) return; const f = floor.current.getBoundingClientRect(), m = portrait(), s = m ? 0.62 : 0.3;
    // stand the shoe exactly on the floor line, whatever the scroll position
    const px = (s * innerWidth) / 3.05, y = f.top - 0.655 * px;
    setPose({ x: m ? 0.1 : 0.27, y: 0.5 - y / innerHeight, s });
  };
  useSection(ref, () => { if (down.current) { place(); live.k = 40; } }, () => {
    const p = bySlug("interval-flare")!;
    setWorld("#d63a1c");
    useStage.getState().show(p.shoe, bySlug("interval-tar")!.palette, "interval-tar");
    down.current = true;
    place();
    setPose({ yaw: 0.35, pitch: 0.05, roll: 0, explode: 0, lift: 0, shadow: 0.85, tilt: 0.3, alpha: 1 });
    if (reduced()) { live.snap = true; return; }
    live.k = 9;
  });
  useEffect(() => {
    if (reduced()) return;
    const ls = Array.from(word.current!.children);
    gsap.set(ls, { yPercent: -260, autoAlpha: 0 });
    const tl = gsap.timeline({ paused: true });
    ls.forEach((l, i) => {
      const at = [0.1, 0.32, 0, 0.42, 0.2, 0.5, 0.28][i];
      tl.set(l, { autoAlpha: 1 }, at).to(l, { yPercent: 0, duration: 0.55, ease: "power2.in" }, at)
        .to(l, { scaleY: 0.72, scaleX: 1.08, duration: 0.07, transformOrigin: "50% 100%" }, at + 0.55)
        .to(l, { scaleY: 1, scaleX: 1, duration: 0.8, ease: "elastic.out(1.2,.35)" }, at + 0.62)
        .call(() => thud(0.45), [], at + 0.55);
    });
    const st = ScrollTrigger.create({ trigger: word.current!, start: "top 88%", onEnter: () => tl.restart(), onLeaveBack: () => tl.pause(0) });
    return () => { st.kill(); tl.kill(); gsap.set(ls, { clearProps: "all" }); };
  }, [lang]);
  useEffect(() => () => { down.current = false; }, []);

  return (
    <footer ref={ref} className="act min-h-[100svh] flex flex-col justify-end overflow-clip pb-[calc(62px+var(--sab))] md:pb-0" onPointerLeave={() => {}}>
      <div className="wrap front pt-28 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr] items-start">
        <div className="grid gap-6 justify-items-start">
          <h2 className="d d-l max-w-[8ch]">{t.footer.line}</h2>
          <button type="button" className="btn" onClick={() => scroller.lenis?.scrollTo(0, { duration: 2.4, easing: (x) => 1 - (1 - x) ** 4 })}>{t.footer.top}</button>
        </div>
        <ul className="grid gap-1 text-[19px] font-semibold">{nav.map((n) => <li key={n.href}><TLink href={n.href} className="inline-block py-1.5">{n.name}</TLink></li>)}</ul>
        <div className="grid gap-3 max-w-[32ch]">
          <p>{t.footer.rights}</p>
          <button type="button" aria-pressed={sound} onClick={() => setSound(!sound)} className="justify-self-start min-h-[44px] font-semibold underline underline-offset-4">{t.nav.sound}: {sound ? t.nav.on : t.nav.off}</button>
        </div>
      </div>
      <div className="mt-[34svh] md:mt-[4vh] wrap">
        <div ref={word} dir="ltr" aria-hidden="true" className="lat d flex justify-between leading-[.7]" style={{ fontSize: "min(42.6vw, 78svh)", fontWeight: 900, fontStretch: "50%", letterSpacing: "-.012em", lineHeight: 0.7 }}>{"NEITHER".split("").map((c, i) => <span key={i} className="inline-block" style={{ paddingTop: ".04em" }}>{c}</span>)}</div>
      </div>
      <div ref={floor} className="mt-[1.2vw] mb-[3.2vw] mx-[var(--gut)] h-[3px] bg-ink" />
    </footer>
  );
}
