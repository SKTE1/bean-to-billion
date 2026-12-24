import { cents, mulRate, type Cents } from "./money";
import { MANAGER_HOURS } from "./managers";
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
  /** A store manager, when you run most of your cafés with one (included in the profit). */
  managerCost: Cents;
  /** Profit your own cafés nearby lose to the new one, per week (included in the profit). */
  cannibal: Cents;
}

/**
 * What-if: simulate a year of this listing with this fit-out using the real
 * shop model, a neutral crew and city-norm prices. Deterministic per listing.
 */
export function forecastShop(state: GameState, listing: Listing, fitout: Fitout, weeks = 52): ShopForecast {
  // Your own cafés there that are still being built will be open by then.
  const shops = Object.fromEntries(Object.entries(state.shops).map(([id, x]) => [id, x.status === "fitting_out" && x.districtId === listing.districtId ? { ...x, status: "open" as const } : x]));
  const sandbox: GameState = { ...state, shops, nextId: state.nextId };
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
  // What your other cafés in the district lose once the new one is established.
  const own = Object.values(state.shops).filter((x) => x.status === "open" && x.districtId === listing.districtId && x.ownerId === state.mainCompanyId);
  let cannibal = 0;
  if (own.length) {
    const withNew: GameState = { ...sandbox, shops: { ...shops, [shop.id]: shop }, week: state.week + 54 };
    const without: GameState = { ...sandbox, week: state.week + 54 };
    for (const x of own) {
      const dummy = (): Entity => ({ ...entity, id: "forecast2", ledger: emptyLedger(), loans: [] });
      const a = simulateShopWeek(without, { ...structuredClone(x), ownerId: "forecast" }, dummy(), Rng.fromSeed(1, `cannibal:${x.id}`)).kpis.profit;
      const b = simulateShopWeek(withNew, { ...structuredClone(x), ownerId: "forecast" }, dummy(), Rng.fromSeed(1, `cannibal:${x.id}`)).kpis.profit;
      cannibal += Math.max(0, a - b);
    }
  }
  // A store manager, if that is how you run your chain.
  const all = Object.values(state.shops).filter((x) => x.status === "open" && x.ownerId === state.mainCompanyId);
  const managerCost = all.length >= 2 && all.filter((x) => x.manager).length * 2 >= all.length
    ? mulRate(cents(city.baristaWageHourly * 1.2) * MANAGER_HOURS, 1 + city.employerPayrollTax) : 0;
  for (let w = 0; w < weeklyProfit.length; w++) weeklyProfit[w] = weeklyProfit[w]! - managerCost - Math.round(cannibal * Math.min(1, (w + 1) / 26));
  cash = -upfront - listing.rentPerWeek * 2;
  payback = null;
  for (let w = 0; w < weeklyProfit.length; w++) { cash += weeklyProfit[w]!; cumulative[w + 2] = cash; if (payback === null && cash >= 0) payback = w + 3; }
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
    managerCost,
    cannibal,
  };
}
