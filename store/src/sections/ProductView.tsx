"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { day, fmt, price } from "@/lib/i18n";
import { applyBuild, buildZones, bySlug, decodeBuild, dyes, encodeBuild, products, shot, zoneHex, type Build } from "@/lib/products";
import { isLocked } from "@/lib/drop";
import { flyLive } from "@/lib/fly";
import { EMBED, keyPose, live, portrait, setPose, useStage, type Pose } from "@/lib/stage";
import { tick } from "@/lib/sound";
import { useShop, useUI } from "@/lib/store";
import { gsap, useSection } from "@/lib/useSection";
import { mix, setWorld } from "@/lib/world";
import { useLang, useT } from "@/components/Ctx";
import { preloadShoe } from "@/components/preload";
import { Save } from "@/components/Shoe2D";
import { SizeRuler } from "@/components/SizeRuler";
import { TLink } from "@/components/TLink";

const VIEWS: Record<string, Partial<Pose>> = { side: { yaw: 0, pitch: 0.03, roll: 0 }, front: { yaw: 1.42, pitch: 0.22, roll: 0 }, top: { yaw: 0.0, pitch: 1.45, roll: 0.12 }, sole: { yaw: 0.0, pitch: -1.5, roll: -0.12 }, back: { yaw: -1.15, pitch: 0.16, roll: 0 } };
const START: Partial<Pose> = { yaw: 0.62, pitch: 0.2, roll: 0.06 };

function DragPad({ className }: { className: string }) {
  const t = useT(), last = useRef({ x: 0, y: 0, t: 0 });
  const D = live.drag;
  useEffect(() => () => { D.active = false; }, [D]);
  return (
    <div role="application" tabIndex={0} aria-label={t.misc.viewer} data-cursor={t.product.drag} className={`touch-pan-y select-none ${className}`}
      onPointerDown={(e) => { D.active = true; D.vy = 0; last.current = { x: e.clientX, y: e.clientY, t: performance.now() }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (!D.active) return; const l = last.current, n = performance.now(), dx = (e.clientX - l.x) * (portrait() ? 0.011 : 0.0075), dt = Math.max(8, n - l.t) / 1000; D.yaw += dx; D.vy = D.vy * 0.5 + (dx / dt) * 0.5; if (e.pointerType === "mouse") D.pitch = Math.max(-1.2, Math.min(1.2, D.pitch + (e.clientY - l.y) * 0.004)); last.current = { x: e.clientX, y: e.clientY, t: n }; }}
      onPointerUp={() => { D.active = false; if (performance.now() - last.current.t > 90) D.vy = 0; D.vy = Math.max(-9, Math.min(9, D.vy)); }} onPointerCancel={() => { D.active = false; }}
      onKeyDown={(e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); D.vy += k * 1.6; } }} />
  );
}

export function ProductView({ slug }: { slug: string }) {
  const p = bySlug(slug)!, s = p.silhouette, t = useT(), lang = useLang(), router = useRouter();
  const top = useRef<HTMLElement>(null), dye = useRef<HTMLElement>(null), spec = useRef<HTMLElement>(null), buy = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState<number | null>(null), [build, setBuild] = useState<Build>({}), [zone, setZone] = useState("upper"), [apart, setApart] = useState(false), [view, setView] = useState<string | null>(null);
  const [locked, setLocked] = useState(false), [note, setNote] = useState(""), [bar, setBar] = useState(false), [busy, setBusy] = useState(false);
  const add = useShop((x) => x.add), open = useUI((x) => x.open), webgl = useStage((x) => x.webgl);
  const custom = Object.keys(build).length > 0, palette = useMemo(() => applyBuild(p.palette, build), [p, build]);
  const st = useRef({ apart: false, view: null as string | null, active: 0 });

  useEffect(() => { setBuild(decodeBuild(new URLSearchParams(location.search).get("dye"))); setLocked(isLocked(p)); }, [p]);
  useEffect(() => { useStage.getState().show(p.shoe, palette, p.slug); }, [p, palette]);
  useEffect(() => { setWorld(p.world); setPose({ alpha: 1 }); }, [p]);
  useEffect(() => { // keep the link shareable
    const u = new URL(location.href), c = encodeBuild(build);
    if (custom) u.searchParams.set("dye", c); else if (u.searchParams.has("dye") && st.current.active) u.searchParams.delete("dye"); else return;
    window.history.replaceState(null, "", u);
  }, [build, custom]);

  const frame = (raw = 0) => {
    const m = portrait(), q = st.current, V = q.view ? VIEWS[q.view] : START, tall = p.shoe === "apogee";
    const h = innerHeight / innerWidth, flat = q.view === "top" || q.view === "sole", end = q.view === "front" || q.view === "back";
    live.oy = raw / innerHeight;
    setPose({
      ...V, x: m ? 0 : lang === "he" ? 0.14 : -0.14, y: m ? 0.185 : 0.0,
      s: q.apart ? Math.min(m ? 0.6 : 0.33, h * (m ? 0.24 : 0.40)) : (m ? 0.84 : 0.47) * (tall ? 0.86 : 1) * (end ? 1.12 : 1),
      explode: q.apart ? 1 : 0, alpha: 1, lift: 0.35, shadow: flat ? 0 : q.apart ? 0.15 : 0.7, tilt: 0.55,
    });
  };
  useSection(top, (_, raw) => { st.current.active = 1; frame(raw); }, () => { live.k = 6; setWorld(p.world); });
  useSection(dye, (pin, raw) => {
    st.current.active = 2;
    if (portrait() && raw < 0) live.oy = raw / innerHeight; // on a phone the shoe rides in with its own section
    const m = portrait(), X = lang === "he" ? -1 : 1;
    setPose(keyPose(pin, [[0, { x: m ? 0 : -0.2 * X, y: m ? 0.2 : 0, s: m ? 0.8 : 0.46, yaw: 0.35, pitch: 0.22 }], [1, { x: m ? 0 : -0.2 * X, y: m ? 0.2 : 0, s: m ? 0.8 : 0.46, yaw: 0.35 + Math.PI * 2, pitch: 0.22 }]]));
    setPose({ explode: 0, alpha: 1, shadow: 0.6, lift: 0.4, tilt: 0.7 });
  }, () => { live.k = 6; setWorld(p.world); });
  useSection(spec, () => {}, () => { setPose({ alpha: 0 }); setWorld(mix(p.world, "#ffffff", 0.18)); });
  useEffect(() => { st.current.apart = apart; st.current.view = view; if (st.current.active === 1) { live.drag.vy = 0; const f = Math.PI * 2; live.drag.yaw = ((live.drag.yaw + Math.PI) % f + f) % f - Math.PI; gsap.to(live.drag, { yaw: 0, pitch: 0, duration: 0.7, ease: "power3.out" }); frame(-(top.current?.getBoundingClientRect().top ?? 0)); } }, [apart, view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0)); io.observe(buy.current!); return () => io.disconnect(); }, []);

  const put = () => {
    if (!size || busy) return;
    setBusy(true);
    const thumb = custom && webgl ? live.shot?.() : undefined;
    add({ slug, size, ...(custom ? { build: encodeBuild(build), thumb } : {}) });
    flyLive(buy.current, thumb ?? shot(slug), () => { open("bag"); setBusy(false); });
  };
  const share = async () => {
    const url = location.href;
    try { if (portrait() && navigator.share) await navigator.share({ url, title: `NEITHER ${s.name}` }); else { await navigator.clipboard.writeText(url); setNote(t.product.shared); } } catch { /* dismissed by the visitor */ }
    setTimeout(() => setNote(""), 2400);
  };
  const siblings = products.filter((x) => x.shoe === p.shoe), near = products.filter((x) => x.shoe !== p.shoe && !x.edition).slice(0, 3);
  const label = locked ? fmt(t.product.locked, { d: day(p.released, lang) }) : size ? t.product.add : t.product.choose;
  const scale = 100 / 372; // specs drawing: 1200px photo covers 372 mm at this lens

  return (
    <>
      <section ref={top} className="act min-h-[100svh] overflow-clip" aria-labelledby="pn">
        <div aria-hidden="true" className="lat d big absolute top-[calc(66px+var(--sat))] md:top-[13svh] inset-x-0 ltr:md:right-[38%] rtl:md:left-[38%] text-center whitespace-nowrap pointer-events-none max-md:!text-[length:var(--nm)]" style={{ "--nm": `${{ interval: 33, idle: 60, apogee: 37, scree: 45 }[p.shoe]}vw`, fontSize: `min(${{ interval: 22, idle: 44, apogee: 25, scree: 30 }[p.shoe]}vw, 88svh)`, fontWeight: 900, lineHeight: 0.8 } as React.CSSProperties}>{s.name}</div>
        <DragPad className="absolute z-20 inset-x-0 top-16 h-[43svh] md:top-20 md:h-[calc(100svh-150px)] md:end-auto md:start-0 md:w-[64%]" />
        <div className="front wrap md:h-[100svh] md:min-h-[640px] md:w-[37%] md:ms-auto md:flex md:flex-col md:justify-center pt-[calc(51svh+118px)] md:pt-[70px] pb-10 grid gap-6 md:gap-[2.6svh] pointer-events-none [&>*]:pointer-events-auto">
          <div>
            <h1 id="pn" className="d d-m"><span className="lat">{s.name}</span> {p.colour[lang]}</h1>
            <p className="num text-[22px] mt-2">{price(p.price, lang)}{p.edition && <span className="soft text-[17px] ms-3">{fmt(t.product.edition, { n: p.edition })}</span>}</p>
            <p className="mt-3 max-w-[44ch]">{s.body[lang]}</p>
          </div>
          <div className="flex gap-1" role="group" aria-label={t.product.colours}>
            {siblings.map((x) => (
              <button key={x.slug} type="button" aria-label={x.colour[lang]} aria-pressed={x.slug === slug} title={x.colour[lang]} className="group relative w-[92px] pb-2" onClick={() => x.slug !== slug && router.push(`/${lang}/shoe/${x.slug}/`)}>
                <span className="absolute inset-x-1 bottom-2 h-[55%] transition-[height] duration-500 group-hover:h-[85%]" style={{ background: x.world, boxShadow: "inset 0 0 0 1.5px var(--line)" }} /><img src={shot(x.slug, "side")} alt="" width={1200} height={900} className="relative w-full" /><span className="absolute inset-x-1 bottom-0 h-[4px] bg-ink origin-center transition-transform duration-500" style={{ transform: `scaleX(${x.slug === slug ? 1 : 0})` }} />
              </button>
            ))}
          </div>
          <SizeRuler value={size} onChange={setSize} gone={p.soldOut} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <button ref={buy} type="button" className="btn grow" disabled={locked || !size || busy} onClick={put}>{label}</button>
            <Save slug={slug} label />
          </div>
        </div>
        <div className="front wrap !absolute md:bottom-8 md:start-0 md:w-[62%] flex flex-wrap items-center justify-center gap-x-6 gap-y-1 max-md:absolute max-md:inset-x-0 max-md:top-[51svh] text-[17px] font-semibold">
          <div className="flex gap-x-5 gap-y-1 flex-wrap justify-center" role="group" aria-label={t.product.walk}>
            {Object.keys(VIEWS).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { tick(); setApart(false); setView(view === v ? null : v); }} className={`min-h-[44px] ${view === v ? "lnk" : ""}`}>{t.product.views[v]}</button>)}
          </div>
          {webgl !== false && <button type="button" aria-pressed={apart} className="chip" onClick={() => { tick(); setView(null); setApart(!apart); }}>{apart ? t.product.assemble : t.product.explode}</button>}
        </div>
      </section>

      <section ref={dye} className="act h-[190svh]" aria-labelledby="dy">
        <div className="pin fore !mt-0 !pointer-events-none">
          <DragPad className="absolute inset-x-0 top-20 h-[44svh] md:h-auto md:bottom-0 md:end-auto md:start-0 md:w-[56%] !pointer-events-auto" />
          <div className="wrap absolute inset-x-0 bottom-0 md:inset-y-0 md:start-auto md:end-0 md:w-[42%] flex flex-col md:justify-center gap-4 md:gap-7 pb-[calc(76px+var(--sab))] md:pb-0 !pointer-events-auto">
            <div><h2 id="dy" className="d d-m md:text-[clamp(56px,7.6vw,150px)]">{t.product.dye}</h2><p className="mt-2 max-md:hidden lead">{t.product.dyeBody}</p></div>
            <div className="m-scroll md:flex md:flex-wrap md:gap-2" role="radiogroup" aria-label={t.product.dye}>
              {Object.keys(buildZones).map((z) => <button key={z} type="button" role="radio" aria-checked={zone === z} onClick={() => setZone(z)} className="chip shrink-0 flex items-center gap-2.5"><span className="size-[18px]" style={{ background: zoneHex(p, build, z), boxShadow: "0 0 0 1.5px currentColor" }} />{t.product.zones[z]}</button>)}
            </div>
            <div className="grid grid-cols-7 gap-0" role="radiogroup" aria-label={t.product.zones[zone]}>
              {dyes.map((d) => { const on = build[zone] === d.id; return (
                <button key={d.id} type="button" role="radio" aria-checked={on} aria-label={d.name[lang]} title={d.name[lang]} onClick={() => { tick(); setBuild((b) => ({ ...b, [zone]: d.id })); }} className="group relative h-[52px] md:h-[74px] focus-visible:z-10">
                  <span className="absolute inset-x-0 bottom-0 transition-[height] duration-500" style={{ height: on ? "100%" : "66%", background: d.hex, boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--ink) 22%, transparent)", transitionTimingFunction: "var(--out)" }} />
                  <span className="absolute inset-x-0 bottom-0 h-0 group-hover:h-[84%] transition-[height] duration-300" style={{ background: d.hex }} />
                  {on && <span className="absolute inset-x-0 -bottom-[7px] h-[4px] bg-ink" />}
                </button>
              ); })}
            </div>
            <div className="flex flex-wrap items-center gap-x-6 min-h-[44px]">
              <span className="font-semibold">{t.product.zones[zone]}: {build[zone] ? dyes.find((d) => d.id === build[zone])!.name[lang] : p.colour[lang]}</span>
              {custom && <><button type="button" className="min-h-[44px] underline underline-offset-4" onClick={() => setBuild({})}>{t.product.factory}</button>{!EMBED && <button type="button" className="min-h-[44px] underline underline-offset-4" onClick={share}>{note || t.product.share}</button>}</>}
              <span role="status" className="sr-only">{note}</span>
            </div>
          </div>
        </div>
      </section>

      <section ref={spec} className="act py-[14svh] overflow-clip" aria-labelledby="sp">
        <div className="wrap">
          <h2 id="sp" className="d d-l">{t.product.specs}</h2>
          <div className="relative mt-[2svh] mx-auto max-w-[1180px]">
            <img src={shot(slug, "side")} alt="" width={1200} height={900} loading="lazy" className="w-full" />
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-7 border-t-[3px] border-ink mt-[-9%] pt-5">
              {([[t.weigh.weight, s.weight, t.product.g], [t.weigh.heel, s.heel, t.product.mm], [t.weigh.drop, s.drop, t.product.mm], [t.weigh.gap, s.gap, t.product.mm]] as const).map(([k, v, u]) => (
                <div key={k} className="grid content-start"><dd className="order-1 flex items-end gap-3"><span className="lat d num" style={{ fontSize: "clamp(64px,9vw,150px)", fontWeight: 900 }}>{v}</span><span className="pb-1 text-lg">{u}</span></dd><dt className="order-2 font-semibold mt-1">{k}</dt>{u === t.product.mm && <span aria-hidden="true" className="order-3 mt-3 block w-[4px] bg-ink" style={{ height: `min(${v * scale * 1.18}vw, ${v * 1.6}px)` }} />}</div>
              ))}
            </dl>
          </div>
          <div className="grid md:grid-cols-2 gap-8 mt-[12svh] items-end">
            <div><h3 className="d d-m">{t.product.made}</h3><ul className="mt-5 text-[clamp(20px,2vw,32px)] leading-[1.35]">{s.materials[lang].map((m) => <li key={m}>{m}</li>)}</ul></div>
            <TLink href={`/${lang}/compare/?with=${slug}`} className="btn md:justify-self-end">{t.product.compare}</TLink>
          </div>
          <h3 className="d d-m mt-[14svh]">{t.product.similar}</h3>
          <ul className="grid grid-cols-2 md:grid-cols-[1.5fr_1fr_1.2fr] items-end mt-4">
            {near.map((x) => <li key={x.slug} className="border-b-[3px] border-ink max-md:first:col-span-2" onPointerEnter={() => preloadShoe(x.shoe)}><TLink href={`/${lang}/shoe/${x.slug}/`} to={x.world} className="group block"><img src={shot(x.slug, "side")} alt="" width={1200} height={900} loading="lazy" className="w-full mb-[-14.4%] transition-transform duration-700 group-hover:-translate-y-[6%]" style={{ transitionTimingFunction: "var(--out)" }} /></TLink></li>)}
            {near.map((x) => <li key={x.slug + "t"} className="pt-3 max-md:hidden"><span className="d d-s"><span className="lat">{x.silhouette.name}</span> {x.colour[lang]}</span> <span className="num ms-2">{price(x.price, lang)}</span></li>)}
          </ul>
        </div>
      </section>

      <AnimatePresence>{bar && size && !locked && (
        <motion.div initial={{ y: 90 }} animate={{ y: 0 }} exit={{ y: 90 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="md:hidden fixed inset-x-0 bottom-[calc(54px+max(0px,var(--sab)-10px))] z-40 bg-world border-t-[3px] border-ink flex items-center justify-between ps-4">
          <span className="font-semibold">EU {size}, <span className="num">{price(p.price, lang)}</span></span><button type="button" className="btn" disabled={busy} onClick={put}>{t.product.add}</button>
        </motion.div>
      )}</AnimatePresence>
    </>
  );
}
