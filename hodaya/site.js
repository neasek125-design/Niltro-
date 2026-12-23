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
const box = $('result'), film = $('film');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let turn = 0, current = null; // turn מוודא שתוצאה של פתיחה קודמת לא תופיע בפתיחה חדשה

$('form').addEventListener('submit', e => {
  e.preventDefault();
  const vols = Object.keys(BOOKS), volume = +vols[random(vols.length)], page = FIRST_PAGE + random(LAST_PAGE - FIRST_PAGE + 1);
  current = { volume, page, book: BOOKS[volume], name: $('ig-name').value.trim(), mother: $('ig-mother').value.trim(), question: $('ig-question').value.trim() };
  const mine = ++turn;
  box.classList.remove('done'); $('answer').hidden = true; $('page').replaceChildren(); $('attach').checked = false;
  $('wait').textContent = `${current.name}, הספר נפתח...`;
  box.showModal(); box.scrollTop = 0;
  let shown = false;
  const show = () => { if (shown || mine !== turn) return; shown = true; answer(mine); };
  if (calm.matches) { film.poster = 'assets/book-open.jpg'; return void setTimeout(show, 600); }
  film.currentTime = 0; film.onended = () => setTimeout(show, 350);
  film.play().catch(() => setTimeout(show, 1500));
  setTimeout(show, 8000); // אם הסרטון לא נטען
});

function answer(mine) {
  const { volume, page, book } = current;
  $('ref').textContent = `אגרות קודש, כרך ${hebrew(volume)}, עמוד ${page}`;
  $('read').href = link(book, page); message();
  box.classList.add('done'); $('answer').hidden = false; $('rTitle').focus({ preventScroll: true });
  preview(mine, book, page);
}
const link = (book, page) => `https://hebrewbooks.org/pdfpager.aspx?req=${book}&pgnum=${page}`;

function message() {
  const c = current; if (!c) return;
  let t = `שלום הודיה 😊\nהדף שיצא לי הוא אגרות קודש כרך ${hebrew(c.volume)} עמוד ${c.page}\nאפשר לתאם איתך פיענוח של הדף בשיחה או בוואטסאפ?\nקישור לדף: ${link(c.book, c.page)}`;
  if ($('attach').checked) t += `\n\nשמי: ${c.name}\nשם האם: ${c.mother}\nהשאלה שלי: ${c.question}`;
  $('send').href = wa(t);
}
$('attach').onchange = message;

// מנסה להציג את הדף גם כאן. אם HebrewBooks לא מאפשר, הכפתור "לקריאת הדף בספר" תמיד עובד.
function preview(mine, book, page) {
  const file = `www.hebrewbooks.org/pagefeed/hebrewbooks_org_${book}_${page}.png`;
  const tryImage = src => new Promise((ok, no) => {
    const i = new Image(); i.referrerPolicy = 'origin'; i.alt = 'הדף שנפתח באגרות קודש'; i.onload = () => ok(i); i.onerror = no; i.src = src;
  });
  tryImage('https://' + file).catch(() => tryImage('https://wsrv.nl/?url=' + file)).then(i => { if (mine === turn) $('page').replaceChildren(i); }).catch(() => {
    if (mine !== turn || innerWidth < 900) return;
    $('page').replaceChildren(make('iframe', { src: link(book, page), title: 'הדף באתר HebrewBooks' }));
  });
}

$('close').onclick = () => box.close();
box.addEventListener('close', () => { turn++; film.pause(); $('page').replaceChildren(); });
