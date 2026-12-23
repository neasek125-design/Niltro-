/** A "world" is the full-bleed colour the featured shoe lives in. Ink is derived from it. */
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
export const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const inkFor = (w: string) => {
  const dark = mix(w, "#08070a", 0.9), light = mix(w, "#ffffff", 0.94);
  return contrast(w, dark) >= contrast(w, light) ? dark : light;
};
/** colour of the giant words: airy white wherever the world is deep enough to carry it */
export const bigFor = (w: string) => (lum(w) < 0.56 ? mix(w, "#ffffff", 0.9) : inkFor(w));
export const HOUSE = "#dfe3e2"; // neutral chalk-grey world for pages without a featured shoe

export const world = { hex: HOUSE, ink: inkFor(HOUSE) };
const subs = new Set<(h: string) => void>();
export const onWorld = (f: (h: string) => void) => { subs.add(f); return () => void subs.delete(f); };

export function setWorld(h: string) {
  if (world.hex === h && document.documentElement.style.getPropertyValue("--world")) return;
  world.hex = h; world.ink = inkFor(h);
  const s = document.documentElement.style;
  s.setProperty("--world", h);
  s.setProperty("--ink", world.ink);
  s.setProperty("--big", bigFor(h));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", h);
  subs.forEach((f) => f(h));
}
