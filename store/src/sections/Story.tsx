"use client";
import { useEffect, useRef } from "react";
import { bySlug } from "@/lib/products";
import { clamp, keyPose, live, portrait, reduced, setPose, useStage } from "@/lib/stage";
import { gsap, useCross, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { TLink } from "@/components/TLink";
import { SplitImage } from "./StoryTeaser";

/** Large text that is walked through: each word stands up as the reader reaches it. */
function Walk({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (reduced()) return;
    const w = Array.from(ref.current!.children) as HTMLElement[];
    const f = () => { if (!ref.current) return; const b = ref.current.getBoundingClientRect(); if (b.top > innerHeight || b.bottom < 0) return; const p = clamp((innerHeight * 0.86 - b.top) / (b.height + innerHeight * 0.32)); w.forEach((x, i) => { const k = clamp(p * (w.length + 7) - i, 0, 7) / 7; x.style.opacity = String(0.22 + k * 0.78); x.style.transform = `scaleY(${0.72 + k * 0.28})`; }); };
    gsap.ticker.add(f); return () => gsap.ticker.remove(f);
  }, [text]);
  return <p ref={ref} className={`d d-m max-w-[19em] !leading-[1.02] ${className ?? ""}`}>{text.split(" ").map((x, i) => <span key={i} className="inline-block origin-bottom me-[.24em]">{x}</span>)}</p>;
}
function Drift({ src, w, h, cap, className, by = 9, edge }: { src: string; w: number; h: number; cap: string; className?: string; by?: number; edge?: boolean }) {
  const ref = useRef<HTMLElement>(null), im = useRef<HTMLImageElement>(null);
  useCross(ref, (p) => { if (im.current && !reduced()) im.current.style.transform = `scale(1.14) translateY(${(p - 0.5) * -by}%)`; });
  return <figure ref={ref} className={className}><div className="overflow-clip" style={{ aspectRatio: `${w}/${h}` }}><img ref={im} src={src} alt={cap} width={w} height={h} loading="lazy" className="w-full h-full object-cover" /></div><figcaption className={`mt-3 px-[var(--gut)] ${edge ? "" : "md:px-0"}`}>{cap}</figcaption></figure>;
}
export function Story() {
  const t = useT(), lang = useLang(), a = useRef<HTMLElement>(null), b = useRef<HTMLElement>(null), c = useRef<HTMLElement>(null), d = useRef<HTMLElement>(null);
  useSection(a, (_, raw) => {
    const m = portrait(); live.oy = (raw * 0.5) / innerHeight;
    setPose({ x: m ? 0 : lang === "he" ? -0.17 : 0.17, y: m ? -0.18 : -0.05, s: m ? 0.94 : 0.56, yaw: 0.42 + raw / 1100, pitch: -0.32, roll: 0.2, explode: 0, alpha: 1, shadow: 0, lift: 1, tilt: 1 });
  }, () => { setWorld("#22402f"); useStage.getState().show("interval", bySlug("interval-salt")!.palette, "interval-salt"); live.k = 5; });
  useSection(b, () => {}, () => { setPose({ alpha: 0 }); setWorld("#e9d3a4"); });
  useSection(c, () => {}, () => { setPose({ alpha: 0 }); setWorld("#22402f"); });
  useSection(d, (p) => {
    const m = portrait();
    setPose({ ...keyPose(p, [[0, { yaw: Math.PI / 2, pitch: -0.6, s: m ? 0.8 : 0.4 }], [0.45, { yaw: Math.PI / 2, pitch: -Math.PI / 2, s: Math.min(m ? 1.4 : 0.6, (innerHeight / innerWidth) * 0.72) }], [1, { yaw: Math.PI / 2, pitch: -Math.PI / 2, s: Math.min(m ? 1.4 : 0.6, (innerHeight / innerWidth) * 0.8) }]]), x: m ? 0 : lang === "he" ? -0.24 : 0.24, y: 0, roll: 0, explode: 0, alpha: 1, shadow: 0, tilt: 0.35 });
  }, () => { setWorld("#e3b2bf"); useStage.getState().show("interval", bySlug("interval-flare")!.palette, "interval-flare"); live.k = 5; });
  return (
    <>
      <section ref={a} className="act h-[100svh] wrap"><h1 className="d d-xl max-w-[6.6em] pt-[calc(96px+var(--sat))] relative z-0">{t.story.title}</h1></section>
      <section ref={c} className="act front py-[10svh]"><div className="wrap"><Walk text={t.story.p[0]} /></div>
        <div className="grid md:grid-cols-12 gap-x-6 mt-[14svh] items-end"><Drift src="/shots/ed-tar.webp" w={1000} h={1250} edge cap="Interval, Tar" className="md:col-span-5" /><div className="wrap md:col-span-6 md:col-start-7 max-md:mt-10"><Walk text={t.story.p[1]} /></div></div></section>
      <section ref={b} className="act front py-[12svh]">
        <div className="grid md:grid-cols-12 gap-x-6 gap-y-10 items-center"><div className="wrap md:col-span-5"><Walk text={t.story.p[2]} className="!text-[clamp(32px,3.7vw,72px)]" /></div><figure className="md:col-span-7"><SplitImage src="/shots/ed-gap.webp" alt={t.story.capGap} w={1500} h={1100} /><figcaption className="mt-3 wrap">{t.story.capGap}</figcaption></figure></div>
        <Drift src="/shots/ed-sand.webp" w={1600} h={1200} cap={t.story.capPrint} className="mt-[14svh] md:w-[78vw] md:ms-auto" />
        <div className="grid md:grid-cols-12 gap-x-6 gap-y-[10svh] mt-[14svh] items-end"><Drift src="/shots/ed-lace.webp" w={1100} h={1400} edge cap={t.story.capLace} className="md:col-span-7" /><Drift src="/shots/ed-pair.webp" w={1200} h={900} cap={t.story.capPair} by={5} className="md:col-span-5 md:mb-[-9svh]" /></div>
      </section>
      <section ref={d} className="act h-[230svh]"><div className="pin fore !mt-0 wrap flex items-center max-md:items-end max-md:pb-[100px]"><div className="md:w-[50%]"><p className="d d-m !leading-[1.02]">{t.story.p[3]}</p><TLink href={`/${lang}/shop/`} className="btn mt-8">{t.hero.shop}</TLink></div></div></section>
    </>
  );
}
