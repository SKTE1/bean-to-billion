/**
 * Holds the − and + buttons like a finger does (simulated touches in Chromium) and says what does not work.
 *   node packages/app/tools/hold.mjs --save game.json
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { lock } from "../../city/tools/lock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const save = process.argv[process.argv.indexOf("--save") + 1];
const release = await lock("render", 3);
const server = await createServer({ root: resolve(dirname(fileURLToPath(import.meta.url)), ".."), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false } });
await server.listen();
const browser = await chromium.launch();
let bad = 0;
const check = (name, ok, more = "") => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${name} ${more}`); };
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => { bad++; console.log("[error]", e.message); });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  await page.evaluate((s) => window.__app.getState().load(JSON.parse(s)), readFileSync(save, "utf8"));
  await page.waitForFunction(() => window.__map && !window.__map.curtain, null, { timeout: 60000 });
  // The software renderer is slow; without drawing the touches arrive on time, like on a phone.
  await page.evaluate(() => {
    window.__map.r.render = () => {};
    const a = window.__app.getState(), l = a.game.listings.slice().sort((x, y) => y.sizeM2 - x.sizeM2)[0];
    a.setViewCity(l.city); a.open({ kind: "lease", listingId: l.id });
  });
  const cdp = await page.context().newCDPSession(page), wait = (t) => page.waitForTimeout(t);
  const send = (type, ...pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const button = (label) => page.locator(`button[aria-label="${label}"]`);
  for (let i = 0; i < 3; i++) { await page.evaluate(() => [...document.querySelectorAll(".place .btn.primary, .btn.primary.block, .btn.primary")].at(-1).click()); await wait(500); }
  await button("More seats").scrollIntoViewIfNeeded(); await wait(400);
  const seats = async () => Number(await page.locator('button[aria-label="Fewer seats"] + .price').textContent());
  const at = async (label) => { const b = await button(label).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const press = async (label, ms) => { const p = await at(label); await send("touchStart", p); await wait(ms); await send("touchEnd"); await wait(120); };

  const s0 = await seats(); await press("More seats", 60); const s1 = await seats();
  check("a tap is one step", s1 - s0 === 2, `${s0} → ${s1}`);
  await press("Fewer seats", 4500); const s2 = await seats();
  check("holding − goes down to nothing", s2 === 0, `${s1} → ${s2}`);
  await press("More seats", 1200); const s3 = await seats(); await wait(500);
  check("holding + for a second goes up by many", s3 >= 8, `0 → ${s3}`); check("letting go stops it", (await seats()) === s3);
  const p = await at("More seats"); await send("touchStart", p); await wait(600); await send("touchMove", [p[0] - 90, p[1] - 200]); await send("touchEnd"); await wait(100); const s4 = await seats(); await wait(400);
  check("letting go next to the button stops it too", (await seats()) === s4, `${s4}`);
  const t = Date.now(); await send("touchStart", await at("More seats")); while (!(await button("More seats").isDisabled()) && Date.now() - t < 15000) await wait(20);
  const took = Date.now() - t; await send("touchEnd"); await wait(200); const s5 = await seats();
  check("holding + fills the café and stops at the limit", took < 8000, `${s4} → ${s5} in ${(took / 1000).toFixed(1)} s`);
  await press("Fewer seats", 60); check("after the limit a tap is one step again", (await seats()) === s5 - 2, `${s5} → ${await seats()}`);
  await button("Fewer seats").focus(); await page.keyboard.press("Enter"); await wait(100); check("the keyboard still works", (await seats()) === s5 - 4);
} finally { await browser.close(); await server.close(); release(); }
console.log(bad ? `${bad} problems` : "all good"); process.exit(bad ? 1 : 0);
