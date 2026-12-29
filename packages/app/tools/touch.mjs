/**
 * Plays with the map like a finger does (simulated touches in Chromium) and says what does not work.
 *   node packages/app/tools/touch.mjs --save game.json [--city osaka] [--only fields]
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { lock } from "../../city/tools/lock.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]; };
const release = await lock("render", 3);
const server = await createServer({ root: resolve(dirname(fileURLToPath(import.meta.url)), ".."), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false } });
await server.listen();
const browser = await chromium.launch();
let bad = 0;
const check = (name, ok, more = "") => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${name} ${more}`); };
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.on("pageerror", (e) => { bad++; console.log("[error]", e.message); });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  await page.evaluate(([s, city]) => { const a = window.__app.getState(); a.load(JSON.parse(s)); if (city) a.setViewCity(city); }, [readFileSync(arg("save"), "utf8"), arg("city")]);
  await page.waitForFunction(() => window.__map && !window.__map.curtain, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  // The software renderer is slow; without drawing the touches arrive on time, like on a phone.
  await page.evaluate(() => { window.__map.r.render = () => {}; });
  const cdp = await page.context().newCDPSession(page), wait = (t) => page.waitForTimeout(t);
  const send = (type, ...pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const now = () => page.evaluate(() => window.__map.now()), open = () => page.evaluate(() => !!window.__app.getState().place);
  const home = (zoom = 1) => page.evaluate((z) => { window.__app.getState().open(null); return window.__map.goTo({ u: 0, v: 0, zoom: z }, 0); }, zoom);
  const drag = async (from, to, steps = 8, rest = 0) => { await send("touchStart", from); for (let i = 1; i <= steps; i++) { await send("touchMove", [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]); await wait(8); } if (rest) await wait(rest); };
  const spot = () => page.evaluate(() => { const m = window.__map, v = m.r.view, [x, y] = v.toScreen(0, 0, 0); return [...m.layer.items.values()].filter((i) => !i.s.group && i.s.form !== "dot").map((i) => [x + i.s.x * v.zoom, y + i.s.y * v.zoom - 20 - i.s.lift]).find((p) => p[0] > 40 && p[0] < 320 && p[1] > 120 && p[1] < 620); });

  // Swipe to the land outside the city until it goes no further: every field there comes free from the bars, and a touch on it opens its page.
  const outside = await page.evaluate(() => { const m = window.__map; return m.wish.pins.filter((p) => "site" in p.at && ["airport", "air", "energy", "mega", "industry", "isle"].includes(p.at.site)).map((p) => ({ key: p.key, at: p.at })); });
  for (const pin of outside) {
    await home(); const seen = () => page.evaluate((p) => { const m = window.__map, l = m.r.plan.sites[p.at.site], [x, y] = m.r.view.toScreen(l.x, 0, l.z); return [x, y]; }, pin);
    for (let i = 0; i < 26; i++) { const [x, y] = await seen(), dx = Math.max(-150, Math.min(150, 195 - x)), dy = Math.max(-230, Math.min(230, 400 - y)); if (Math.hypot(dx, dy) < 25) break; await drag([195 - dx / 2, 420 - dy / 2], [195 + dx / 2, 420 + dy / 2], 6, 90); await send("touchEnd"); await wait(420); }
    const [x, y] = await seen(); check(`${pin.key}: a finger brings it free from the bars`, x > 60 && x < 330 && y > 230 && y < 600, `${x.toFixed(0)}, ${y.toFixed(0)}`);
    await page.evaluate(() => { window.__map.layer.hit = () => null; }); await send("touchStart", [x, y]); await send("touchEnd"); await wait(300);
    check(`${pin.key}: a touch on the ground opens it`, await open()); await page.evaluate(() => { delete window.__map.layer.hit; window.__app.getState().open(null); }); await wait(900);
  }
  if (arg("only") === "fields") throw new Error("done");
  await home(); await drag([200, 500], [120, 420]); const a = await now(); await send("touchEnd"); await wait(900); const b = await now();
  check("a fast drag glides on", b.u > a.u + 0.3 && b.v > a.v + 0.3, `${(b.u - a.u).toFixed(1)} units`); check("a drag opens nothing", !(await open()));
  await home(); await drag([200, 500], [120, 420], 8, 200); const c = await now(); await send("touchEnd"); await wait(400); const d = await now();
  check("a finger that rests does not throw", Math.hypot(c.u - d.u, c.v - d.v) < 0.05);
  await home(); await drag([200, 500], [140, 500]); await send("touchCancel"); await wait(400); const e0 = await now(); await wait(200); const e1 = await now();
  check("a cancelled touch stops and opens nothing", Math.abs(e0.u - e1.u) < 0.01 && !(await open()));
  await home(); await send("touchStart", [150, 400], [250, 400]); for (let i = 1; i <= 10; i++) { await send("touchMove", [150 - i * 5, 400], [250 + i * 5, 400]); await wait(12); } await wait(120); const f = await now(); await send("touchEnd"); await wait(400);
  check("a pinch zooms as far as the fingers went", Math.abs(f.zoom - 2) < 0.15, f.zoom.toFixed(2)); check("a pinch opens nothing", !(await open()));
  await home(); await page.evaluate(() => { window.__map.layer.hit = () => null; window.__map.r.pick = () => null; });
  for (let i = 0; i < 2; i++) { await send("touchStart", [200, 400]); await send("touchEnd"); await wait(90); } await wait(600);
  check("a double tap zooms in", (await now()).zoom > 1.6, (await now()).zoom.toFixed(2));
  await page.evaluate(() => { delete window.__map.layer.hit; delete window.__map.r.pick; });
  const edge = await page.evaluate(async () => { const m = window.__map; await m.goTo({ u: 1e3, v: 0, zoom: 1 }, 0); return m.now().u; });
  await drag([300, 420], [60, 420], 8, 150); const g = await now(); await send("touchEnd"); await wait(700); const h = await now();
  check("the edge gives way softly and springs back", g.u > edge + 0.5 && g.u < edge + 9 && Math.abs(h.u - edge) < 0.05, `${(g.u - edge).toFixed(1)} units`);
  for (let z = 1, p = null; z < 2.2; z += 0.3) { await page.evaluate((k) => { const m = window.__map, s = m.thing(m.wish.pins[0].at, m.wish.pins[0].key); return m.goTo({ u: s.u, v: s.v, zoom: k }, 0); }, z); if ((p = await spot())) { await send("touchStart", p); await wait(40); const down = await page.evaluate(() => !!document.querySelector(".mk[data-down]")); await send("touchEnd"); await wait(150); check("a marker is pressed and opens", down && (await open())); break; } }
  await wait(1200); const before = await page.evaluate(() => window.__map.home?.at); await page.evaluate(() => window.__app.getState().open(null)); await wait(1200); const back = await now();
  check("closing the page brings you back", !!before && Math.hypot(before.u - back.u, before.v - back.v) < 0.1 && Math.abs(before.zoom - back.zoom) < 0.02);
  await home(1.2); await page.evaluate(() => document.querySelector('.map-tool[aria-pressed]').click()); await wait(1200); const w = await now(); await page.evaluate(() => document.querySelector('.map-tool[aria-pressed="true"]').click()); await wait(1200); const w2 = await now();
  check("whole city and back", w.zoom < 0.7 && Math.abs(w2.zoom - 1.2) < 0.02 && Math.abs(w2.u) < 0.1, `${w.zoom.toFixed(2)} → ${w2.zoom.toFixed(2)}`);
  check("the page itself never zooms", await page.evaluate(() => visualViewport.scale === 1 && !getSelection().toString()));
  const own = await page.evaluate(async () => { const m = window.__map, p = m.wish.pins.find((x) => x.kind === "mine"); if (!p) return null; m.celebrate(p.key, m.city); await new Promise((r) => setTimeout(r, 1300)); return !!document.querySelector(".mk-party"); });
  if (own !== null) check("a new place is celebrated", own);
  console.log("one frame of moving", await page.evaluate(() => { const m = window.__map, t = performance.now(); for (let i = 0; i < 400; i++) { m.r.view.moveTo(i / 40, i / 40, 0.5 + i / 250); m.layer.view(m.r.view); } return `${((performance.now() - t) / 400).toFixed(3)} ms with ${m.wish.pins.length} places`; }));
} catch (e) { if (e.message !== "done") throw e; } finally { await browser.close(); await server.close(); release(); }
process.exit(bad ? 1 : 0);
