import { describe, expect, it } from "vitest";
import { resolveWeek } from "../src";
import { play } from "./helpers";

describe("week report cash bridge", () => {
  it("result + non-cash items add up to the cash change, every week of a year", () => {
    let s = play(10).state;
    let sawVat = false;
    for (let w = 0; w < 52; w++) {
      const r = resolveWeek(s, []);
      s = r.state;
      const lines = r.report.cashFlow!;
      expect(lines.reduce((a, l) => a + l.amount, 0)).toBe(r.report.cashEnd - r.report.cashStart);
      if (lines.some((l) => l.label.startsWith("Sales tax collected"))) sawVat = true;
    }
    expect(sawVat).toBe(true);
  });
});
