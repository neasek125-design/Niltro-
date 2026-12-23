import raw from "@/data/colorways.json";
import type { L } from "./i18n";

export type ShoeId = "interval" | "idle" | "apogee" | "scree";
export type Palette = Record<string, string>;

const { derive, colorways } = raw as unknown as {
  derive: Record<string, string>;
  colorways: Record<string, { shoe: ShoeId; world: string; pal: Palette }>;
};

/** A short palette names a few zones; every other zone inherits along `derive`. Same rule as studio/scene.py. */
export function fillPalette(p: Palette): Palette {
  const d: Palette = { ...p };
  for (const [z, src] of Object.entries(derive)) d[z] ??= d[src];
  d.perf ??= "#0c0c0e";
  return d;
}

export interface Silhouette {
  id: ShoeId;
  name: string;
  weight: number; // g, EU 42
  heel: number; // stack, mm
  drop: number; // mm
  gap: number; // the air gap at the heel, mm
  use: "run" | "street" | "trail";
  line: L;
  body: L;
  materials: { en: string[]; he: string[] };
}

export const silhouettes: Record<ShoeId, Silhouette> = {
  interval: {
    id: "interval", name: "Interval", weight: 248, heel: 50, drop: 12, gap: 10, use: "run",
    line: { en: "The road shoe. Most of the sole is air you can see through.", he: "נעל הכביש. חלק גדול מהסוליה הוא אוויר שרואים דרכו." },
    body: {
      en: "Two foam decks joined at the forefoot and left open at the heel, with a curved plate floating between them. The heel closes when you land and opens when you leave.",
      he: "שתי שכבות קצף שמחוברות בקדמת כף הרגל ופתוחות בעקב, וביניהן פלטה מעוקלת שמרחפת. העקב נסגר בנחיתה ונפתח בניתוק.",
    },
    materials: { en: ["Open knit upper", "Suede toe and lacing cage", "Moulded heel shell", "Split foam midsole", "Curved plate"], he: ["גפה סרוגה פתוחה", "זמש בחרטום ובשרוכים", "עקב יצוק", "סוליית ביניים מפוצלת", "פלטה מעוקלת"] },
  },
  idle: {
    id: "idle", name: "Idle", weight: 342, heel: 36, drop: 7, gap: 4, use: "street",
    line: { en: "The court shoe, for standing around beautifully.", he: "נעל המגרש, לעמידה יפה במקום." },
    body: {
      en: "Full-grain leather on a low cupsole with one thin line of daylight at the heel. Punched toe, double stitching, nothing you have to explain.",
      he: "עור מלא על סוליה נמוכה, עם קו דק אחד של אור בעקב. חרטום מחורר, תפירה כפולה, ושום דבר שצריך להסביר.",
    },
    materials: { en: ["Full-grain leather upper", "Punched toe box", "Double-stitched overlays", "Gum cupsole", "Terry sockliner"], he: ["גפת עור מלא", "חרטום מחורר", "תפירה כפולה", "סוליית גומי טבעי", "מדרס מגבת"] },
  },
  apogee: {
    id: "apogee", name: "Apogee", weight: 418, heel: 44, drop: 11, gap: 8, use: "street",
    line: { en: "The high-top. Named for the furthest point from the ground.", he: "הגבוהה. על שם הנקודה הרחוקה ביותר מהקרקע." },
    body: {
      en: "Eight rows of lacing and a strap that crosses the ankle. The collar is padded deep, so it holds without being pulled tight.",
      he: "שמונה שורות שרוכים ורצועה שחוצה את הקרסול. הצווארון מרופד לעומק, כך שהוא מחזיק בלי שצריך למתוח.",
    },
    materials: { en: ["Leather and suede upper", "Ankle strap", "Deep padded collar", "Split foam midsole", "Curved plate"], he: ["גפת עור וזמש", "רצועת קרסול", "צווארון בריפוד עמוק", "סוליית ביניים מפוצלת", "פלטה מעוקלת"] },
  },
  scree: {
    id: "scree", name: "Scree", weight: 312, heel: 56, drop: 16, gap: 12, use: "trail",
    line: { en: "The trail shoe, with the largest gap we make.", he: "נעל השטח, עם המרווח הגדול ביותר שלנו." },
    body: {
      en: "A moulded rand runs all the way round to keep stones out. Below it, deep lugs cut in the same whorl as every NEITHER sole, only wider.",
      he: "דופן יצוקה מקיפה את כל הנעל ומשאירה אבנים בחוץ. מתחתיה, בליטות עמוקות באותה טביעה של כל סוליית NEITHER, רק רחבה יותר.",
    },
    materials: { en: ["Open knit upper", "Moulded rand", "Speed laces with toggle", "8.5 mm lugs", "Split foam midsole"], he: ["גפה סרוגה פתוחה", "דופן יצוקה", "שרוכים מהירים עם תפס", "בליטות 8.5 מ״מ", "סוליית ביניים מפוצלת"] },
  },
};

export interface Product {
  slug: string;
  shoe: ShoeId;
  silhouette: Silhouette;
  colour: L;
  tone: Tone; // for filtering
  price: number;
  world: string;
  palette: Palette;
  released: string; // ISO date
  rank?: number; // trending position
  edition?: number; // limited run
  soldOut: number[]; // EU sizes
}
export type Tone = "red" | "white" | "black" | "green" | "blue" | "sand";

const row = (slug: string, en: string, he: string, tone: Tone, price: number, released: string, x: Partial<Product> = {}): Product => {
  const c = colorways[slug];
  return { slug, shoe: c.shoe, silhouette: silhouettes[c.shoe], colour: { en, he }, tone, price, world: c.world, palette: fillPalette(c.pal), released, soldOut: [], ...x };
};

export const products: Product[] = [
  row("interval-flare", "Flare", "אבוקה", "red", 890, "2026-12-03", { rank: 1, soldOut: [37, 46] }),
  row("scree-fern", "Fern", "שרך", "green", 950, "2026-12-10", { rank: 4, soldOut: [36] }),
  row("idle-lichen", "Lichen", "חזזית", "green", 690, "2026-12-17", { soldOut: [44, 45] }),
  row("apogee-cobalt", "Cobalt", "קובלט", "blue", 990, "2026-12-17", { rank: 2, soldOut: [36, 47] }),
  row("interval-salt", "Salt", "מלח", "white", 890, "2026-10-22", { rank: 3, soldOut: [40] }),
  row("idle-chalk", "Chalk", "גיר", "white", 690, "2026-09-10", { rank: 5, soldOut: [] }),
  row("scree-khamsin", "Khamsin", "חמסין", "sand", 950, "2026-10-08", { soldOut: [47] }),
  row("idle-brick", "Brick", "לבנה", "red", 720, "2026-11-05", { soldOut: [38, 39] }),
  row("apogee-bone", "Bone", "עצם", "sand", 1090, "2026-11-19", { soldOut: [37] }),
  row("interval-tar", "Tar", "זפת", "black", 1190, "2026-12-24", { edition: 700, soldOut: [36, 37, 47] }),
  row("apogee-ink", "Ink", "דיו", "black", 1290, "2026-12-31", { edition: 400, soldOut: [36, 45] }),
  row("scree-glacier", "Glacier", "קרחון", "blue", 1240, "2027-01-07", { edition: 550, soldOut: [] }),
];

export const bySlug = (s: string) => products.find((p) => p.slug === s);
export const drops = products.filter((p) => p.edition);
export const arrivals = products.filter((p) => !p.edition).sort((a, b) => b.released.localeCompare(a.released)).slice(0, 4);
export const trending = products.filter((p) => p.rank).sort((a, b) => a.rank! - b.rank!);
export const SIZES = [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47];
/** Paris points: EU size = 1.5 x last length in cm, last = foot + 1.5 cm */
export const footMm = (eu: number) => Math.round((eu / 1.5 - 1.5) * 10);
export const usMen = (eu: number) => eu - 33;
export const uk = (eu: number) => eu - 33.5;

export const shot = (slug: string, view: "quarter" | "side" = "quarter") => `/shots/${slug}-${view}.webp`;
export const spin = (slug: string) => `/shots/${slug}-spin.webp`;

/** User-facing colour zones for the customiser -> material zones they drive */
export const buildZones: Record<string, string[]> = {
  upper: ["upper", "tongue"],
  overlay: ["overlay", "eyestay", "counter", "strap"],
  sole: ["midsole", "midsole2"],
  tread: ["outsole"],
  plate: ["plate", "pull", "aglet", "label"],
  laces: ["laces", "eyelet"],
};
export const dyes: { id: string; hex: string; name: L }[] = [
  { id: "a", hex: "#efece4", name: { en: "Salt", he: "מלח" } },
  { id: "b", hex: "#c9b48f", name: { en: "Dune", he: "חולה" } },
  { id: "c", hex: "#d8982c", name: { en: "Khamsin", he: "חמסין" } },
  { id: "d", hex: "#e2582a", name: { en: "Ember", he: "גחלת" } },
  { id: "e", hex: "#c4281a", name: { en: "Flare", he: "אבוקה" } },
  { id: "f", hex: "#e5a39c", name: { en: "Dusk", he: "דמדומים" } },
  { id: "g", hex: "#6b1522", name: { en: "Oxblood", he: "דם שור" } },
  { id: "h", hex: "#b7a6d4", name: { en: "Haze", he: "אובך" } },
  { id: "i", hex: "#2342c4", name: { en: "Cobalt", he: "קובלט" } },
  { id: "j", hex: "#a9c0ce", name: { en: "Altitude", he: "גובה" } },
  { id: "k", hex: "#1f5a3c", name: { en: "Fern", he: "שרך" } },
  { id: "l", hex: "#c5c65a", name: { en: "Lichen", he: "חזזית" } },
  { id: "m", hex: "#8a8a8e", name: { en: "Basalt", he: "בזלת" } },
  { id: "n", hex: "#1a191c", name: { en: "Tar", he: "זפת" } },
];

/** "a-n---" style code: one dye id per build zone, "-" = factory colour */
export type Build = Record<string, string>; // zone -> dye id
export const encodeBuild = (b: Build) => Object.keys(buildZones).map((z) => b[z] ?? "-").join("");
export const decodeBuild = (s: string | null): Build => {
  const b: Build = {};
  Object.keys(buildZones).forEach((z, i) => { const c = s?.[i]; if (c && dyes.some((d) => d.id === c)) b[z] = c; });
  return b;
};
export function applyBuild(p: Palette, b: Build): Palette {
  const out = { ...p };
  for (const [z, id] of Object.entries(b)) for (const m of buildZones[z]) out[m] = dyes.find((d) => d.id === id)!.hex;
  return out;
}
/** the factory colour shown for a build zone */
export const zoneHex = (p: Product, b: Build, z: string) => (b[z] ? dyes.find((d) => d.id === b[z])!.hex : p.palette[buildZones[z][0]]);
