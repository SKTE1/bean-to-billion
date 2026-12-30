import { describe, expect, it } from "vitest";
import { USUAL_OIL, newGame, oilPull, oilSpell, oilYear, type GameState } from "../src/index";
import { tickOil } from "../src/world";

const base = newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "B" });
const world = (seed: number, price = 1.1): GameState => ({ ...base, seed, week: 100, oil: { price, past: [] } });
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
  it("comes back faster the longer it lasts", () => {
    const s = world(1, 0.8); expect(oilSpell(s)).toBe(0); const soon = oilPull(s).part; s.oil!.past = Array(30).fill(0.8); expect(oilSpell(s)).toBe(-30); expect(oilPull(s).part).toBeGreaterThan(soon * 2);
    s.oil = { price: 1.6, past: [...Array(20).fill(1), ...Array(12).fill(1.6)] }; expect(oilSpell(s)).toBe(12);
  });
  it("falls when the world stays at home, and climbs back after it", () => {
    const s = world(1), c = { kind: "home", depth: 1 } as never; s.crises = { now: c } as never; expect(oilPull(s).to).toBeLessThan(0.95); s.crises = { now: { kind: "ai", depth: 1 } } as never; expect(oilPull(s).to).toBeGreaterThan(1);
  });
  it("lets others guess the coming year about right, so that a fixed price is no gift", () => {
    for (const p of [0.8, 1.1, 1.6, 2]) { const real = mean(Array.from({ length: 300 }, (_, i) => mean(run(world(i * 37 + 2, p), 52)))); expect(Math.abs(oilYear({ oil: { price: p, past: [] } }) / real - 1)).toBeLessThan(0.08); }
  });
});
