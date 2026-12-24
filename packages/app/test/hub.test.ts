import { describe, expect, it } from "vitest";
import { PAPER_HUE } from "../src/components/report/pictures";
import { HUE } from "../src/places/hub/scenes";

const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

describe("startup hub", () => {
  it("gives every branch its own colour, with white text you can read on it", () => {
    const list = Object.values(HUE);
    expect(new Set(list).size).toBe(list.length);
    for (const c of list) expect(1.05 / (light(c) + 0.05), c).toBeGreaterThanOrEqual(4.5);
  });
  it("and so does every kind of news in the paper", () => {
    const list = Object.values(PAPER_HUE);
    expect(new Set(list).size).toBe(list.length);
    for (const c of list) expect(1.05 / (light(c) + 0.05), c).toBeGreaterThanOrEqual(4.5);
  });
});
