import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BRAND } from './brand.js';
import { CABINS, seats, byId, aisleX, facts } from './layout.js';
import { makeMaterials, buildCabin, buildMeal } from './cabin.js';
import { buildSky, MOODS } from './sky.js';
import { buildPlane } from './plane.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, lerp } = THREE.MathUtils, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = matchMedia('(pointer:coarse)').matches;
const query = new URLSearchParams(location.search), low = phone || query.has('low');

$('note').textContent = BRAND.note;
if (BRAND.logo) { const i = new Image(); i.src = BRAND.logo; i.alt = BRAND.name; $('home').append(i); } else $('home').textContent = BRAND.name;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: low, powerPreference: 'high-performance' }); }
catch (e) { $('loadT').textContent = 'הדפדפן לא הצליח להפעיל תצוגת תלת־ממד. נסו דפדפן אחר או הפעילו האצת חומרה.'; throw e; }
requestAnimationFrame(() => setTimeout(start, 30));

function start() {
  let ratio = Math.min(devicePixelRatio, low ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .04, 400);

  // ---- in-flight screen, drawn once a second ----
  const ife = document.createElement('canvas'); ife.width = 768; ife.height = 446;
  const ifeTex = new THREE.CanvasTexture(ife); ifeTex.colorSpace = THREE.SRGBColorSpace; ifeTex.anisotropy = 8;
  function drawIfe(t) {
    const c = ife.getContext('2d'), W = 768, H = 446, k = .32 + (t % 600) / 1500;
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d2742'); g.addColorStop(1, '#1c4c6c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#ffffff12'; c.lineWidth = 1; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(i * 60, 0); c.lineTo(i * 60, H); c.moveTo(0, i * 60); c.lineTo(W, i * 60); c.stroke(); }
    const A = [650, 235], B = [120, 200], Q = [390, 20], p = u => [0, 1].map(i => (1 - u) ** 2 * A[i] + 2 * u * (1 - u) * Q[i] + u * u * B[i]);
    c.lineWidth = 4; c.strokeStyle = '#ffffff55'; c.setLineDash([4, 10]); c.beginPath(); c.moveTo(...A); c.quadraticCurveTo(...Q, ...B); c.stroke(); c.setLineDash([]);
    c.strokeStyle = '#ffb27d'; c.beginPath(); c.moveTo(...A); for (let u = 0; u <= k; u += .02) c.lineTo(...p(u)); c.stroke();
    c.fillStyle = '#fff'; c.font = '700 30px Assistant,Arial'; c.textAlign = 'center';
    for (const [q, n] of [[A, 'תל אביב'], [B, 'ניו יורק']]) { c.beginPath(); c.arc(q[0], q[1], 8, 0, 7); c.fill(); c.fillText(n, q[0], q[1] + 44); }
    const [x, y] = p(k), [x2, y2] = p(k + .01); c.save(); c.translate(x, y); c.rotate(Math.atan2(y2 - y, x2 - x)); c.beginPath(); c.moveTo(20, 0); c.lineTo(-12, -13); c.lineTo(-5, 0); c.lineTo(-12, 13); c.fill(); c.restore();
    c.fillStyle = '#081a2dcc'; c.fillRect(0, 330, W, 116); const left = Math.round((1 - k) * 690);
    [['זמן ליעד', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`], ['גובה', '11,900 מ׳'], ['מהירות', '905 קמ״ש']].forEach(([a, b], i) => { const X = W - 128 - i * 256; c.fillStyle = '#b9d0e0'; c.font = '600 24px Assistant,Arial'; c.fillText(a, X, 370); c.fillStyle = '#fff'; c.font = '700 38px Assistant,Arial'; c.fillText(b, X, 416); });
    ifeTex.needsUpdate = true;
  }
  drawIfe(0); document.fonts?.ready.then(() => drawIfe(0));

  const mats = makeMaterials(ifeTex), C = buildCabin(mats), air = buildPlane(), sky = buildSky(low ? 12 : 24);
  scene.add(C.cabin, air.plane, sky.mesh);

  // ---- light ----
  const sun = new THREE.DirectionalLight('#fff', 4), hemi = new THREE.HemisphereLight('#fff', '#888', 1), fill = new THREE.DirectionalLight('#fff', .5), read = new THREE.SpotLight('#ffd6a0', 0, 3, .42, .7, 1.4);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 2048 : 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; fill.position.set(.3, 1, .5);
  scene.add(sun, sun.target, hemi, fill, read, read.target);
  const pm = new THREE.PMREMGenerator(renderer), envs = {};
  const S = { mood: 'sunset', view: 'hero', seat: null, dim: 0, rec: 0, meal: false, front: false, out: false };
  const shadowBox = r => { const k = sun.shadow.camera; if (k.right === r) return; k.left = k.bottom = -r; k.right = k.top = r; k.near = 1; k.far = 140; k.updateProjectionMatrix(); };
  const tmp = new THREE.Color();
  const blend = {}; // current, eased mood values
  function applyMood(k) { // k = 1 jumps, otherwise eases
    const m = MOODS[S.mood];
    for (const q of ['sunI', 'hemi', 'ledI', 'exp', 'stars', 'env', 'hull']) blend[q] = blend[q] === undefined ? m[q] : lerp(blend[q], m[q], k);
    for (const q of ['sunC', 'zen', 'hor', 'glow', 'lit', 'shade', 'deep', 'sky', 'gnd', 'led']) (blend[q] ||= new THREE.Color(m[q])).lerp(tmp.set(m[q]), k);
    const sd = S.seat && S.seat.x > 0 ? -1 : 1; (blend.sun ||= V(...m.sun)).lerp(V(m.sun[0] * sd, m.sun[1], m.sun[2]), k); // the sun stands on your side
    for (const q of ['zen', 'hor', 'glow', 'lit', 'shade', 'deep']) sky.u[q].value.copy(blend[q]);
    sky.u.stars.value = blend.stars; sky.u.uSun.value.copy(blend.sun).normalize();
    if (!envs[S.mood]) {
      const s = new THREE.Scene(), old = sky.mesh.parent, keep = {}; for (const q of ['zen', 'hor', 'glow', 'lit', 'shade', 'deep']) { keep[q] = sky.u[q].value.clone(); sky.u[q].value.set(m[q]); }
      s.add(sky.mesh); envs[S.mood] = pm.fromScene(s, .02, .1, 10).texture; old.add(sky.mesh); for (const q in keep) sky.u[q].value.copy(keep[q]);
    }
    scene.environment = envs[S.mood]; scene.environmentIntensity = blend.env;
    for (const b of document.querySelectorAll('[data-mood]')) b.setAttribute('aria-pressed', b.dataset.mood === S.mood);
  }
  applyMood(1);

  // ---- post ----
  let composer, gtao;
  if (!low) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, cam));
    gtao = new GTAOPass(scene, cam, 4, 4); gtao.updateGtaoMaterial({ radius: .28, distanceExponent: 1.4, thickness: .6, scale: 1.25, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); composer.addPass(gtao);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .5, .95)); composer.addPass(new OutputPass());
  }
  let W = 1, H = 1, tall = false;
  function resize() {
    W = innerWidth; H = innerHeight; tall = H > W; renderer.setSize(W, H, false); composer?.setPixelRatio(ratio); composer?.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ---- camera poses ----
  const q0 = new THREE.Quaternion(), M4 = new THREE.Matrix4();
  const look = (p, t, up = V(0, 1, 0)) => new THREE.Quaternion().setFromRotationMatrix(M4.lookAt(p, t, up));
  const map = { z: 14, h: 13, tz: 14, th: 13 };
  const mapFit = c => { const [a, b] = CABINS[c].z; return clamp((b - a) / 2 / Math.tan(Math.PI * 40 / 360) / (tall ? 1 : W / H) * 1.1, tall ? 18 : 12.4, 27); };
  const fovMap = 40, mapPose = () => {
    const off = (tall ? .17 : .065) * map.h * .73; // keep the cabin clear of the bottom sheet
    const p = tall ? V(0, map.h, map.z + off + map.h * .1) : V(-off - map.h * .12, map.h, map.z);
    return { p, q: look(p, tall ? V(0, 0, map.z + off) : V(-off, 0, map.z), tall ? V(0, 0, -1) : V(-1, 0, 0).negate()), f: fovMap };
  };
  const heroPose = t => {
    const a = (tall ? -2.72 : -2.2) + Math.sin(t * .05) * .1, d = tall ? 92 : 58, c = tall ? V(3, -13, 27) : V(4, -7.5, 33);
    const p = V(Math.sin(a) * d, 13 + Math.sin(t * .08) * 1.2, 26 + Math.cos(a) * d); return { p, q: look(p, c), f: 36 };
  };
  const eye = (s, r = S.rec) => {
    if (s.cls === 'biz') return V(s.x, lerp(1.19, .8, r), s.z + lerp(.06, .2, r));
    return V(s.x, 1.2 - .05 * r, s.z + .06 + .1 * r);
  };
  const lookAround = { y: 0, p: 0, ty: 0, tp: 0 };
  const seatPose = s => {
    const p = eye(s), base = s.cls === 'biz' ? lerp(-.13, .02, S.rec) : -.12 + .1 * S.rec;
    return { p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(base + lookAround.p, lookAround.y, 0, 'YXZ')), f: tall ? 78 : 66 };
  };
  const orbit = { a: .7, e: .5, d: 2.5 };
  const outPose = s => { // side view of the seat, from inside the cabin with the ceiling lifted
    const c = V(s.x, .72, s.z - (s.cls === 'biz' ? .45 : .1)), side = s.x > .1 ? -1 : 1, d = orbit.d * (tall ? 1.5 : 1);
    const p = V(c.x + side * Math.sin(orbit.a) * Math.cos(orbit.e) * d, c.y + Math.sin(orbit.e) * d, c.z - Math.cos(orbit.a) * Math.cos(orbit.e) * d);
    return { p, q: look(p, c), f: 42 };
  };
  const target = t => S.view === 'hero' ? heroPose(t) : S.view === 'map' ? mapPose() : S.out ? outPose(S.seat) : seatPose(S.seat);

  // ---- flights between poses ----
  let flight = null, lift = 0, T = 0; // lift: 0 roof closed, 1 open
  const cur = heroPose(0); cam.position.copy(cur.p); cam.quaternion.copy(cur.q); let fov = cur.f;
  function fly(keys, dur, liftTo, done) { // keys = [{p, q}], ending at the live target
    if (calm) { $('fade').style.opacity = 1; setTimeout(() => { flight = { keys: [], t: 1, dur: .01, l0: liftTo, l1: liftTo, done, from: { p: cam.position.clone(), q: cam.quaternion.clone(), f: fov } }; $('fade').style.opacity = 0; }, 230); return; }
    flight = { keys, t: 0, dur, l0: lift, l1: liftTo, done, from: { p: cam.position.clone(), q: cam.quaternion.clone(), f: fov } };
  }
  function stepFlight(dt, end) {
    const F = flight; F.t = Math.min(1, F.t + dt / F.dur);
    const e = F.t < .5 ? 4 * F.t ** 3 : 1 - (2 - 2 * F.t) ** 3 / 2, k = lerp(e, ss(0, 1, F.t), .5);
    const pts = [F.from, ...F.keys, end], curve = new THREE.CatmullRomCurve3(pts.map(p => p.p), false, 'centripetal', .5);
    const u = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i;
    curve.getPoint(k, cam.position); q0.copy(pts[i].q).slerp(pts[i + 1].q, ss(0, 1, f)); cam.quaternion.copy(q0);
    fov = lerp(F.from.f, end.f, k);
    lift = F.l1 < F.l0 ? lerp(F.l0, F.l1, ss(.42, .8, F.t)) : lerp(F.l0, F.l1, ss(0, .5, F.t));
    if (F.t >= 1) { flight = null; F.done?.(); }
  }

  // ---- seat state ----
  let me = null, ahead = null, meal = null, fronted = 0, mealK = 0, recNow = 0;
  const kept = [];
  const inFront = s => seats.filter(o => o.cls === s.cls && o.letter === s.letter && o.row < s.row && s.z - o.z < 1.1).at(-1);
  function occupy(s) {
    leave(); me = C.articulate(s);
    if (s.cls !== 'biz') { const o = inFront(s); if (o) ahead = C.articulate(o); }
    meal = buildMeal(s.cls, mats); meal.position.set(s.x, s.cls === 'biz' ? .74 : .72, s.z - (s.cls === 'biz' ? .4 : .37)); meal.visible = false; C.cabin.add(meal);
    renderer.shadowMap.needsUpdate = true;
  }
  function leave() { me?.free(); ahead?.free(); if (meal) C.cabin.remove(meal); me = ahead = meal = null; fronted = mealK = recNow = 0; }
  const setView = v => { S.view = v; document.body.dataset.view = v; $('tag').hidden = true; };
  const press = (id, on) => $(id).setAttribute('aria-pressed', on);

  function sit(s) {
    const from = S.view === 'seat' ? S.seat : null, wasOut = S.out;
    if (from === s && !flight) return;
    S.seat = s; S.rec = 0; S.meal = S.front = S.out = false; $('rec').value = 0; press('meal', false); press('front', false); press('out', false);
    hover(null); lookAround.y = lookAround.p = 0; const yaw = s.window ? (s.x < 0 ? .5 : -.5) : 0; lookAround.ty = yaw; lookAround.tp = 0; orbit.a = .7; orbit.e = .5; orbit.d = 2.5;
    document.body.classList.toggle('flip', s.x > .1); setView('seat'); occupy(s); card(s);
    const ax = aisleX(s), stand = V(ax, 1.62, s.z + .1), fwd = look(stand, V(ax, 1.25, s.z - 4)), down = look(stand, V(s.x, .7, s.z - .15));
    if (from && !wasOut && lift < .5) {
      const a = aisleX(from), up = V(a, 1.6, from.z), dz = Math.abs(s.z - from.z), walk = [{ p: up, q: look(up, V(a * .6 + ax * .4, 1.3, from.z + (s.z >= from.z ? 3 : -3))) }];
      const keys = dz < .2 && Math.abs(s.x - from.x) < 1.2 ? [{ p: V((s.x + from.x) / 2, 1.36, s.z), q: look(V(0, 0, 0), V(0, -.2, -1)) }] : [...walk, { p: stand, q: down }];
      fly(keys, clamp(1.4 + dz * .16 + keys.length * .4, 1.5, 5), 0);
    } else {
      const a = V(ax, 3.4, s.z + 3.6), b = V(ax, 1.62, s.z + 1.9);
      fly([{ p: a, q: look(a, V(ax, .9, s.z - .6)) }, { p: b, q: look(b, V(ax, 1.3, s.z - 3)) }, { p: stand, q: down }], 5.4, 0);
    }
  }
  function toMap(cls, dur = 2.6) {
    const s = S.seat; if (cls) { const [a, b] = CABINS[cls].z; map.tz = (a + b) / 2; map.th = mapFit(cls); }
    if (S.view === 'map') return tabs(cls);
    if (s && !cls) { map.tz = s.z; map.th = Math.min(mapFit(s.cls), tall ? 18 : 12.4); }
    map.z = map.tz; map.h = map.th;
    const hero = S.view === 'hero'; setView('map'); S.out = false;
    fly(hero ? [{ p: V(-20, 25, 22), q: look(V(-20, 25, 22), V(0, 0, 18)) }] : lift > .5 ? [] : [{ p: V(cam.position.x * .6, 3.2, cam.position.z + .6), q: look(V(0, 4, 0), V(0, 0, -1.2)) }], hero ? 4.4 : dur, 1, leave);
    if (!hero) lift = Math.max(lift, .3);
    tabs(cls || s?.cls || 'biz');
  }
  function toHero() { S.seat = null; setView('hero'); S.out = false; fly([{ p: V(-18, 22, 24), q: look(V(-18, 22, 24), V(0, 0, 24)) }], 3.6, 0, leave); }

  // ---- interface ----
  $('tabs').innerHTML = Object.entries(CABINS).map(([k, c]) => `<button type="button" data-cls="${k}"><b>${c.name}</b><span>${c.count} מושבים, <bdi dir="ltr">${c.plan}</bdi></span></button>`).join('');
  const tabs = c => { for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.cls === c); };
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) toMap(b.dataset.cls); };
  const place = s => facts(s).place;
  function card(s) {
    const c = CABINS[s.cls], f = facts(s);
    $('sid').textContent = s.id; $('scls').textContent = c.name; $('splace').textContent = f.place;
    const cm = i => Math.round(i * 2.54), rows = [['פריסה', `<bdi dir="ltr">${c.plan}</bdi>`], s.cls === 'biz' ? ['אורך המיטה', '198 ס״מ'] : ['מרווח בין שורות', f.legroom ? 'מוגדל' : `${s.cls === 'prem' ? 97 : 79} ס״מ`], ['רוחב המושב', `${cm(c.width)} ס״מ`], ['יציאה למעבר', f.toAisle ? (f.toAisle === 1 ? 'דרך שכן אחד' : 'דרך שני שכנים') : 'ישירה'], ['מרחק לשירותים', `כ־${Math.max(1, Math.round(f.lav))} מ׳`]];
    $('spec').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    $('notes').innerHTML = f.notes.slice(0, 2).map(n => `<li>${n}</li>`).join('');
    $('recL').textContent = s.cls === 'biz' ? 'פתיחה למיטה' : 'הטיית המושב';
    $('front').hidden = !inFront(s) || s.cls === 'biz'; $('meal').textContent = 'הגשת ארוחה';
    for (const b of $('pad').children) b.disabled = !next(s, b.dataset.go);
    keptUi();
  }
  function next(s, d) {
    const row = seats.filter(o => o.row === s.row).sort((a, b) => a.x - b.x), i = row.indexOf(s);
    if (d === 'l' || d === 'r') return row[i + (d === 'l' ? -1 : 1)];
    const c = seats.filter(o => (d === 'f' ? o.row < s.row : o.row > s.row)); if (!c.length) return;
    const r = d === 'f' ? Math.max(...c.map(o => o.row)) : Math.min(...c.map(o => o.row));
    return c.filter(o => o.row === r).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
  }
  function keptUi() {
    $('kept').innerHTML = kept.map(id => `<button type="button" data-id="${id}" dir="ltr" aria-current="${id === S.seat?.id}">${id}</button>`).join('');
    $('keep').textContent = kept.includes(S.seat?.id) ? 'הסרה מהשמורים' : 'שמירה להשוואה';
  }
  $('keep').onclick = () => { const id = S.seat.id, i = kept.indexOf(id); i < 0 ? kept.push(id) : kept.splice(i, 1); if (kept.length > 4) kept.shift(); keptUi(); };
  $('kept').onclick = e => { const id = e.target.dataset.id; if (id) sit(byId[id]); };
  $('pad').onclick = e => { const b = e.target.closest('button'), n = b && next(S.seat, b.dataset.go); if (n) sit(n); };
  $('open').onclick = () => toMap('biz'); $('back').onclick = () => toMap(); $('home').onclick = () => S.view !== 'hero' && toHero();
  $('rec').oninput = e => { S.rec = e.target.value / 100; if (S.rec > .05 && S.meal && S.seat.cls === 'biz') { S.meal = false; press('meal', false); } };
  $('dim').oninput = e => { S.dim = e.target.value / 100; };
  document.querySelector('.seg').onclick = e => { if (e.target.dataset.mood) { S.mood = e.target.dataset.mood; } };
  const toggle = (id, key) => { $(id).onclick = () => { S[key] = !S[key]; press(id, S[key]); return S[key]; }; };
  toggle('front', 'front');
  $('meal').onclick = () => { S.meal = !S.meal; press('meal', S.meal); $('meal').textContent = S.meal ? 'פינוי הארוחה' : 'הגשת ארוחה'; if (S.meal) { if (S.seat.cls === 'biz') { S.rec = 0; $('rec').value = 0; } lookAround.tp = tall ? -.42 : -.36; lookAround.ty = 0; } else lookAround.tp = 0; };
  $('out').onclick = () => { S.out = !S.out; press('out', S.out); fly([], 1.8, S.out ? 1 : 0); };
  $('find').onsubmit = e => {
    e.preventDefault(); const s = byId[$('code').value.trim().toUpperCase()], m = $('msg');
    m.className = s ? '' : 'bad'; m.textContent = s ? 'בחרו מושב במטוס. גרירה מזיזה לאורך התא, וגלילה מקרבת.' : 'אין מושב כזה במטוס. השורות הן 1–8, 10–14, 21–30 ו־35–50, למשל 24K.';
    if (s) { $('code').blur(); sit(s); }
  };

  // sound: filtered noise, like the inside of a cabin
  let au;
  $('sound').onclick = () => {
    const on = $('sound').getAttribute('aria-pressed') !== 'true'; press('sound', on);
    if (!au) {
      const A = new (window.AudioContext || window.webkitAudioContext)(), b = A.createBuffer(2, A.sampleRate * 6, A.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3; } for (let i = 0; i < 4000; i++) d[i] = lerp(d[d.length - 4000 + i], d[i], i / 4000); }
      const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 620; g.gain.value = 0; s.connect(f).connect(g).connect(A.destination); s.start(); au = { A, g };
    }
    au.A.resume(); au.g.gain.setTargetAtTime(on ? .3 : 0, au.A.currentTime, .4);
  };

  // ---- pointer ----
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), warm = new THREE.Color(3.4, 1.5, .55), plainC = new THREE.Color(1, 1, 1); let hot = null;
  function hover(s, e) {
    if (hot !== s) { if (hot) C.tint(hot, plainC); hot = s; if (s) C.tint(s, warm); document.body.classList.toggle('over', !!s); $('tag').hidden = !s; if (s) $('tag').innerHTML = `<b dir="ltr">${s.id}</b>${CABINS[s.cls].name}, ${place(s)}`; }
    if (s && e) $('tag').style.transform = `translate(${clamp(e.clientX - 60, 8, W - $('tag').offsetWidth - 8)}px,${Math.max(8, e.clientY - 62)}px)`;
  }
  const pick = e => { nd.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(nd, cam); C.hit.visible = true; const h = ray.intersectObject(C.hit)[0]; C.hit.visible = false; return h ? seats[h.instanceId] : null; };
  const cv = $('gl'), ptr = new Map(); let moved = 0, pinch = 0;
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, e); moved = 0; pinch = 0; document.body.classList.add('drag'); };
  cv.onpointermove = e => {
    const o = ptr.get(e.pointerId);
    if (!o) { if (S.view === 'map' && !flight && e.pointerType === 'mouse') hover(pick(e), e); return; }
    const dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; ptr.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom(pinch / d); pinch = d; return; }
    if (S.view === 'map') { if (moved > 6) hover(null); map.tz = clamp(map.tz - (tall ? dy : dx) * map.h * .73 / H, 8, 50); map.z = lerp(map.z, map.tz, .6); }
    else if (S.view === 'seat') {
      if (S.out) { orbit.a += (S.seat.x > .1 ? 1 : -1) * dx * .006; orbit.e = clamp(orbit.e + dy * .005, .12, 1.35); }
      else { lookAround.ty = clamp(lookAround.ty + dx * .0034, -2.5, 2.5); lookAround.tp = clamp(lookAround.tp + dy * .0034, -1.15, 1.2); }
    }
  };
  cv.onpointerup = cv.onpointercancel = e => { ptr.delete(e.pointerId); if (!ptr.size) document.body.classList.remove('drag'); if (e.type === 'pointerup' && moved < 8 && S.view === 'map' && !(flight?.t < .6)) { const s = pick(e); if (s) sit(s); } };
  cv.onpointerleave = () => S.view === 'map' && hover(null);
  let userFov = 0;
  const zoom = k => { if (S.view === 'map') map.th = clamp(map.th * k, 4.5, 34); else if (S.out) orbit.d = clamp(orbit.d * k, 1.3, 4); else userFov = clamp(userFov + (k - 1) * 40, -32, 10); };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0012)); }, { passive: false });
  addEventListener('keydown', e => {
    if (/INPUT|BUTTON/.test(e.target.tagName) && e.key !== 'Escape') return;
    const d = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
    if (S.view === 'seat') { if (d) { const n = next(S.seat, d); if (n) sit(n); e.preventDefault(); } if (e.key === 'Escape') toMap(); }
    else if (S.view === 'map') { if (d) { map.tz = clamp(map.tz + (d === 'f' || d === 'l' ? -2 : 2), 8, 50); e.preventDefault(); } if (e.key === 'Escape') toHero(); }
  });

  // ---- frame ----
  let last = performance.now(), slow = 0, seen = 0, sec = 0, shadowKey = '';
  const ease = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), real = now - last; last = now; T += dt;
    update(dt); composer ? composer.render() : renderer.render(scene, cam);
    // drop resolution if the machine can't keep up
    if (++seen > 20 && !document.hidden && real < 400) { slow = slow * .95 + real * .05; if (seen > 90 && slow > 30 && ratio > .8) { ratio = Math.max(.8, ratio * .8); renderer.setPixelRatio(ratio); resize(); if (gtao && ratio < 1) gtao.enabled = false; seen = 0; slow = 16; } }
    requestAnimationFrame(frame);
  }
  function update(dt) {
    applyMood(1 - Math.exp(-dt * 2.4)); sky.u.uT.value = T * (calm ? .2 : 1);
    map.z = ease(map.z, map.tz, 7, dt); map.h = ease(map.h, map.th, 7, dt);
    if (S.view === 'map' && !flight) tabs(map.z < 19.4 ? 'biz' : map.z < 25.9 ? 'prem' : 'eco');
    lookAround.y = ease(lookAround.y, lookAround.ty, 8, dt); lookAround.p = ease(lookAround.p, lookAround.tp, 8, dt);
    if (S.view !== 'seat') userFov = 0;
    const slider = S.rec; recNow = ease(recNow, slider, 3.2, dt); S.rec = recNow; const end = target(T); S.rec = slider;
    end.f += S.view === 'seat' && !S.out ? userFov : 0;
    if (flight) stepFlight(dt, end); else { cam.position.copy(end.p); cam.quaternion.copy(end.q); fov = end.f; }
    if (!calm && S.view === 'seat' && !flight) { cam.position.y += Math.sin(T * 1.7) * .0016 + Math.sin(T * 4.3) * .0006; cam.position.x += Math.sin(T * 1.1) * .0012; }
    if (Math.abs(cam.fov - fov) > .001) { cam.fov = fov; cam.updateProjectionMatrix(); }

    if (me) { me.pose(recNow); fronted = ease(fronted, S.front ? 1 : 0, 3.5, dt); ahead?.pose(fronted); mealK = ease(mealK, S.meal ? 1 : 0, 4, dt); meal.visible = mealK > .02; const k = me.s.cls === 'biz' ? .74 : .72; meal.position.y = k - (1 - mealK) * .22; meal.position.z = me.s.z - (me.s.cls === 'biz' ? .4 : .37) - (1 - mealK) * .3; meal.scale.setScalar(lerp(.6, 1, mealK)); }

    // roof
    const inside = lift < .02 && cam.position.y < 2.4 && Math.abs(cam.position.x) < 2.7;
    air.roof.position.y = lift * 26; air.roof.visible = !inside && lift < .97 && (S.view === 'hero' || S.view === 'map' && flight && flight.l0 < .1 && !S.seat);
    C.ceiling.position.y = lift * 9; C.ceiling.visible = lift < .97 && !(S.view === 'map' && lift > .4);
    air.lower.visible = !(S.view === 'seat' && cam.position.y < 2.2 && Math.abs(cam.position.x) < 2.7);
    air.beacon.visible = T % 1.4 < .12; for (const f of air.fans) f.rotation.z += dt * 24;

    // skip cabins that cannot be seen from here
    const span = map.h * .73 * (tall ? .5 : W / H * .5) + 3;
    for (const k in CABINS) { const [a, b] = CABINS[k].z; C.showClass(k, flight || S.view === 'seat' ? !(low && !flight && S.seat?.cls === 'biz' && k === 'eco') : S.view === 'map' ? b > map.z - span && a < map.z + span : false); }

    // light
    const m = blend, near = S.view === 'seat', ind = ss(1, 0, lift) * (near ? 1 : 0);
    const c = near ? V(S.seat.x, .8, S.seat.z - .5) : S.view === 'map' ? V(0, 0, map.z) : V(0, 0, 32);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sky.u.uSun.value, 70); sun.color.copy(m.sunC); sun.intensity = m.sunI * (1 - ind * S.dim * .94);
    shadowBox(near ? 5 : S.view === 'map' ? Math.max(12, map.h * 1.2) : 40);
    hemi.color.copy(m.sky); hemi.groundColor.copy(m.gnd); hemi.intensity = lerp(Math.max(m.hemi, near ? .6 : S.view === 'map' ? 1.9 : .55), m.hemi * (1 - S.dim * .35), ind); fill.color.copy(m.led); fill.intensity = lerp(.25, .55 * Math.min(1, m.ledI), ind) * (m.stars > .5 ? .6 : 1);
    mats.led.color.copy(m.led).multiplyScalar(m.ledI); C.paneMat.opacity = .05 + S.dim * .93; renderer.toneMappingExposure = m.exp;
    mats.screen.color.setScalar(lerp(.95, .6, m.stars)); mats.lamp.color.set('#ffd9a0').multiplyScalar(lerp(.7, 1.6, m.stars));
    if (S.seat) { read.position.set(S.seat.x, 1.7, S.seat.z - .12); read.target.position.set(S.seat.x, .5, S.seat.z - .35); } read.intensity = near ? m.stars * 1.5 * ind : 0;
    const key = [c.z.toFixed(2), c.x, S.view, lift.toFixed(2), recNow.toFixed(3), fronted.toFixed(3), mealK.toFixed(3), sun.position.y.toFixed(1), C.ceiling.visible, air.roof.visible].join(); if (key !== shadowKey) { renderer.shadowMap.needsUpdate = true; shadowKey = key; }
    if ((sec += dt) > 1) { sec = 0; drawIfe(T); }
  }
  // Debug hook used for screenshots: ?shot
  if (query.has('shot')) window.__v = { S, sit: id => sit(byId[id]), toMap, skip(n = 4) { if (flight) flight.t = Math.max(flight.t, 1); for (let i = 0; i < n * 20; i++) { T += .05; update(.05); } }, at(t) { if (flight) flight.t = t; update(.0001); }, draw() { composer ? composer.render() : renderer.render(scene, cam); }, xy(id) { const v = V(byId[id].x, .6, byId[id].z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, info: renderer.info, lookAround, toHero };
  else requestAnimationFrame(frame);
  update(.001); composer ? composer.render() : renderer.render(scene, cam);
  setView('hero');
}
