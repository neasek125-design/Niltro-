import type { ShoeId } from "@/lib/products";
import { useStage } from "@/lib/stage";
/** Keeps three.js out of the page bundles: the model code is only pulled in once the stage exists. */
export const preloadShoe = (id: ShoeId) => { if (useStage.getState().webgl) void import("./ShoeModel").then((m) => m.preloadShoe(id)); };
