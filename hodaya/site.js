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
// כרך שלא רשום כאן נפתח בזכוכית המגדלת מאתר HebrewBooks.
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
  box.classList.remove('done'); $('answer').hidden = true; $('lens').hidden = true; shut(); $('attach').checked = false;
  const leaf = $('leaf'); leaf.classList.remove('ink');
  // מה שמודפס על הדף הימני בספר
  leaf.replaceChildren(make('small', { textContent: 'אגרות קודש' }), make('b', { textContent: `כרך ${hebrew(volume)}` }),
    make('div', { className: 'scan' }, make('div', {}, make('small', { textContent: 'עמוד' }), document.createElement('br'), make('strong', { textContent: page }))));
  $('wait').textContent = `${current.name}, הספר נפתח...`;
  box.showModal(); book.fit();
  if (SCANS.includes(volume)) {
    const i = new Image(); i.alt = ''; i.onload = () => { if (mine === turn) leaf.querySelector('.scan').replaceChildren(i); }; i.src = scan(current);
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
  message();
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

// ---------- זכוכית מגדלת: הדף גדל מתוך הספר למסך קריאה ----------
const scan = c => `pages/${c.volume}/${c.page}.webp`;
const reader = $('reader');
let size = 1, moving = 0;
function aim() { const [a, , c] = book.corners(); $('lens').style.left = (a[0] + c[0]) / 2 + 'px'; $('lens').style.top = a[1] + (c[1] - a[1]) * .86 + 'px'; }
function target() {
  const W = box.clientWidth, H = box.clientHeight, w = Math.min(W, W > 900 ? 940 : W), h = H - (W > 900 ? 32 : 0), x = (W - w) / 2, y = (H - h) / 2;
  return { w, h, x, y, q: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] };
}
function glide(from, to, done) {
  const t = target(), q = book.corners(), id = ++moving, t0 = performance.now(), ms = CALM ? 1 : 750;
  reader.style.width = t.w + 'px'; reader.style.height = t.h + 'px';
  const tick = now => {
    if (id !== moving) return;
    const x = clamp((now - t0) / ms), e = x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, k = from + (to - from) * e;
    reader.style.transform = pinTo(t.w, t.h, q.map((p, i) => p.map((v, n) => v + (t.q[i][n] - v) * k)));
    reader.style.opacity = clamp(k * 5); book.zoom(1 + k * 1.6, q);
    if (x < 1) requestAnimationFrame(tick); else done && done(t);
  };
  requestAnimationFrame(tick);
}
const flat = t => { reader.style.transform = `translate(${t.x}px,${t.y}px)`; };
function magnify() {
  const c = current, own = SCANS.includes(c.volume);
  $('readRef').textContent = `כרך ${hebrew(c.volume)}, עמוד ${c.page}`; $('out').href = link(c.book, c.page);
  $('zoom').hidden = !own; size = 1;
  if (own) { const i = make('img', { src: scan(c), alt: `אגרות קודש, כרך ${hebrew(c.volume)}, עמוד ${c.page}` }); $('sheet').replaceChildren(i); i.style.width = '100%'; }
  else $('sheet').replaceChildren(make('iframe', { src: link(c.book, c.page), title: `אגרות קודש, כרך ${hebrew(c.volume)}, עמוד ${c.page}` }));
  reader.hidden = false; $('lens').hidden = true;
  glide(0, 1, t => { flat(t); $('back').focus(); });
}
function shut() { moving++; reader.hidden = true; $('sheet').replaceChildren(); book.zoom(1); }
function back() { glide(1, 0, () => { shut(); $('lens').hidden = false; aim(); $('lens').focus(); }); }
$('lens').onclick = $('read').onclick = magnify; $('back').onclick = back;
$('zoom').onclick = e => {
  const z = +e.target.dataset.z, i = $('sheet').firstChild, s = $('sheet'); if (!z || !i) return;
  const was = size; size = clamp(size + z * .5, 1, 4);
  const cx = (s.scrollLeft + s.clientWidth / 2) / was, cy = (s.scrollTop + s.clientHeight / 2) / was;
  i.style.width = size * 100 + '%'; s.scrollLeft = cx * size - s.clientWidth / 2; s.scrollTop = cy * size - s.clientHeight / 2;
};
box.addEventListener('cancel', e => { if (!reader.hidden) { e.preventDefault(); back(); } }); // Esc סוגר קודם את ההגדלה
addEventListener('resize', () => { if (!box.open) return; book.fit(); if (!$('lens').hidden) aim(); if (!reader.hidden) { const t = target(); reader.style.width = t.w + 'px'; reader.style.height = t.h + 'px'; flat(t); } });

$('close').onclick = () => box.close();
box.addEventListener('close', () => { turn++; book.stop(); shut(); $('lens').hidden = true; });
