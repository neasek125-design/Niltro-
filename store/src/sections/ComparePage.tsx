"use client";
import { useSearchParams } from "next/navigation";
import { bySlug, products } from "@/lib/products";
import { Weigh } from "./Weigh";
/** /compare?with=slug puts that shoe on the first pan */
export function ComparePage() {
  const w = useSearchParams().get("with") ?? "", p = bySlug(w);
  const other = p && products.find((x) => x.shoe !== p.shoe && x.slug !== p.slug);
  return <Weigh key={w} page initial={p && other ? [p.slug, other.slug] : undefined} />;
}
