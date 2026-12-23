"use client";
import { useEffect, useRef, useState } from "react";
import { bySlug } from "@/lib/products";
import { air, thud } from "@/lib/sound";
import { EMBED, ease, keyPose, live, portrait, reduced, seg, setPose, useStage } from "@/lib/stage";
import { useShop } from "@/lib/store";
import { gsap, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { Magnetic } from "@/components/Magnetic";
import { Print } from "@/components/Print";
import { TLink } from "@/components/TLink";

const WORD = "NEITHER".split("");
// which letters stand in front of the shoe; the rest stand behind it, so the shoe is threaded through the word
const FRONT = [false, true, false, false, false, false, false];
const FLOAT = [[-0.9, -11], [-1.5, 8], [-0.7, 15], [-1.8, -6], [-1.1, 12], [-1.65, -14], [-0.85, 9]];

function Word({ front, id }: { front: boolean; id: string }) {
  return (
    <div id={id} dir="ltr" className="lat d big hero-word absolute inset-x-[var(--gut)] top-1/2 flex max-md:flex-wrap justify-between" aria-hidden="true">
      {WORD.map((c, i) => <span key={i} data-i={i} className="hero-l inline-block will-change-transform" style={{ visibility: FRONT[i] === front ? "visible" : "hidden" }}>{c}</span>)}
    </div>
  );
}

export function Hero() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null), intro = useStage((s) => s.intro);
  const { record, setRecord } = useShop();
  const time = useRef<HTMLSpanElement>(null), btn = useRef<HTMLButtonElement>(null), pin = useRef(0), t0 = useRef(0), copy = useRef<HTMLDivElement>(null);
  const [needTilt, setNeedTilt] = useState(false), [held, setHeld] = useState(false);

  useSection(ref, (p) => {
    pin.current = p;
    const m = portrait();
    setPose(keyPose(p, m
      ? [[0, { x: 0, y: 0.115, s: 0.92, yaw: 0.62, pitch: 0.3, roll: 0.16, alpha: 1, lift: 0.7, shadow: 0.55, tilt: 1 }], [0.6, { x: 0, y: 0, s: 1.12, yaw: 1.5, pitch: 0.32, roll: 0.05, alpha: 1, lift: 0.8, shadow: 0.3, tilt: 0.6 }], [1, { x: 0, y: 0, s: 0.6, yaw: 0, pitch: 0, roll: 0, alpha: 1, lift: 0.8, shadow: 0, tilt: 0.3 }]]
      : [[0, { x: 0.012, y: 0.025, s: 0.6, yaw: 0.62, pitch: 0.26, roll: 0.13, alpha: 1, lift: 0.5, shadow: 0.4, tilt: 1 }], [0.55, { x: 0, y: 0.02, s: 0.62, yaw: 1.5, pitch: 0.32, roll: 0.05, alpha: 1, lift: 0.8, shadow: 0.3, tilt: 0.6 }], [1, { x: 0, y: 0, s: 0.3, yaw: 0, pitch: 0, roll: 0, alpha: 1, lift: 0.8, shadow: 0, tilt: 0.1 }]]));
  }, () => {
    const p = bySlug("interval-flare")!;
    setWorld(p.world); useStage.getState().show(p.shoe, p.palette, p.slug); live.k = 5;
  });

  useEffect(() => {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    setNeedTilt(!EMBED && !!D?.requestPermission);
  }, []);

  // letters: rise in after the loader, spread on scroll, come loose while held, get crushed on landing
  useEffect(() => {
    const ls = Array.from(ref.current!.querySelectorAll<HTMLElement>(".hero-l")), calm = reduced();
    const inn = WORD.map(() => ({ v: calm || useStage.getState().intro ? 0 : 1 }));
    if (!intro && !calm) inn.forEach((o) => (o.v = 1));
    const tw = intro ? inn.map((o, i) => { o.v = calm ? 0 : 1; return gsap.to(o, { v: 0, duration: 1.25, delay: [0.18, 0, 0.3, 0.1, 0.36, 0.06, 0.24][i], ease: "expo.out" }); }) : [];
    const f = () => {
      if (pin.current > 0.995 && scrollY > innerHeight * 3) return;
      const H = live.hold, p = calm ? 0 : pin.current, vh = innerHeight;
      for (const l of ls) {
        const i = Number(l.dataset.i), [a, r] = FLOAT[i], s = ease(seg(p, 0.08, 0.9)), side = i - 3;
        const wob = Math.sin(performance.now() / 700 + i * 1.7) * H.h;
        const y = H.h * a * vh * 0.13 + wob * 9 + inn[i].v * vh * (i % 2 ? 1.05 : -1.05) + s * a * vh * 0.42;
        l.style.transform = `translate3d(${s * side * innerWidth * 0.13 + H.h * side * 7}px,${y}px,0) rotate(${H.h * r * 0.62 + s * r * 1.5}deg) scale(${1 + H.impact * 0.1},${1 - H.impact * 0.3})`;
      }
      if (copy.current) { const o = seg(pin.current, 0.2, 0.5), c = copy.current.style; c.opacity = String(1 - o); c.translate = calm ? "none" : `0 ${-o * 40}px`; c.visibility = o > 0.98 ? "hidden" : "visible"; }
      if (time.current) time.current.textContent = (H.on ? (performance.now() - t0.current) / 1000 : 0).toFixed(1);
    };
    gsap.ticker.add(f);
    return () => { gsap.ticker.remove(f); tw.forEach((x) => x.kill()); };
  }, [intro]);

  const was = useRef(0);
  const start = () => { if (live.hold.on) return; live.hold.on = true; t0.current = performance.now(); live.hold.v = Math.max(live.hold.v, 0.5); setHeld(true); };
  const stop = () => { if (!live.hold.on) return; live.hold.on = false; setHeld(false); const s = Math.round((performance.now() - t0.current) / 100) / 10; if (s > 0.4 && s > useShop.getState().record) setRecord(s); };
  useEffect(() => {
    const f = () => { air(live.hold.on ? live.hold.h : 0); if (live.hold.impact > 0.2 && was.current <= 0.2) thud(live.hold.impact); was.current = live.hold.impact; };
    gsap.ticker.add(f); addEventListener("pointerup", stop); addEventListener("pointercancel", stop); addEventListener("blur", stop);
    return () => { gsap.ticker.remove(f); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); removeEventListener("blur", stop); live.hold.on = false; air(0); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section ref={ref} className="act h-[230svh]" aria-labelledby="hero-h">
      <div className="pin back"><Word front={false} id="hw-b" /></div>
      <div className="pin fore">
        <Word front id="hw-f" />
        <h1 id="hero-h" className="sr-only">NEITHER. {t.hero.line}</h1>
        <div ref={copy} className="absolute inset-0 pointer-events-none"><div className={`wrap pointer-events-auto absolute inset-x-0 bottom-[calc(78px+var(--sab))] md:bottom-9 flex flex-col md:flex-row md:items-end justify-between gap-5 transition-opacity duration-700 ${intro ? "opacity-100" : "opacity-0"}`}>
          <div className="max-w-[31ch]">
            <p className="d d-s mb-2">{t.hero.line}</p>
            <p>{t.hero.sub}</p>
          </div>
          <div className="flex items-center gap-x-4 gap-y-2 flex-wrap max-md:justify-between">
            <button ref={btn} type="button" className="press relative flex items-center gap-4 min-h-[64px] text-start font-semibold text-[17px] max-md:min-h-[56px]" data-cursor={held ? undefined : ""}
              onPointerDown={start} onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") stop(); }} onBlur={stop}>
              <span className={`block transition-transform duration-500 ${held ? "scale-[.82]" : ""}`}><Print className="h-[52px] md:h-[64px] w-auto" width={held ? 10.5 : 6.5} /></span>
              <span className="grid min-w-[14ch] md:min-w-[16ch]">
                <span>{held ? t.hero.release : t.hero.hold}</span>
                <span className="num font-normal text-[15px]" dir="ltr" style={{ textAlign: "start" }}>{held ? <><span ref={time}>0.0</span> s</> : record > 0 ? <span dir={lang === "he" ? "rtl" : "ltr"}>{t.hero.record} {record.toFixed(1)} s</span> : <>&nbsp;</>}</span>
              </span>
            </button>
            {needTilt && <button type="button" className="chip md:hidden" onClick={async () => { await (window.DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission().catch(() => {}); setNeedTilt(false); }}>{t.hero.tilt}</button>}
            <Magnetic><TLink href={`/${lang}/shop/`} className="btn">{t.hero.shop}</TLink></Magnetic>
          </div>
        </div></div>
      </div>
      <style>{`
        html .lat.hero-word.hero-word{font-size:min(42.6vw,92svh);font-weight:900;font-stretch:50%;letter-spacing:-.012em;line-height:.7;translate:0 calc(-50% - 2svh)}
        @media(max-width:767px){html .lat.hero-word.hero-word{font-size:min(66vw,36svh);line-height:.72;translate:0 calc(-50% - 13svh);justify-content:space-between}
          .hero-l{flex:none}.hero-l:nth-child(-n+3){width:33%;font-stretch:73%}.hero-l:nth-child(n+4){width:25%;font-size:.94em}.hero-l{text-align:center}}
      `}</style>
    </section>
  );
}
