import { createRoot } from "react-dom/client";
import { DefaultLoadingManager as M, FileLoader } from "three";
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
// the host refuses .glb files, so models travel as base64 JSON
const load = FileLoader.prototype.load;
FileLoader.prototype.load = function (url, ok, progress, fail) {
  if (!url.endsWith(".glb")) return load.call(this, url, ok, progress, fail);
  M.itemStart(url);
  fetch(url.replace(".glb", ".json")).then((r) => { if (!r.ok) throw Error(`${r.status} ${url}`); return r.json(); })
    .then(([b]) => { ok(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer); M.itemEnd(url); })
    .catch((e) => { fail?.(e); M.itemError(url); M.itemEnd(url); });
};
start();
createRoot(document.getElementById("app")).render(<App />);
