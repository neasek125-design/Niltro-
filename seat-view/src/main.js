import { BRAND } from './brand.js';
import { CABINS, seats, byId, facts } from './layout.js';
import { loadIndex, viewFor, wingFor } from './views.js';
import { Pano } from './pano.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ease = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt)), rad = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
$('note').textContent = BRAND.note;
if (BRAND.logo) { const i = new Image(); i.src = BRAND.logo; i.alt = BRAND.name; $('home').append(i); } else $('home').textContent = BRAND.name;

// Linear multipliers for the light layers: sky through the window, cabin LEDs, lamps and screens, view outside.
const MOODS = {
  day: { cw: [2.6, 2.6, 2.6], cl: [.8, .78, .75], cs: [1, 1, 1], ce: [1, 1, 1], expo: 1.75, night: 0, mixE: 0 },
  sunset: { cw: [3.4, 1.75, .85], cl: [.3, .235, .17], cs: [.9, .85, .8], ce: [1, 1, 1], expo: 2, night: 0, mixE: 1 },
  night: { cw: [.012, .017, .035], cl: [.03, .045, .125], cs: [1, .9, .78], ce: [.006, .009, .02], expo: 2.3, night: 1, mixE: 0 },
};
const S = { view: 'load', mood: 'day', seat: null, bed: false, lamp: true };
const setView = v => { S.view = v; document.body.dataset.view = v; $('tag').hidden = true; $('ring').hidden = true; };
const press = (id, on) => $(id).setAttribute('aria-pressed', on);

let pano, have, wings = [], skyT = {}, wingT = {};
const seen = { a: null, b: null, fade: 0, flipA: 0, flipB: 0, wing: null };
const cam = { yaw: 0, pit: 0, fov: 70, ty: 0, tp: 0, tf: 70 }, mix = JSON.parse(JSON.stringify(MOODS.day)); mix.dimW = 0;

// ---- cabin map: one orthographic render, 1 px = 1 / mapInfo.ppm metres ----
const map = { z: 14, s: 60, tz: 14, ts: 60 }, img = $('cabin'); let info, tall, W, H, dive = null;
const fit = c => { const [a, b] = CABINS[c].z, room = tall ? H - 300 : H - 228; return tall ? clamp(room / (b - a + 1), W / 6.6, W / 5.4) : clamp((W - 60) / (b - a + 1), room / 9, room / 6.2); };
const centre = () => (tall ? [W / 2, 116 + (H - 300) / 2] : [W / 2, 104 + (H - 228) / 2]);
const sea = $('sea'), roof = $('plane'); let land = null;
function lay(el, ppm, z0, h, rot, extra = '') { // image x runs along the cabin, image y from K (top) to A (bottom)
  const [cx, cy] = centre(); el.style.transform = `${extra}translate(${cx}px,${cy}px) rotate(${rot}deg) scale(${map.s / ppm}) translate(${-(map.z - z0) * ppm}px,${-h / 2}px)`;
}
function paintMap(rot = 0, extra = '') {
  rot += tall ? 90 : 0; lay(img, info.ppm, info.z0, info.h, rot, extra); lay(roof, info.top.ppm, info.top.z0, info.top.h, rot, extra);
  const k = Math.max(W / 1920, H / 1280) * 1.62 * Math.pow(map.s / 5, .24), d = calm ? 0 : Math.sin(T * .02) * 90; // far below, so it grows and drifts slowly
  sea.style.transform = `${extra}translate(${W / 2}px,${H / 2}px) rotate(${rot * .5}deg) scale(${k}) translate(${-960 + d}px,-640px)`;
}
const toScreen = (x, z) => { const [cx, cy] = centre(); return tall ? [cx + x * map.s, cy + (z - map.z) * map.s] : [cx + (z - map.z) * map.s, cy - x * map.s]; };
function seatAt(px, py) {
  const [cx, cy] = centre(), x = tall ? (px - cx) / map.s : -(py - cy) / map.s, z = map.z + (tall ? py - cy : px - cx) / map.s;
  return seats.find(s => { const w = s.cls === 'eco' ? .25 : s.cls === 'prem' ? .29 : .33; return Math.abs(x - s.x) < w && z > s.z - (s.cls === 'biz' ? .5 : .4) && z < s.z + (s.cls === 'biz' ? .55 : .39); });
}
let hot = null;
function hover(s) {
  if (s !== hot) { hot = s; $('ring').hidden = $('tag').hidden = !s; document.body.classList.toggle('over', !!s); if (s) $('tag').innerHTML = `<b dir="ltr">${s.id}</b>${CABINS[s.cls].name}, ${facts(s).place}`; }
  if (!s) return;
  const w = (s.cls === 'eco' ? .5 : s.cls === 'prem' ? .56 : .64) * map.s, l = (s.cls === 'biz' ? 1.02 : .74) * map.s, [x, y] = toScreen(s.x, s.z + .02), [rw, rh] = tall ? [w, l] : [l, w];
  Object.assign($('ring').style, { width: rw + 'px', height: rh + 'px', transform: `translate(${x - rw / 2}px,${y - rh / 2}px)` });
  $('tag').style.transform = `translate(${clamp(x - $('tag').offsetWidth / 2, 8, W - $('tag').offsetWidth - 8)}px,${Math.max(70, y - rh / 2 - 50)}px)`;
}
const tabs = c => { for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.cls === c); };
function toMap(cls) {
  const s = S.seat, c = cls || s?.cls || 'biz', [a, b] = CABINS[c].z; map.tz = s && !cls ? s.z : (a + b) / 2; map.ts = fit(c);
  if (S.view !== 'map') { map.z = map.tz; map.s = S.view === 'seat' ? map.ts * 3 : map.ts * .55; setView('map'); }
  tabs(c);
}

// ---- sitting down ----
let token = 0;
async function sit(s, bed = false) {
  const v = viewFor(s, have, bed); if (!v) return;
  const from = S.view, me = ++token, same = from === 'seat';
  hover(null); S.seat = s; S.bed = bed; card(s, v);
  if (!same) { dive = { t: 0, s0: map.s, z0: map.z, z: s.z, x: s.x }; setView('dive'); }
  document.body.classList.add('busy');
  const wz = wings.length && s.wall ? wingFor(s, wings) : null, slow = setTimeout(() => $('wait').hidden = false, 900);
  try {
    const [layers, wing] = await Promise.all([pano.view(v.id), wz ? (wingT[wz] ||= pano.image(`pano/wing_${wz}.webp`)) : null, same || calm ? 0 : new Promise(r => setTimeout(r, 1150))]);
    if (me !== token) return;
    const f = v.flip ? 1 : 0;
    if (same && seen.a) { if (seen.fade > .5) { seen.a = seen.b; seen.flipA = seen.flipB; } seen.b = layers; seen.flipB = f; seen.fade = calm ? 1 : .001; }
    else { seen.a = layers; seen.flipA = f; seen.b = null; seen.fade = 0; }
    seen.wing = wing; seen.wingNext = wing;
    const side = (s.cls === 'biz' ? .72 : .5) + (tall ? .2 : 0), yaw = s.window && !bed ? (s.x < 0 ? side : -side) : 0; cam.ty = yaw; cam.tp = bed ? -.05 : -.14; cam.tf = baseFov();
    if (!same) { cam.yaw = 0; cam.pit = calm ? cam.tp : -.95; cam.fov = calm ? cam.tf : 96; }
    dive = null; setView('seat');
    for (const d of ['f', 'b', 'l', 'r']) { const n = next(s, d), q = n && viewFor(n, have); if (q && d !== 'b') pano.view(q.id).catch(() => {}); if (d === 'l') break; }
  } catch (e) { if (me === token) { dive = null; $('msg').className = 'bad'; $('msg').textContent = 'This seat did not load. Check your connection and pick it again.'; if (!same) setView('map'); } }
  finally { clearTimeout(slow); if (me === token) { $('wait').hidden = true; document.body.classList.remove('busy'); } }
}
const baseFov = () => (tall ? 82 : 68);

// ---- interface ----
$('tabs').innerHTML = Object.entries(CABINS).map(([k, c]) => `<button type="button" data-cls="${k}"><b>${c.name}</b><span>${c.count} seats, <bdi dir="ltr">${c.plan}</bdi></span></button>`).join('');
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) toMap(b.dataset.cls); };
const kept = [];
function card(s, v) {
  document.body.classList.toggle('flip', s.x > .1);
  const c = CABINS[s.cls], f = facts(s); $('sid').textContent = s.id; $('scls').textContent = c.name; $('splace').textContent = f.place;
  const len = i => `${i} in (${Math.round(i * 2.54)} cm)`, rows = [['Layout', c.plan], s.cls === 'biz' ? ['Bed length', len(78)] : ['Seat pitch', f.legroom ? 'Extra' : len(s.cls === 'prem' ? 38 : 31)], ['Seat width', len(c.width)], ['Way to the aisle', f.toAisle ? (f.toAisle === 1 ? 'Past one neighbor' : 'Past two neighbors') : 'Direct'], ['Nearest lavatory', `About ${Math.max(1, Math.round(f.lav))} m`]];
  $('spec').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('notes').innerHTML = f.notes.slice(0, 2).map(n => `<li>${n}</li>`).join('');
  $('same').hidden = v.exact; $('same').textContent = v.exact ? '' : v.id.replace('_bed', '').replace(/\d+/, '') === s.letter ? `Shown from ${v.id.replace('_bed', '')}, a matching seat in the same column.` : `Shown as a mirror image of ${v.id.replace('_bed', '')}, the matching seat on the other side.`;
  $('bed').hidden = s.cls !== 'biz' || !viewFor(s, have, true); press('bed', S.bed); $('bed').textContent = S.bed ? 'Back to seat' : 'Open the bed';
  for (const b of $('pad').children) b.disabled = !next(s, b.dataset.go);
  keptUi();
}
function next(s, d) {
  const row = seats.filter(o => o.row === s.row).sort((a, b) => a.x - b.x), i = row.indexOf(s); if (d === 'l' || d === 'r') return row[i + (d === 'l' ? -1 : 1)];
  const c = seats.filter(o => (d === 'f' ? o.row < s.row : o.row > s.row)); if (!c.length) return;
  const r = d === 'f' ? Math.max(...c.map(o => o.row)) : Math.min(...c.map(o => o.row)); return c.filter(o => o.row === r).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
}
function keptUi() { $('kept').innerHTML = kept.map(id => `<button type="button" data-id="${id}" dir="ltr" aria-current="${id === S.seat?.id}">${id}</button>`).join(''); $('keep').textContent = kept.includes(S.seat?.id) ? 'Remove from saved' : 'Save to compare'; }
$('keep').onclick = () => { const id = S.seat.id, i = kept.indexOf(id); i < 0 ? kept.push(id) : kept.splice(i, 1); if (kept.length > 4) kept.shift(); keptUi(); };
$('kept').onclick = e => { const id = e.target.dataset.id; if (id) sit(byId[id]); };
$('pad').onclick = e => { const b = e.target.closest('button'), n = b && next(S.seat, b.dataset.go); if (n) sit(n); };
$('open').onclick = () => {
  if (calm) return toMap('biz'); const [a, b] = CABINS.biz.z; tabs('biz');
  land = { t: 0, s0: Math.min(W, H) / 190, s1: fit('biz'), z0: 33, z1: (a + b) / 2 }; setView('land');
}; $('back').onclick = () => toMap(); $('home').onclick = () => { if (S.view !== 'load') { token++; S.seat = null; setView('hero'); } };
$('bed').onclick = () => sit(S.seat, !S.bed);
$('lamp').onclick = () => { S.lamp = !S.lamp; press('lamp', S.lamp); };
const mood = m => { S.mood = m; for (const b of document.querySelectorAll('[data-mood]')) b.setAttribute('aria-pressed', b.dataset.mood === m); };
document.querySelector('.seg').onclick = e => { if (e.target.dataset.mood) mood(e.target.dataset.mood); };
$('find').onsubmit = e => { e.preventDefault(); const s = byId[$('code').value.trim().toUpperCase()], m = $('msg'); m.className = s ? '' : 'bad'; m.textContent = s ? 'Pick a seat on the plane. Drag to move along the cabin, scroll to zoom.' : 'There is no such seat. Rows are 1–8, 10–14, 21–30 and 35–50, for example 24K.'; if (s) { $('code').blur(); map.z = map.tz = s.z; sit(s); } };
let au; $('sound').onclick = () => {
  const on = $('sound').getAttribute('aria-pressed') !== 'true'; press('sound', on);
  if (!au) { const A = new (window.AudioContext || window.webkitAudioContext)(), b = A.createBuffer(2, A.sampleRate * 6, A.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3; } for (let i = 0; i < 4000; i++) d[i] = lerp(d[d.length - 4000 + i], d[i], i / 4000); } const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 620; g.gain.value = 0; s.connect(f).connect(g).connect(A.destination); s.start(); au = { A, g }; }
  au.A.resume(); au.g.gain.setTargetAtTime(on ? .3 : 0, au.A.currentTime, .4);
};

// ---- pointer and keys ----
const stage = $('stage'), ptr = new Map(); let moved = 0, pinch = 0, glide = 0, glideAt = 0;
const zoom = k => { if (S.view === 'map') map.ts = clamp(map.ts / k, (tall ? W : H) / 12, (tall ? W : H) / 2.6); else if (S.view === 'seat') cam.tf = clamp(cam.tf * k, 30, baseFov() + 8); };
stage.onpointerdown = e => { stage.setPointerCapture(e.pointerId); ptr.set(e.pointerId, e); moved = pinch = glide = 0; if (S.view === 'land') land.t = 99; document.body.classList.add('drag'); };
stage.onpointermove = e => {
  const o = ptr.get(e.pointerId); if (!o) { if (S.view === 'map' && e.pointerType === 'mouse') hover(seatAt(e.clientX, e.clientY)); return; }
  const dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; ptr.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom(pinch / d); pinch = d; return; }
  if (S.view === 'map') { if (moved > 6) hover(null); map.tz = map.z = clamp(map.z - (tall ? dy : dx) / map.s, 7, 50); }
  else if (S.view === 'seat') { const k = cam.fov * rad / H * 2.6; cam.ty += dx * k; cam.tp += dy * k * .75; glide = lerp(glide, dx * k, .5); glideAt = performance.now(); }
};
stage.onpointerup = stage.onpointercancel = e => { ptr.delete(e.pointerId); if (!ptr.size) document.body.classList.remove('drag'); if (e.type === 'pointerup' && moved < 8 && S.view === 'map') { const s = seatAt(e.clientX, e.clientY); if (s) sit(s); } };
stage.onpointerleave = () => hover(null);
stage.addEventListener('wheel', e => { e.preventDefault(); if (S.view === 'map' && Math.abs(e.deltaX) > Math.abs(e.deltaY)) map.tz = clamp(map.tz + e.deltaX / map.s, 7, 50); else zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0012)); }, { passive: false });
addEventListener('keydown', e => {
  if (/INPUT|BUTTON/.test(e.target.tagName) && e.key !== 'Escape') return; const d = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
  if (S.view === 'seat') { if (d) { const n = next(S.seat, d); if (n) sit(n); e.preventDefault(); } if (e.key === 'Escape') toMap(); }
  else if (S.view === 'map' && d) { map.tz = clamp(map.tz + (d === 'f' || d === 'l' ? -2 : 2), 7, 50); e.preventDefault(); }
});

// ---- frame ----
const cv = $('gl'); let dpr = Math.min(devicePixelRatio, 2), last = performance.now(), T = 0, slowF = 16;
function resize() { W = innerWidth; H = innerHeight; tall = H > W; cv.width = W * dpr; cv.height = H * dpr; if (info) { map.ts = map.s = fit(S.seat?.cls || 'biz'); paintMap(); } cam.tf = baseFov(); }
function frame(now) {
  const real = now - last, dt = Math.min(.05, real / 1000); last = now; T += dt;
  if (S.view === 'map') { const c = map.z < 19.4 ? 'biz' : map.z < 25.9 ? 'prem' : 'eco'; if (Math.abs(map.z - map.tz) < .5) tabs(c); map.z = ease(map.z, map.tz, 6, dt); map.s = ease(map.s, map.ts, 6, dt); paintMap(); if (hot) hover(hot); }
  if (S.view === 'land') { // come down from high above and stop over the open cabin
    land.t += dt; const p = clamp(land.t / 4.2, 0, 1), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; map.s = land.s0 * Math.pow(land.s1 / land.s0, e); map.z = lerp(land.z0, land.z1, e); img.style.opacity = ss(.6, .84, p); paintMap(-34 * (1 - e));
    if (p >= 1) { img.style.opacity = ''; map.ts = map.s; map.tz = map.z; setView('map'); }
  }
  if (S.view === 'dive' && dive) { // push in on the chosen seat until the panorama takes over
    dive.t += dt; const k = ss(0, 1.25, dive.t), f = Math.pow(9, k * k), [cx, cy] = centre(); map.s = dive.s0 * f; map.z = lerp(dive.z0, dive.z, ss(0, .7, dive.t));
    const off = -dive.x * map.s * ss(0, .8, dive.t); paintMap(0, tall ? `translateX(${off}px) ` : `translateY(${-off}px) `); img.style.filter = `blur(${k * k * 7}px)`;
  } else if (img.style.filter) img.style.filter = '';
  if (S.view === 'seat' && seen.a) {
    if (seen.b && seen.fade < 1) { seen.fade = Math.min(1, seen.fade + dt / .75); if (seen.fade >= 1) { seen.a = seen.b; seen.flipA = seen.flipB; seen.b = null; seen.fade = 0; } }
    cam.fov = ease(cam.fov, cam.tf, 2.6, dt); const h = cam.fov / 2 * rad, w = Math.atan(Math.tan(h) * W / H);
    cam.ty = clamp(cam.ty, -(128 * rad - w), 128 * rad - w); cam.tp = clamp(cam.tp, -(73 * rad - h), 58 * rad - h);
    if (!ptr.size && Math.abs(glide) > 1e-4 && !calm) { if (last - glideAt < 1500) cam.ty += glide * dt * 26; glide *= Math.exp(-dt * 5); }
    const r = cam.fov - cam.tf > 6 ? 2.4 : 18; cam.yaw = ease(cam.yaw, cam.ty, r, dt); cam.pit = ease(cam.pit, cam.tp, r, dt);
    const m = MOODS[S.mood], q = dt * 2.2; for (const k of ['cw', 'cl', 'cs', 'ce']) for (let i = 0; i < 3; i++) mix[k][i] = ease(mix[k][i], m[k][i] * (k === 'cs' && !S.lamp ? .12 : 1), 2.4, dt);
    for (const k of ['expo', 'night']) mix[k] = ease(mix[k], m[k], 2.4, dt); mix.mixE = ease(mix.mixE, skyT.sunset ? m.mixE : 0, 2.4, dt);
    const sway = calm ? 0 : 1;
    pano.draw({ ...mix, a: seen.a, b: seen.b, fade: ss(0, 1, seen.fade), flip0: seen.flipA, flip1: seen.flipB, ext: skyT.day, ext2: skyT.sunset, wing: seen.wing, T: calm ? 0 : T, yaw: cam.yaw + sway * Math.sin(T * .7) * .0012, pit: cam.pit + sway * (Math.sin(T * 1.7) * .0011 + Math.sin(T * 4.1) * .0004), fov: cam.fov });
    slowF = slowF * .96 + real * .04; if (slowF > 34 && dpr > .75 && real < 400) { dpr *= .8; slowF = 16; cv.width = W * dpr; cv.height = H * dpr; }
  }
  requestAnimationFrame(frame);
}
(async () => {
  try {
    pano = new Pano(cv); if (pano.max < 4096) throw new Error('small');
    const meta = await (await fetch('pano/meta.json')).json(); have = await loadIndex(); info = meta.map; wings = meta.wings;
    const loads = [img.decode(), roof.decode(), sea.decode(), $('heroimg').decode(), pano.image('pano/sky_day.jpg').then(t => skyT.day = t)]; let n = 0; loads.forEach(p => p.then(() => { $('bar').style.width = ++n / loads.length * 100 + '%'; })); await Promise.all(loads);
    if (meta.sunset) pano.image('pano/sky_sunset.jpg').then(t => skyT.sunset = t);
    info.h = img.naturalHeight; info.top.h = roof.naturalHeight; resize(); addEventListener('resize', resize); mood('day'); setView('hero'); requestAnimationFrame(frame);
    pano.view('4A').catch(() => {});
  } catch (e) { console.error(e); $('loadT').textContent = 'The seat views did not load. Refresh the page or try another browser.'; }
})();
