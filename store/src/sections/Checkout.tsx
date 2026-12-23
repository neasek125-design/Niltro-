"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { fmt, price } from "@/lib/i18n";
import { bySlug, shot } from "@/lib/products";
import { useShop } from "@/lib/store";
import { useLang, useT } from "@/components/Ctx";
import { Print } from "@/components/Print";
import { CalmTop, scroller } from "@/components/Shell";
import { TLink } from "@/components/TLink";

type F = { email: string; phone: string; first: string; last: string; street: string; city: string; zip: string };
const NONE: F = { email: "", phone: "", first: "", last: "", street: "", city: "", zip: "" };

export function Checkout() {
  const t = useT(), c = t.checkout, lang = useLang(), { bag, clear } = useShop();
  const [step, setStep] = useState(0), [f, setF] = useState<F>(NONE), [bad, setBad] = useState<Partial<F>>({}), [how, setHow] = useState("courier"), [done, setDone] = useState(""), [up, setUp] = useState(false), form = useRef<HTMLFormElement>(null);
  useEffect(() => setUp(true), []);
  const total = bag.reduce((a, l) => a + (bySlug(l.slug)?.price ?? 0) * l.qty, 0);
  const rules: Record<string, () => string | undefined> = {
    email: () => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()) ? undefined : c.err.email), phone: () => (/^05\d{8}$/.test(f.phone.replace(/[\s-]/g, "").replace(/^\+?972/, "0")) ? undefined : c.err.phone),
    first: () => (f.first.trim() ? undefined : c.err.req), last: () => (f.last.trim() ? undefined : c.err.req), street: () => (f.street.trim() ? undefined : c.err.req), city: () => (f.city.trim() ? undefined : c.err.req), zip: () => (/^\d{7}$/.test(f.zip.trim()) ? undefined : c.err.zip),
  };
  const need = [["email", "phone"], how === "courier" ? ["first", "last", "street", "city", "zip"] : ["first", "last", "city"], []];
  const next = (e: React.FormEvent) => {
    e.preventDefault();
    const b: Partial<F> = {}; for (const k of need[step]) { const m = rules[k](); if (m) b[k as keyof F] = m; }
    setBad(b);
    const first = Object.keys(b)[0]; if (first) { form.current?.querySelector<HTMLInputElement>(`#co-${first}`)?.focus(); return; }
    if (step < 2) setStep(step + 1); else { setDone(`N${Date.now().toString(36).slice(-6).toUpperCase()}`); clear(); }
    scroller.lenis?.scrollTo(0, { duration: 0.8 });
  };
  // called as a function, not a component, so inputs keep focus while typing
  const field = (k: keyof F, type: string, auto: string, cls = "", ltr = false) => (
    <div key={k} className={`field ${cls}`}><label htmlFor={`co-${k}`} className="font-semibold">{c[k]}</label>
      <input id={`co-${k}`} type={type} autoComplete={auto} inputMode={k === "zip" ? "numeric" : undefined} dir={ltr ? "ltr" : undefined} style={ltr ? { textAlign: "start" } : undefined} value={f[k]} aria-invalid={!!bad[k]} aria-describedby={bad[k] ? `er-${k}` : undefined} onChange={(e) => { setF({ ...f, [k]: e.target.value }); if (bad[k]) setBad({ ...bad, [k]: undefined }); }} />
      {bad[k] && <p id={`er-${k}`} role="alert" className="font-semibold text-[15px]">{bad[k]}</p>}</div>
  );
  const shell = "act front wrap pt-[calc(96px+var(--sat))] pb-[12svh] min-h-[92svh]";
  if (done) return (
    <section className={shell}><CalmTop hex="#c5c65a" />
      <motion.div initial={{ scale: 1.5, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ type: "spring", stiffness: 260, damping: 15 }} className="w-fit"><Print className="h-[30svh] w-auto" /></motion.div>
      <h1 className="d d-xl mt-6">{c.done}</h1><p className="num text-xl font-semibold mt-3">{fmt(c.order, { n: done })}</p><p className="lead mt-3">{c.doneBody}</p><TLink href={`/${lang}/shop/`} className="btn mt-8">{c.again}</TLink></section>
  );
  if (up && !bag.length) return <section className={shell}><CalmTop /><h1 className="d d-l max-w-[12em]">{c.empty}</h1><TLink href={`/${lang}/shop/`} className="btn mt-8">{c.again}</TLink></section>;
  return (
    <section className={shell}>
      <CalmTop hex={up ? bySlug(bag[0]?.slug)?.world : undefined} />
      <h1 className="d d-l">{c.title}</h1>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-x-[7vw] gap-y-12 mt-6">
        <form ref={form} noValidate onSubmit={next}>
          <ol className="grid grid-cols-3 border-b-[3px] border-ink">
            {c.steps.map((s, i) => <li key={s}><button type="button" disabled={i > step} aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)} className="relative w-full text-start min-h-[52px] font-semibold text-[17px] md:text-[21px] transition-opacity" style={{ opacity: i > step ? 0.6 : 1 }}>{s}{i === step && <motion.span layoutId="stp" className="absolute inset-x-0 -bottom-[3px] h-[10px] bg-ink" transition={{ type: "spring", stiffness: 260, damping: 26 }} />}</button></li>)}
          </ol>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.28 }} className="grid grid-cols-6 gap-x-6 gap-y-7 pt-9">
              {step === 0 && <>{field("email", "email", "email", "col-span-6", true)}{field("phone", "tel", "tel", "col-span-6", true)}</>}
              {step === 1 && <>
                <fieldset className="col-span-6"><legend className="font-semibold mb-3">{c.how}</legend><div className="grid md:grid-cols-2 gap-2">{(["courier", "pickup"] as const).map((k) => <label key={k} className="chip !py-3 flex items-center gap-3 !h-auto" style={how === k ? { background: "var(--ink)", color: "var(--world)" } : undefined}><input type="radio" name="how" className="size-5 accent-current" checked={how === k} onChange={() => setHow(k)} /><span className="flex-1"><span className="block">{c[k]}</span><span className="font-normal text-[15px]">{k === "courier" ? c.courierT : c.pickupT}</span></span><span>{c.free}</span></label>)}</div></fieldset>
                {field("first", "text", "given-name", "col-span-3")}{field("last", "text", "family-name", "col-span-3")}
                {how === "courier" && field("street", "text", "street-address", "col-span-6")}{field("city", "text", "address-level2", how === "courier" ? "col-span-4" : "col-span-6")}{how === "courier" && field("zip", "text", "postal-code", "col-span-2", true)}
              </>}
              {step === 2 && <div className="col-span-6 bg-ink text-world p-6 md:p-9 grid gap-3"><h2 className="d d-m">{c.payTitle}</h2><p className="text-[18px] max-w-[52ch]">{c.payBody}</p></div>}
            </motion.div>
          </AnimatePresence>
          <div className="flex gap-3 mt-9">{step > 0 && <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>{c.back}</button>}<button type="submit" className="btn grow md:grow-0 md:min-w-[260px]">{step < 2 ? c.next : c.pay}</button></div>
        </form>
        <aside aria-label={c.summary}><h2 className="d d-m border-b-[3px] border-ink pb-3">{c.summary}</h2>
          <ul>{up && bag.map((l) => { const p = bySlug(l.slug); return p && <li key={l.key} className="grid grid-cols-[110px_1fr_auto] items-center gap-4 py-3 border-b-[1.5px]" style={{ borderColor: "var(--line)" }}><img src={l.thumb ?? shot(p.slug)} alt="" className="w-full aspect-[4/3] object-contain" /><span><span className="font-semibold block">{p.silhouette.name} {p.colour[lang]}</span>{fmt(t.bag.size, { n: l.size })}{l.qty > 1 && <> &times; {l.qty}</>}{l.build && <>, {t.bag.custom}</>}</span><span className="num">{price(p.price * l.qty, lang)}</span></li>; })}</ul>
          <div className="flex justify-between items-end pt-5"><span className="font-semibold">{t.bag.total}</span><span className="d d-m num">{price(up ? total : 0, lang)}</span></div><p className="soft mt-1">{t.bag.vat}</p></aside>
      </div>
    </section>
  );
}
