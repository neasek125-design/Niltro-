import type { Metadata } from "next";
import { type Lang } from "@/lib/i18n";
import { bySlug, products, shot } from "@/lib/products";
import { ProductView } from "@/sections/ProductView";
type P = { params: Promise<{ lang: string; slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => products.map((p) => ({ slug: p.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, slug } = await params, l = lang as Lang, p = bySlug(slug)!;
  return { title: `${p.silhouette.name} ${p.colour[l]}`, description: p.silhouette.line[l], openGraph: { images: [shot(slug)] }, other: { "product:price:amount": String(p.price), "product:price:currency": "ILS" } };
}
export default async function Page({ params }: P) { const { slug } = await params; return <ProductView slug={slug} />; }
