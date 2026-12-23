'use strict';
// ---------- הספר: רצף תמונות מרונדר שנשלט בגלילה או בזמן ----------
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRAMES = 56;
// פינות הדף הימני בפריים האחרון, ומיקום הלהבה בפריים הראשון (חלק יחסי מהתמונה)
const SHOTS = {
  wide: { w: 1280, h: 720, quad: [[.342, .264], [.519, .264], [.523, .710], [.311, .710]], flame: [.081, .115] },
  tall: { w: 540, h: 960, quad: [[0.3332, 0.1086], [0.808, 0.1086], [0.8436, 0.4842], [0.3139, 0.4842]], flame: [.088, .115] },
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const tallView = matchMedia('(max-aspect-ratio: 1/1)');

const cache = {};
function frames(kind) { // נטען פעם אחת, משותף לסיפור ולפתיחה
  if (cache[kind]) return cache[kind];
  const list = cache[kind] = Array.from({ length: FRAMES }, () => null);
  // קודם כל פריים רביעי, ואז השאר, כדי שהגלילה תעבוד מהר
  const order = [...list.keys()].sort((a, b) => (a % 4 && a !== FRAMES - 1 ? 1 : 0) - (b % 4 && b !== FRAMES - 1 ? 1 : 0) || a - b);
  let next = 0;
  const pull = () => {
    if (next >= order.length) return;
    const i = order[next++], im = new Image();
    im.onload = () => { list[i] = im; pull(); dispatchEvent(new Event('frame')); };
    im.onerror = pull;
    im.src = `assets/book/${kind}-${String(i).padStart(2, '0')}.webp`;
  };
  for (let k = 0; k < 6; k++) pull();
  return list;
}

// מטריצה שמדביקה מלבן על ארבע פינות בפרספקטיבה
function pinTo(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const d = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d;
  return `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].join()})`;
}

class Stage {
  constructor(el) {
    this.el = el; this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d');
    this.leaf = el.querySelector('.leaf'); this.glow = el.querySelector('.glow'); this.at = 0;
    this.fit();
    addEventListener('resize', () => this.fit());
    addEventListener('frame', () => this.draw(this.at));
  }
  fit() {
    const box = this.el.parentElement, W = box.clientWidth, H = box.clientHeight;
    const kind = this.kind = tallView.matches ? 'tall' : 'wide', s = this.shot = SHOTS[kind];
    this.cv.width = s.w; this.cv.height = s.h;
    const k = Math.max(W / s.w, H / s.h);
    // הפינה השמאלית תמיד נשארת במסך, כדי שהספר לא ייחתך
    const x = kind === 'wide' ? 0 : (W - s.w * k) / 2, y = kind === 'tall' ? (H - s.h * k) * .1 : (H - s.h * k) / 2;
    this.pos = { x, y, k }; this.zoom(1);
    this.leaf.style.transform = pinTo(300, 470, s.quad.map(([a, b]) => [a * s.w, b * s.h]));
    this.glow.style.left = s.flame[0] * 100 + '%'; this.glow.style.top = s.flame[1] * 100 + '%';
    this.draw(this.at);
  }
  corners() { const { x, y, k } = this.pos, s = this.shot; return s.quad.map(([a, b]) => [x + a * s.w * k, y + b * s.h * k]); }
  zoom(z, q) { // התקרבות אל מרכז הדף
    const { x, y, k } = this.pos, c = q ? [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2] : [0, 0];
    this.el.style.cssText = `left:0;top:0;transform:translate(${c[0] + (x - c[0]) * z}px,${c[1] + (y - c[1]) * z}px) scale(${k * z})`;
  }
  draw(p) { // p בין 0 ל-1
    this.at = p;
    const list = cache[this.kind]; if (!list) return;
    const f = p * (FRAMES - 1), near = i => { for (let d = 0; d < FRAMES; d++) { if (list[i - d]) return list[i - d]; if (list[i + d]) return list[i + d]; } };
    const a = near(Math.round(f)); if (!a) return;
    this.g.drawImage(a, 0, 0, this.cv.width, this.cv.height);
    this.el.classList.toggle('live', p > .002);
    this.glow.style.opacity = clamp(1 - p * 3.2); this.glow.style.animationPlayState = p > .3 ? 'paused' : '';
    this.glow.style.display = p > .32 ? 'none' : '';
  }
  play(ms) {
    frames(this.kind); this.stop();
    return new Promise(done => {
      if (!ms) { this.draw(1); return done(); }
      const t0 = performance.now();
      const tick = t => {
        const x = clamp((t - t0) / ms); this.draw(x < .5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2);
        if (x < 1) this.raf = requestAnimationFrame(tick); else done();
      };
      this.draw(0); this.raf = requestAnimationFrame(tick);
    });
  }
  stop() { cancelAnimationFrame(this.raf); }
}

// ---------- סיפור הגלילה ----------
const story = document.getElementById('story'), pin = story.querySelector('.pin'), hero = new Stage(story.querySelector('[data-stage]'));
const caps = [...story.querySelectorAll('.cap')];
const words = [];
if (!CALM) {
  document.querySelectorAll('.fill p').forEach(p => { // המילים מתמלאות עם הגלילה
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach(n => n.replaceWith(...n.data.split(/(\s+)/).map(t => {
      if (!t.trim()) return t;
      const s = document.createElement('span'); s.className = 'w'; s.textContent = t; words.push(s); return s;
    })));
  });
}
const fillBox = document.querySelector('.fill');
let shown = 0;
function onScroll() {
  const r = story.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight));
  shown += (p - shown) * .18; if (Math.abs(p - shown) < .0005) shown = p; // תנועה רכה
  if (r.bottom > 0) {
    hero.draw(clamp(shown / .84));
    hero.leaf.style.opacity = clamp((shown - .84) / .07);
    pin.style.setProperty('--p', shown);
    caps.forEach((c, i) => {
      const from = [-1, .16, .42, .70][i], to = [.13, .39, .67, 2][i], o = Math.min(clamp((shown - from) / .05), clamp((to - shown) / .04));
      c.style.opacity = o; c.style.visibility = o ? 'visible' : 'hidden'; c.style.translate = `0 ${(shown < (from + to) / 2 ? 1 - o : o - 1) * 40}px`;
    });
  }
  const b = fillBox.getBoundingClientRect(), q = clamp((innerHeight * .92 - b.top) / (b.height * .75 + innerHeight * .12)) * (words.length + 6);
  if (b.top < innerHeight && b.bottom > 0) words.forEach((w, i) => w.style.setProperty('--o', .22 + .78 * clamp((q - i) / 6)));
}

// ---------- אבק זהוב ואותיות שמרחפים ברקע ----------
const air = document.getElementById('air'), ag = air.getContext('2d');
let W, H, bits = [], lastY = scrollY, drift = 0;
function sizeAir() {
  const d = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; air.width = W * d; air.height = H * d; ag.setTransform(d, 0, 0, d, 0, 0);
  const n = Math.round(clamp(W * H / 14000, 34, 90));
  bits = Array.from({ length: n }, (_, i) => ({
    x: Math.random() * W, y: Math.random() * H, z: .3 + Math.random() * .7, t: Math.random() * 6.3,
    c: i % 5 ? '' : 'אבגדהוזחטיכלמנסעפצקרשת'[Math.floor(Math.random() * 22)],
  }));
}
function drawAir(t) {
  drift = drift * .9 + (scrollY - lastY) * .1; lastY = scrollY;
  ag.clearRect(0, 0, W, H); ag.textAlign = 'center';
  for (const b of bits) {
    b.y -= .12 + b.z * .28 + drift * b.z * .5; b.x += Math.sin(t / 2600 + b.t) * .22 * b.z;
    if (b.y < -30) { b.y += H + 60; b.x = Math.random() * W; } else if (b.y > H + 30) b.y -= H + 60;
    ag.globalAlpha = (.18 + .32 * (.5 + .5 * Math.sin(t / 900 + b.t * 3))) * b.z; ag.fillStyle = '#ffd491';
    if (b.c) { ag.globalAlpha *= .75; ag.font = `500 ${Math.round(14 + b.z * 20)}px Frank, serif`; ag.fillText(b.c, b.x, b.y); }
    else { ag.beginPath(); ag.arc(b.x, b.y, .6 + b.z * 1.5, 0, 6.3); ag.fill(); }
  }
}

if (!CALM) {
  sizeAir(); let w0 = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w0) { w0 = innerWidth; sizeAir(); } });
  const start = () => frames(hero.kind);
  document.readyState === 'complete' ? start() : addEventListener('load', start);
  tallView.addEventListener('change', () => frames(tallView.matches ? 'tall' : 'wide'));
  const loop = t => { if (!document.querySelector('dialog[open]')) { onScroll(); drawAir(t); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  // רכיבים שעולים פנימה כשמגיעים אליהם
  addEventListener('DOMContentLoaded', () => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.portrait,.ask,.yechi,#prices>h2,#list li,.pay,.end>*').forEach(e => { e.classList.add('rise'); io.observe(e); });
  });
}
