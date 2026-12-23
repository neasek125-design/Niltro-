"use client";
import { useEffect, useRef } from "react";
import { shot } from "@/lib/products";
import { clamp, ease, lerp, live, portrait, reduced, seg, setPose } from "@/lib/stage";
import { gsap, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useT } from "@/components/Ctx";

const N = 15;
// one stride of a right foot, sampled from heel strike to the next contact: [t, travel, height, rotation deg (heel up +)]
const PATH = [[0, 0, 0, -20], [0.1, 0.03, 0, -4], [0.2, 0.05, 0, 0], [0.34, 0.08, 0.02, 14], [0.46, 0.17, 0.2, 52], [0.56, 0.32, 0.56, 84], [0.66, 0.5, 0.74, 66], [0.78, 0.7, 0.5, 22], [0.9, 0.9, 0.16, -14], [1, 1, 0, -20]];
const at = (t: number) => {
  let i = 1; while (i < PATH.length - 1 && PATH[i][0] < t) i++;
  const a = PATH[i - 1], b = PATH[i], k = clamp((t - a[0]) / (b[0] - a[0])), s = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
  return [1, 2, 3].map((j) => lerp(a[j], b[j], s));
};

/** Marey's plate: one stride exposed many times. Scroll or drag moves the live exposure along it. */
export function Instant() {
  const t = useT(), ref = useRef<HTMLElement>(null), plate = useRef<HTMLDivElement>(null), cap = useRef<HTMLParagraphElement>(null), lines = useRef<HTMLDivElement>(null);
  const st = useRef({ p: 0, spread: 0, scrub: 0, want: 0, drag: false, held: 0 });

  useSection(ref, (p) => {
    const q = st.current;
    q.p = p;
    if (!q.held) q.want = seg(p, 0.12, 0.86);
    setPose(p < 0.07 ? { alpha: 1 } : { alpha: 0 });
  }, () => { setWorld("#8fa9b8"); setPose({ x: 0, y: portrait() ? 0.1 : 0, s: portrait() ? 0.46 : 0.24, yaw: 0, pitch: 0, roll: 0, explode: 0, shadow: 0, tilt: 0 }); live.k = 7; });

  useEffect(() => {
    const im = Array.from(plate.current!.children) as HTMLElement[], words = Array.from(lines.current!.children) as HTMLElement[], calm = reduced();
    const f = () => {
      const q = st.current;
      if (!ref.current) return; const box = ref.current.getBoundingClientRect(); if (box.bottom < 0 || box.top > innerHeight) return;
      q.scrub += (q.want - q.scrub) * (calm ? 1 : 0.12);
      const open = calm ? 1 : ease(seg(q.p, 0.03, 0.2)), W = plate.current!.offsetWidth, Hh = plate.current!.offsetHeight, w = im[0].offsetWidth;
      im.forEach((el, i) => {
        const k = i / (N - 1), [x, y, r] = at(k), d = Math.abs(k - q.scrub) * (N - 1);
        // toe points left, so the runner travels right to left
        const X = (0.5 - x) * (W - w * 0.94) * open, Y = -(y * (Hh - w * 0.62)) * open;
        el.style.transform = `translate3d(${X}px,${Y}px,0) rotate(${-r * open}deg)`;
        el.style.opacity = String(open * clamp(d < 0.75 ? 1 : 0.62 - d * 0.062, 0.09, 1));
        el.style.zIndex = String(100 - Math.round(d * 4));
      });
      const ph = t.instant.phases, s = ph[Math.min(ph.length - 1, Math.round(q.scrub * (ph.length - 1)))];
      if (cap.current!.textContent !== s) cap.current!.textContent = s;
      words.forEach((l, i) => { const a = calm ? 1 : ease(seg(q.p, 0.06 + i * 0.13, 0.2 + i * 0.13)); l.style.transform = `scaleY(${0.12 + a * 0.88})`; l.style.opacity = String(0.1 + a * 0.9); });
    };
    gsap.ticker.add(f); return () => gsap.ticker.remove(f);
  }, [t]);

  const drag = (e: React.PointerEvent) => { const b = plate.current!.getBoundingClientRect(), q = st.current; q.held = 1; q.want = clamp(1 - (e.clientX - b.x) / b.width); };
  useEffect(() => { const f = () => { st.current.held = 0; }; addEventListener("wheel", f, { passive: true }); return () => removeEventListener("wheel", f); }, []);
  return (
    <section ref={ref} className="act h-[330svh]" aria-labelledby="ins">
      <div className="pin wrap flex flex-col">
        <h2 id="ins" className="d pt-[calc(76px+var(--sat))] text-[clamp(54px,min(11vw,18.5svh),220px)] max-md:text-[min(15.5vw,9svh)]">
          <span ref={lines} className="block">{[t.instant.a, t.instant.b, t.instant.c, t.instant.d].map((l, i) => <span key={i} className="block origin-bottom will-change-transform">{l} </span>)}</span>
        </h2>
        <div className="absolute inset-x-[var(--gut)] bottom-[calc(150px+var(--sab))] md:bottom-[92px] top-[calc(96px+min(66vw,38svh)+var(--sat))] md:top-[17svh] touch-pan-y" data-cursor={t.product.drag.split(" ")[0]} dir="ltr"
          onPointerDown={(e) => { st.current.drag = true; e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={(e) => (st.current.drag || e.pointerType === "mouse") && drag(e)} onPointerUp={() => (st.current.drag = false)} onPointerCancel={() => (st.current.drag = false)}>
          <div ref={plate} className="absolute inset-0 pointer-events-none">
            {Array.from({ length: N }, (_, i) => <img key={i} src={shot("interval-flare", "side")} alt="" width={1200} height={900} draggable={false} className="absolute bottom-0 left-1/2 w-[clamp(150px,23vw,430px)] h-auto -ml-[calc(clamp(150px,23vw,430px)/2)] origin-[34%_78%] will-change-transform opacity-0" />)}
          </div>
        </div>
        <div className="absolute inset-x-[var(--gut)] bottom-[calc(78px+var(--sab))] md:bottom-8 flex max-md:flex-col justify-between gap-x-8 gap-y-1 border-t-[3px] border-ink pt-3">
          <p ref={cap} className="d d-s">{t.instant.phases[0]}</p>
          <p className="max-w-[52ch]">{t.instant.note}</p>
        </div>
      </div>
    </section>
  );
}
