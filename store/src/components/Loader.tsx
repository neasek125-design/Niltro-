"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { live, portrait, pose, reduced, setPose, useStage } from "@/lib/stage";
import { gsap } from "@/lib/useSection";
import { useT } from "./Ctx";
import { Print } from "./Print";
import { scroller } from "./Shell";

/**
 * The tread is drawn ring by ring as the shoe downloads. When it is complete the real
 * sole is already standing exactly behind the drawing, so the print simply lifts off
 * the page and turns into the shoe.
 */
export function Loader() {
  const t = useT(), path = usePathname();
  const home = useRef(/^\/(en|he)\/?$/.test(path));
  const box = useRef<HTMLDivElement>(null), g = useRef<SVGGElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const paths = Array.from(g.current!.children) as SVGPathElement[];
    const order = paths.map((p) => Number(p.dataset.k)), lo = Math.min(...order), hi = Math.max(...order);
    const st = { p: 0 }, calm = reduced();
    const draw = () => paths.forEach((p, i) => { const a = (order[i] - lo) / (hi - lo + 1) * 0.72; const k = Math.min(1, Math.max(0, (st.p - a) / 0.28)); p.style.strokeDashoffset = String(1 - k); p.style.opacity = k > 0 ? "1" : "0"; });
    paths.forEach((p) => (p.style.strokeDasharray = "1"));
    draw();
    if (home.current && scrollY < 40) scroller.lenis?.stop();
    const t0 = performance.now();
    let target = 0.06, over = false;
    const finish = () => {
      over = true;
      const top = scrollY < 40 && home.current && useStage.getState().webgl;
      const done = () => { setGone(true); useStage.getState().set({ intro: true }); scroller.lenis?.start(); };
      if (!top || calm) { gsap.to(box.current, { autoAlpha: 0, duration: 0.5, onComplete: done }); useStage.getState().set({ intro: true }); return; }
      const h = g.current!.ownerSVGElement!.getBoundingClientRect().height;
      const goal = { ...pose };
      setPose({ x: 0, y: 0, s: ((h / 3.1) * 3.05) / innerWidth / 1.06, yaw: Math.PI / 2, pitch: -Math.PI / 2, roll: 0, alpha: 1, shadow: 0, lift: 2, tilt: 0, explode: 0 });
      live.snap = true; live.k = 60;
      const up = portrait();
      gsap.timeline({ onComplete: () => { live.k = 5; done(); } })
        .to(g.current, { opacity: 0, duration: 0.5, ease: "power1.inOut" }, 0.18)
        .to(pose, { s: pose.s * 1.12, duration: 0.55, ease: "power2.inOut" }, 0.1)
        .to(box.current, { backgroundColor: "rgba(0,0,0,0)", duration: 0.01 }, 0.02)
        .to(pose, { pitch: goal.pitch, duration: 1.5, ease: "expo.inOut" }, 0.45)
        .to(pose, { yaw: goal.yaw - Math.PI * (up ? 0 : 2), duration: 1.9, ease: "expo.inOut" }, 0.4)
        .to(pose, { x: goal.x, y: goal.y, s: goal.s, roll: goal.roll, lift: goal.lift, shadow: goal.shadow, tilt: goal.tilt, duration: 1.7, ease: "expo.inOut" }, 0.6)
        .call(() => { useStage.getState().set({ intro: true }); }, [], 0.95)
        .set(pose, { yaw: goal.yaw }, 2.35)
        .call(() => { live.snap = true; }, [], 2.35);
    };
    const f = () => {
      if (over) return;
      const s = useStage.getState(), net = s.progress, el = (performance.now() - t0) / 1000;
      if (s.ready) target = 1; else target = Math.max(target, Math.min(0.9, 0.08 + net * 0.72 + Math.min(0.1, el * 0.01)));
      // never faster than the eye can follow, never slower than the network
      st.p += Math.min(target - st.p, 0.028 + (target - st.p) * 0.02);
      draw();
      box.current?.setAttribute("aria-valuenow", String(Math.round(st.p * 100)));
      if ((s.ready && st.p > 0.995) || (calm && s.ready)) finish();
      else if (el > 25) finish(); // a very slow network still gets the page
    };
    gsap.ticker.add(f);
    return () => gsap.ticker.remove(f);
  }, []);

  if (gone) return null;
  return (
    <div ref={box} role="progressbar" aria-label={t.misc.loading} aria-valuemin={0} aria-valuemax={100} className="fixed inset-0 z-[80] grid place-items-center" style={{ background: "var(--world)" }}>
      <Print ringRef={(el) => { g.current = el; }} className="h-[54svh] md:h-[66svh] w-auto" />
      <noscript><style>{`[role=progressbar]{display:none!important}`}</style></noscript>
    </div>
  );
}
