// Minimal static server for the production export in ./out (npm start).
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";

const root = resolve(import.meta.dirname, "../out");
const port = Number(process.env.PORT ?? 3000);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".txt": "text/plain; charset=utf-8", ".ico": "image/x-icon" };
const file = (p) => { try { return statSync(p).isFile() ? p : null; } catch { return null; } };

createServer((req, res) => {
  let path;
  try { path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)); } catch { res.writeHead(400).end(); return; }
  const base = join(root, path);
  if (base !== root && !base.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  const found = file(base) ?? file(join(base, "index.html"));
  const target = found ?? join(root, "404.html");
  const ext = extname(target);
  const zip = /\.(html|js|css|json|svg|txt)$/.test(ext) && /gzip/.test(req.headers["accept-encoding"] ?? "");
  res.writeHead(found ? 200 : 404, {
    "content-type": types[ext] ?? "application/octet-stream",
    "cache-control": path.startsWith("/_next/static") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate",
    ...(zip ? { "content-encoding": "gzip" } : {}),
  });
  const s = createReadStream(target);
  s.on("error", () => res.end());
  zip ? s.pipe(createGzip()).pipe(res) : s.pipe(res);
}).listen(port, () => console.log(`NEITHER  http://localhost:${port}`));
