"use client";
import { useRef } from "react";
import { ease, seg, setPose } from "@/lib/stage";
import { useCross, useSection } from "@/lib/useSection";
import { setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { TLink } from "@/components/TLink";

/** Picture that opens along the sole's split: two halves part around a line of air, then the gap closes. */
export function SplitImage({ src, alt, className, w, h }: { src: string; alt: string; className?: string; w: number; h: number }) {
  const ref = useRef<HTMLDivElement>(null), a = useRef<HTMLDivElement>(null), b = useRef<HTMLDivElement>(null);
  useCross(ref, (p) => {
    const k = ease(seg(p, 0.08, 0.46)), g = (1 - k) * 13, z = 1.16 - k * 0.1;
    if (!a.current || !b.current) return;
    a.current.style.transform = `translateY(${-g}%) rotate(${-g * 0.22}deg)`; b.current.style.transform = `translateY(${g}%) rotate(${g * 0.12}deg)`;
    for (const x of [a.current, b.current]) (x.firstChild as HTMLElement).style.transform = `scale(${z}) translateY(${(p - 0.5) * -5}%)`;
  });
  const half = (r: React.RefObject<HTMLDivElement | null>, c: string) => <div ref={r} className="absolute inset-0 will-change-transform" style={{ clipPath: c }}><img src={src} alt="" width={w} height={h} loading="lazy" className="w-full h-full object-cover" /></div>;
  return <div ref={ref} role="img" aria-label={alt} className={`relative ${className ?? ""}`} style={{ aspectRatio: `${w}/${h}` }}>{half(a, "polygon(0 0,100% 0,100% 58%,0 66%)")}{half(b, "polygon(0 65.9%,100% 57.9%,100% 100%,0 100%)")}</div>;
}

export function StoryTeaser() {
  const t = useT(), lang = useLang(), ref = useRef<HTMLElement>(null);
  useSection(ref, () => {}, () => { setPose({ alpha: 0 }); setWorld("#22402f"); });
  return (
    <section ref={ref} className="act py-[16svh] overflow-clip" aria-labelledby="st">
      <div className="wrap grid md:grid-cols-12 gap-x-6 gap-y-10 items-end">
        <SplitImage src="/shots/ed-gap.webp" alt={t.story.capGap} w={1500} h={1100} className="md:col-span-8 max-md:-mx-[var(--gut)] md:-ms-[var(--gut)]" />
        <div className="md:col-span-4 grid gap-6 justify-items-start">
          <h2 id="st" className="d d-l">{t.story.teaser}</h2>
          <p className="lead">{t.story.p[2]}</p>
          <TLink href={`/${lang}/story/`} className="btn">{t.story.read}</TLink>
        </div>
      </div>
    </section>
  );
}
