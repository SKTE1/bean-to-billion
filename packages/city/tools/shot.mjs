/**
 * Pictures of the 3D city without a phone.
 *   node packages/city/tools/shot.mjs out.png '{"city":"lisbon"}' [out2.png '{"city":"lisbon","theme":"dark","at":"bank","zoom":2}' …]
 * Options: city, theme, u/v (screen axes) or at (monument, site, district or lot id), zoom, w, h, dpr, objects.
 */
import { createServer } from "vite";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { lock } from "./lock.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const release = await lock("render", 3);
const server = await createServer({ root: here, configFile: false, logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, fs: { allow: [resolve(here, "../../..")] } }, optimizeDeps: { include: ["three"] }, cacheDir: resolve(here, "../node_modules/.vite-shot") });
await server.listen();
const port = server.httpServer.address().port;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
  page.on("pageerror", (e) => console.log("[page]", e.stack ?? e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForFunction(() => document.title === "ready", null, { timeout: 60000 });
  for (let i = 0; i + 1 < args.length; i += 2) {
    const out = resolve(args[i]), spec = JSON.parse(args[i + 1]);
    mkdirSync(dirname(out), { recursive: true });
    await page.setViewportSize({ width: spec.w ?? 390, height: spec.h ?? 844 });
    // Read the picture straight from the canvas, at full pixel density.
    const res = await page.evaluate(async (s) => { const info = await window.render(s); return { info, png: document.getElementById("c").toDataURL("image/png") }; }, spec);
    const { writeFileSync } = await import("node:fs");
    writeFileSync(out, Buffer.from(res.png.split(",")[1], "base64"));
    console.log(out, JSON.stringify(res.info));
  }
} finally { await browser.close(); await server.close(); release(); }
process.exit(0);
