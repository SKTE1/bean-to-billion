import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { emptyLedger } from "./ledger";
import { createShop, openingCost } from "./game";
import { openingAwareness } from "./rivals";
import { reorderStock, requiredStaffHours, simulateShopWeek, staffHours } from "./shop";
import type { Entity, Fitout, GameState, Listing } from "./types";

export interface ShopForecast {
  upfront: Cents;
  /** Pre-tax profit per week for the first year after opening. */
  weeklyProfit: Cents[];
  visitsPerDay: number[];
  /** Cumulative cash (−upfront + profits) per week, incl. the fit-out weeks. */
  cumulative: Cents[];
  paybackWeek: number | null;
  steadyProfit: Cents;
  steadyVisitsPerDay: number;
}

/**
 * What-if: simulate a year of this listing with this fit-out using the real
 * shop model, a neutral crew and city-norm prices. Deterministic per listing.
 */
export function forecastShop(state: GameState, listing: Listing, fitout: Fitout, weeks = 52): ShopForecast {
  const sandbox: GameState = { ...state, shops: { ...state.shops }, nextId: state.nextId };
  const shop = createShop(sandbox, listing, fitout, "forecast", "forecast");
  shop.status = "open";
  shop.awareness = openingAwareness(state, shop);
  const entity: Entity = {
    id: "forecast", name: "forecast", kind: "company", sector: "coffee", hqCity: listing.city,
    shareholders: {}, sharesOutstanding: 1, ledger: emptyLedger(), quarterPnl: {}, taxLossCarryforward: 0,
    loans: [], creditLine: null, weeksInsolvent: 0, bankrupt: false,
  };
  const city = CITIES[listing.city];
  const crew = () => {
    while (staffHours(shop) < requiredStaffHours(shop) * 0.95) {
      shop.staff.push({ id: `f${shop.staff.length}`, name: "Barista", skill: 0.45, morale: 0.7,
        hourlyWage: cents(city.baristaWageHourly * 1.15), hoursPerWeek: 38, weeksEmployed: 0 });
    }
  };
  crew();
  shop.lastDailyUsage = { beansG: 1800, milkMl: 12000, cups: 70, food: 0 };
  reorderStock(shop, entity, sandbox);

  const rng = Rng.fromSeed(Number(listing.id.replace(/\D/g, "")) || 1, "forecast");
  const upfront = openingCost(listing, fitout).grandTotal;
  const weeklyProfit: Cents[] = [];
  const visitsPerDay: number[] = [];
  const cumulative: Cents[] = [];
  let cash = -upfront;
  // Two fit-out weeks of rent before opening.
  for (let i = 0; i < 2; i++) { cash -= listing.rentPerWeek; cumulative.push(cash); }
  let payback: number | null = null;
  for (let w = 0; w < weeks; w++) {
    const res = simulateShopWeek({ ...sandbox, week: state.week + 2 + w }, shop, entity, rng);
    crew();
    reorderStock(shop, entity, sandbox);
    weeklyProfit.push(res.kpis.profit);
    visitsPerDay.push(Math.round(res.kpis.visits / 7));
    cash += res.kpis.profit;
    cumulative.push(cash);
    if (payback === null && cash >= 0) payback = w + 3;
  }
  const tail = weeklyProfit.slice(-8);
  const tailV = visitsPerDay.slice(-8);
  return {
    upfront,
    weeklyProfit,
    visitsPerDay,
    cumulative,
    paybackWeek: payback,
    steadyProfit: Math.round(tail.reduce((a, b) => a + b, 0) / tail.length),
    steadyVisitsPerDay: Math.round(tailV.reduce((a, b) => a + b, 0) / tailV.length),
  };
}
