/**
 * Screenshots of the app with a saved game, without a phone.
 *   node packages/app/tools/shot.mjs --save game.json --out shots [--theme dark] [--size 390x844] [--dpr 2] [--city paris] map 'bank::app.open({kind:"bank"})' …
 * Every step is `name` or `name::code`; the code runs in the page with `app` (the store's state), `$` (querySelector)
 * `--motion on` keeps traffic, waves and animations going (much slower here).
 * and `tap("text")` (clicks the first button with that text). A picture <name>.png is taken after each step.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "vite";
import { lock } from "../../city/tools/lock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const o = { save: null, out: "shots", theme: "light", size: "390x844", dpr: "1", city: null, motion: null }, steps = [];
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith("--")) o[a.slice(2)] = process.argv[++i]; else steps.push(a); }
const [width, height] = o.size.split("x").map(Number);
mkdirSync(o.out, { recursive: true });
const release = await lock("render", 3);
const server = await createServer({ root, logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false } });
await server.listen();
const browser = await chromium.launch();
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(o.dpr), hasTouch: true, reducedMotion: o.motion ? "no-preference" : "reduce" });
  page.on("pageerror", (e) => { bad++; console.log("[error]", (e.stack ?? e.message).slice(0, 900)); });
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) { bad++; console.log("[console]", m.text().slice(0, 600)); } });
  await page.addInitScript((t) => { localStorage.setItem("b2b.theme", t); localStorage.setItem("b2b.skipConfirm", "off"); }, o.theme);
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  if (o.save) await page.evaluate(([s, city]) => { const a = window.__app.getState(); a.load(JSON.parse(s)); if (city) a.setViewCity(city); }, [readFileSync(o.save, "utf8"), o.city]);
  await page.waitForTimeout(1600);
  for (const s of steps.length ? steps : ["map"]) {
    const i = s.indexOf("::"), name = i < 0 ? s : s.slice(0, i), code = i < 0 ? "" : s.slice(i + 2);
    const r = await page.evaluate(async (c) => {
      const app = window.__app.getState(), $ = (q) => document.querySelector(q), tap = (t) => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes(t)); if (!b) throw new Error(`no button "${t}"`); b.click(); };
      return await new Function("app", "$", "tap", `return (async () => { ${c} })()`)(app, $, tap);
    }, code);
    if (r !== undefined && r !== null) console.log(name, JSON.stringify(r).slice(0, 1500));
    await page.waitForTimeout(700);
    await page.screenshot({ path: resolve(o.out, `${name}.png`) });
  }
  console.log(bad ? `${bad} errors on the page` : "no errors on the page");
} finally { await browser.close(); await server.close(); release(); }
process.exit(0);
