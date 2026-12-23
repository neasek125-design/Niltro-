"use client";
import { useEffect, useRef } from "react";
import { spin } from "@/lib/products";
import { live, pose, useStage } from "@/lib/stage";
import { gsap } from "@/lib/useSection";

/** No WebGL: the same pose drives a photographed turntable (16 angles) instead of a mesh. */
export function StageFallback() {
  const ref = useRef<HTMLDivElement>(null), slug = useStage((s) => s.slug);
  useEffect(() => {
    const c = { x: 0, y: 0, s: 0.3, a: 0, yaw: 0.6 };
    const f = () => {
      const el = ref.current; if (!el) return;
      const k = 0.12, D = live.drag, H = live.hold;
      if (!D.active) { D.yaw += D.vy / 60; D.vy *= 0.95; }
      if (H.on) { H.t += 1 / 60; H.h += (1 - H.h) * 0.05; } else H.h *= 0.86;
      c.x += (pose.x - c.x) * k; c.y += (pose.y - c.y) * k; c.s += (pose.s - c.s) * k; c.a += (pose.alpha - c.a) * k; c.yaw += (pose.yaw - c.yaw) * k;
      const t = (((c.yaw + D.yaw - 0.594) / (Math.PI * 2)) * 16 % 16 + 16) % 16, i = Math.round(t) % 16, w = c.s * innerWidth * 1.26;
      el.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;aspect-ratio:4/3;margin:${-w * 0.375}px 0 0 ${-w / 2}px;background:url(${spin(slug)}) ${(i % 4) * 33.333}% ${Math.floor(i / 4) * 33.333}%/400% 400%;opacity:${c.a};transform:translate(${c.x * innerWidth}px,${-c.y * innerHeight - H.h * 60}px)`;
    };
    gsap.ticker.add(f);
    return () => gsap.ticker.remove(f);
  }, [slug]);
  return <div className="stage" aria-hidden="true"><div ref={ref} style={{ opacity: 0 }} /></div>;
}
