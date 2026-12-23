"use client";
import gsap from "gsap";
import { useEffect, useRef, type ReactNode } from "react";
/** Pulls its child towards the pointer, then lets go with a little overshoot. */
export function Magnetic({ children, pull = 0.32, className }: { children: ReactNode; pull?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const x = gsap.quickTo(el, "x", { duration: 0.35, ease: "power3" }), y = gsap.quickTo(el, "y", { duration: 0.35, ease: "power3" });
    const mv = (e: PointerEvent) => { const b = el.getBoundingClientRect(); x((e.clientX - b.x - b.width / 2) * pull); y((e.clientY - b.y - b.height / 2) * pull); };
    const out = () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, .4)", overwrite: true });
    el.addEventListener("pointermove", mv); el.addEventListener("pointerleave", out);
    return () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerleave", out); gsap.killTweensOf(el); };
  }, [pull]);
  return <span ref={ref} className={`inline-block ${className ?? ""}`}>{children}</span>;
}
