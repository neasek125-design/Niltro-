import { createRoot } from "react-dom/client";
import { Shell } from "@/components/Shell";
import { bySlug } from "@/lib/products";
import { Catalogue } from "@/sections/Catalogue";
import { Checkout } from "@/sections/Checkout";
import { ComparePage } from "@/sections/ComparePage";
import { Drops } from "@/sections/Drops";
import { ProductView } from "@/sections/ProductView";
import { Saved } from "@/sections/Saved";
import { Story } from "@/sections/Story";
import Home from "@/app/[lang]/page";
import { start, usePathname } from "./nav.js";
const PAGES = { shop: Catalogue, drops: Drops, compare: ComparePage, saved: Saved, story: Story, checkout: Checkout };
function App() {
  const [, lang, page, slug] = usePathname().split("/"), P = PAGES[page];
  return <Shell key={lang} lang={lang}>{page === "shoe" && bySlug(slug) ? <ProductView slug={slug} /> : P ? <P /> : <Home />}</Shell>;
}
start();
createRoot(document.getElementById("app")).render(<App />);
