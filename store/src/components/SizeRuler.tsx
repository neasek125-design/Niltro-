"use client";
import { motion } from "motion/react";
import { useRef } from "react";
import { fmt } from "@/lib/i18n";
import { SIZES, footMm, uk, usMen } from "@/lib/products";
import { tick } from "@/lib/sound";
import { useT } from "./Ctx";
import { Print } from "./Print";

/** Sizes sit on a foot ruler. Slide along it and the footprint beside it grows to match. */
export function SizeRuler({ value, onChange, gone, compact }: { value: number | null; onChange: (n: number) => void; gone: number[]; compact?: boolean }) {
  const t = useT(), row = useRef<HTMLDivElement>(null), drag = useRef(false);
  const pick = (n: number) => { if (gone.includes(n) || n === value) return; tick(); onChange(n); };
  const at = (x: number) => {
    const b = Array.from(row.current!.children) as HTMLElement[];
    const i = b.reduce((m, e, k) => { const r = e.getBoundingClientRect(), d = Math.abs(r.x + r.width / 2 - x); return d < m[1] ? [k, d] : m; }, [0, 1e9])[0];
    pick(SIZES[i]);
  };
  const live = SIZES.filter((s) => !gone.includes(s));
  return (
    <div className="flex items-end gap-3 md:gap-4">
      {!compact && <motion.div aria-hidden="true" className="shrink-0 origin-bottom w-[34px] md:w-[52px]" animate={{ scale: value ? 0.72 + ((value - 36) / 11) * 0.28 : 0.72, opacity: value ? 1 : 0.35 }} transition={{ type: "spring", stiffness: 300, damping: 17 }}><Print className="w-full h-auto" width={8.6} /></motion.div>}
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline min-h-[1.6em] mb-2" aria-live="polite">
          <span className="font-semibold">{value ? <>EU {value} <span className="soft font-normal" dir="ltr">US {usMen(value)} / UK {uk(value)}</span></> : t.product.sizeHint}</span>
          {value && <span className="soft num text-[15px]">{fmt(t.product.foot, { n: (footMm(value) / 10).toFixed(1) })}</span>}
        </div>
        <div ref={row} role="radiogroup" aria-label={t.product.size} dir="ltr" className="relative flex touch-pan-y select-none border-b-[3px] border-ink"
          onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); at(e.clientX); }}
          onPointerMove={(e) => drag.current && at(e.clientX)} onPointerUp={() => (drag.current = false)} onPointerCancel={() => (drag.current = false)}>
          {SIZES.map((s) => { const off = gone.includes(s), on = s === value; return (
            <button key={s} type="button" role="radio" aria-checked={on} aria-disabled={off} aria-label={off ? fmt(t.product.gone, { n: s }) : `EU ${s}`} tabIndex={on || (!value && s === live[0]) ? 0 : -1}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
                if (d) { e.preventDefault(); const i = live.indexOf(s) + d; if (live[i]) { pick(live[i]); (row.current!.children[SIZES.indexOf(live[i])] as HTMLElement).focus(); } }
                if (e.key === " " || e.key === "Enter") { e.preventDefault(); pick(s); }
              }}
              className="relative flex-1 h-[74px] flex flex-col items-center justify-start font-semibold num">
              <motion.span className="relative z-10 pt-1" animate={{ scale: on ? 1.55 : 1, y: on ? -2 : 6, opacity: off ? 0.42 : 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }} style={{ textDecoration: off ? "line-through" : "none" }}>{s}</motion.span>
              <motion.span className="absolute bottom-0 w-[3px] bg-ink origin-bottom" animate={{ height: on ? 34 : 15, opacity: off ? 0.35 : 1 }} transition={{ type: "spring", stiffness: 420, damping: 16 }} />
              <span className="absolute bottom-0 start-full w-px h-[9px] bg-ink opacity-50 last:hidden" />
            </button>
          ); })}
        </div>
      </div>
    </div>
  );
}
