/** Small synthesised sounds, off until the visitor turns them on. No files, no autoplay. */
import { useUI } from "./store";
let ctx: AudioContext | null = null, wind: { g: GainNode; f: BiquadFilterNode } | null = null;
const ac = () => (ctx ??= new AudioContext());
const on = () => useUI.getState().sound;
const noise = (c: AudioContext) => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s; };
export function thud(v = 1) {
  if (!on()) return; const c = ac(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
  g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.3);
}
export function tick() {
  if (!on()) return; const c = ac(), t = c.currentTime, s = noise(c), f = c.createBiquadFilter(), g = c.createGain();
  f.type = "bandpass"; f.frequency.value = 2600; f.Q.value = 3; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + 0.05);
}
export function air(h: number) {
  if (!on() && !wind) return;
  if (!wind) { const c = ac(), s = noise(c), f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; g.gain.value = 0; s.connect(f).connect(g).connect(c.destination); s.start(); wind = { g, f }; }
  const t = ctx!.currentTime; wind.g.gain.setTargetAtTime(on() ? h * 0.09 : 0, t, 0.08); wind.f.frequency.setTargetAtTime(200 + h * 900, t, 0.08);
}
