import type { Metadata } from "next";
import { dict, type Lang } from "@/lib/i18n";
import { Saved } from "@/sections/Saved";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = dict[(await params).lang as Lang]; return { title: d.saved.title }; }
export default function Page() { return <Saved />; }
