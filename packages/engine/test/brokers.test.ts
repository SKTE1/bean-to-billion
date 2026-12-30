import { isOuter } from "../src/lots";
import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, BROKER_LEVELS, applyInstant, brokerLevel, groupMoney, hotelCo, hotelListingForecast, isHotelLand, newGame, packageItems, packageTotal, post, resolveWeek, valuation, type Decision, type GameState,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const now = (s: GameState, d: Decision) => applyInstant(s, [d]);

/** A group with a hotel and a property company, and this much land and stone behind it. */
function group(estate = 0): GameState {
  let s = newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 900_000_000_00], ["equity_capital", -900_000_000_00]]);
  s = now(s, { type: "foundHotels", name: "" }).state;
  s = now(s, { type: "foundProperty", name: "" }).state;
  if (estate) post(hotelCo(s)!, [["fixed_assets", estate], ["equity_capital", -estate]]);
  return resolveWeek(s, []).state;
}
const outer = (s: GameState) => { const at = (x: { districtId: string }) => x.districtId === "lisbon:suburb"; return { land: s.landPlots.filter((p) => at(p) && !isHotelLand(p)).length, hotelLand: s.landPlots.filter((p) => at(p) && isHotelLand(p)).length, buildings: s.property!.listings.filter(at).length, hotels: s.brokers!.hotels.filter(at).length }; };
const count = (s: GameState) => ({
  land: s.landPlots.filter((p) => p.city === "lisbon" && !isOuter(p) && !isHotelLand(p)).length, hotelLand: s.landPlots.filter((p) => p.city === "lisbon" && !isOuter(p) && isHotelLand(p)).length,
  buildings: s.property!.listings.filter((l) => l.city === "lisbon" && !isOuter(l) && !l.pack).length, hotels: s.brokers!.hotels.filter((l) => l.city === "lisbon" && !isOuter(l) && !l.pack).length,
});

describe("brokers", () => {
  it("bring more offers the more you own", () => {
    const small = group(), big = group(800_000_000_00);
    expect(small.brokers!.level).toBe(0);
    expect(brokerLevel(big)).toBe(3);
    const a = count(small), b = count(big), L = BROKER_LEVELS[3]!;
    expect(a.hotels).toBe(1);
    expect(b).toEqual({ land: L.land, hotelLand: L.hotelLand, buildings: L.buildings, hotels: L.hotels });
    // The outer quarter has offers of its own on top of that.
    let w = big; const most = { land: 0, hotelLand: 0, buildings: 0, hotels: 0 };
    for (let i = 0; i < 12; i++) { w = resolveWeek(w, []).state; const o = outer(w); for (const k of Object.keys(most) as (keyof typeof most)[]) most[k] = Math.max(most[k], o[k]); }
    expect(most).toEqual({ land: 2, hotelLand: 1, buildings: 2, hotels: 1 });
  });

  it("sell a hotel that is open the day you sign, with the books right", () => {
    const s = group(200_000_000_00), l = s.brokers!.hotels.find((x) => !x.pack)!, before = groupMoney(s), f = hotelListingForecast(s, l), worth = valuation(s).equity;
    const r = now(s, { type: "buyHotel", listingId: l.id }).state, h = Object.values(r.hotels!).find((x) => x.address === l.address)!;
    expect(h).toMatchObject({ status: "open", rooms: l.rooms, stars: l.stars, lot: l.lot, bought: true });
    expect(before - groupMoney(r)).toBe(f.total);
    expect(sum(r)).toBe(0);
    // Buying at a fair price costs you little more than the tax.
    expect(Math.abs(valuation(r).equity - worth)).toBeLessThan(f.total * 0.1);
    expect(r.brokers!.hotels.some((x) => x.id === l.id)).toBe(false);
    const w = resolveWeek(r, []).state;
    expect(w.hotels![h.id]!.history).toHaveLength(1);
    expect(w.hotels![h.id]!.history[0]!.roomsSold).toBeGreaterThan(0);
  });

  it("sell a package only as a whole, cheaper than one by one", () => {
    let s = group(800_000_000_00);
    for (let i = 0; i < 80 && !s.brokers!.packages.length; i++) s = resolveWeek(s, []).state;
    const p = s.brokers!.packages[0]!, items = packageItems(s, p), kind = p.kind === "hotels" ? "hotels" : "buildings";
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(p.price).toBeLessThan(p.apart);
    const loose = now(s, kind === "hotels" ? { type: "buyHotel", listingId: items[0]!.id } : { type: "buyBuilding", listingId: items[0]!.id }).state;
    expect(Object.keys(loose[kind] ?? {})).toHaveLength(Object.keys(s[kind] ?? {}).length);
    const had = groupMoney(s), r = now(s, { type: "buyPackage", packId: p.id }).state;
    expect(Object.keys(r[kind]!)).toHaveLength(Object.keys(s[kind] ?? {}).length + items.length);
    expect(had - groupMoney(r)).toBe(packageTotal(p));
    expect(sum(r)).toBe(0);
    expect(r.brokers!.packages).toHaveLength(0);
  });

  it("take a package away when nobody bought it, with everything in it", () => {
    let s = group(800_000_000_00);
    for (let i = 0; i < 80 && !s.brokers!.packages.length; i++) s = resolveWeek(s, []).state;
    const p = s.brokers!.packages[0]!;
    for (let i = 0; i < 7; i++) s = resolveWeek(s, []).state;
    expect(s.brokers!.packages.some((x) => x.id === p.id)).toBe(false);
    expect([...s.brokers!.hotels, ...s.property!.listings].some((x) => x.pack === p.id)).toBe(false);
  });
});
