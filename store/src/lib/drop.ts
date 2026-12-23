import { drops, type Product } from "./products";
/** Drops open at 20:00 in Israel. Resolve the wall-clock time to an instant, summer time included. */
export function dropAt(p: Product) {
  const guess = new Date(`${p.released}T20:00:00Z`);
  const local = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", hour: "numeric", hourCycle: "h23" }).format(guess);
  let off = Number(local) - 20; if (off < 0) off += 24;
  return new Date(guess.getTime() - off * 3600e3);
}
export const isLocked = (p: Product, now = Date.now()) => dropAt(p).getTime() > now;
export const nextDrop = (now = Date.now()) => drops.find((p) => isLocked(p, now));

export function downloadIcs(p: Product, title: string, url: string) {
  const f = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, "");
  const a = dropAt(p), b = new Date(a.getTime() + 30 * 60e3);
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NEITHER//Drops//EN", "BEGIN:VEVENT", `UID:${p.slug}@neither`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(a)}`, `DTEND:${f(b)}`, `SUMMARY:${title}`, `URL:${url}`, "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const u = URL.createObjectURL(new Blob([body], { type: "text/calendar" })), l = document.createElement("a");
  l.href = u; l.download = `${p.slug}.ics`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
