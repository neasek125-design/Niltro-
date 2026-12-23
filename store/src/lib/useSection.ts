"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, type RefObject } from "react";
import { clamp, live } from "./stage";

if (typeof window !== "undefined") { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }

/**
 * Reports a section's scroll. `active` is true for exactly one section at a time (the one
 * holding the middle of the screen), so sections can write to the shared pose without fighting.
 * pin: 0..1 through the sticky phase; raw: pixels past the top of the section.
 */
export function useSection(ref: RefObject<HTMLElement | null>, fn: (pin: number, raw: number) => void, onEnter?: () => void) {
  const f = useRef(fn), e = useRef(onEnter);
  f.current = fn; e.current = onEnter;
  useEffect(() => {
    const el = ref.current!;
    const upd = () => {
      const raw = -el.getBoundingClientRect().top, room = el.offsetHeight - innerHeight;
      live.oy = 0;
      f.current(room > 4 ? clamp(raw / room) : 0.5, raw);
    };
    const st = ScrollTrigger.create({
      trigger: el, start: "top 50%", end: "bottom 50%", onUpdate: upd, onRefresh: (s) => s.isActive && upd(),
      onToggle: (s) => { if (s.isActive) { e.current?.(); upd(); } },
    });
    if (st.isActive) { e.current?.(); upd(); }
    return () => st.kill();
  }, [ref]);
}
/** continuous 0..1 while any part of the element crosses the screen, for parallax */
export function useCross(ref: RefObject<HTMLElement | null>, fn: (p: number) => void) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => {
    const st = ScrollTrigger.create({ trigger: ref.current!, start: "top bottom", end: "bottom top", onUpdate: (s) => f.current(s.progress), onRefresh: (s) => f.current(s.progress) });
    return () => st.kill();
  }, [ref]);
}
export { gsap, ScrollTrigger };
