import * as THREE from 'three';
import { buildGlasses, createMaterials, applyFinish } from './glasses.js';
import { shared, createBackdrop, createLights, turnWorld, loadPanorama, loadLight, loadRock, heightField, restPose } from './stage.js';
import { MODELS, FRAMES, LENSES } from './catalog.js';

const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const money = n => '₪' + n.toLocaleString('he-IL');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- מצב ----------
let model = MODELS[0];
const choice = Object.fromEntries(MODELS.map(m => [m.id, { frame: m.frame, lens: m.lens }]));
const thumbs = {};
let bag = [];
try {
  bag = JSON.parse(localStorage.getItem('niltro-bag') || '[]')
    .filter(i => MODELS.some(m => m.id === i.id) && FRAMES[i.frame] && LENSES[i.lens] && i.qty > 0);
} catch { bag = []; }

// ---------- תלת־ממד ----------
let gfx = null;

async function initGraphics() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.55;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .05, 60);
  camera.position.z = 6;
  const lights = createLights(scene), back = createBackdrop(), mats = createMaterials();
  const [env, rock] = await Promise.all([loadLight(renderer), loadRock(renderer), loadPanorama('assets/lago-2k.jpg', renderer)]);
  scene.environment = env;
  const set = new THREE.Group(), pivot = new THREE.Group(); set.add(rock); scene.add(set, pivot);
  const height = heightField(rock);

  let glasses = null, rest = null;
  function show(m) {
    if (glasses) { pivot.remove(glasses); glasses.userData.dispose(); }
    glasses = buildGlasses(m.kind, mats); rest = restPose(glasses, height, .1, .75, .3);
    glasses.position.set(0, 0, 0); glasses.rotation.set(0, 0, 0); pivot.add(glasses);
  }
  const finish = c => applyFinish(mats, FRAMES[c.frame], LENSES[c.lens]);

  function draw(yaw, pitch, fov, blur) {
    turnWorld(yaw, scene, lights);
    const t = Math.tan(fov * Math.PI / 360);
    back.u.uTan.value.set(t * camera.aspect, t); back.u.uPitch.value = pitch * Math.PI / 180; back.u.uBlur.value = blur;
    back.u.uPix.value = 2 * t / renderer.domElement.height;
    renderer.clear(); renderer.render(back.scene, back.camera);
    renderer.clearDepth(); renderer.render(scene, camera);
  }
  // תמונה לסל, בצבעים שנבחרו ועל רקע אותו נוף
  function snapshot(m, c) {
    renderer.setPixelRatio(1); renderer.setSize(480, 320, false); camera.aspect = 1.5; camera.updateProjectionMatrix();
    show(m); finish(c); set.visible = false; pivot.visible = true;
    pivot.position.set(0, -.02, 0); pivot.scale.setScalar(1.15); pivot.rotation.set(.12, -.45, 0);
    Object.assign(back.u.uTop, { value: 0 }); back.u.uShade.value = back.u.uGlare.value = shared.uAdapt.value = 0;
    draw(96, 4, 50, .02);
    return renderer.domElement.toDataURL('image/jpeg', .88);
  }
  return { renderer, scene, camera, back, lights, set, pivot, show, finish, snapshot, draw, get glasses() { return glasses; }, get rest() { return rest; } };
}

function restore() { gfx.show(model); gfx.finish(choice[model.id]); resize(); }
function resize() {
  const w = innerWidth, h = $('gl').clientHeight, { renderer, camera } = gfx;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---------- ממשק ----------
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const pic = (id, alt = '') => thumbs[id] ? [el('img', { src: thumbs[id], alt, width: 1200, height: 800 })] : [];
const latin = t => el('b', { textContent: t, dir: 'ltr' });

function select(m) {
  if (m !== model) { model = m; spin = calm.matches ? 0 : 1; gfx?.show(m); }
  paint();
}
function paint() {
  const c = choice[model.id], f = FRAMES[c.frame], l = LENSES[c.lens];
  gfx?.finish(c);
  $('heroName').textContent = $('sName').textContent = model.name;
  $('heroHe').textContent = $('sHe').textContent = model.he;
  $('heroPrice').textContent = money(model.price);
  $('fName').textContent = f.name; $('lName').textContent = l.name;
  $('tFrame').textContent = `${f.name}, ברוחב ${model.width} מ״מ`;
  $('tLens').textContent = `${l.name}, עם השתקפות מראה`;
  $('spec').textContent = `רוחב ${model.width} מ״מ, משקל ${model.weight} גרם`;
  $('add').textContent = `להוסיף לסל, ${money(model.price)}`;
  document.querySelectorAll('[data-model]').forEach(b => b.setAttribute('aria-pressed', b.dataset.model === model.id));
  document.querySelectorAll('[data-frame]').forEach(b => b.setAttribute('aria-pressed', b.dataset.frame === c.frame));
  document.querySelectorAll('[data-lens]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lens === c.lens));
}

function buildUI() {
  for (const m of MODELS) {
    const p = el('button', { type: 'button', onclick: () => select(m) }, ...pic(m.id), el('span', { textContent: m.name, dir: 'ltr' }));
    const s = el('button', { type: 'button', textContent: m.name, onclick: () => select(m) });
    p.dataset.model = s.dataset.model = m.id;
    $('picker').append(p); $('sModels').append(s);
    $('grid').append(el('button', { type: 'button', onclick: () => { select(m); $('studio').scrollIntoView(); } },
      ...pic(m.id), latin(m.name), el('i', { textContent: money(m.price) }), el('span', { textContent: m.he })));
  }
  const dots = (box, set, key) => Object.entries(set).forEach(([id, o]) => {
    const b = el('button', { type: 'button', title: o.name, ariaLabel: o.name, onclick: () => { choice[model.id][key] = id; paint(); } });
    b.dataset[key] = id; b.style.setProperty('--c', o.color); box.append(b);
  });
  dots($('fOpts'), FRAMES, 'frame'); dots($('lOpts'), LENSES, 'lens');
}

// ---------- סל ----------
// תמונה בצבעים שנבחרו, מצולמת פעם אחת לכל שילוב
function shot(i) {
  const k = [i.id, i.frame, i.lens].join('-');
  if (gfx && !thumbs[k]) { thumbs[k] = gfx.snapshot(MODELS.find(m => m.id === i.id), i); restore(); }
  return k;
}
function drawBag() {
  try { localStorage.setItem('niltro-bag', JSON.stringify(bag)); } catch { /* גלישה פרטית */ }
  const n = bag.reduce((s, i) => s + i.qty, 0);
  $('bagN').textContent = n; $('payMsg').textContent = '';
  $('total').textContent = money(bag.reduce((s, i) => s + i.qty * MODELS.find(m => m.id === i.id).price, 0));
  $('pay').disabled = !n;
  $('items').replaceChildren(...(n ? bag.map(i => {
    const m = MODELS.find(x => x.id === i.id);
    const step = (d, t, label) => el('button', { type: 'button', textContent: t, ariaLabel: `${label} ${m.name}`, onclick: () => { i.qty += d; bag = bag.filter(x => x.qty > 0); drawBag(); } });
    return el('div', { className: 'item' }, el('div', {}, ...pic(shot(i))), el('div', {}, latin(m.name),
      el('small', { textContent: `מסגרת ${FRAMES[i.frame].name}, עדשת ${LENSES[i.lens].name}` }),
      el('div', { className: 'qty' }, step(-1, '−', 'להפחית'), el('b', { textContent: i.qty }), step(1, '+', 'להוסיף'), el('span', { textContent: money(m.price * i.qty) }))));
  }) : [el('p', { textContent: 'הסל עדיין ריק. בסטודיו אפשר להרכיב זוג.' })]));
}
$('add').onclick = () => {
  const c = choice[model.id], hit = bag.find(i => i.id === model.id && i.frame === c.frame && i.lens === c.lens);
  if (hit) hit.qty++; else bag.push({ id: model.id, ...c, qty: 1 });
  drawBag(); $('live').textContent = `${model.name} נוסף לסל`; $('bag').showModal();
};
$('bagBtn').onclick = () => $('bag').showModal();
$('bagX').onclick = () => $('bag').close();
$('bag').onclick = e => { if (e.target === $('bag')) $('bag').close(); };
$('pay').onclick = () => { $('payMsg').textContent = 'זו חנות הדגמה, ולכן לא בוצעה הזמנה.'; };

// ---------- גרירה בסטודיו ----------
let yaw = 0, pitch = 0, yawV = 0, drag = null, spin = 0;
const stage = $('stage');
stage.onpointerdown = e => { drag = [e.clientX, e.clientY]; stage.setPointerCapture(e.pointerId); };
stage.onpointermove = e => {
  if (!drag) return;
  yawV = (e.clientX - drag[0]) * .009; yaw += yawV;
  pitch = clamp(pitch + (e.clientY - drag[1]) * .005, -.6, .7); drag = [e.clientX, e.clientY];
};
stage.onpointerup = stage.onpointercancel = () => { drag = null; };

// ---------- גלילה ואנימציה ----------
const caps = [...document.querySelectorAll('.cap')], tags = [...document.querySelectorAll('.tag')];
const wires = tags.map(() => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); $('wires').append(p); return p; });
const progress = id => { const r = $(id).getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
const entering = id => clamp(1 - $(id).getBoundingClientRect().top / innerHeight);
const A = new THREE.Vector3(), EU = new THREE.Euler();
const pose = (x, y, z, s, rx, ry, rz = 0) => ({ p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromEuler(EU.set(rx, ry, rz)), s });
const blend = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), s: mix(a.s, b.s, t) });
let smoothView = 0, last = 0, lookX = 0, lookT = 0;
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') lookT = e.clientX / innerWidth - .5; });

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  const allTop = $('all').getBoundingClientRect().top;
  document.querySelector('header').classList.toggle('over', allTop <= 60);
  if (allTop <= 0) return; // הקנבס מכוסה
  const { back, set, pivot, glasses, rest, camera } = gfx, soft = calm.matches ? 1 : 1 - Math.exp(-dt * 9);
  smoothView += (progress('view') - smoothView) * soft; lookX += ((calm.matches ? 0 : lookT) - lookX) * soft * .4;
  const view = smoothView, parts = progress('parts'), studio = entering('studio'), partsIn = entering('parts');
  const wide = camera.aspect > 1, W = 2 * Math.tan(THREE.MathUtils.degToRad(16)) * 6 * camera.aspect;
  const fit = k => Math.min(1.25, W * k / 2.6), t = calm.matches ? 0 : now / 1000;

  // הסלע במרחב המצלמה
  const lift = ramp(view, .01, .16), ss = wide ? fit(.44) : fit(.74);
  set.scale.setScalar(ss); set.rotation.set(.2, wide ? .06 : 0, -.09);
  set.position.set(wide ? -W * .17 : 0, (wide ? -1.02 : -.62) - lift * 4.5, -.3); set.updateMatrixWorld();
  set.visible = lift < 1 && studio === 0;
  const resting = { p: rest.p.clone().applyMatrix4(set.matrixWorld), q: set.quaternion.clone().multiply(rest.q), s: ss };
  if (lift > 0) resting.p.y += lift * 4.5; // המשקפיים לא יורדים עם הסלע

  // תנוחות: מונחים, מורכבים (עדשה אחת מול העין), עם ובלי, מפורקים, סטודיו
  const cx = glasses.userData.lensX, fs = wide ? 1.25 : 1.05, zEye = wide ? 5.12 : 5.0;
  const eye = pose(cx * fs, -.02, zEye, fs, 0, Math.PI);
  const split = pose(cx * fs + (wide ? .62 : .5), -.02, wide ? 4.75 : 4.9, fs, 0, Math.PI + .1);
  const gone = pose(cx * fs + 2.6, .1, 4.9, fs, 0, Math.PI + .5);
  const apart = pose(0, wide ? -.08 : 0, 0, fit(wide ? .5 : .56), .3, -.62 + parts * .3);
  const show = wide ? pose(-W * .2, 0, 0, fit(.5), .1 + pitch, .5 + yaw) : pose(0, .78, 0, fit(.8), .1 + pitch, .5 + yaw);
  const wear = ramp(view, .03, .25), cmp = ramp(view, .62, .72), off = ramp(view, .88, 1);
  let P;
  if (view < .5) {
    P = blend(resting, eye, wear);
    // קודם מתרוממים ומסתובבים, ורק אז מתקרבים
    P.q = resting.q.clone().slerp(eye.q, ramp(wear, .05, .75));
    P.p.z = mix(resting.p.z, eye.p.z, wear ** 2.4); P.p.y += Math.sin(wear * Math.PI) * .25;
  } else P = off > 0 ? blend(split, gone, off) : blend(eye, split, cmp);
  if (partsIn > 0) { const g = ramp(partsIn, .25, 1), from = pose(W * .9, 1.2, 0, apart.s, .6, -1.8); P = g > 0 ? blend(from, apart, g) : P; }
  if (studio > 0) P = blend(P, show, ramp(studio, .1, .95));
  const explode = ramp(parts, .08, .4) * (1 - ramp(parts, .82, 1));

  if (!drag) { yaw += yawV; yawV *= Math.exp(-dt * 4); if (studio > .9 && !calm.matches) yaw += dt * .15; }
  spin = Math.max(0, spin - dt * 1.5);
  pivot.position.copy(P.p); pivot.scale.setScalar(P.s); pivot.quaternion.copy(P.q);
  pivot.position.y += spin ** 2 * .9; pivot.rotateY(spin ** 2 * Math.PI); pivot.visible = true;
  glasses.userData.explode(explode);

  // המבט על העמק
  const worn = ramp(wear, .8, 1), after = ramp(partsIn, 0, .9), st = ramp(studio, 0, .9);
  let y = mix(104, 112, wear); y = mix(y, 205, ramp(view, .27, .5)); y = mix(y, 86, ramp(view, .5, .74)); y = mix(y, 200, after); y = mix(y, 140, st);
  let pt = mix(wide ? 7 : 3, 6, wear); pt = mix(pt, 34, after); pt = mix(pt, 6, st);
  const fov = mix(mix(46, 58, wear), 50, after);
  const u = back.u, bare = 1 - ramp(partsIn, 0, .5);
  shared.uAdapt.value = worn * bare;
  u.uGlare.value = (.12 + .75 * ramp(wear, .3, 1)) * bare;
  u.uTop.value = mix(mix(.5, .12 + .25 * cmp, worn), .35, after); u.uShade.value = mix(0, .3, after) * (1 - st * .5);
  u.uFoot.value = wide ? .25 * (1 - wear) : .82 * (1 - wear);
  const blur = mix(.0032, 0, wear) + .012 * after + .012 * st;
  gfx.draw(y + lookX * 9 + Math.sin(t * .12) * 1.2, pt, fov, blur);

  caps.forEach((c, i) => {
    const a = [.24, .45, .7][i], o = ramp(view, a, a + .04) * (1 - ramp(view, a + .15, a + .19));
    c.style.opacity = o; c.style.transform = calm.matches ? '' : `translateY(${(1 - o) * 24}px)`;
  });

  // קווי ההסבר מחוברים לחלקים האמיתיים במודל
  const vis = ramp(explode, .6, 1), h = $('gl').clientHeight;
  $('wires').style.opacity = vis;
  tags.forEach((g, i) => {
    g.style.opacity = vis; if (!vis) return;
    glasses.userData.anchor(g.dataset.a, explode, A).project(camera);
    const x = (A.x + 1) / 2 * innerWidth, yy = (1 - A.y) / 2 * h, top = i < 2;
    const sx = g.offsetLeft + g.offsetWidth * .5, sy = top ? g.offsetTop + g.offsetHeight + 8 : g.offsetTop - 8;
    wires[i].setAttribute('d', `M${sx} ${sy}L${x} ${yy}m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0`);
  });
}

// ---------- התחלה ----------
for (const m of MODELS) thumbs[m.id] = `assets/${m.id}.jpg`;
buildUI(); paint();
try { gfx = await initGraphics(); } catch (e) { console.warn('התלת־ממד לא נטען', e); }
if (gfx) {
  restore(); addEventListener('resize', resize); requestAnimationFrame(frame); document.body.classList.add('ready');
  const big = innerWidth * devicePixelRatio > 1000 && innerWidth > 760 && gfx.renderer.capabilities.maxTextureSize >= 8192;
  loadPanorama(`assets/lago-${big ? '8k' : '4k'}.jpg`, gfx.renderer).then(() => document.body.classList.add('sharp')).catch(() => {});
} else { $('gl').remove(); caps.concat(tags).forEach(e => { e.style.opacity = 1; }); }
drawBag();
