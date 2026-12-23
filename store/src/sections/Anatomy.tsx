"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { bySlug } from "@/lib/products";
import { ease, keyPose, live, portrait, pose, seg, setPose, useStage } from "@/lib/stage";
import { gsap, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { tick } from "@/lib/sound";
import { useT } from "@/components/Ctx";

const ORDER = ["laces", "tongue", "eyestay", "upper", "counter", "insole", "midsole_up", "plate", "midsole_low", "outsole"];

export function Anatomy() {
  const t = useT(), ref = useRef<HTMLElement>(null), list = useRef<HTMLUListElement>(null), svg = useRef<SVGSVGElement>(null), head = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<string | null>(null), [open, setOpen] = useState(false);
  const webgl = useStage((s) => s.webgl);

  useSection(ref, (p) => {
    const m = portrait(), S = m ? { x: 0, y: 0.03 } : { x: 0.12, y: 0 };
    const whole = { ...S, s: m ? 0.7 : 0.4, yaw: 0.3, pitch: 0.1, roll: 0, explode: 0, alpha: 1, shadow: 0.35, lift: 0.9, tilt: 0.5 };
    const h = innerHeight / innerWidth;
    const apart = { ...S, y: m ? 0.035 : -0.012, s: Math.min(m ? 0.66 : 0.36, h * (m ? 0.32 : 0.43)), explode: 1, shadow: 0.12, pitch: 0.2, yaw: 0.72, tilt: 0.7 };
    setPose(keyPose(p, [[0, whole], [0.3, { ...whole, ...apart }], [0.78, { ...whole, ...apart, yaw: -0.5, pitch: 0.12 }], [1, { ...whole, yaw: 0.3, s: m ? 0.8 : 0.42 }]]));
    const o = p > 0.2 && p < 0.86;
    setOpen(o);
    if (!o && live.focus) { live.focus = null; setPart(null); }
    if (head.current) head.current.style.transform = `translate3d(0,${-ease(seg(p, 0.1, 0.32)) * 14}svh,0)`;
  }, () => { const p = bySlug("interval-tar")!; setWorld(p.world); useStage.getState().show(p.shoe, bySlug("interval-salt")!.palette, "interval-salt"); live.k = 6; });

  useEffect(() => () => { live.focus = null; }, []);
  // hairlines from each name to the real part, wherever it is this frame
  useEffect(() => {
    if (!open || !webgl) return;
    const f = () => {
      if (portrait() || !list.current || !svg.current) return;
      const rows = Array.from(list.current.children) as HTMLElement[], ls = Array.from(svg.current.children) as SVGElement[], rtl = document.documentElement.dir === "rtl";
      rows.forEach((r, i) => {
        const a = live.anchors[ORDER[i]]; if (!a) return;
        const b = (r.firstElementChild as HTMLElement).getBoundingClientRect(), x = rtl ? b.left - 10 : b.right + 10, y = b.y + b.height / 2, half = pose.s * innerWidth * 0.36, ex = rtl ? a.x + half * (ORDER[i] === "counter" ? 0.12 : 0.8) : a.x - half;
        const on = !live.focus || live.focus === ORDER[i];
        ls[i].setAttribute("d", `M${x} ${y}H${x + (rtl ? -1 : 1) * 26}L${ex} ${a.y}`);
        ls[i].style.opacity = on ? "0.85" : "0.12";
      });
    };
    gsap.ticker.add(f); return () => gsap.ticker.remove(f);
  }, [open, webgl]);
  const choose = (k: string | null) => { tick(); const n = k === part ? null : k; setPart(n); live.focus = n; };

  return (
    <section ref={ref} className="act h-[420svh]" aria-labelledby="ana">
      <div className="pin back wrap">
        <div ref={head} className="absolute inset-x-[var(--gut)] top-[calc(84px+var(--sat))] md:top-[24svh]"><h2 id="ana" className="d d-xl tint max-w-[6.5em]">{t.anatomy.title}</h2></div>
      </div>
      <div className="pin fore !pointer-events-none">
        <svg ref={svg} className="absolute inset-0 w-full h-full !pointer-events-none max-md:hidden transition-opacity duration-500" style={{ opacity: open && webgl ? 1 : 0 }} fill="none" stroke="var(--ink)" strokeWidth="1.5" aria-hidden="true">{ORDER.map((k) => <path key={k} />)}</svg>
        <div className={`absolute start-[var(--gut)] md:bottom-9 max-md:end-[var(--gut)] bottom-[calc(74px+var(--sab))] md:w-[min(330px,27vw)] transition-[opacity,transform] duration-700 ${open ? "opacity-100" : "opacity-0 translate-y-6"}`} inert={!open}>
          <ul ref={list} className="m-scroll max-md:mb-3">
            {ORDER.map((k) => (
              <li key={k} className="max-md:shrink-0">
                <button type="button" aria-pressed={part === k} onClick={() => choose(k)} className="part" style={{ opacity: part && part !== k ? 0.62 : 1 }}>{t.anatomy.parts[k][0]}</button>
              </li>
            ))}
          </ul>
          <div className="min-h-[78px] md:mt-3 md:pt-3 md:border-t-[3px] border-ink" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.div key={part ?? "all"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                {part ? <p className="text-[18px] leading-snug">{t.anatomy.parts[part][1]} <button type="button" className="block mt-1 min-h-[44px] underline underline-offset-4 font-semibold" onClick={() => choose(null)}>{t.anatomy.all}</button></p> : <p className="text-[18px] leading-snug">{t.anatomy.body}</p>}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
