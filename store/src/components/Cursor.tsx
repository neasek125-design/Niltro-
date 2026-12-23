"use client";
import { useEffect, useRef, useState, useLayoutEffect } from "react";
import { gsap } from "@/lib/useSection";
import { Print } from "./Print";

/**
 * The pointer is a footprint: it turns to face the way you walk, and swaps for a word
 * over things that can be dragged or held (data-cursor="...").
 */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null), word = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches); }, []);
  useLayoutEffect(() => { // layout effect: its cleanup runs before another frame can touch removed nodes
    if (!on) return;
    document.documentElement.classList.add("has-cursor");
    const c = { x: -99, y: -99 }, t = { x: -99, y: -99 }; let ang = 0, big = 1, bigT = 1;
    const mv = (e: PointerEvent) => {
      t.x = e.clientX; t.y = e.clientY;
      const el = e.target as Element, w = el.closest?.("[data-cursor]")?.getAttribute("data-cursor") ?? "";
      if (word.current!.textContent !== w) word.current!.textContent = w;
      word.current!.style.transform = w ? "scale(1)" : "scale(0)";
      foot.current!.style.opacity = w || el.closest?.("input:not([type=range]),select") ? "0" : "1";
      bigT = el.closest?.("a,button,[role=radio],label") ? 1.75 : 1;
    };
    const f = () => {
      const dx = t.x - c.x, dy = t.y - c.y;
      c.x += dx * 0.42; c.y += dy * 0.42; big += (bigT - big) * 0.2;
      if (dx * dx + dy * dy > 9) { let d = Math.atan2(dy, dx) + Math.PI / 2 - ang; d = Math.atan2(Math.sin(d), Math.cos(d)); ang += d * 0.16; }
      ref.current!.style.transform = `translate3d(${c.x}px,${c.y}px,0)`;
      foot.current!.style.transform = `translate(-50%,-50%) rotate(${ang}rad) scale(${big})`;
    };
    const dn = () => gsap.fromTo(foot.current!.firstChild, { scale: 0.7 }, { scale: 1, duration: 0.6, ease: "elastic.out(1,.4)" });
    addEventListener("pointermove", mv, { passive: true }); addEventListener("pointerdown", dn); gsap.ticker.add(f);
    return () => { document.documentElement.classList.remove("has-cursor"); removeEventListener("pointermove", mv); removeEventListener("pointerdown", dn); gsap.ticker.remove(f); };
  }, [on]);
  if (!on) return null;
  return (
    <div ref={ref} className="cursor" aria-hidden="true">
      <div ref={foot} className="absolute transition-opacity duration-200"><Print className="h-[34px] w-auto" width={9.5} /></div>
      <span ref={word} className="absolute whitespace-nowrap px-3 py-1.5 text-[15px] font-semibold transition-transform duration-300 [translate:-50%_-50%]" style={{ background: "var(--ink)", color: "var(--world)", transform: "scale(0)" }} />
    </div>
  );
}
