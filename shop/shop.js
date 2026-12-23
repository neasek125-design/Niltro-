import * as THREE from 'three';
import { buildGlasses, createMaterials, applyFinish } from './glasses.js';
import { createWorld, createUniforms, skyMesh } from './world.js';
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
try { gfx = initGraphics(); } catch (e) { console.warn('WebGL לא זמין', e); $('gl').remove(); }

function initGraphics() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true });
  renderer.autoClear = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .05, 50);
  camera.position.z = 6;
  const key = new THREE.DirectionalLight('#fff', 1.6); key.position.set(-2, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#fff', 3); rim.position.set(1, 1, -5); scene.add(rim);
  const mats = createMaterials(), uni = createUniforms(), world = createWorld(uni);
  const pivot = new THREE.Group(); scene.add(pivot);

  // סביבת השתקפות: אותה שקיעה, ועוד לוחות אור של סטודיו
  const envScene = new THREE.Scene(), envU = createUniforms(), pm = new THREE.PMREMGenerator(renderer);
  envU.uSunDir.value.set(.35, .3, -1); envU.uSunR.value = .3;
  const envSky = skyMesh(envU); envSky.scale.setScalar(.1); envSky.rotation.y = Math.PI; envScene.add(envSky);
  const box = (w, h, p, v) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    b.position.set(...p); b.lookAt(0, 0, 0); envScene.add(b);
  };
  box(14, 3, [0, 13, 5], 7); box(2, 11, [-14, 3, 4], 5); box(1.4, 9, [14, 2, 1], 4); box(8, 1.2, [0, 6, -14], 3);
  box(16, 6, [2, 7.5, 12], 1.1); // מסך רך מול העדשות, כדי שהצבע שלהן ייראה
  let env = null;
  function palette(m) {
    for (const u of [uni, envU]) { u.uSun.value.set(m.sun); u.uSky.value.set(m.sky); u.uHaze.value.set(m.haze); }
    const old = env; env = pm.fromScene(envScene, 0, .1, 100);
    scene.environment = world.scene.environment = env.texture; old?.dispose();
    rim.color.set(m.sun); world.eyes.material.color.set(m.sun); world.moto.userData.paint.color.set(m.sun).multiplyScalar(.45);
  }

  let glasses = null;
  function show(m) {
    if (glasses) { pivot.remove(glasses); glasses.userData.dispose(); }
    glasses = buildGlasses(m.kind, mats); glasses.position.z = .35; pivot.add(glasses);
  }
  const finish = c => {
    applyFinish(mats, FRAMES[c.frame], LENSES[c.lens]);
    uni.uTint.value.set(LENSES[c.lens].color).lerp(new THREE.Color('#fff'), .12);
  };

  // תמונות קטלוג מאותו מודל בדיוק
  function snapshot(m, c) {
    renderer.setPixelRatio(1); renderer.setSize(720, 480, false);
    camera.aspect = 1.5; camera.updateProjectionMatrix();
    palette(m); show(m); finish(c);
    pivot.position.set(0, -.02, 0); pivot.scale.setScalar(1.42); pivot.rotation.set(.12, -.5, 0);
    renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }
  return { renderer, scene, camera, uni, world, pivot, palette, show, finish, snapshot, get glasses() { return glasses; } };
}

function restore() {
  gfx.palette(model); gfx.show(model); gfx.finish(choice[model.id]); resize();
}
function resize() {
  if (!gfx) return;
  const w = innerWidth, h = $('gl').clientHeight, { renderer, camera, world } = gfx;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  camera.aspect = world.camera.aspect = w / h;
  camera.updateProjectionMatrix(); world.camera.updateProjectionMatrix();
}

// ---------- ממשק ----------
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const pic = (id, alt = '') => thumbs[id] ? [el('img', { src: thumbs[id], alt, width: 720, height: 480 })] : [];
const latin = t => el('b', { textContent: t, dir: 'ltr' });

function select(m) {
  if (m !== model) { model = m; spin = calm.matches ? 0 : 1; if (gfx) { gfx.palette(m); gfx.show(m); } }
  paint();
}
function paint() {
  const c = choice[model.id], f = FRAMES[c.frame], l = LENSES[c.lens];
  gfx?.finish(c);
  const root = document.documentElement.style;
  root.setProperty('--sun', model.sun); root.setProperty('--bg', model.sky);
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
const lerpPose = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const P = new THREE.Vector3();
let smooth = scrollY, last = 0, kmh = 0, lastRide = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  const allTop = $('all').getBoundingClientRect().top;
  document.querySelector('header').classList.toggle('over', allTop <= 60);
  if (allTop <= 0) return; // הקנבס מכוסה
  const { renderer, scene, camera, uni, world, pivot, glasses } = gfx;
  smooth = calm.matches ? scrollY : mix(scrollY, smooth, Math.exp(-dt * 9));

  const ride = progress('ride'), parts = progress('parts'), studio = entering('studio'), partsIn = entering('parts');
  const wear = ramp(ride, .02, .24), off = ramp(ride, .84, 1), worn = ramp(wear, .72, 1) * (1 - ramp(off, 0, .35));
  const W = 2 * Math.tan(THREE.MathUtils.degToRad(16)) * 6 * camera.aspect, wide = camera.aspect > 1;
  const fit = k => Math.min(1.3, W * k / 2.6);
  const t = calm.matches ? 0 : now / 1000;

  // תנוחה: [x, y, z, קנה מידה, סיבוב X, סיבוב Y]
  const hero = wide ? [-W * .17, .12, 0, fit(.52), .1 + Math.sin(t * .7) * .03, .42 + Math.sin(t * .5) * .1] : [0, .02, 0, fit(.88), .1, .4 + Math.sin(t * .5) * .1];
  const face = [0, 0, 6.6, 1.25, 0, Math.PI];
  const apart = [0, wide ? -.08 : 0, 0, fit(wide ? .5 : .58), .3, -.62 + parts * .3];
  const show = wide ? [-W * .2, 0, 0, fit(.5), .1 + pitch, .5 + yaw] : [0, .72, 0, fit(.82), .1 + pitch, .5 + yaw];
  let pose = off > 0 ? lerpPose(face, apart, off) : lerpPose(hero, face, wear);
  // קודם מסתובבים, אחר כך מתקרבים
  if (off === 0) { pose[2] = mix(0, 6.6, wear ** 2.2); pose[5] = mix(hero[5], Math.PI, ramp(wear, 0, .6)); }
  else pose[2] = 6.6 * (1 - off) ** 2.2;
  if (studio > 0) pose = lerpPose(pose, show, ramp(studio, .1, .95));
  const explode = ramp(parts, .08, .4) * (1 - ramp(parts, .82, 1));

  if (!drag) { yaw += yawV; yawV *= Math.exp(-dt * 4); if (studio > .9 && !calm.matches) yaw += dt * .18; }
  spin = Math.max(0, spin - dt * 1.5);
  pivot.position.set(pose[0], pose[1], pose[2]); pivot.scale.setScalar(pose[3]);
  pivot.rotation.set(pose[4], pose[5] + spin ** 2 * Math.PI * 1.2, 0);
  pivot.visible = worn < .999;
  glasses.userData.explode(explode);
  scene.environmentRotation.y = ride * 2 + Math.sin(t * .3) * .12;

  // הרכיבה
  const target = worn * (70 + 110 * ramp(ride, .25, .6) - 45 * ramp(ride, .6, .75));
  kmh += (target - kmh) * (1 - Math.exp(-dt * 3));
  uni.uDist.value += (calm.matches ? 0 : kmh / 3.6 * dt) + Math.abs(ride - lastRide) * 160; lastRide = ride;
  const lean = Math.sin(clamp((ride - .45) / .4) * Math.PI) * worn;
  uni.uCurve.value = lean * .0016; uni.uShift.value = lean * .22;
  uni.uWear.value = worn;
  uni.uDim.value = Math.max(.78 * partsIn * (1 - studio), .62 * studio);
  const center = ramp(ride, 0, .2), portrait = wide ? 0 : 1;
  uni.uSunDir.value.set(mix(wide ? -.37 * Math.min(1, camera.aspect / 1.78) : 0, 0, center) - lean * .12, mix(portrait ? .06 : .13, .15, center), -1);
  uni.uSunR.value = mix(portrait ? .22 : .33, .2, center);
  world.camera.rotation.z = -lean * .16;
  world.camera.position.y = 1.35 + Math.sin(t * 23) * .004 * worn;
  const ms = portrait ? .44 : 1;
  world.moto.scale.setScalar(ms);
  world.moto.position.set(0, mix(-1.3, portrait ? -.42 : -.43, ramp(worn, 0, 1)), -1);
  world.moto.rotation.z = lean * .07; world.moto.visible = worn > .01;
  world.moto.userData.dial(kmh, model.sun); world.update();

  renderer.clear(); renderer.render(world.scene, world.camera);
  renderer.clearDepth(); renderer.render(scene, camera);

  caps.forEach((c, i) => {
    const a = .27 + i * .19, o = ramp(ride, a, a + .04) * (1 - ramp(ride, a + .15, a + .19));
    c.style.opacity = o; c.style.transform = calm.matches ? '' : `translateY(${(1 - o) * 24}px)`;
  });

  // קווי ההסבר מחוברים לחלקים האמיתיים במודל
  const vis = ramp(explode, .6, 1), h = $('gl').clientHeight;
  $('wires').style.opacity = vis;
  tags.forEach((g, i) => {
    g.style.opacity = vis; if (!vis) return;
    glasses.userData.anchor(g.dataset.a, explode, P).project(camera);
    const x = (P.x + 1) / 2 * innerWidth, y = (1 - P.y) / 2 * h;
    const top = i < 2;
    const sx = g.offsetLeft + g.offsetWidth * .5, sy = top ? g.offsetTop + g.offsetHeight + 8 : g.offsetTop - 8;
    wires[i].setAttribute('d', `M${sx} ${sy}L${x} ${y}m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0`);
  });
}

// ---------- התחלה ----------
if (gfx) for (const m of MODELS) thumbs[m.id] = gfx.snapshot(m, choice[m.id]);
buildUI(); drawBag(); paint();
if (gfx) { restore(); addEventListener('resize', resize); requestAnimationFrame(frame); }
else caps.concat(tags).forEach(e => { e.style.opacity = 1; });
