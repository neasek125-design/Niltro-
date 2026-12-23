"use client";
import { useEffect, useState } from "react";
import { useT } from "./Ctx";
/** Digits drop into place when they change. */
function Digit({ c }: { c: string }) { return <span className="inline-block overflow-clip h-[.74em] align-bottom"><span key={c} className="inline-block tick">{c}</span></span>; }
export function Countdown({ to, small, onDone }: { to: Date; small?: boolean; onDone?: () => void }) {
  const t = useT(), [n, setN] = useState<number | null>(null);
  useEffect(() => { const f = () => { const d = Math.max(0, Math.floor((to.getTime() - Date.now()) / 1000)); setN(d); if (!d) onDone?.(); }; f(); const i = setInterval(f, 1000); return () => clearInterval(i); }, [to.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = n === null ? ["--", "--", "--", "--"] : [Math.floor(n / 86400), Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60].map((x) => String(x).padStart(2, "0"));
  return (
    <div role="timer" className={`grid grid-cols-4 ${small ? "gap-4" : "gap-[2vw]"}`} dir="ltr">
      {[t.drops.days, t.drops.hours, t.drops.mins, t.drops.secs].map((l, i) => (
        <div key={l}><div className="lat d num whitespace-nowrap" style={{ fontSize: small ? "clamp(54px,7vw,110px)" : "min(24vw,56svh)", fontWeight: 900, lineHeight: 0.74 }} aria-hidden={i === 3}>{v[i].split("").map((c, k) => <Digit key={k} c={c} />)}</div><p className="mt-2 text-[15px] md:text-[17px] font-semibold text-left" dir="auto">{l}</p></div>
      ))}
      <style>{`@keyframes tick{from{transform:translateY(-105%)}60%{transform:translateY(6%)}to{transform:none}}.tick{animation:tick .42s cubic-bezier(.5,0,.3,1)}.d .tick{line-height:.74}`}</style>
    </div>
  );
}
