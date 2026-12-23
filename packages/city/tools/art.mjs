/**
 * Makes the pictures the app shows (page headers, city cards, sights, café styles) from the 3D city itself.
 *   node packages/city/tools/art.mjs [set …] [--only name]
 * Every file packages/city/art/<set>.json lists pictures: [{ "name": "city-lisbon", "city": "lisbon", "at": "castle_hill", "zoom": 1.1, "w": 420, "h": 260 }, …]
 * (same options as shot.mjs; "dpr" is 2 unless given, "themes" is both unless given).
 * Result: packages/app/public/art/<name>-<light|dark>.webp
 */
import { createServer } from "vite";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { lock } from "./lock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url)), from = resolve(here, "../art"), out = resolve(here, "../../app/public/art");
const args = process.argv.slice(2), k = args.indexOf("--only"), only = k >= 0 ? args.splice(k, 2)[1] : null;
const sets = args.length ? args : readdirSync(from).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const list = sets.flatMap((s) => JSON.parse(readFileSync(resolve(from, `${s}.json`), "utf8"))).filter((p) => !only || p.name.startsWith(only));
mkdirSync(out, { recursive: true });
const release = await lock("render", 3);
const server = await createServer({ root: here, configFile: false, logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, fs: { allow: [resolve(here, "../../..")] } }, cacheDir: resolve(here, "../node_modules/.vite-shot") });
await server.listen();
const browser = await chromium.launch();
let bytes = 0, n = 0;
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("[page]", e.stack ?? e.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/index.html`);
  await page.waitForFunction(() => document.title === "ready", null, { timeout: 60000 });
  // Same city in a row: saves building it again.
  list.sort((a, b) => String(a.city).localeCompare(String(b.city)));
  for (const p of list) for (const theme of p.themes ?? ["light", "dark"]) {
    const url = await page.evaluate(async (s) => { await window.render(s); return document.getElementById("c").toDataURL("image/webp", s.quality ?? 0.82); }, { dpr: 2, w: 420, h: 236, ...p, theme });
    const data = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(resolve(out, `${p.name}-${theme}.webp`), data); bytes += data.length; n++;
  }
} finally { await browser.close(); await server.close(); release(); }
console.log(`${n} pictures, ${Math.round(bytes / 1024)} kB together`);
process.exit(0);
