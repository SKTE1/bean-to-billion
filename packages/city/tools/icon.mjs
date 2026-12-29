/**
 * Makes the app icon in every size from one 3D scene (icon.ts).
 *   node packages/city/tools/icon.mjs [--out folder]
 */
import { createServer } from "vite";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, relative, resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { lock } from "./lock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url)), k = process.argv.indexOf("--out"), out = k > 0 ? resolve(process.argv[k + 1]) : resolve(here, "../../app/public");
mkdirSync(out, { recursive: true });
/** The phone cuts the corners off, so the picture fills the square. `maskable` may be cut to a circle: everything a bit smaller. */
const FULL = { span: 3.52, y: 1.1, x: 0.07, sky: ["#5fbfe0", "#d3f0f2"] }, ROUND = { ...FULL, span: 4.35 };
const FILES = [["app-icon-180.png", 180, FULL], ["app-icon-192.png", 192, FULL], ["app-icon-512.png", 512, FULL], ["app-icon-maskable-512.png", 512, ROUND], ["app-icon-64.png", 64, FULL],
  // The iPhone app (ios/) has one big picture; the phone makes the small ones itself.
  [relative(out, resolve(here, "../../../ios/App/Assets.xcassets/AppIcon.appiconset/icon-1024.png")), 1024, FULL]];
const release = await lock("render", 3);
const server = await createServer({ root: here, configFile: false, logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, fs: { allow: [resolve(here, "../../..")] } }, cacheDir: resolve(here, "../node_modules/.vite-icon") });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("[page]", e.stack ?? e.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/icon.html`);
  await page.waitForFunction(() => document.title === "ready", null, { timeout: 60000 });
  for (const [name, size, look] of FILES) {
    // Drawn four times too big (at most 2048) and made smaller in steps: smooth edges at every size.
    const url = await page.evaluate(async ([s, n]) => {
      const img = new Image(); img.src = window.icon(s); await img.decode();
      let from = img, w = s.size;
      while (w > n) { const next = Math.max(n, Math.ceil(w / 2)), c = document.createElement("canvas"); c.width = c.height = next; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(from, 0, 0, next, next); from = c; w = next; }
      return from.toDataURL("image/png");
    }, [{ ...look, size: Math.min(2048, size * 4) }, size]);
    const data = Buffer.from(url.split(",")[1], "base64"); writeFileSync(resolve(out, name), data); console.log(name, `${Math.round(data.length / 1024)} kB`);
  }
} finally { await browser.close(); await server.close(); release(); }
process.exit(0);
