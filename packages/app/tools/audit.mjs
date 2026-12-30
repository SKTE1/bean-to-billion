/**
 * Opens every page and every tab with a saved game, takes a picture of each and lists what looks wrong:
 * text over text, cut off, sticking out, hard to read, too small to tap, or odd words ("1 weeks", NaN).
 *   node packages/app/tools/audit.mjs --save game.json --out pictures [--size 375x667] [--theme dark] [--only bank,law] [--part 1/3]
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { lock } from "../../city/tools/lock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const [width, height] = arg("size", "390x844").split("x").map(Number), max = Number(arg("max", "45")), only = arg("only")?.split(","), /** "1/3": the first third of the pages, to run in parts next to each other. */ part = arg("part")?.split("/").map(Number);
const release = await lock("render", 3);
const server = await createServer({ root: resolve(dirname(fileURLToPath(import.meta.url)), ".."), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false } });
await server.listen();
const browser = await chromium.launch();
const bad = new Map();
let pages = 0, clicks = 0, sures = 0, where = "";
const report = (kind, text) => { const k = `${kind} ${text.split("\n").slice(0, 3).join(" | ").slice(0, 330)}`; if (!bad.has(k)) bad.set(k, where); };
try {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: "reduce" });
  page.on("pageerror", (e) => report("[error]", e.stack ?? e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) report("[console]", m.text()); });
  await page.addInitScript((t) => { localStorage.setItem("b2b.theme", t); }, arg("theme", "light"));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  // The round letters of an iPhone are wider than the ones this machine has: without this, what sticks out there fits here.
  await page.addStyleTag({ content: "b, strong, h1, h2, h3, h4, button { letter-spacing: .05em !important; }" });
  await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  await page.evaluate((s) => { window.__save = s; window.__app.getState().load(JSON.parse(s));
    window.__balance = () => { const g = window.__app.getState().game; return [g.mainCompanyId, g.dining?.companyId, g.property?.companyId, g.hotelGroup?.companyId, g.ai?.companyId].reduce((a, id) => a + (g.entities[id]?.ledger.cash ?? 0), 0); }; }, readFileSync(arg("save"), "utf8"));
  await page.waitForFunction(() => window.__map, null, { timeout: 60000 });
  await page.evaluate(() => { window.__map.r.render = () => {}; });
  const places = await page.evaluate(() => {
    const s = window.__app.getState().game, first = (o, f = () => true) => Object.values(o ?? {}).filter(f);
    const out = ["today", "desk", "trophies", "chain", "csuite", "growth", "rnd", "supply", "owners", "market", "finance", "marketing", "hr", "floors", "franchise"].map((dept) => ({ kind: "office", dept }));
    for (const kind of ["bank", "agency", "land", "exchange", "funds", "law", "politics", "world", "rivals", "crown", "dining", "property", "hotels", "stores", "sports", "air", "energy", "mega", "industry", "ai", "hub"]) out.push({ kind });
    const add = (kind, key, list) => { for (const x of list) if (x?.id) out.push({ kind, [key]: x.id }); };
    const add2 = (kind, key, list) => { for (const x of list) if (x) out.push({ kind, [key]: x }); }, shops = first(s.shops);
    add("shop", "shopId", [shops.find((x) => x.status === "open"), shops.find((x) => x.status !== "open" && x.status !== "closed")]); add("restyle", "shopId", [shops.find((x) => x.status === "open")]);
    const flat = (v) => (Array.isArray(v) ? v : Object.values(v ?? {})).flat();
    add("lease", "listingId", flat(s.listings).slice(0, 1)); add("startup", "startupId", flat(s.startups?.companies ?? s.startups).slice(0, 1));
    // One of every state: land, going up, open.
    const oneEach = (x) => flat(x).filter((y, i, l) => l.findIndex((z) => z.status === y.status) === i);
    add("restaurant", "restaurantId", oneEach(s.restaurants)); add("hotel", "hotelId", oneEach(s.hotels)); add("building", "buildingId", oneEach(s.buildings));
    add("label", "labelId", s.storeGroup?.labels ?? []); if (s.storeGroup) out.push({ kind: "newLabel" });
    const ch = Object.values(s.chains ?? {}); add("chain", "chainId", [ch.find((x) => x.since !== undefined), ch.find((x) => x.since === undefined && s.cities.includes(x.city))]);
    // Regions that are open, and some that are not.
    if (s.storeGroup) { const ids = Object.keys(s.storeGroup.regions ?? {}); add("region", "regionId", [...ids.slice(0, 2), ...["lisbon:porto", "brussels:antwerp", "osaka:tokyo", "sydney:perth"].filter((x) => !ids.includes(x)).slice(0, 2)].map((id) => ({ id }))); }
    if (s.air) { for (const tab of ["planes", "airports", "company"]) out.push({ kind: "air", tab }); out.push({ kind: "newRoute" }, { kind: "newRoute", a: s.hqCity ?? s.startCity, b: "dubai" }); add2("airRoute", "routeId", s.air.routes.slice(0, 2).map((r) => r.id)); add2("airport", "city", [...new Set([Object.keys(s.air.airports)[0], s.air.auction?.city, "london", "osaka"])]); }
    if (s.politics) add2("politics", "bloc", ["europe", "america", "asia"]);
    if (s.mega) add2("mega", "project", ["rail", "isle", "space"]);
    if (s.energy) { for (const tab of ["oil", "power", "company"]) out.push({ kind: "energy", tab }); add("block", "id", s.energy.blocks.filter((x, i, l) => l.findIndex((z) => z.state === x.state) === i)); add2("plants", "city", [...new Set([s.energy.plants[0]?.city, "lisbon", "london"])]); }
    if (s.industry) for (const tab of ["orders", "company"]) out.push({ kind: "industry", tab });
    add2("factory", "city", [...new Set([...(s.industry?.factories ?? []).slice(0, 3).map((f) => f.city), s.cities.find((c) => !s.industry?.factories.some((f) => f.city === c))])]);
    const cl = Object.values(s.clubs ?? {}); add("club", "clubId", [cl.find((x) => x.since !== undefined), cl.find((x) => x.since === undefined && s.cities.includes(x.city))]);
    // For sale: a loose hotel, one out of a package, and a package of each kind.
    add("hotelListing", "listingId", [false, true].map((pack) => flat(s.brokers?.hotels).find((x) => !!x.pack === pack))); add("buildingListing", "listingId", [false, true].map((pack) => flat(s.property?.listings).find((x) => !!x.pack === pack)));
    add("package", "packId", flat(s.brokers?.packages));
    // Monuments: some of others, and yours with the most and the fewest years left.
    const mine = Object.entries(s.monuments?.owned ?? {}).sort((x, y) => x[1].until - y[1].until).map(([id]) => id);
    for (const id of new Set(["atomium", "castle_hill", mine[0], mine.at(-1)])) if (id) out.push({ kind: "monument", id });
    // Sheets lie over the map; their buttons are pressed the same way.
    for (const sheet of ["networth", "money", "rich", "stats"]) out.push({ kind: "sheet", sheet });
    return out;
  });
  const { mkdirSync } = await import("node:fs"); const dir = arg("out"); if (dir) mkdirSync(dir, { recursive: true });
  const audit = () => {
    const box = document.querySelector(".sheet") ?? document.querySelector(".place") ?? document.body, out = [];
    const shown = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== "hidden" && +c.opacity > 0.05; };
    const W = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), T = [];
    while (W.nextNode()) { const n = W.currentNode, s = n.textContent.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, "").trim(); if (!s) continue; const e = n.parentElement; if (!e || e.closest("svg, script, style, option") || !shown(e)) continue; const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter((r) => r.width > 1); if (rs.length) T.push({ s, e, rs }); }
    const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(" ").slice(0, 2).join(".")}`;
    const parse = (c) => { const m = c.match(/[\d.]+/g)?.map(Number); if (!m) return null; if (c.startsWith("color(srgb")) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1]; return [m[0], m[1], m[2], m[3] ?? 1]; };
    const lum = (c) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const under = (e) => { const layers = []; for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.backgroundImage !== "none") return null; const b = parse(c.backgroundColor); if (b && b[3] > 0) { layers.push(b); if (b[3] >= 0.99) break; } } if (!layers.length) return null; let x = layers.pop().slice(0, 3); while (layers.length) { const l = layers.pop(); x = x.map((v, i) => v * (1 - l[3]) + l[i] * l[3]); } return x; };
    for (const { s, e, rs } of T) {
      const c = getComputedStyle(e);
      if (/\b(NaN|undefined|Infinity|null)\b|\[object|\$-|\$ |--|\s{2,}\S/.test(s)) out.push(`[word] ${s.slice(0, 70)}`);
      if (/(^|[^\d.,])1 (weeks|places|years|cafés|cafes|hotels|rooms|plans|cities|shops|stores|restaurants|buildings|quarters|planes|routes|days|months|people|seats|floors|chips|halls|parts|clubs|matches|points|votes|teams|offers|jobs|brands|others|regions|factories|fields|blocks|deals|contracts|companies)\b/.test(s)) out.push(`[one] ${s.slice(0, 70)}`);
      for (let p = e, k = 0; p && p !== box && k < 4; p = p.parentElement, k++) { const q = getComputedStyle(p); if (/hidden|clip/.test(q.overflowX) && p.scrollWidth > p.clientWidth + 1 && p.clientWidth > 4 && rs.some((r) => r.right > p.getBoundingClientRect().right + 1)) { out.push(`[cut] ${name(p)} "${s.slice(0, 50)}" ${p.scrollWidth - p.clientWidth}px`); break; }
        if (/hidden|clip/.test(q.overflowY) && !/auto|scroll/.test(q.overflowY) && rs.some((r) => r.bottom > p.getBoundingClientRect().bottom + 3) && p.clientHeight > 4) { out.push(`[low] ${name(p)} "${s.slice(0, 50)}"`); break; } }
      if (rs.some((r) => r.right > innerWidth + 1 || r.left < -1) && ![...function* () { for (let p = e; p; p = p.parentElement) yield p; }()].some((p) => /auto|scroll/.test(getComputedStyle(p).overflowX))) out.push(`[edge] ${name(e)} "${s.slice(0, 50)}"`);
      const f = parse(c.color), b = under(e);
      if (f && b && !e.closest("[disabled], .gone, .off") && s.length > 1) { const fg = f.slice(0, 3).map((v, i) => v * f[3] + b[i] * (1 - f[3])), x = lum(fg), y = lum(b), k = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), big = parseFloat(c.fontSize) >= 18; if (k < (big ? 2.6 : 3)) out.push(`[pale] ${name(e)} "${s.slice(0, 40)}" ${k.toFixed(1)}`); }
      if (parseFloat(c.fontSize) < 10.5) out.push(`[tiny] ${name(e)} "${s.slice(0, 40)}" ${c.fontSize}`);
    }
    // A foot that stays in view lies over what scrolls under it: that is no overlap.
    const held = new Map(), stuck = (e) => { if (!held.has(e)) { let p = e; while (p && !/sticky|fixed/.test(getComputedStyle(p).position)) p = p.parentElement; held.set(e, p); } return held.get(e); };
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const A = T[i], B = T[j]; if (stuck(A.e) !== stuck(B.e)) continue; for (const a of A.rs) for (const b of B.rs) { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 3 && h > Math.min(a.height, b.height) * 0.45) { const fix = (e) => { for (let p = e; p; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position) && p !== box && !p.classList.contains("place")) return true; return false; }; if (fix(A.e) !== fix(B.e)) continue; out.push(`[over] ${name(A.e)} "${A.s.slice(0, 30)}" x ${name(B.e)} "${B.s.slice(0, 30)}"`); } } }
    for (const b of box.querySelectorAll("button, a, [role=switch]")) { if (!shown(b)) continue; const r = b.getBoundingClientRect(); if (r.height < 30 || r.width < 26) out.push(`[small] ${name(b)} "${(b.getAttribute("aria-label") ?? b.textContent).slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`); }
    for (const c of box.querySelectorAll("*")) if (!c.closest("svg") && c.scrollWidth > c.clientWidth + 2 && c.clientWidth > 0 && getComputedStyle(c).overflowX === "visible" && c.getBoundingClientRect().left + c.scrollWidth > innerWidth + 1) { out.push(`[wide] ${name(c)} ${c.scrollWidth}>${c.clientWidth}`); break; }
    return [...new Set(out)];
  };
  await page.evaluate((f) => { window.__audit = eval(`(${f})`); }, audit.toString());
  let shot = 0;
  for (const [i, p] of places.entries()) {
    if (part && i % part[1] !== part[0] - 1) continue;
    if (only && !only.includes(p.kind) && !only.includes(p.dept) && !only.includes(p.sheet)) continue;
    const nm = Object.values(p).filter((x) => typeof x === "string").join("-").replace(/[^a-z0-9-]/gi, "_").slice(0, 40);
    await page.evaluate((q) => { const b = window.__app.getState(); if (q.sheet) { b.open(null); b.setSheet({ kind: q.sheet }); } else { b.setSheet(null); b.open(q); } }, p);
    await page.waitForTimeout(230); pages++;
    const n = await page.evaluate(() => document.querySelectorAll(".pg-tabs button, .pg-chain button, .bank-tabs button").length);
    for (let t = 0; t < Math.max(1, n); t++) {
      if (n) { await page.evaluate((k) => document.querySelectorAll(".pg-tabs button, .pg-chain button, .bank-tabs button")[k]?.click(), t); await page.waitForTimeout(160); }
      where = n ? `${nm}#${t}` : nm; clicks++;
      for (const x of await page.evaluate(() => window.__audit())) report("", x);
      if (dir) {
        const h = await page.evaluate(() => Math.min(3400, Math.max(...[...document.querySelectorAll(".place-scroll, .sheet")].map((e) => e.scrollHeight), 600) + 40));
        await page.setViewportSize({ width, height: Math.max(height, h) }); await page.waitForTimeout(90); await page.screenshot({ path: `${dir}/${String(i).padStart(2, "0")}-${nm}-${t}.png` }); await page.setViewportSize({ width, height });
      }
    }
  }
} finally { await browser.close(); await server.close(); release(); }
for (const [k, w] of bad) console.log(`${w}: ${k}`);
console.log(`${pages} pages, ${clicks} buttons (${sures} times "are you sure"), ${bad.size} problems`);
process.exit(bad.size ? 1 : 0);
