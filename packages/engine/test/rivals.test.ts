import { describe, expect, it } from "vitest";
import {
  SCHEMA_VERSION, DISTRICT_TEMPLATES, CITIES, Rng, createDistricts, migrateState, newGame, rivalCount, seedChains, tickChains, type GameState,
} from "../src";
import { play } from "./helpers";

describe("rival chains", () => {
  it("replace independents one for one when a city is seeded", () => {
    const s = newGame({ seed: 3, startCity: "london", playerName: "T", companyName: "T" });
    const chains = Object.values(s.rivalChains);
    expect(chains.length).toBeGreaterThanOrEqual(4);
    expect(chains.every((c) => c.stores.length > 0)).toBe(true);
    // Same seed → same districts; total rival count per district is unchanged.
    const fresh = newGame({ seed: 3, startCity: "london", playerName: "T", companyName: "T" });
    for (const d of Object.values(fresh.districts)) {
      const base = Math.round(DISTRICT_TEMPLATES[d.kind].competitors * CITIES.london.sizeFactor);
      expect(rivalCount(fresh, d.id)).toBeGreaterThanOrEqual(Math.max(2, Math.round(base * 0.8)));
    }
  });

  it("track market share per city once you trade", () => {
    const { state } = play(30);
    const m = state.market.lisbon!;
    expect(m.totalPerDay).toBeGreaterThan(0);
    expect(m.playerPerDay).toBeGreaterThan(0);
    const share = m.playerPerDay / m.totalPerDay;
    expect(share).toBeGreaterThan(0.005);
    expect(share).toBeLessThan(0.3);
    expect(Object.keys(m.chains).length).toBeGreaterThan(0);
    expect(m.history.length).toBeGreaterThan(20);
    expect(state.brand.lisbon).toBeGreaterThan(0);
  });

  it("aggressive chains start a price war when your share surges", () => {
    const { state } = play(20);
    const s: GameState = structuredClone(state);
    const rocket = s.rivalChains.rocket!;
    const m = s.market.lisbon!;
    // Pretend you just doubled your share.
    m.history = m.history.map((h, i) => ({ ...h, share: i < m.history.length - 8 ? 0.04 : 0.1 }));
    m.playerPerDay = m.totalPerDay * 0.1;
    rocket.warCooldownUntil = 0;
    let started = false;
    const rng = Rng.fromSeed(1, "t");
    for (let i = 0; i < 40 && !started; i++) {
      tickChains(s, ["lisbon"], rng);
      started = !!rocket.priceCuts.lisbon;
    }
    expect(started).toBe(true);
    expect(s.news.some((n) => n.text.includes("slashes prices"))).toBe(true);
  });

  it("close stores that keep losing money", () => {
    const s = newGame({ seed: 5, startCity: "madrid", playerName: "T", companyName: "T" });
    const chain = Object.values(s.rivalChains)[0]!;
    const n = chain.stores.length;
    for (const st of chain.stores) { st.fixedWeek = 1_000_000; st.weeksLoss = 20; }
    tickChains(s, ["madrid"], Rng.fromSeed(1, "t"));
    expect(chain.stores.length).toBe(n - 1);
  });

  it("are added to older saves by the migration", () => {
    const s = newGame({ seed: 9, startCity: "paris", playerName: "T", companyName: "T" }) as GameState & Record<string, unknown>;
    const old = structuredClone(s);
    delete (old as Partial<GameState>).rivalChains;
    delete (old as Partial<GameState>).market;
    delete (old as Partial<GameState>).brand;
    old.schemaVersion = 7;
    old.districts = createDistricts("paris", Rng.fromSeed(9, "city:paris"));
    const m = migrateState(old);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m.economy).toBeTruthy();
    expect(m.entities[m.mainCompanyId]!.credit?.rating).toBe("B");
    expect(Object.keys(m.rivalChains).length).toBeGreaterThan(2);
    seedChains(m, "paris"); // idempotent
    expect(Object.values(m.rivalChains).reduce((a, c) => a + c.stores.length, 0))
      .toBe(Object.values(s.rivalChains).reduce((a, c) => a + c.stores.length, 0));
  });
});
