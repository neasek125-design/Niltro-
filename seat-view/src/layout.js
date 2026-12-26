// Seat layout of the 271-seat 787-9 configuration (32 / 35 / 204).
// Units are metres. Nose points to -z, the cabin floor is y = 0, seat A is on -x.
export const CABINS = {
  biz: { name: 'עסקים', rows: '1–8', plan: '1-2-1', count: 32, pitch: 1.08, width: 21, z: [8.6, 18.4] },
  prem: { name: 'פרימיום', rows: '10–14', plan: '2-3-2', count: 35, pitch: 0.965, width: 19, z: [20.4, 25.8] },
  eco: { name: 'תיירים', rows: '21–50', plan: '3-3-3', count: 204, pitch: 0.787, width: 17, z: [26, 49.4] },
};
const ECO_X = { A: -2.395, B: -1.91, C: -1.425, D: -0.485, F: 0, G: 0.485, H: 1.425, J: 1.91, K: 2.395 };
const PREM_X = { A: -2.35, C: -1.79, D: -0.56, F: 0, G: 0.56, H: 1.79, K: 2.35 };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// Windows that published seat guides report as missing or blocked.
const NO_WINDOW = new Set(['30K', '46A', '46K', '35A', '35K']);

export const seats = [];
const add = (row, letter, cls, x, z, extra = {}) => {
  const id = row + letter;
  const wall = letter === 'A' || letter === 'K';
  seats.push({ id, row, letter, cls, x, z, i: seats.length, wall, window: wall && !NO_WINDOW.has(id), ...extra });
};
for (const r of range(1, 8)) {
  const z = 10.2 + (r - 1) * 1.08, even = r % 2 === 0;
  // Even rows: outer seats against the window. Odd rows: outer seats on the aisle, centre pair together.
  const side = even ? 2.32 : 1.74, mid = even ? 0.69 : 0.31;
  add(r, 'A', 'biz', -side, z, { even }); add(r, 'D', 'biz', -mid, z, { even });
  add(r, 'G', 'biz', mid, z, { even }); add(r, 'K', 'biz', side, z, { even });
}
for (const r of range(10, 14)) for (const l in PREM_X) add(r, l, 'prem', PREM_X[l], 21.45 + (r - 10) * 0.965, { front: r === 10 });
export const ecoZ = r => (r < 31 ? 27.0 + (r - 21) * 0.787 : 36.95 + (r - 35) * 0.787);
for (const r of [...range(21, 30), ...range(35, 50)]) {
  const letters = r === 29 || r === 30 ? 'HJK' : r === 35 || r === 36 ? 'ABCHJK' : r >= 49 ? 'DFG' : 'ABCDFGHJK';
  for (const l of letters) add(r, l, 'eco', ECO_X[l], ecoZ(r), { front: r === 21 || r === 35 || (r === 37 && 'DFG'.includes(l)) });
}
export const byId = Object.fromEntries(seats.map(s => [s.id, s]));

export const DOORS = [7.0, 19.45, 35.55, 50.3];
// Lavatories and galleys, as [x0, x1, z0, z1]. Positions are approximate.
export const LAVS = [
  [-2.7, -1.38, 7.75, 8.3], [1.38, 2.7, 7.75, 8.3],
  [-0.78, 0.78, 18.95, 20.1],
  [-2.7, -1.2, 33.05, 34.75], [-0.74, 0.74, 33.05, 34.75],
  [-0.74, 0.74, 36.1, 37.35],
  [-2.7, -1.25, 48.45, 49.55], [1.25, 2.7, 48.45, 49.55],
];
export const GALLEYS = [[-0.78, 0.78, 7.6, 8.35], [-0.76, 0.76, 49.7, 51]];
// Thin partitions, as [x0, x1, z].
export const WALLS = [
  [-2.7, -1.52, 20.4], [1.52, 2.7, 20.4], [-0.86, 0.86, 20.4],
  [-2.7, -1.2, 26.05], [1.2, 2.7, 26.05], [-0.74, 0.74, 26.05],
  [1.2, 2.7, 34.85], [-2.7, -1.38, 8.42], [1.38, 2.7, 8.42], [-0.86, 0.86, 8.42],
];
export const aisleX = s => (Math.sign(s.x || (s.i % 2 ? 1 : -1))) * (s.cls === 'biz' ? 1.215 : s.cls === 'prem' ? 1.17 : 0.955);

export function facts(s) {
  const abreast = seats.filter(o => o.row === s.row).sort((a, b) => a.x - b.x);
  const n = abreast.indexOf(s), gap = s.cls === 'eco' ? 0.6 : 0.7;
  const left = abreast[n - 1], right = abreast[n + 1];
  const aisle = s.cls === 'biz' || !left && !s.wall || !right && !s.wall
    || (left && s.x - left.x > gap) || (right && right.x - s.x > gap);
  let toAisle = 0;
  if (!aisle) toAisle = s.wall && s.cls === 'eco' ? 2 : 1;
  const lav = Math.min(...LAVS.map(([a, b, c, d]) => Math.hypot(Math.max(c - s.z, 0, s.z - d), Math.max(a - s.x, 0, s.x - b))));
  const wing = s.z > 21 && s.z < 38;
  const place = s.id === '30K' || s.id.startsWith('46') && s.wall ? 'ליד הקיר, בלי חלון'
    : s.row === 35 && s.wall ? 'ליד הקיר, החלון חסום על ידי הדלת'
    : s.wall ? (wing ? 'חלון, רואים את הכנף' : 'חלון, מבט פתוח') : aisle ? 'מעבר' : 'אמצע';
  const notes = [];
  if (s.cls === 'biz') {
    if (s.wall) notes.push(s.even ? 'מושב צמוד לחלון, והשידה מפרידה בינכם לבין המעבר.' : 'השידה בצד החלון, והמושב קרוב יותר למעבר.');
    else notes.push(s.even ? 'שידה מפרידה בינכם לבין המושב הסמוך. מתאים לטסים לבד.' : 'שני המושבים צמודים. מתאים לזוג.');
    if (s.row === 1 || s.row === 8) notes.push('קרוב למטבח ולשירותים, אז תיתכן תנועה בלילה.');
  }
  if (s.cls === 'prem' && s.front) notes.push('שורה ראשונה: אין מושב לפניכם, והמסך על המחיצה.');
  if (s.row === 21) notes.push('שורה ראשונה במחלקה, עם מקום נוסף לרגליים.');
  if (s.row === 35) notes.push(s.wall ? 'שורת יציאה. הדלת בולטת פנימה ומצמצמת את המקום לרגליים.' : 'שורת יציאה, עם הרבה מקום לרגליים.');
  if (s.row === 37 && 'DFG'.includes(s.letter)) notes.push('אין שורה לפניכם, אז יש מקום נוסף לרגליים.');
  if (s.row === 29 || s.row === 30) notes.push('בלוק של שלושה מושבים בלבד, צמוד לשירותים.');
  if (s.row >= 49) notes.push('הזנב מתחיל להיצר, ולכן יש כאן רק בלוק אמצעי.');
  if (toAisle === 2) notes.push('שני אנשים קמים כשאתם יוצאים.');
  if (toAisle === 1) notes.push('אדם אחד קם כשאתם יוצאים.');
  return { place, aisle, toAisle, lav, notes, legroom: s.front && s.cls === 'eco' };
}
