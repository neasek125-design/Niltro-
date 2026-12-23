"use client";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { MotionConfig } from "motion/react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Component, useEffect, useRef, type ReactNode } from "react";
import { bySlug } from "@/lib/products";
import { live, portrait, pose, reduced, REST, setPose, useStage } from "@/lib/stage";
import { useShop, useUI } from "@/lib/store";
import { gsap, ScrollTrigger } from "@/lib/useSection";
import { reveal } from "@/lib/wipe";
import { HOUSE, setWorld } from "@/lib/world";
import type { Lang } from "@/lib/i18n";
import { LangProvider } from "./Ctx";
import { Cursor } from "./Cursor";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Loader } from "./Loader";
import { Panels } from "./Panels";
import { QuickLook } from "./QuickLook";
import { StageFallback } from "./StageFallback";

const Stage = dynamic(() => import("./Stage"), { ssr: false });
export const scroller: { lenis: Lenis | null } = { lenis: null };

/** if the 3D scene throws (lost context, blocked asset) the photographs take over */
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { useStage.getState().set({ webgl: false, ready: true }); }
  render() { return this.state.bad ? null : this.props.children; }
}

function hasWebGL() {
  try {
    if (new URLSearchParams(location.search).has("nogl")) return false;
    const g = document.createElement("canvas").getContext("webgl2");
    g?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!g;
  } catch { return false; }
}

export function Shell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const path = usePathname();
  const webgl = useStage((s) => s.webgl);
  const panel = useUI((s) => s.panel), quick = useUI((s) => s.quick);
  const first = useRef(true);

  useEffect(() => {
    void useShop.persist.rehydrate();
    const s = useStage.getState();
    if (!s.palette) { const p = bySlug("interval-flare")!; s.show(p.shoe, p.palette, p.slug); }
    const ok = hasWebGL();
    const nav = navigator as Navigator & { deviceMemory?: number };
    s.set({ webgl: ok, lite: matchMedia("(pointer: coarse)").matches || (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4, ...(ok ? {} : { ready: true }) });

    const calm = reduced();
    const lenis = new Lenis({ lerp: calm ? 1 : 0.095, wheelMultiplier: 0.95, smoothWheel: !calm, syncTouch: false, autoRaf: false, prevent: (n) => !!n.closest?.("[data-lenis-prevent]") });
    scroller.lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; live.pointer.x = (e.clientX / innerWidth) * 2 - 1; live.pointer.y = (e.clientY / innerHeight) * 2 - 1; };
    addEventListener("pointermove", move, { passive: true });
    let base: [number, number] | null = null;
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      base ??= [e.gamma, e.beta];
      base[0] += (e.gamma - base[0]) * 0.01; base[1] += (e.beta - base[1]) * 0.01; // slowly re-centre on how the phone is held
      live.pointer.x = Math.max(-1, Math.min(1, (e.gamma - base[0]) / 22)); live.pointer.y = Math.max(-1, Math.min(1, (e.beta - base[1]) / 26));
    };
    if (matchMedia("(pointer: coarse)").matches) addEventListener("deviceorientation", tilt, { passive: true });

    let h = 0, tm = 0;
    const ro = new ResizeObserver(() => { const n = document.body.scrollHeight; if (Math.abs(n - h) < 2) return; h = n; clearTimeout(tm); tm = window.setTimeout(() => ScrollTrigger.refresh(), 120); });
    ro.observe(document.body);
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => {
      gsap.ticker.remove(raf); lenis.destroy(); scroller.lenis = null; ro.disconnect(); clearTimeout(tm);
      removeEventListener("pointermove", move); removeEventListener("deviceorientation", tilt);
    };
  }, []);

  // every page starts from a neutral world and an empty stage unless its sections say otherwise
  useEffect(() => {
    live.focus = null; live.drag.vy = 0; live.drag.yaw = 0; live.hold.on = false; live.k = 5;
    if (!first.current) {
      if (!location.hash) scroller.lenis?.scrollTo(0, { immediate: true, force: true });
      ScrollTrigger.refresh();
      const t = setTimeout(() => void reveal(), 90);
      return () => clearTimeout(t);
    }
    first.current = false;
  }, [path]);

  useEffect(() => {
    const l = scroller.lenis; if (!l) return;
    if (panel || quick) l.stop(); else l.start();
  }, [panel, quick]);

  return (
    <LangProvider value={lang}>
      <MotionConfig reducedMotion="user">
        <Loader />
        <Header />
        {webgl && <div className="stage" aria-hidden="true"><Guard><Stage /></Guard></div>}
        {webgl === false && <StageFallback />}
        <main id="main" key={path}>{children}</main>
        <Footer />
        <Panels />
        <QuickLook />
        <Cursor />
      </MotionConfig>
    </LangProvider>
  );
}

/** For pages without a live shoe at the top: clears the stage and sets the house colour. */
export function CalmTop({ hex = HOUSE }: { hex?: string }) {
  useEffect(() => { setWorld(hex); setPose({ ...REST, alpha: 0, x: portrait() ? 0 : 0.3, y: 0.7, s: pose.s }); }, [hex]);
  return null;
}
