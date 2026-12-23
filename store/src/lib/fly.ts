import { gsap } from "gsap";
import { live, pose, reduced, setPose, useStage } from "./stage";
import { thud, tick } from "./sound";
import { useUI } from "./store";

const target = () => {
  const el = Array.from(document.querySelectorAll<HTMLElement>("[data-bag]")).find((e) => e.offsetParent !== null || e.getClientRects().length);
  const b = el?.getBoundingClientRect();
  return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : { x: innerWidth - 40, y: 40 };
};
const land = () => { useUI.getState().hit(); thud(0.6); };

/** A photographed shoe tumbles along an arc into the bag. */
export function flyImage(from: HTMLElement | null, src: string, then?: () => void) {
  if (!from || reduced()) { land(); then?.(); return; }
  tick();
  const a = from.getBoundingClientRect(), b = target(), im = new Image();
  im.src = src; im.alt = "";
  im.style.cssText = `position:fixed;z-index:95;left:${a.x}px;top:${a.y}px;width:${a.width}px;height:${a.height}px;object-fit:contain;pointer-events:none`;
  document.body.append(im);
  const dx = b.x - a.x - a.width / 2, dy = b.y - a.y - a.height / 2, up = Math.min(-90, dy - 60);
  gsap.timeline({ onComplete: () => { im.remove(); land(); then?.(); } })
    .to(im, { x: dx, duration: 0.95, ease: "power1.in" }, 0)
    .to(im, { y: up, duration: 0.42, ease: "power2.out" }, 0).to(im, { y: dy, duration: 0.53, ease: "power2.in" }, 0.42)
    .to(im, { scale: 1.12, rotation: -14, duration: 0.3, ease: "power2.out" }, 0).to(im, { scale: 0.04, rotation: 200, duration: 0.65, ease: "power2.in" }, 0.3);
}

/** On a product page the live 3D shoe itself makes the trip, then a fresh one drops in. */
export function flyLive(img: HTMLElement | null, src: string, then?: () => void) {
  if (reduced() || !useStage.getState().webgl || pose.alpha < 0.5) return flyImage(img, src, then);
  tick();
  const b = target(), home = { ...pose }, k = live.k;
  live.k = 22; live.drag.vy = 0;
  gsap.timeline({ onComplete: () => { live.k = k; } })
    .to(pose, { s: home.s * 1.1, y: home.y + 0.06, roll: 0.25, duration: 0.28, ease: "power2.out", overwrite: true })
    .to(pose, { x: b.x / innerWidth - 0.5, duration: 0.62, ease: "power1.in" }, 0.26)
    .to(pose, { y: 0.5 - b.y / innerHeight, duration: 0.62, ease: "back.in(1.4)" }, 0.26)
    .to(pose, { s: 0.012, yaw: home.yaw + Math.PI * 3, roll: 1.2, duration: 0.62, ease: "power2.in" }, 0.26)
    .call(() => { land(); then?.(); }, [], 0.98)
    .set(pose, { alpha: 0 }, 1.0)
    .call(() => { setPose({ ...home, y: home.y + 0.9, alpha: 1 }); live.snap = true; live.k = 7; }, [], 1.35)
    .call(() => setPose(home), [], 1.42)
    .to({}, { duration: 0.8 });
}
