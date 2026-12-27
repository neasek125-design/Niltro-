// Which rendered panorama shows a given seat. K-side seats use the mirrored A-side render.
import { seats } from './layout.js';
const MIRROR = { K: 'A', J: 'B', H: 'C', G: 'D' };
export async function loadIndex() { return new Set(await (await fetch('pano/index.json')).json()); }
export function viewFor(s, have, bed) {
  // the three-seat block in rows 29-30 has no A side to mirror, so it has renders of its own
  if (!bed && s.row > 28 && s.row < 31) for (const id of [s.id, '30' + s.letter]) if (have.has(id)) return { id, flip: false, exact: id === s.id };
  const l = MIRROR[s.letter] || s.letter, flip = l !== s.letter, tail = bed ? '_bed' : '';
  const own = s.row + l, options = [own];
  if (s.cls === 'biz') options.push((s.even ? 4 : 3) + l, (s.even ? 2 : 3) + l);
  else if (s.cls === 'prem') options.push(...(s.row === 10 ? [] : ['12' + l]));
  else {
    if (s.row === 30 || s.row === 29) options.push('30' + l);
    if (s.row === 36) options.push('24' + l);
    if (s.wall && !s.window) options.push('46A');
    options.push('24' + l);
  }
  options.push((s.cls === 'prem' ? 12 : 24) + l);
  const id = options.map(o => o + tail).find(o => have.has(o));
  return id && { id, flip, exact: id === own + tail };
}
export const wingFor = (s, wings) => wings.reduce((a, b) => (Math.abs(b - s.z) < Math.abs(a - s.z) ? b : a), wings[0]);
export { seats };
