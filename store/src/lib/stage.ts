import { create } from "zustand";
import type { ShoeId, Palette } from "./products";

/**
 * One shoe lives in one canvas for the whole visit. Pages never mount their own
 * 3D scene: they write a target `pose`, and the stage springs towards it. That is
 * what makes the shoe fly from a chapter, or a page, to the next without a cut.
 */
export interface Pose {
  x: number; y: number; // centre, fraction of viewport from the middle (-.5 .. .5), y up
  s: number; // shoe length as a fraction of viewport width
  yaw: number; pitch: number; roll: number; // radians; yaw 0 = lateral side, toe to the left
  explode: number; // 0..1
  alpha: number; // 0..1 (scales out below 1)
  lift: number; // height above its shadow
  shadow: number; // shadow strength
  tilt: number; // how much it follows the pointer
}
export const REST: Pose = { x: 0, y: 0, s: 0.5, yaw: 0.6, pitch: 0.18, roll: 0, explode: 0, alpha: 0, lift: 0.35, shadow: 0.5, tilt: 1 };
export const pose: Pose = { ...REST };
export const setPose = (p: Partial<Pose>) => void Object.assign(pose, p);

/** Live values shared with DOM overlays. Plain objects: they change every frame. */
export const live = {
  pointer: { x: 0, y: 0 }, // -1..1
  drag: { yaw: 0, pitch: 0, vy: 0, vp: 0, active: false },
  hold: { on: false, h: 0, v: 0, impact: 0 }, // h: 0..1 height, impact: 1 -> 0 after landing
  anchors: {} as Record<string, { x: number; y: number }>,
  focus: null as string | null, // isolated part
  oy: 0, // scroll offset applied without easing, so the shoe can be glued to the page
  k: 5, // spring stiffness (higher = faster)
  snap: false, // jump to the pose on the next frame
  shot: null as null | (() => string | undefined), // renders a thumbnail of the live shoe
  spinning: 0,
};

interface StageState {
  shoe: ShoeId; palette: Palette | null; ready: boolean; progress: number; webgl: boolean | null; lite: boolean; intro: boolean; slug: string;
  show: (shoe: ShoeId, palette: Palette, slug: string) => void;
  set: (p: Partial<StageState>) => void;
}
export const useStage = create<StageState>((set) => ({
  shoe: "interval", palette: null, ready: false, progress: 0, webgl: null, lite: false, intro: false, slug: "interval-flare",
  show: (shoe, palette, slug) => set({ shoe, palette, slug }),
  set,
}));

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const ease = (t: number) => t * t * (3 - 2 * t);
export const mixPose = (a: Partial<Pose>, b: Partial<Pose>, t: number): Partial<Pose> => {
  const o: Partial<Pose> = {};
  for (const k of Object.keys({ ...a, ...b }) as (keyof Pose)[]) o[k] = lerp(a[k] ?? REST[k], b[k] ?? REST[k], t);
  return o;
};
/** interpolate a list of [progress, pose] stops */
export function keyPose(p: number, stops: [number, Partial<Pose>][]): Partial<Pose> {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (p <= stops[i][0]) return mixPose(stops[i - 1][1], stops[i][1], ease(seg(p, stops[i - 1][0], stops[i][0])));
  return stops[stops.length - 1][1];
}
export const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const portrait = () => typeof innerWidth !== "undefined" && innerWidth < 820;

/** true in the one-page preview (scripts/embed), where downloads, motion sensors and deep links are blocked by the host */
export const EMBED = process.env.NEXT_PUBLIC_EMBED === "1";
