import { describe, expect, it } from "vitest";
import { applyInstant, newGame, type GameState } from "../src";
import { EVENTS } from "../src/data/events";
import { rollEvents } from "../src/events";
import { Rng } from "../src/rng";
import { fit } from "./helpers";

/** A game in Brussels with one café that guests like, and every other event asleep. */
function loved(): GameState {
  const s0 = newGame({ seed: 7, startCity: "brussels", playerName: "T", companyName: "T" }), l = s0.listings[0]!;
  s0.entities[s0.mainCompanyId]!.ledger.cash += 500_000_00; s0.entities[s0.mainCompanyId]!.ledger.equity_capital -= 500_000_00;
  const s = applyInstant(s0, [{ type: "openShop", listingId: l.id, name: "", fitout: fit(l) }]).state, x = Object.values(s.shops)[0]!;
  x.status = "open"; x.rating = 4.6; x.reviewCount = 200;
  for (const e of EVENTS) if (e.id !== "coffee_award") s.eventCooldowns[e.id] = 1e9;
  return s;
}
const roll = (s: GameState, times = 300) => { const rng = Rng.fromSeed(3, "events"); for (let i = 0; i < times && !s.pendingEvents.length; i++) rollEvents(s, s.cities, rng, () => {}); return s.pendingEvents[0]; };

describe("events of a whole city", () => {
  it("the coffee awards say which café it is about", () => {
    const s = loved(), e = roll(s)!, x = Object.values(s.shops)[0]!;
    expect(e.title).toBe("Brussels Coffee Awards");
    expect(e.text).toContain(x.name); expect(e.text).toContain("4.6 stars");
  });
  it("never come for a city where you have no café", () => { const s = loved(); s.shops = {}; expect(roll(s)).toBeUndefined(); });
  it("no button names a price of its own: the price depends on the city", () => {
    for (const e of EVENTS) for (const c of e.choices ?? []) expect(c.label, e.id).not.toMatch(/\$\d/);
    expect(roll(loved())!.choices[0]).toMatchObject({ label: "Enter", detail: expect.stringMatching(/^−\$\d+/) });
  });
});
