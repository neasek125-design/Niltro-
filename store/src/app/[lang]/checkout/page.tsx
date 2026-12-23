import type { Metadata } from "next";
import { dict, type Lang } from "@/lib/i18n";
import { Checkout } from "@/sections/Checkout";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = dict[(await params).lang as Lang]; return { title: d.checkout.title }; }
export default function Page() { return <Checkout />; }
