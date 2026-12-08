import { describe, expect, it } from "vitest";
import { Rng, cents, formatUSD, mulRate, newGame, resolveWeek } from "../src";

describe("money", () => {
  it("stores integer cents", () => {
    expect(cents(3.5)).toBe(350);
    expect(mulRate(1000, 0.21)).toBe(210);
    expect(mulRate(-5, 0.5)).toBe(-3);
    expect(formatUSD(123456789, { compact: true })).toBe("$1.2M");
  });
});

describe("rng", () => {
  it("is deterministic per seed and stream", () => {
    const a = Rng.fromSeed(42, "demand");
    const b = Rng.fromSeed(42, "demand");
    const c = Rng.fromSeed(42, "events");
    const seqA = Array.from({ length: 5 }, () => a.nextU32());
    expect(Array.from({ length: 5 }, () => b.nextU32())).toEqual(seqA);
    expect(Array.from({ length: 5 }, () => c.nextU32())).not.toEqual(seqA);
  });
  it("produces floats in [0,1)", () => {
    const r = Rng.fromSeed(1);
    for (let i = 0; i < 10_000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("game loop", () => {
  it("advances a week without mutating input", () => {
    const s0 = newGame({ seed: 1, startCity: "lisbon", playerName: "You", companyName: "Bean Co" });
    const frozen = JSON.stringify(s0);
    const { state: s1, report } = resolveWeek(s0, []);
    expect(JSON.stringify(s0)).toBe(frozen);
    expect(s1.week).toBe(1);
    expect(report.week).toBe(1);
  });
});
