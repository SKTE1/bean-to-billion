import { describe, expect, it } from "vitest";
import { CITIES, HAULED, MENU_SIZES, PRODUCE, USUAL_OIL, avgTicket, ecoX, economyFelt, faresX, feel, flyersX, greenPrice, heatGoal, loanX, newGame, oilPull, oilTold, powerBill, powerIn, powerX, priceFeel, resolveWeek, trainX, worldNeeds, type CityId, type GameState, type Restaurant } from "../src/index";

const base = (): GameState => resolveWeek(newGame({ seed: 3, startCity: "brussels", playerName: "T", companyName: "B" }), []).state;
const oil = (s: GameState, x: number): GameState => ({ ...s, oil: { price: USUAL_OIL * x, past: Array(12).fill(USUAL_OIL * x) } });
describe("one price in the world reaches every company", () => {
  it("does nothing at the usual price, and without an oil price", () => {
    const s = oil(base(), 1);
    for (const f of [powerX, faresX, flyersX, trainX]) { expect(f(s)).toBeCloseTo(1); expect(f({ ...s, oil: undefined })).toBe(1); }
  });
  it("makes power and tickets dearer, planes emptier and trains fuller when oil is dear", () => {
    const dear = oil(base(), 1.6), cheap = oil(base(), 0.6);
    expect(powerX(dear)).toBeGreaterThan(1.1); expect(powerX(cheap)).toBeLessThan(0.93);
    expect(faresX(dear)).toBeGreaterThan(faresX(cheap)); expect(flyersX(dear)).toBeLessThan(1); expect(flyersX(cheap)).toBeGreaterThan(1); expect(trainX(dear)).toBeGreaterThan(1); expect(trainX(cheap)).toBeLessThan(1);
    expect(greenPrice(dear, "specialty") / greenPrice(cheap, "specialty")).toBeCloseTo((1 + 0.6 * HAULED.beans) / (1 - 0.4 * HAULED.beans));
  });
  it("follows the price of the last weeks, not one wild day", () => {
    const s = base(); s.oil = { price: USUAL_OIL * 2, past: [...Array(11).fill(USUAL_OIL), USUAL_OIL * 2] };
    expect(powerX(s)).toBeLessThan(1.06);
  });
  it("lets your own power plant keep the lights of that city cheap, but not in other cities", () => {
    const s = oil(base(), 2); s.energy = { plants: [{ id: "p1", kind: "sun", city: "madrid", ready: 0, paid: 1 }], blocks: [] } as unknown as GameState["energy"];
    expect(powerIn(s, "madrid")).toBe(1); expect(powerIn(s, "paris")).toBeCloseTo(powerX(s));
    const cheap = { ...oil(s, 0.6), energy: s.energy }; expect(powerIn(cheap, "madrid")).toBeLessThan(1);
  });
  it("writes down what every company felt, week by week", () => {
    const s = oil(base(), 1.5), bill = powerBill(s, "hotels", "paris", 100_000); powerBill(s, "hotels", "paris", 100_000);
    expect(bill).toBe(Math.round(100_000 * powerX(s))); expect(s.felt!.oil.hotels).toBe(-2 * (bill - 100_000));
    s.week += 1; feel(s, "oil", "air", 5); expect(s.felt).toEqual({ week: s.week, oil: { air: 5 } });
  });
  it("tells it in the week report when oil jumps, and is quiet when nothing happens", () => {
    const s = oil(base(), 1.4), felt = { week: s.week - 1, oil: { air: -1, stores: -1, hotels: -1 } };
    expect(oilTold({ ...s, week: 101, felt: { ...felt, week: 100 }, oil: { price: USUAL_OIL * 1.4, past: Array(12).fill(USUAL_OIL * 1.05) } })).toBe(true);
    expect(oilTold({ ...s, week: 101, felt: { ...felt, week: 100 } })).toBe(false); expect(oilTold({ ...s, week: 105, felt: { ...felt, week: 104 } })).toBe(true); expect(oilTold({ ...s, felt: undefined })).toBe(false);
  });
});
describe("the economy and interest reach every company", () => {
  const gap = (s: GameState, world: number): GameState => ({ ...s, economy: { ...s.economy, world, countries: Object.fromEntries(Object.entries(s.economy.countries).map(([k, c]) => [k, { ...c, gap: world }])) as GameState["economy"]["countries"] } });
  const rates = (s: GameState, by: number): GameState => ({ ...s, economy: { ...s.economy, rates: Object.fromEntries(Object.entries({ EUR: 0.032, GBP: 0.04, AED: 0.045, JPY: 0.01, AUD: 0.04, USD: 0.042 }).map(([k, v]) => [k, v + by])) as GameState["economy"]["rates"] } });
  it("sells more of everything in good years", () => {
    const s = base(); expect(ecoX(gap(s, 0.5), 0.1)).toBeCloseTo(1.05); expect(ecoX(gap(s, -1), 0.1)).toBeCloseTo(0.9);
    for (const p of ["stone", "goods", "chips", "planes"] as const) expect(worldNeeds(gap(s, 0.4), p)).toBeGreaterThan(worldNeeds(gap(s, -0.8), p));
    expect(oilPull(gap(s, 0.5)).to).toBeGreaterThan(oilPull(gap(s, -0.8)).to);
  });
  it("makes buildings worth more when loans are cheap", () => {
    const s = base(); for (const c of Object.keys(CITIES) as CityId[]) { expect(loanX(rates(s, 0), c)).toBeCloseTo(1); expect(loanX(rates(s, -0.01), c)).toBeCloseTo(1.05); expect(loanX(rates(s, 0.06), c)).toBe(0.88); }
  });
  it("puts more money into startups in good times, and into clean energy when oil is dear", () => {
    const s = oil(rates(base(), 0), 1); expect(heatGoal(gap(s, 0.4), "food")).toBeGreaterThan(heatGoal(gap(s, -1), "food")); expect(heatGoal(rates(s, 0.03), "food")).toBeLessThan(heatGoal(s, "food")); expect(heatGoal(oil(s, 1.7), "climate")).toBeGreaterThan(heatGoal(s, "climate"));
    expect(economyFelt(gap(s, 0))).toEqual([]);
  });
});
describe("choices without one answer that is always right", () => {
  it("knows what cheap and dear prices do to how governments look at you", () => {
    const s = base(), at = (fee: string): GameState => ({ ...s, air: { airports: { brussels: { fee } } } as unknown as GameState["air"] });
    const b = "europe"; expect(priceFeel(s, b)).toBe(0); expect(priceFeel(at("high"), b)).toBeCloseTo(0.4); expect(priceFeel(at("low"), b)).toBeCloseTo(-0.4);
  });
  it("sells more to every guest from a long menu, and more plates per cook from a short one", () => {
    const r = { city: "paris", concept: "fine", produce: "fresh", menuSize: "medium", priceLevel: 1 } as Restaurant, at = (x: Partial<Restaurant>) => avgTicket({ ...r, ...x }, "dinner") / avgTicket(r, "dinner");
    expect(at({ menuSize: "long" })).toBeCloseTo(MENU_SIZES.long.ask); expect(at({ menuSize: "short" })).toBeLessThan(1); expect(MENU_SIZES.short.pace).toBeGreaterThan(MENU_SIZES.long.pace); expect(MENU_SIZES.short.quality).toBeGreaterThan(MENU_SIZES.long.quality);
    // The finest ingredients pay for themselves on white tablecloths, not in a bistro.
    const extra = (concept: Restaurant["concept"]) => PRODUCE.premium.ask[concept] - 1; expect(extra("fine")).toBeGreaterThan(extra("brasserie")); expect(extra("brasserie")).toBeGreaterThan(extra("bistro"));
  });
});
