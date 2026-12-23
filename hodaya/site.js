'use strict';
const PHONE = '972543413608';

// ---------- מחירון: כאן משנים שמות, תיאורים ומחירים ----------
const PRICES = [
  { name: 'שאלת וואטסאפ', text: 'שלחי שאלה בכתב ותקבלי מענה מהאגרות עם הסבר קצר', price: 80 },
  { name: 'שיחה של שעה', text: 'שיחה עמוקה ואישית עם פתיחת אגרות קודש וליווי מלא', price: 250 },
  { name: 'שיחה של שעה ועוד 2 שאלות', text: 'שיחה של שעה, ובנוסף שתי שאלות וואטסאפ לפי בחירתך', price: 320, best: 'מבצע מיוחד, במקום 410 ₪ בנפרד' },
  { name: 'שיחה של שעה וחצי', text: 'שיחה מורחבת לנושאים מעמיקים, עם זמן לעיבוד ורפלקציה', price: 300 },
];

// ---------- הכרכים ב-HebrewBooks: מספר כרך ומזהה הספר ----------
// כרכים 5 ו-6 הוסרו: באתר הקודם הם הובילו בטעות לכרך 7. כשיהיה מזהה נכון, מוסיפים כאן שורה.
const BOOKS = {
  1: 15875, 2: 15907, 3: 15950, 4: 15951, 7: 15887, 8: 15860, 9: 15841, 10: 15900, 11: 15895, 12: 58797,
  13: 15941, 14: 58798, 15: 15912, 16: 15827, 17: 15843, 18: 15924, 19: 15892, 20: 15947, 21: 15914, 22: 15937,
  23: 15913, 24: 15631, 25: 15809, 26: 15935, 27: 15954, 28: 15872, 29: 58800, 30: 58801, 31: 58802, 32: 58803,
};
const FIRST_PAGE = 15, LAST_PAGE = 194;

// ---------- סריקות ששמורות באתר עצמו ----------
// כרך שיש לו תמונות בתיקייה pages/<כרך>/<עמוד>.webp נרשם כאן, והדף הסרוק מופיע בתוך הספר ובזכוכית המגדלת.
// בכרך שלא רשום כאן מודפסים בספר מספרי הכרך והעמוד, והכפתור "לקריאת המכתב" פותח את HebrewBooks.
const SCANS = []; // למשל: [1, 2, 3]

const PHOTO = 'https://upload.wikimedia.org/wikipedia/commons/6/61/Rabbi_Menachem_Mendel_Schneerson2_crop.jpg';

const $ = id => document.getElementById(id);
const wa = text => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const random = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;

function hebrew(n) { // 7 -> ז׳, 15 -> ט״ו
  const tens = ['', 'י', 'כ', 'ל'], ones = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
  const s = n === 15 ? 'טו' : n === 16 ? 'טז' : tens[Math.floor(n / 10)] + ones[n % 10];
  return s.length === 1 ? s + '׳' : s.slice(0, -1) + '״' + s.slice(-1);
}

document.querySelectorAll('[data-wa]').forEach(a => Object.assign(a, { href: wa(a.dataset.wa), target: '_blank', rel: 'noopener' }));
document.querySelectorAll('[data-rebbe]').forEach(i => { i.onerror = () => i.classList.add('none'); i.src = PHOTO; });
$('list').append(...PRICES.map(p => make('li', { className: p.best ? 'best' : '' },
  make('div', {}, make('h3', { textContent: p.name }), make('p', { textContent: p.text }), ...(p.best ? [make('small', { textContent: p.best })] : [])),
  make('span', { className: 'price', textContent: `${p.price} ₪` }),
  make('a', { href: wa(`שלום הודיה, אשמח לתאם: ${p.name} (${p.price} ₪)`), target: '_blank', rel: 'noopener', textContent: 'לתיאום', ariaLabel: `לתיאום ${p.name} בוואטסאפ` }))));

// ---------- פתיחת האגרות ----------
const box = $('result');
const book = new Stage(box.querySelector('[data-stage]'));
let turn = 0, current = null; // turn מוודא שתוצאה של פתיחה קודמת לא תופיע בפתיחה חדשה

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const vols = Object.keys(BOOKS), volume = +vols[random(vols.length)], page = FIRST_PAGE + random(LAST_PAGE - FIRST_PAGE + 1);
  current = { volume, page, book: BOOKS[volume], name: $('ig-name').value.trim(), mother: $('ig-mother').value.trim(), question: $('ig-question').value.trim() };
  const mine = ++turn;
  box.classList.remove('done'); $('answer').hidden = true; $('lens').hidden = true; $('attach').checked = false;
  const leaf = $('leaf'); leaf.classList.remove('ink');
  // מה שמודפס על הדף הימני בספר
  leaf.replaceChildren(make('small', { textContent: 'אגרות קודש' }), make('b', { textContent: `כרך ${hebrew(volume)}` }), document.createElement('hr'),
    make('small', { textContent: 'עמוד' }), make('strong', { textContent: page }));
  $('wait').textContent = 'הספר נפתח';
  box.showModal(); book.fit(); far();
  const sharp = $('sharp'); sharp.onload = () => sharp.classList.add('ok'); sharp.src = `assets/book/close-${book.kind}.webp`;
  if (SCANS.includes(volume)) {
    const i = new Image(); i.alt = ''; i.onload = () => { if (mine === turn) leaf.replaceChildren(i); }; i.src = scan(current);
  }
  await book.play(CALM ? 0 : 3400);
  if (mine !== turn) return;
  leaf.classList.add('ink');
  await new Promise(r => setTimeout(r, CALM ? 0 : 1300));
  if (mine === turn) answer();
});

function answer() {
  const { volume, page, book } = current;
  $('ref').textContent = `אגרות קודש, כרך ${hebrew(volume)}, עמוד ${page}`;
  message(); $('out').href = link(book, page);
  box.classList.add('done'); $('answer').hidden = false; $('answer').scrollTop = 0; $('rTitle').focus({ preventScroll: true });
  $('lens').hidden = false; aim();
}
const link = (book, page) => `https://hebrewbooks.org/pdfpager.aspx?req=${book}&pgnum=${page}`;

function message() {
  const c = current; if (!c) return;
  let t = `שלום הודיה 😊\nהדף שיצא לי הוא אגרות קודש כרך ${hebrew(c.volume)} עמוד ${c.page}\nאפשר לתאם איתך פיענוח של הדף בשיחה או בוואטסאפ?\nקישור לדף: ${link(c.book, c.page)}`;
  if ($('attach').checked) t += `\n\nשמי: ${c.name}\nשם האם: ${c.mother}\nהשאלה שלי: ${c.question}`;
  $('send').href = wa(t);
}
$('attach').onchange = message;

// ---------- זכוכית מגדלת: המצלמה מתקרבת אל הדף שבספר ----------
const scan = c => `pages/${c.volume}/${c.page}.webp`;
const near = $('near'), touch = new Map();
let view = null, moving = 0; // view: z הגדלה, to המקום במסך של מרכז הדף
function aim() { const [a, , c] = book.corners(); $('lens').style.left = (a[0] + c[0]) / 2 + 'px'; $('lens').style.top = a[1] + (c[1] - a[1]) * .86 + 'px'; }
function close() { // המצב שבו הדף ממלא את המסך
  const q = book.corners(), xs = q.map(p => p[0]), ys = q.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
  const W = box.clientWidth, H = box.clientHeight - 84;
  return { c: [(l + r) / 2, (t + b) / 2], fit: Math.min(W * .97 / (r - l), H * .96 / (b - t)), mid: [W / 2, H / 2], half: [(r - l) / 2, (b - t) / 2] };
}
function put() { // גבולות גרירה: הדף לא בורח מהמסך
  const n = close(); view.z = clamp(view.z, n.fit, n.fit * 4);
  for (const i of [0, 1]) { const room = Math.max(0, n.half[i] * view.z - n.mid[i] * .96); view.to[i] = clamp(view.to[i], n.mid[i] - room, n.mid[i] + room); }
  book.zoom(view.z, n.c, view.to);
}
function glide(from, to, done) {
  const n = close(), a = view || { z: n.fit, to: n.mid }, id = ++moving, t0 = performance.now(), ms = CALM ? 1 : 1300;
  const tick = now => {
    if (id !== moving) return;
    const x = clamp((now - t0) / ms), e = x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, k = from + (to - from) * e;
    book.zoom(a.z ** k, n.c, n.c.map((v, i) => v + (a.to[i] - v) * k));
    if (x < 1) requestAnimationFrame(tick); else done();
  };
  requestAnimationFrame(tick);
}
function magnify() {
  $('lens').hidden = true; box.classList.add('near'); view = null;
  glide(0, 1, () => { const n = close(); view = { z: n.fit, to: [...n.mid] }; near.hidden = false; $('back').focus({ preventScroll: true }); });
}
function far() { moving++; view = null; touch.clear(); near.hidden = true; box.classList.remove('near'); book.zoom(); }
function back() { near.hidden = true; glide(1, 0, () => { far(); $('lens').hidden = false; aim(); $('lens').focus({ preventScroll: true }); }); }
function scaleAt(f, p) { const was = view.z, n = close(); view.z = clamp(was * f, n.fit, n.fit * 4); f = view.z / was; view.to = view.to.map((v, i) => p[i] + (v - p[i]) * f); put(); }
$('lens').onclick = $('read').onclick = magnify; $('back').onclick = back;
near.onclick = e => { const z = +e.target.dataset.z; if (z && view) scaleAt(z > 0 ? 1.5 : 1 / 1.5, close().mid); };

// גרירה, צביטה וגלגלת
const canvas = box.querySelector('.stage');
canvas.onpointerdown = e => { if (view) { touch.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); } };
canvas.onpointermove = e => {
  if (!view || !touch.has(e.pointerId)) return;
  const old = touch.get(e.pointerId), now = [e.clientX, e.clientY], other = [...touch].find(([id]) => id !== e.pointerId);
  touch.set(e.pointerId, now);
  if (other) { const o = other[1]; scaleAt(Math.hypot(now[0] - o[0], now[1] - o[1]) / (Math.hypot(old[0] - o[0], old[1] - o[1]) || 1), [(now[0] + o[0]) / 2, (now[1] + o[1]) / 2]); }
  else { view.to = view.to.map((v, i) => v + now[i] - old[i]); put(); }
};
canvas.onpointerup = canvas.onpointercancel = e => touch.delete(e.pointerId);
canvas.addEventListener('wheel', e => { if (view) { e.preventDefault(); scaleAt(Math.exp(-e.deltaY / 500), [e.clientX, e.clientY]); } }, { passive: false });

box.addEventListener('cancel', e => { if (box.classList.contains('near')) { e.preventDefault(); if (view) back(); } }); // Esc חוזר קודם מההתקרבות
addEventListener('resize', () => { if (!box.open) return; book.fit(); if (!$('lens').hidden) aim(); if (view) { const n = close(); view = { z: n.fit, to: [...n.mid] }; put(); } });

$('close').onclick = () => box.close();
box.addEventListener('close', () => { turn++; book.stop(); far(); $('lens').hidden = true; });
