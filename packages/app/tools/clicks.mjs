/**
 * Opens every page with a saved game, presses every button on it once and says what breaks.
 *   node packages/app/tools/clicks.mjs --save game.json [--size 375x667] [--theme dark] [--only bank,law] [--max 45, a tab] [--part 1/3]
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
  for (const [i, p] of places.entries()) {
    if (part && i % part[1] !== part[0] - 1) continue;
    if (only && !only.includes(p.kind) && !only.includes(p.dept) && !only.includes(p.sheet)) continue;
    where = `${p.kind}${p.dept ?? p.sheet ? `/${p.dept ?? p.sheet}` : ""}`; pages++;
    await page.evaluate((q) => { const a = window.__app.getState(); a.load(JSON.parse(window.__save)); window.__show = () => { const b = window.__app.getState(); if (q.sheet) { b.open(null); b.setSheet({ kind: q.sheet }); } else { b.setSheet(null); b.open(q); } }; window.__show(); }, p);
    await page.waitForTimeout(60);
    const r = await page.evaluate(async ([q, max]) => {
      const rest = () => new Promise((r) => setTimeout(r, 25)), seen = new Set(), wide = [];
      const box = () => document.querySelector(q.sheet ? ".sheet" : ".place") ?? document.body;
      const list = () => [...document.querySelectorAll("button")].filter((b) => !b.disabled && b.offsetParent && !/^(back|close|next week)/i.test(b.getAttribute("aria-label") ?? b.textContent) && !b.closest(".topbar, .map-ui"));
      const key = (b) => (b.getAttribute("aria-label") ?? "") + b.textContent.replace(/[\d.,]+/g, "#").slice(0, 60);
      const JSONq = JSON.stringify(q), refused = new Set();
      let n = 0;
      const el = box(); if (el.scrollWidth > innerWidth + 1) wide.push(el.scrollWidth);
      // Nothing may stick out of its card, unless that part scrolls or cuts off by itself.
      const out = new Set(), sticks = () => {
        for (const c of box().querySelectorAll(".card")) {
          const edge = c.getBoundingClientRect().right; if (!edge) continue;
          for (const x of c.querySelectorAll("*:not(svg *)")) {
            const r = x.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right <= edge + 1.5) continue;
            let p = x.parentElement, held = false; while (p && !held) { held = getComputedStyle(p).overflowX !== "visible"; if (p === c) break; p = p.parentElement; }
            if (!held) { out.add(`${x.className?.baseVal ?? x.className} "${x.textContent.slice(0, 40)}" ${Math.round(r.right - edge)}px`); break; }
          }
        }
      };
      // Every tab in turn: all its buttons first, then the next tab. A page that was opened again goes back to the tab it was on.
      const tabs = () => [...document.querySelectorAll(".pg-tabs button, .pg-chain button, .bank-tabs button")], inTab = (b) => b.closest(".pg-tabs, .pg-chain, .bank-tabs"); let at = 0, full = 0;
      while (true) {
        const T = tabs(); if (T[at] && !T[at].classList.contains("on")) { T[at].click(); await rest(); }
        sticks();
        const b = full < max ? list().find((x) => !inTab(x) && !seen.has(key(x))) : undefined;
        if (!b) { if (at + 1 >= tabs().length) break; at++; full = 0; continue; }
        // "Are you sure?": a second tap that comes too fast does not count.
        const sure = b.dataset.sure !== undefined; if (sure) await new Promise((r) => setTimeout(r, 540));
        seen.add(key(b)); window.__last = key(b); const had = window.__balance?.() ?? 0; b.click(); n++; full++; await rest();
        if (sure) { window.__yes = (window.__yes ?? 0) + 1; window.__app.getState().load(JSON.parse(window.__save)); window.__show(); await rest(); continue; }
        // A button you can press and that then says there is no money: the page and the game look at different accounts.
        const t = window.__app.getState().toast; if (t?.tone === "bad" && /not enough|\bneeds? \$|\byou have (only )?\$/i.test(t.text)) refused.add(`${window.__last}: ${t.text} (balance ${Math.round(had / 100)})`);
        const now = window.__app.getState();
        if (q.sheet ? now.sheet?.kind !== q.sheet || now.place : JSON.stringify(now.place) !== JSONq) { window.__show(); await rest(); }
      }
      const yes = window.__yes ?? 0; window.__yes = 0;
      return { n, yes, wide, out: [...out], refused: [...refused], empty: document.querySelector("#root")?.childElementCount === 0, text: box().innerText.match(/.{0,30}\b(NaN|undefined|Infinity|\[object)\b.{0,30}/)?.[0] };
    }, [p, max]).catch((e) => { report("[page]", e.message); return { n: 0, wide: [] }; });
    clicks += r.n; sures += r.yes ?? 0;
    if (r.empty) { report("[blank]", `page went blank after "${await page.evaluate(() => window.__last)}"`); break; }
    for (const o of r.out ?? []) report("[out]", `${where}: ${o}`);
    if (r.wide.length) report("[wide]", `${where} is ${r.wide[0]} wide`);
    if (r.text) report("[text]", r.text);
    for (const x of r.refused ?? []) report("[money]", x);
  }
} finally { await browser.close(); await server.close(); release(); }
for (const [k, w] of bad) console.log(`${w}: ${k}`);
console.log(`${pages} pages, ${clicks} buttons (${sures} times "are you sure"), ${bad.size} problems`);
process.exit(bad.size ? 1 : 0);
