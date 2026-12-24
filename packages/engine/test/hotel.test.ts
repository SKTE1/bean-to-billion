import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, hotelCo, hotelForecast, hotelGmsFor, hotelsBlocked, hotelsValue, newGame, post, resolveWeek, valuation, type GameState, type HotelDesign,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const LOG: string[] = [];
const log = (...a: unknown[]) => { LOG.push(a.join(" ")); };

function rich(city: "lisbon" | "paris" | "new_york" = "lisbon"): GameState {
  const s = newGame({ seed: 7, startCity: city, playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 120_000_000_00], ["equity_capital", -120_000_000_00]]);
  return s;
}

describe("hotel company", () => {
  it("unlocks at a $25M company", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Bean" });
    expect(hotelsBlocked(s, valuation(s).equity)).toMatch(/worth/);
    expect(hotelsBlocked(rich(), valuation(rich()).equity)).toBeNull();
  });

  it("forecasts sensibly across star levels and districts", () => {
    const s = rich("lisbon");
    for (const d of Object.values(s.districts).filter((x) => x.city === "lisbon")) {
      for (const stars of [2, 3, 4, 5] as const) {
        const fac: HotelDesign["facilities"] = stars === 2 ? ["gym"] : stars === 3 ? ["restaurant", "gym"] : stars === 4 ? ["restaurant", "bar", "gym", "meeting"] : ["restaurant", "bar", "gym", "spa", "pool"];
        const f = hotelForecast(s, { city: "lisbon", districtId: d.id, landM2: 1200, landCost: 3_000_000_00 }, { stars, floors: 7, suitePct: stars >= 4 ? 0.1 : 0, facilities: fac });
        log(d.kind, stars, "rooms", f.rooms, "occ", f.occupancy.toFixed(2), "adr$", f.adr / 100, "rev$", f.revenueYear / 100, "gop$", f.gopYear / 100, "yield", (f.yieldPct * 100).toFixed(1), "build$", f.total / 100, "demand", f.demand.label);
        expect(f.rooms).toBeGreaterThan(10);
      }
    }
  });

  for (const city of ["lisbon", "paris", "new_york"] as const) it(`builds and runs a hotel in ${city}`, () => {
    let s = rich(city);
    s = applyInstant(s, [{ type: "foundHotels", name: "Bean Hotels", capital: 60_000_000_00 }]).state;
    expect(hotelCo(s)!.ledger.cash).toBe(60_000_000_00);
    const old = s.districts[Object.keys(s.districts).find((k) => s.districts[k]!.city === city && s.districts[k]!.kind === "old_town")!]!;
    const plot = { ...s.landPlots[0]!, id: "plotH", sizeM2: 1200, city, districtId: old.id, bestUse: "hotel" as const };
    s.landPlots.push(plot);
    s = applyInstant(s, [{ type: "buyHotelLand", plotId: "plotH" }]).state;
    const id = Object.keys(s.hotels!)[0]!;
    const design: HotelDesign = { stars: 4, floors: 7, suitePct: 0.1, facilities: ["restaurant", "bar", "gym"] };
    const f = hotelForecast(s, s.hotels![id]!, design);
    s = applyInstant(s, [{ type: "buildHotel", hotelId: id, ...design }]).state;
    expect(s.hotels![id]!.status).toBe("building");
    const gm = hotelGmsFor(s, city)[0]!;
    for (let i = 0; i < f.weeks + 1; i++) s = resolveWeek(s, []).state;
    expect(s.hotels![id]!.status).toBe("open");
    s = applyInstant(s, [{ type: "hireHotelGm", hotelId: id, candidateId: hotelGmsFor(s, city)[0]!.id! }]).state;
    expect(s.hotels![id]!.gm).toBeTruthy();
    s = applyInstant(s, [{ type: "addFacility", hotelId: id, facility: "meeting" }]).state;
    for (let i = 0; i < 52; i++) s = resolveWeek(s, []).state;
    const h = s.hotels![id]!;
    expect(h.facilities).toContain("meeting");
    const year = h.history.slice(-52);
    const occ = year.reduce((a, k) => a + k.occupancy, 0) / year.length;
    const profit = year.reduce((a, k) => a + k.profit, 0);
    log(city, "forecast occ", f.occupancy.toFixed(2), "gop$", f.gopYear / 100, "| actual occ", occ.toFixed(2), "adr$", h.history.at(-1)!.adr / 100, "profit/yr$", profit / 100, "rating", h.rating.toFixed(2), "value$", hotelsValue(s) / 100, "cost$", (h.buildCost + h.landCost) / 100, gm.name);
    expect(occ).toBeGreaterThan(0.45);
    expect(profit).toBeGreaterThan(0);
    expect(sum(s)).toBe(0);
  });

});
