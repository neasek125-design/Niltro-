import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../globals.css";
import { Shell } from "@/components/Shell";
import { dict, LANGS, type Lang } from "@/lib/i18n";

type P = { params: Promise<{ lang: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params, d = dict[lang as Lang] ?? dict.en;
  return { title: { default: d.meta.title, template: "%s | NEITHER" }, description: d.meta.desc, icons: { icon: "/icon.svg" }, appleWebApp: { capable: true, title: "NEITHER", statusBarStyle: "default" }, formatDetection: { telephone: false } };
}
export const viewport: Viewport = { themeColor: "#a9c0ce", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Layout({ children, params }: { children: ReactNode } & P) {
  const { lang } = await params;
  if (!LANGS.includes(lang as Lang)) notFound();
  return (
    <html lang={lang} dir={lang === "he" ? "rtl" : "ltr"} suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/anybody-latin-standard-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href={lang === "he" ? "/fonts/noto-sans-hebrew-hebrew-standard-normal.woff2" : "/fonts/instrument-sans-latin-standard-normal.woff2"} as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body><Shell lang={lang as Lang}>{children}</Shell></body>
    </html>
  );
}
