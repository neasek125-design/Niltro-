# NEITHER

A concept flagship store for sneakers. "Neither foot on the ground": the shop lives in the part of a stride where nothing touches the floor.
Hebrew (RTL) and English, prices in shekels, statically exported.

## Run

    npm install
    npm run dev          # development
    npm run build        # static export into out/
    npm start            # serves out/ on http://localhost:3000 (PORT to change)
    npm run typecheck
    npm run test:e2e     # needs a running store and Playwright with Chromium

`node scripts/e2e.cjs shop,phone http://localhost:3000` runs single groups. Add `?nogl` to any address to see the version without WebGL.

## Needs an outside service before real trading

| What | Today | To connect |
| --- | --- | --- |
| Payment | Checkout stops at a labelled "Payment is not connected" step. No card fields exist | A payment provider and a server endpoint |
| Orders, email | "Place test order" empties the bag. Nothing is sent | Order storage and a mail service |
| Stock, sizes, prices, trending, edition sizes | Sample data in `src/data/colorways.json` and `src/lib/products.ts` | A catalogue or inventory service |
| Drop times | Computed in the browser (Thursdays, 20:00 Israel) | Enforce release times on the server |
| Delivery, VAT and returns wording | Sample copy | Legal review. The name also needs a trademark check |

Bag, saved shoes, language and the longest hold are kept in the visitor's browser.

## How it is put together

- `src/components/Stage.tsx`: one WebGL canvas for the whole site. Sections write to a shared `pose` (`src/lib/stage.ts`) and the shoe travels between them.
- `src/sections/`: one file per scene. `src/lib/world.ts` sets the page colour and derives readable ink from it.
- GSAP drives scroll and per-frame work, Lenis the scroll itself, Motion only the interface (panels, lists).
- No WebGL: the same pose turns a 16-angle photographed spin. Reduced motion: no smooth scroll, wipe or drift.

## Pictures and 3D

The shoes are original. `studio/` generates the geometry (Python, NumPy) and renders it with Blender's `bpy`: `shoot.py` (catalogue), `editorial.py` (campaign), `export.py` (GLB), `publish.py` (WebP). The product pictures are renders, not photographs of a physical shoe.

Fabric scans: Poly Haven, CC0. Fonts: Anybody, Instrument Sans, Noto Sans Hebrew, SIL Open Font License.
