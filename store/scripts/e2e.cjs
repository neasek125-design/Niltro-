// End-to-end checks against a running store. node scripts/e2e.cjs <group|all> [baseURL]
// Needs Playwright with Chromium available. Groups are independent and can run in parallel.
const { chromium } = require("playwright");
const [group = "all", BASE = "http://localhost:3000"] = process.argv.slice(2);
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
let bad = 0;
const ok = (c, m, x = "") => { console.log(`${c ? "  ok  " : " FAIL "} ${group}: ${m} ${c ? "" : x}`); if (!c) bad++; };

async function run(name, opts, fn) {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const c = await b.newContext({ ...DESK, ...opts }), p = await c.newPage(), errs = [];
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errs.push(e.message.slice(0, 300)));
  p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  p.on("response", (r) => r.status() >= 400 && !r.url().includes("nowhere") && errs.push(`${r.status()} ${r.url()}`));
  const go = async (u) => { await p.goto(BASE + u, { waitUntil: "load" }); await p.waitForFunction(() => !document.querySelector("[role=progressbar]"), null, { timeout: 45000 }); };
  try { await fn(p, go, c); } catch (e) { ok(false, `${name} threw`, e.message.split("\n").slice(0, 3).join(" | ")); }
  ok(!errs.length, `${name}: no console or network errors`, [...new Set(errs)].slice(0, 4).join(" || "));
  await b.close();
}
const store = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("neither") ?? "{}").state ?? {});
const dialog = (p) => p.locator("[role=dialog]");

const G = {
  shop: () => run("shop", {}, async (p, go) => {
    await go("/en/shop/?nogl"); const n = () => p.locator("section ul > li").count();
    ok((await n()) === 12, "catalogue shows 12 shoes", await n());
    await p.click("button[aria-expanded]"); await p.getByRole("button", { name: "Trail" }).click(); await p.waitForTimeout(700);
    ok((await n()) === 3, "filter by use", await n()); ok(p.url().includes("use=trail"), "filter is in the URL");
    await p.getByRole("button", { name: "Green" }).click(); await p.waitForTimeout(700); ok((await n()) === 1, "filters combine", await n());
    await p.getByRole("button", { name: "Clear filters" }).click(); await p.waitForTimeout(700); ok((await n()) === 12, "clear filters");
    await p.getByLabel("Limited runs only").check(); await p.waitForTimeout(700); ok((await n()) === 3, "limited only", await n()); await p.getByLabel("Limited runs only").uncheck();
    await p.locator("input[type=range]").fill("700"); await p.waitForTimeout(700); ok((await n()) === 2, "price ceiling", await n());
    await p.getByRole("button", { name: "Red" }).click(); await p.waitForTimeout(700); ok(await p.getByText("Nothing matches all of that.").isVisible(), "empty result message");
    await p.getByRole("button", { name: "Clear filters" }).click(); await p.selectOption("#sort", "low"); await p.waitForTimeout(900);
    ok(/Idle/.test(await p.locator("section li h2").first().innerText()), "sort by price"); await p.selectOption("#sort", "light"); await p.waitForTimeout(700); ok(/Interval/.test(await p.locator("section li h2").first().innerText()), "sort by weight");
    await p.getByRole("button", { name: "Index" }).click(); await p.waitForTimeout(600); ok(p.url().includes("view=index") && (await n()) === 12, "index view");
    await p.reload(); await p.waitForTimeout(1500); ok(p.url().includes("view=index") && p.url().includes("sort=light") && await p.getByRole("button", { name: "Index" }).getAttribute("aria-pressed") === "true", "view survives reload");
    await p.getByRole("button", { name: "Floor" }).click(); await p.waitForTimeout(600);
    const t = p.locator("section li").first(), bb = await t.locator("img").first().boundingBox(); await p.mouse.move(bb.x + 100, bb.y + 100); await p.waitForTimeout(900);
    const strip = t.locator("[aria-hidden=true][style*=background]").first(), a = await strip.evaluate((e) => e.style.backgroundPosition);
    await p.mouse.down(); await p.mouse.move(bb.x + 260, bb.y + 100, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
    ok(a !== (await strip.evaluate((e) => e.style.backgroundPosition)) && p.url().includes("/shop/"), "dragging a tile turns the shoe without following the link");
  }),
  quick: () => run("quick look, saved", {}, async (p, go) => {
    await go("/en/shop/?nogl"); const li = p.locator("section li").first(); await li.hover(); await li.getByRole("button", { name: "Quick look" }).click();
    ok(await dialog(p).isVisible(), "quick look opens"); await p.waitForTimeout(700); ok(await dialog(p).getByRole("button", { name: "Choose a size" }).isDisabled(), "add is disabled until a size is chosen");
    await dialog(p).getByRole("radio", { name: "EU 42" }).focus(); await p.keyboard.press("Enter"); await dialog(p).getByRole("button", { name: "Add to bag" }).click(); await p.waitForTimeout(2300);
    ok((await store(p)).bag?.length === 1, "added from quick look"); ok(await p.getByRole("dialog", { name: "Bag" }).isVisible(), "bag opens after the flight"); await p.keyboard.press("Escape"); await p.waitForTimeout(800); ok((await dialog(p).count()) === 0, "escape closes the bag");
    await li.getByRole("button", { name: "Save" }).click(); ok((await store(p)).saved?.length === 1, "saved"); await p.goto(BASE + "/en/saved/?nogl"); await p.waitForTimeout(1500);
    ok((await p.locator("section li").count()) === 1, "saved page lists it after a reload"); await p.getByRole("button", { name: "Remove from saved" }).click(); await p.waitForTimeout(900); ok(await p.getByText("You have not saved anything.").isVisible(), "saved page empties");
  }),
  search: () => run("search, language", {}, async (p, go) => {
    await go("/en/story/?nogl"); await p.locator("header").getByRole("button", { name: "Search" }).click(); const i = p.locator("input[type=search]"); await p.waitForTimeout(700);
    ok(await i.evaluate((e) => e === document.activeElement), "search field is focused"); const c = () => dialog(p).locator("li").count();
    await i.fill("red"); await p.waitForTimeout(500); ok((await c()) === 2, "live results for red", await c()); await i.fill("אדום"); await p.waitForTimeout(500); ok((await c()) === 2, "Hebrew query works in English");
    await i.fill("zzz"); await p.waitForTimeout(500); ok(await dialog(p).getByText("No shoe matches", { exact: false }).isVisible(), "no-result message"); await i.fill("apogee cobalt"); await p.waitForTimeout(500);
    await dialog(p).locator("li a").first().click(); await p.waitForURL("**/shoe/apogee-cobalt/"); await p.waitForTimeout(1500); ok((await dialog(p).count()) === 0, "result opens the shoe and closes search");
    await p.locator("header").getByRole("button", { name: "עבור לעברית" }).click(); await p.waitForURL("**/he/shoe/apogee-cobalt/"); await p.waitForTimeout(1200);
    ok((await p.getAttribute("html", "dir")) === "rtl" && (await p.getAttribute("html", "lang")) === "he", "Hebrew is right to left"); ok(/₪/.test(await p.locator("h1 + p").innerText()), "prices in shekels");
    await p.goto(BASE + "/"); await p.waitForURL("**/he/"); ok(true, "entry remembers the language");
  }),
  product: () => run("product (3D)", {}, async (p, go) => {
    await go("/en/shoe/interval-flare/"); await p.waitForTimeout(1500); ok((await p.locator(".stage canvas").count()) === 1, "one shared canvas");
    const a = await p.screenshot();
    await p.getByRole("button", { name: "Sole" }).click(); await p.waitForTimeout(2500); ok(!a.equals(await p.screenshot()), "view buttons turn the shoe");
    await p.getByRole("button", { name: "Take it apart" }).click(); await p.waitForTimeout(400); ok(await p.getByRole("button", { name: "Put it back" }).isVisible(), "exploded view toggles"); await p.getByRole("button", { name: "Put it back" }).click();
    await p.getByRole("radio", { name: "EU 41" }).click({ force: true }); ok(await p.getByText("EU 41").first().isVisible(), "size picked on the ruler"); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(300); ok(await p.getByRole("radio", { name: "EU 42" }).getAttribute("aria-checked") === "true", "arrow keys move the size");
    await p.getByRole("radio", { name: "Sold out in 37" }).click({ force: true }); ok(await p.getByRole("radio", { name: "EU 42" }).getAttribute("aria-checked") === "true", "sold-out size cannot be picked");
    await p.evaluate(() => scrollTo(0, innerHeight * 1.5)); await p.waitForTimeout(2500); await p.getByRole("radio", { name: "Cobalt" }).click(); await p.getByRole("radio", { name: "Laces" }).click(); await p.getByRole("radio", { name: "Lichen" }).click(); await p.waitForTimeout(500); ok(/dye=i----l/.test(p.url()), "dyes are written to the link", p.url());
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(2500); await p.getByRole("button", { name: "Add to bag" }).first().click(); await p.waitForFunction(() => !!document.querySelector("[role=dialog]"), null, { timeout: 15000 });
    const l = (await store(p)).bag?.[0]; ok(l?.build === "i----l" && /^data:image/.test(l.thumb ?? ""), "dyed pair keeps its build and a portrait of itself", JSON.stringify(l)?.slice(0, 80));
    await p.waitForTimeout(700); await p.screenshot({ path: process.env.SHOTS ? process.env.SHOTS + "/e2e-bag.png" : undefined }); await dialog(p).getByRole("button", { name: "One more" }).click(); ok((await store(p)).bag[0].qty === 2, "quantity up"); ok(/1,780/.test(await dialog(p).innerText()), "total follows");
    await dialog(p).getByRole("button", { name: "Remove" }).click(); await p.waitForTimeout(600); ok((await store(p)).bag.length === 0, "remove"); await p.keyboard.press("Escape"); await p.waitForTimeout(700);
    await p.getByRole("button", { name: "Salt" }).first().click(); await p.waitForURL("**/shoe/interval-salt/"); ok(true, "colour swap changes the page in place");
  }),
  locked: () => run("drops, compare", { acceptDownloads: true }, async (p, go) => {
    await p.clock.install({ time: new Date("2026-12-23T10:00:00Z") }); await p.goto(BASE + "/en/shoe/interval-tar/?nogl"); await p.clock.runFor(6000);
    ok(await p.getByRole("button", { name: /On sale 24 December/ }).isDisabled(), "a drop cannot be bought early");
    await p.goto(BASE + "/en/drops/?nogl"); await p.clock.runFor(6000); ok(/01\s*days\s*07\s*hours\s*59/i.test(await p.locator('[role=timer]').innerText()), "countdown targets 20:00 in Israel", await p.locator("[role=timer]").innerText());
    const d = p.waitForEvent("download"); await p.getByRole("button", { name: "Add to calendar" }).first().evaluate((e) => e.click()); const f = require("fs").readFileSync(await (await d).path(), "utf8"); ok(/DTSTART:20261224T180000Z/.test(f), "calendar file has the right moment", f.slice(0, 200));
    await p.clock.setFixedTime(new Date("2027-02-01T10:00:00Z")); await p.goto(BASE + "/en/drops/?nogl"); await p.clock.runFor(4000); ok(await p.getByText("Out now").first().isVisible(), "after the last drop the page says so");
  }).then(() => run("weigh", {}, async (p, go) => {
    await go("/en/compare/?nogl&with=scree-fern"); await p.waitForTimeout(500); ok(/Scree|Interval/.test(await p.locator("[role=status]").first().innerText()) && await p.locator("#pan-a").inputValue() === "scree-fern", "opens with the requested shoe");
    await p.selectOption("#pan-b", "apogee-bone"); await p.waitForTimeout(400); ok(/Apogee is 106 g heavier/.test(await p.locator("[role=status]").first().innerText()), "difference is right", await p.locator("[role=status]").first().innerText());
    await p.getByRole("button", { name: "Swap sides" }).click(); ok(await p.locator("#pan-a").inputValue() === "apogee-bone", "swap"); await p.selectOption("#pan-b", "apogee-ink"); await p.waitForTimeout(300); ok(/same/.test(await p.locator("[role=status]").first().innerText()), "equal weights");
  })),
  checkout: () => run("checkout", {}, async (p, go) => {
    await go("/en/checkout/?nogl"); ok(await p.getByText("Your bag is empty", { exact: false }).isVisible(), "empty bag is handled");
    await p.evaluate(() => localStorage.setItem("neither", JSON.stringify({ state: { bag: [{ key: "a", slug: "idle-chalk", size: 42, qty: 2 }], saved: [], record: 0 }, version: 1 }))); await p.reload(); await p.waitForTimeout(1500);
    const next = p.getByRole("button", { name: "Continue" }); await next.click(); ok((await p.getByRole("alert").filter({ hasText: /./ }).count()) >= 2 && await p.locator("#co-email").evaluate((e) => e === document.activeElement), "errors shown and first field focused");
    await p.fill("#co-email", "a@b.co"); await p.fill("#co-phone", "+972 52-123-4567"); await next.click(); await p.waitForTimeout(700); await p.fill("#co-first", "Noa"); await p.fill("#co-last", "Levi"); await p.fill("#co-street", "Herzl 1"); await p.fill("#co-city", "Haifa"); await p.fill("#co-zip", "123"); await next.click();
    ok(await p.getByText("7 digits").isVisible(), "postal code is validated"); await p.fill("#co-zip", "3303201"); await next.click(); await p.waitForTimeout(700); ok(await p.getByText("Payment is not connected").isVisible(), "payment is clearly marked as not connected"); ok(/1,380/.test(await p.locator("aside").innerText()), "order total");
    await p.getByRole("button", { name: "Place test order" }).click(); await p.waitForTimeout(700); ok(await p.getByText("Test order placed").isVisible() && (await store(p)).bag.length === 0, "test order finishes and empties the bag");
  }),
  home: () => run("home (3D)", {}, async (p, go) => {
    await go("/en/"); await p.waitForTimeout(1500); const y = () => p.locator(".hero-l").nth(1).evaluate((e) => e.getBoundingClientRect().y), a = await y();
    const b = p.getByRole("button", { name: /Press and hold/ }), bb = await b.boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 30); await p.mouse.down(); await p.waitForTimeout(2200); const up = await y(); ok(up < a - 30, "holding lifts the word", `${a} -> ${up}`); await p.mouse.up(); await p.waitForTimeout(2500); ok(Math.abs((await y()) - a) < 12, "letting go lands it"); ok((await store(p)).record > 1, "longest hold is remembered");
    await p.evaluate(() => { const e = document.querySelectorAll("main > .act")[2]; scrollTo(0, e.offsetTop + e.offsetHeight * 0.45); }); await p.waitForTimeout(3000); await p.getByRole("button", { name: "Plate", exact: true }).click(); await p.waitForTimeout(500); ok(await p.getByText("springs open", { exact: false }).isVisible(), "picking a part explains it");
    await p.getByRole("link", { name: "Story", exact: true }).first().evaluate((e) => e.click()); await p.waitForURL("**/story/", { timeout: 15000 }); await p.waitForTimeout(2500); ok((await p.locator(".wipe").evaluate((e) => getComputedStyle(e).display)) === "none" && (await p.evaluate(() => scrollY)) < 5, "page transition clears and starts at the top", await p.evaluate(() => scrollY + " " + getComputedStyle(document.querySelector(".wipe")).display));
  }),
  phone: () => run("phone", PHONE, async (p, go) => {
    const over = async (u) => { await go(u + "?nogl"); await p.waitForTimeout(500); const w = await p.evaluate(() => Math.max(document.documentElement.scrollWidth, visualViewport.width)); ok(w <= 391, `${u} has no sideways scroll`, w); };
    for (const u of ["/he/", "/he/shop/", "/he/shoe/scree-fern/", "/he/drops/", "/he/compare/", "/he/story/", "/he/checkout/", "/en/saved/"]) await over(u);
    await go("/he/shop/?nogl"); await p.getByRole("button", { name: "סינון" }).tap(); await p.waitForTimeout(700); ok(await dialog(p).isVisible(), "filter sheet"); await dialog(p).getByRole("button", { name: "ריצה" }).tap(); await dialog(p).getByRole("button", { name: /להציג/ }).tap(); await p.waitForTimeout(900); ok((await p.locator("section ul > li").count()) === 3, "filter applies");
    await p.getByRole("button", { name: "תפריט" }).tap(); await p.waitForTimeout(900); await dialog(p).getByRole("link", { name: "השקות" }).tap(); await p.waitForURL("**/drops/"); ok(true, "menu navigates"); await p.waitForTimeout(1500); await p.locator("nav [data-bag]").tap(); await p.waitForTimeout(800); ok(await dialog(p).isVisible(), "bag sheet from the tab bar");
  }),
  modes: () => run("reduced motion", { reducedMotion: "reduce" }, async (p, go) => {
    await go("/en/?nogl"); await p.waitForTimeout(800); ok(await p.getByText("Shop all shoes").isVisible(), "home works with reduced motion"); await p.locator("header").getByRole("link", { name: "Shop", exact: true }).click(); await p.waitForURL("**/shop/"); ok(true, "links work without the wipe");
  }).then(() => run("no WebGL", {}, async (p, go) => {
    await go("/en/shoe/idle-brick/?nogl"); await p.waitForTimeout(1200); const s = p.locator(".stage > div"); ok((await p.locator("canvas:not(.wipe)").count()) === 0 && /idle-brick-spin/.test(await s.getAttribute("style")), "photographs stand in for the 3D shoe");
    const a = await s.evaluate((e) => e.style.backgroundPosition); await p.mouse.move(300, 400); await p.mouse.down(); await p.mouse.move(600, 400, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); ok(a !== (await s.evaluate((e) => e.style.backgroundPosition)), "and can still be turned");
  })).then(() => run("404 and images", {}, async (p, go) => {
    const r = await p.goto(BASE + "/en/nowhere/"); ok(r.status() === 404 && await p.getByText("There is no page here.").isVisible(), "404 page"); const { readdirSync } = require("fs"); void readdirSync;
    for (const u of ["/en/", "/en/shop/", "/en/story/", "/en/shoe/scree-glacier/"]) { await go(u + "?nogl"); const b = await p.evaluate(async () => { const im = [...document.images]; im.forEach((i) => (i.loading = "eager")); await Promise.all(im.map((i) => i.decode().catch(() => {}))); return im.filter((i) => !i.naturalWidth).map((i) => i.src); }); ok(!b.length, `${u} has no broken images`, b.join()); }
  })),
};
(async () => { for (const g of group === "all" ? Object.keys(G) : group.split(",")) await G[g](); process.exit(bad ? 1 : 0); })();
