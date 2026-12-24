/**
 * An installed iPhone app starts one clock bar too short and grows a moment later. Do all buttons at the edges stay on the screen?
 *   node packages/app/tools/height.mjs --save game.json [--out dir]
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(dirname(fileURLToPath(import.meta.url)), ".."), arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]; };
const out = arg("out"), W = 402, FULL = 874, CLOCK = 62, TOP = 87; // the haze of iOS reaches below the clock
if (out) mkdirSync(out, { recursive: true });
const server = await createServer({ root, logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false } });
await server.listen();
const browser = await chromium.launch();
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: W, height: FULL - CLOCK }, hasTouch: true, reducedMotion: "reduce" });
  await (await page.context().newCDPSession(page)).send("Emulation.setEmulatedMedia", { features: [{ name: "display-mode", value: "standalone" }, { name: "prefers-reduced-motion", value: "reduce" }] });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  // On the iPhone `100vh` is the whole screen, also while the window is still short.
  await page.addStyleTag({ content: `:root { --sat: ${TOP}px !important; --sab: 34px !important; } @media (display-mode: standalone) { html, body { height: ${FULL}px !important; } }` });
  const look = async (name) => {
    await page.evaluate(() => scrollTo(0, 500)); await page.waitForTimeout(600);
    const r = await page.evaluate(([top]) => {
      const h = innerHeight, off = [], y = (e) => e.getBoundingClientRect();
      for (const e of document.querySelectorAll(".hud-top button, .hud-bottom button, .map-tool, .place-bar button, .place-foot button, .title-screen button, .ng-foot button, .ng-head button, .sheet-bar button")) {
        const b = y(e); if (b.width && (b.top < top - 1 || b.bottom > h - 8)) off.push(`${e.textContent.slice(0, 20) || e.ariaLabel} ${Math.round(b.top)}–${Math.round(b.bottom)}`);
      }
      return { h, scroll: scrollY, app: Math.round(y(document.getElementById("root")).height), off };
    }, [TOP]);
    const ok = r.off.length === 0 && r.scroll === 0 && r.app === r.h;
    if (!ok) bad++;
    console.log(ok ? "ok  " : "FAIL", name, JSON.stringify(r));
    if (out) await page.screenshot({ path: resolve(out, `${name}.png`) });
  };
  for (const h of [FULL - CLOCK, FULL]) {
    await page.setViewportSize({ width: W, height: h });
    await page.evaluate(() => window.__app.getState().go("title")); await look(`title-${h}`);
    await page.evaluate(() => window.__app.getState().go("newgame")); await look(`newgame-${h}`);
    await page.evaluate((s) => window.__app.getState().load(JSON.parse(s)), readFileSync(arg("save"), "utf8")); await page.waitForTimeout(900); await look(`map-${h}`);
    for (const kind of ["bank", "hub"]) { await page.evaluate((k) => window.__app.getState().open({ kind: k }), kind); await look(`${kind}-${h}`); }
    await page.evaluate(() => { const a = window.__app.getState(); const l = a.game.listings[0]; a.open({ kind: "lease", listingId: l.id }); }); await look(`lease-${h}`);
    await page.evaluate(() => { const a = window.__app.getState(); a.open(null); a.setSheet({ kind: "networth" }); }); await look(`sheet-${h}`);
    await page.evaluate(() => window.__app.getState().setSheet(null));
  }
  console.log(bad ? `${bad} problems` : "all buttons on the screen");
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
