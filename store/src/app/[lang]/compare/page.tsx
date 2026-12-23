import type { Metadata } from "next";
import { dict, type Lang } from "@/lib/i18n";
import { Suspense } from "react";
import { ComparePage } from "@/sections/ComparePage";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = dict[(await params).lang as Lang]; return { title: d.weigh.title }; }
export default function Page() { return <Suspense><ComparePage /></Suspense>; }
