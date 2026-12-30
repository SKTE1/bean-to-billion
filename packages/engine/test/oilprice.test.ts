import { describe, expect, it } from "vitest";
import { USUAL_OIL, newGame, oilLean, oilPrice, oilPull, oilYear, inboxItems, resolveWeek, type GameState } from "../src/index";
import { tickOil } from "../src/world";

const base = newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "B" });
const world = (seed: number, price = 1.1): GameState => ({ ...base, seed, week: 100, exchange: undefined, oil: { price, past: [] } });
const run = (s: GameState, n: number) => { const all: number[] = []; for (let i = 0; i < n; i++) { tickOil(s, () => {}); s.week++; all.push(s.oil!.price); } return all; };
const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)]!, mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe("the price of oil", () => {
  it("is around what people call usual, half of the time cheaper and half dearer, and still wild", () => {
    const all = Array.from({ length: 12 }, (_, i) => run(world(i * 977 + 1), 2500)).flat();
    expect(Math.abs(at(all, 0.5) / USUAL_OIL - 1)).toBeLessThan(0.06); expect(at(all, 0.05)).toBeLessThan(0.92); expect(at(all, 0.95)).toBeGreaterThan(1.5);
  });
  it("does not stay cheap for years: hardly ever longer than one", () => {
    let weeks = 0, long = 0; for (let k = 0; k < 12; k++) { let n = 0; for (const p of [...run(world(k * 131 + 5), 2500), 9]) { weeks++; if (p < USUAL_OIL * 0.88) n++; else { if (n > 52) long += n; n = 0; } } }
    expect(long / weeks).toBeLessThan(0.04);
  });
  it("goes past the usual price after a cheap time, and a few better weeks in between change nothing", () => {
    const s = world(1, 0.8), to = () => oilPull(s).to; expect(oilLean(s)).toBe(0); const soon = to();
    s.oil!.past = Array(60).fill(0.8); const long = to(); expect(long).toBeGreaterThan(soon * 1.25); expect(long).toBeGreaterThan(USUAL_OIL * 1.1);
    s.oil!.past = [...Array(56).fill(0.8), 1.15, 1.2, 1.2, 1.15]; expect(to()).toBeGreaterThan(USUAL_OIL * 1.1);
    s.oil!.past = Array(60).fill(1.6); expect(to()).toBeLessThan(USUAL_OIL * 0.85);
  });
  it("after two cheap years it is above the usual price within months, nearly always", () => {
    const weeks = Array.from({ length: 300 }, (_, i) => { const s = world(i * 19 + 4, 0.8); s.oil!.past = Array(104).fill(0.8); const n = run(s, 60).findIndex((p) => p >= USUAL_OIL); return n < 0 ? 99 : n + 1; });
    expect(at(weeks, 0.5)).toBeLessThan(14); expect(at(weeks, 0.95)).toBeLessThan(32); expect(Math.max(...weeks)).toBeLessThan(60);
  });
  it("moves with the news: a meeting moves the price, and no news says that oil jumps when it does not", () => {
    // Everybody waits for the oil countries, after a cheap year.
    let less = 0; for (let i = 0; i < 24; i++) {
      const s = structuredClone(base) as GameState; s.seed = i * 7 + 1; s.week = 200; s.oil = { price: 0.8, past: Array(60).fill(0.8) }; s.exchange!.dates = [{ id: "oil_meeting", due: 200, label: "Oil countries meet" }];
      const r = resolveWeek(s, []).state, up = r.exchange!.headlines.some((h) => h.head === "Oil countries will pump less"); if (up) { less++; expect(oilPrice(r)).toBeGreaterThan(0.86); } else expect(oilPrice(r)).toBeLessThan(0.86);
    }
    expect(less).toBeGreaterThan(16);
    let s = structuredClone(base) as GameState; for (let i = 0; i < 120; i++) { const was = oilPrice(s); s = resolveWeek(s, []).state; const told = s.exchange!.headlines.filter((h) => h.week === s.week - 1 && /^Oil (shoots|is suddenly)/.test(h.head)); if (told.length) expect(Math.abs(oilPrice(s) / was - 1)).toBeGreaterThan(0.14); }
  });
  it("tells you when the price is back and your taps are still closed", () => {
    const s = structuredClone(base) as GameState, field = { id: "b1", place: "x", ground: "desert", k: 1, state: "pumping", price: 0, until: 0, odds: 1, layer: 1, truth: { layer: 1, size: 100 }, share: 1, spent: 0, paid: 0, worn: 0, size: 100, left: 90, pace: "normal", rest: true };
    s.energy = { care: "normal", blocks: [field], plants: [] } as unknown as GameState["energy"]; const note = () => inboxItems(s).find((x) => x.id === "tap");
    s.oil = { price: 0.9, past: [] }; expect(note()).toBeUndefined(); s.oil.price = 1.2; expect(note()!.text).toMatch(/earn \$[\d.]+M a week more/);
    delete s.energy!.blocks[0]!.rest; expect(note()).toBeUndefined();
  });
  it("falls when the world stays at home, and climbs back after it", () => {
    const s = world(1), c = { kind: "home", depth: 1 } as never; s.crises = { now: c } as never; expect(oilPull(s).to).toBeLessThan(0.95); s.crises = { now: { kind: "ai", depth: 1 } } as never; expect(oilPull(s).to).toBeGreaterThan(1);
  });
  it("lets others guess the coming year about right, so that a fixed price is no gift", () => {
    for (const p of [0.8, 1.1, 1.6, 2]) { const real = mean(Array.from({ length: 300 }, (_, i) => mean(run(world(i * 37 + 2, p), 52)))); expect(Math.abs(oilYear({ oil: { price: p, past: [] } }) / real - 1)).toBeLessThan(0.08); }
  });
});
