import { describe, expect, it } from "vitest";
import { copyState } from "../src/copy";
import { cheapestOpen } from "./helpers";
import { applyInstant, newGame, resolveWeek, type GameState } from "../src";

describe("the working copy of the game", () => {
  it("is equal, shares only the past weeks, and leaves the game before it alone", () => {
    let s: GameState = newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "Bean" });
    s = applyInstant(s, cheapestOpen(s)).state;
    for (let i = 0; i < 20; i++) {
      // Whoever changes a past week gets an error here.
      for (const x of Object.values(s.shops)) x.history.forEach((k) => Object.freeze(k));
      const before = JSON.stringify(s), next = resolveWeek(s, []).state;
      expect(JSON.stringify(s)).toBe(before);
      s = next;
    }
    const c = copyState(s), id = Object.keys(s.shops)[0];
    expect(c).toEqual(s);
    expect(JSON.stringify(c)).toBe(JSON.stringify(s));
    if (id) { expect(c.shops[id]!.history).not.toBe(s.shops[id]!.history); expect(c.shops[id]!.history[0]).toBe(s.shops[id]!.history[0]); expect(c.shops[id]!.staff).not.toBe(s.shops[id]!.staff); }
    expect(id).toBeTruthy();
  });
});
