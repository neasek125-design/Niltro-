import type { Metadata } from "next";
import { dict, type Lang } from "@/lib/i18n";
import { Suspense } from "react";
import { Catalogue } from "@/sections/Catalogue";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = dict[(await params).lang as Lang]; return { title: d.shop.title }; }
export default function Page() { return <Suspense><Catalogue /></Suspense>; }
