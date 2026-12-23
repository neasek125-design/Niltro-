import "./globals.css";
import { Print } from "@/components/Print";
import { dict } from "@/lib/i18n";
export const metadata = { title: "404 | NEITHER" };
export default function NotFound() {
  return (
    <html lang="he" dir="rtl"><body style={{ ["--world" as string]: "#e3b2bf", ["--ink" as string]: "#1a0f12" }}>
      <main className="min-h-[100svh] wrap flex flex-col justify-between py-8">
        <a href="/" className="lat d d-s self-start">NEITHER</a>
        <div className="lat d self-center" style={{ fontSize: "min(60vw,70svh)", fontWeight: 900, lineHeight: 0.75 }} aria-hidden="true"><span className="flex items-center gap-[.05em]" dir="ltr"><span>4</span><Print className="h-[.8em] w-auto rotate-[9deg] -translate-y-[3%]" width={5.6} /><span>4</span></span></div>
        <div className="grid md:grid-cols-2 gap-8"><div><h1 className="d d-m">{dict.he.misc.notfound}</h1><a className="lnk mt-3" href="/he/shop/">{dict.he.saved.go}</a></div><div dir="ltr" lang="en"><p className="d d-m">{dict.en.misc.notfound}</p><a className="lnk mt-3" href="/en/shop/">{dict.en.saved.go}</a></div></div>
      </main></body></html>
  );
}
