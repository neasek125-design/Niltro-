// Packs the store into one page with relative files, for previews on hosts without routes.
// Run after `npm run build`. usage: node scripts/embed/build.mjs OUT [path to esbuild]
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../.."), out = resolve(process.argv[2]);
const { build } = createRequire(import.meta.url)(process.argv[3] ? resolve(process.argv[3]) : "esbuild");
mkdirSync(out, { recursive: true });
const nav = join(here, "nav.js");
await build({
  entryPoints: [join(here, "main.jsx")], outfile: join(out, "site.js"), bundle: true, minify: true, format: "iife", target: "es2022", jsx: "automatic", tsconfig: join(root, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_EMBED": '"1"' }, loader: { ".css": "empty", ".js": "jsx" },
  alias: { "next/link": nav, "next/navigation": nav, "next/dynamic": join(here, "dynamic.js") }, inject: [nav],
  plugins: [{ name: "paths", setup(b) {
    b.onLoad({ filter: /[\\/]store[\\/]src[\\/].*\.tsx?$/ }, ({ path }) => ({
      loader: path.endsWith("x") ? "tsx" : "ts",
      contents: readFileSync(path, "utf8")
        .replace(/(["`])\/(shots|models|tex)\//g, "$1$2/")
        .replace(/\blocation\.(pathname|search|href|origin)\b/g, "__nav.$1")
        .replace(/window\.history\.replaceState\(null, "", /g, "__nav.replace("),
    }));
  } }],
});
const css = join(root, "out/_next/static/chunks");
writeFileSync(join(out, "site.css"), readdirSync(css).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(css, f), "utf8")).join("\n").replaceAll("/fonts/", "fonts/"));
for (const d of ["fonts", "models", "shots", "tex"]) { rmSync(join(out, d), { recursive: true, force: true }); cpSync(join(root, "public", d), join(out, d), { recursive: true }); }
for (const f of readdirSync(join(out, "models"))) { const p = join(out, "models", f); writeFileSync(p.replace(".glb", ".json"), JSON.stringify([readFileSync(p).toString("base64")])); rmSync(p); }
writeFileSync(join(out, "index.html"), `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<title>NEITHER</title>
<meta name="claude:search" content="A concept sneaker store called NEITHER, in Hebrew and English. Browse four original shoe designs in twelve colours, turn them in 3D, take them apart, dye them, compare weights, and try the bag and a test checkout. Full-screen colour, giant type, a floating shoe. An online shop, sneaker flagship, e-commerce demo.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#a9c0ce">
<link rel="preload" href="fonts/anybody-latin-standard-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css">
</head>
<body style="background:var(--world,#a9c0ce)">
<div id="app"></div>
<script src="site.js"></script>
</body>
</html>
`);
