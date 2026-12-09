import { cents, mulRate, type Cents } from "./money";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { BEAN_TIERS } from "./data/menu";
import { monthOf } from "./calendar";
import { expense, post } from "./ledger";
import { researched } from "./research";
import type { Account, BeanTier, CityId, Entity, GameState, NewsItem, Origin, Plantation } from "./types";

type Say = (t: string, tone: NewsItem["tone"]) => void;

// ───────────────────────── Green coffee market ─────────────────────────

/** Green (unroasted) coffee, $/kg delivered to your roastery, at index 1. */
export const GREEN_PRICE: Record<BeanTier, number> = { commodity: 3.8, specialty: 7, single_origin: 12 };
export const ROAST_LOSS = 1.18;          // 18% weight lost in roasting
export const ROAST_VARIABLE = 1.2;       // energy, packaging per kg roasted
export const SHIPPING_PER_KG = 0.6;      // roastery → cafés in other cities

/** World price shocks (harvest failures, bumper crops) as a multiplier. */
export function worldBeanMod(s: Pick<GameState, "modifiers">): number {
  let v = 1;
  for (const m of s.modifiers ?? []) if (m.kind === "beanCost" && !m.shopId && !m.districtId && !m.city) v *= m.value;
  return v;
}

export const greenPrice = (s: GameState, tier: BeanTier) =>
  GREEN_PRICE[tier] * (s.supply?.greenIndex ?? 1) * worldBeanMod(s) * (researched(s, "direct_trade") ? 0.92 : 1);

/** Slow random walk of the green coffee price around 1. */
export function tickGreenMarket(s: GameState): void {
  const rng = Rng.fromSeed(s.seed, `green:${s.week}`);
  const g = s.supply.greenIndex;
  s.supply.greenIndex = Math.round(Math.min(1.6, Math.max(0.7, g + (1 - g) * 0.03 + rng.normal(0, 0.012))) * 1000) / 1000;
}

// ───────────────────────── Roastery ─────────────────────────

export const ROASTERY_CAPACITY = 400; // kg roasted coffee per week (one 15 kg drum roaster, one shift)
export const ROASTERY_M2 = 150;

export function roasteryBuildCost(city: CityId): Cents {
  return cents(120_000 * Math.sqrt(CITIES[city].constructionIndex));
}
/** Rent, one roaster and energy per week. */
export function roasteryFixedWeek(city: CityId): Cents {
  const c = CITIES[city];
  const rent = (c.retailRentM2Month * 0.35 * ROASTERY_M2 * 12) / 52;
  const staff = c.baristaWageHourly * 1.3 * 40 * (1 + c.employerPayrollTax);
  return cents(rent + staff + 250);
}

/** What a kg of your own roast costs, for a café in this city. Own farm green is free at the margin (its costs are paid weekly). */
export function roastCostPerKg(s: GameState, tier: BeanTier, city: CityId): number {
  const r = s.supply?.roastery;
  if (!r) return Infinity;
  const own = s.supply.ownGreenShare ?? 0;
  const farmShip = 1.5; // own beans still travel from origin
  const green = greenPrice(s, tier) * (1 - own) + farmShip * own;
  return green * ROAST_LOSS + ROAST_VARIABLE + (city === r.city ? 0 : SHIPPING_PER_KG);
}

/** Bean cost per gram for a café: your roastery covers what its capacity allows, the rest is bought. */
export function beanCostPerG(s: Pick<GameState, "modifiers"> & Partial<GameState>, tier: BeanTier, city: CityId, marketPerKg: number): number {
  const st = s as GameState;
  if (!st.supply?.roastery || !st.supply.coverage) return marketPerKg / 1000;
  const own = Math.min(marketPerKg, roastCostPerKg(st, tier, city));
  return ((1 - st.supply.coverage) * marketPerKg + st.supply.coverage * own) / 1000;
}

export function buildRoastery(s: GameState, co: Entity, city: CityId): string | null {
  if (!researched(s, "roasting")) return "Research roasting first.";
  if (s.supply.roastery) return "You already have a roastery.";
  if (!s.cities.includes(city)) return "Pick a city you're in.";
  const cost = roasteryBuildCost(city);
  if (co.ledger.cash < cost) return "Not enough cash.";
  post(co, [["fixed_assets", cost], ["cash", -cost]]);
  s.supply.roastery = { city, builtWeek: s.week, capacityKg: ROASTERY_CAPACITY, sellSurplus: false, roastedKg: 0, wholesaleKg: 0, savings: 0 };
  return null;
}

const ownBeanDemandKg = (s: GameState) =>
  Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId)
    .reduce((a, x) => a + (x.lastDailyUsage.beansG * 7) / 1000, 0);

export const BOTTLE_BASE = 2500; // weekly bottles revenue at full brand, in cappuccinos
export function bottledRevenueWeek(s: GameState): Cents {
  if (!researched(s, "bottled_cold_brew") || !s.supply.roastery) return 0;
  return s.cities.reduce((a, c) => a + cents((s.brand?.[c] ?? 0) * CITIES[c].cappuccinoPrice * BOTTLE_BASE), 0);
}

/**
 * Week start: how much of your cafés' beans the roastery can cover.
 * Week end: fixed costs, bottled cold brew, wholesale of spare capacity.
 */
export function planRoastery(s: GameState): void {
  const r = s.supply.roastery;
  if (!r) { s.supply.coverage = 0; return; }
  const bottledKg = bottledRevenueWeek(s) / 100 / 60; // ~60 $ of bottles per kg of coffee
  const demand = ownBeanDemandKg(s);
  const free = Math.max(0, r.capacityKg - bottledKg);
  s.supply.coverage = demand > 0 ? Math.min(1, free / demand) : 0;
  const roasted = Math.min(r.capacityKg, bottledKg + demand);
  s.supply.ownGreenShare = roasted > 0 ? Math.min(1, s.supply.greenKg / ROAST_LOSS / roasted) : 0;
}

export function runRoastery(s: GameState, co: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  const r = s.supply.roastery;
  if (!r) return;
  expense(co, "rent", roasteryFixedWeek(r.city), weekPnl);
  const demand = ownBeanDemandKg(s);
  const cafesKg = demand * s.supply.coverage;
  // Bottled cold brew
  const bottles = bottledRevenueWeek(s);
  let used = cafesKg;
  if (bottles > 0) {
    post(co, [["cash", bottles], ["revenue", -bottles]], weekPnl);
    expense(co, "cogs", mulRate(bottles, 0.45), weekPnl);
    used += bottles / 100 / 60;
  }
  // Wholesale of spare capacity to other cafés and restaurants
  let wholesale = 0;
  if (r.sellSurplus) {
    wholesale = Math.max(0, r.capacityKg - used) * 0.5;
    const price = BEAN_TIERS.specialty.costPerKg * 0.75;
    const unit = roastCostPerKg(s, "specialty", r.city);
    const rev = cents(wholesale * price), cost = cents(wholesale * unit);
    if (rev > 0) { post(co, [["cash", rev], ["revenue", -rev]], weekPnl); expense(co, "cogs", cost, weekPnl); }
    used += wholesale;
  }
  // Own farm beans get used up first.
  s.supply.greenKg = Math.max(0, s.supply.greenKg - used * ROAST_LOSS);
  const market = BEAN_TIERS.specialty.costPerKg * CITIES[r.city].ingredientIndex;
  r.roastedKg = Math.round(used);
  r.wholesaleKg = Math.round(wholesale);
  r.savings = cents(cafesKg * Math.max(0, market - roastCostPerKg(s, "specialty", r.city)));
}

export const roasteryDemandKg = ownBeanDemandKg;

// ───────────────────────── Plantations ─────────────────────────

export const ORIGINS: Record<Origin, { label: string; flag: string; pricePerHa: number; yieldKgHa: number; opexHaYear: number; harvestMonth: number; note: string }> = {
  colombia: { label: "Colombia", flag: "🇨🇴", pricePerHa: 12_000, yieldKgHa: 750, opexHaYear: 3000, harvestMonth: 10, note: "Washed arabica, steady quality. Main crop in November." },
  ethiopia: { label: "Ethiopia", flag: "🇪🇹", pricePerHa: 6_000, yieldKgHa: 550, opexHaYear: 1600, harvestMonth: 11, note: "Floral heirloom coffees, small yields, more weather risk. Harvest in December." },
  vietnam: { label: "Vietnam", flag: "🇻🇳", pricePerHa: 8_000, yieldKgHa: 2200, opexHaYear: 3400, harvestMonth: 11, note: "High-yield robusta: lots of cheap coffee for blends. Harvest in December." },
  brazil: { label: "Brazil", flag: "🇧🇷", pricePerHa: 10_000, yieldKgHa: 1500, opexHaYear: 2800, harvestMonth: 6, note: "Big mechanised farms, frost risk. Harvest in July." },
};
export const ORIGIN_IDS = Object.keys(ORIGINS) as Origin[];
export const FARM_HA = 30;
export const farmPrice = (o: Origin): Cents => cents(ORIGINS[o].pricePerHa * FARM_HA);
export const farmOpexWeek = (o: Origin): Cents => cents((ORIGINS[o].opexHaYear * FARM_HA) / 52);
/** Farm-gate price you get when selling your harvest instead of roasting it. */
export const farmGatePrice = (s: GameState, o: Origin) => greenPrice(s, o === "vietnam" ? "commodity" : "specialty") * 0.6;

export function buyPlantation(s: GameState, co: Entity, origin: Origin): string | null {
  if (!researched(s, "direct_trade")) return "Research direct trade first.";
  const cost = farmPrice(origin);
  if (co.ledger.cash < cost) return "Not enough cash.";
  post(co, [["fixed_assets", cost], ["cash", -cost]]);
  s.supply.farms.push({ id: `farm${s.nextId++}`, origin, hectares: FARM_HA, boughtWeek: s.week, lastHarvestKg: 0, lastHarvestWeek: null, price: cost });
  return null;
}

export function sellPlantation(s: GameState, co: Entity, farmId: string): string | null {
  const f = s.supply.farms.find((x) => x.id === farmId);
  if (!f) return "Farm not found.";
  const back = mulRate(f.price, 0.85);
  post(co, [["cash", back], ["fixed_assets", -f.price], ["fees", f.price - back]]);
  s.supply.farms = s.supply.farms.filter((x) => x !== f);
  return null;
}

/** Farms cost money every week and harvest once a year — weather decides how much. */
export function runFarms(s: GameState, co: Entity, weekPnl: Partial<Record<Account, Cents>>, say: Say): void {
  for (const f of s.supply.farms) {
    const o = ORIGINS[f.origin];
    expense(co, "cogs", farmOpexWeek(f.origin), weekPnl);
    const month = monthOf(s.week);
    if (month !== o.harvestMonth || (f.lastHarvestWeek !== null && s.week - f.lastHarvestWeek < 40) || s.week - f.boughtWeek < 26) continue;
    const rng = Rng.fromSeed(s.seed, `harvest:${f.id}:${s.week}`);
    const shock = worldBeanMod(s) > 1.2 ? 0.6 : 1;
    const weather = rng.range(f.origin === "ethiopia" ? 0.6 : 0.75, 1.2) * shock;
    const kg = Math.round(f.hectares * o.yieldKgHa * weather);
    f.lastHarvestKg = kg;
    f.lastHarvestWeek = s.week;
    if (s.supply.roastery) {
      // Keep a year of roasting; sell the rest at the farm gate.
      const keep = Math.max(0, Math.min(kg, s.supply.roastery.capacityKg * 52 * ROAST_LOSS - s.supply.greenKg));
      s.supply.greenKg += keep;
      const sold = kg - keep;
      const rev = cents(sold * farmGatePrice(s, f.origin));
      if (rev > 0) post(co, [["cash", rev], ["revenue", -rev]], weekPnl);
      say(`🌱 ${o.flag} ${o.label} harvest: ${(kg / 1000).toFixed(1)} t (${weather < 0.85 ? "a poor year" : weather > 1.1 ? "a great year" : "a normal year"}). ${(keep / 1000).toFixed(1)} t shipped to your roastery${sold > 0 ? `, the rest sold for ${fmt(rev)}` : ""}.`, weather < 0.85 ? "bad" : "good");
    } else {
      const rev = cents(kg * farmGatePrice(s, f.origin));
      post(co, [["cash", rev], ["revenue", -rev]], weekPnl);
      say(`🌱 ${o.flag} ${o.label} harvest: ${(kg / 1000).toFixed(1)} t sold at the farm gate for ${fmt(rev)}. With a roastery you could use it yourself.`, "good");
    }
  }
}

export function newSupply(): GameState["supply"] {
  return { roastery: null, farms: [], greenIndex: 1, greenKg: 0, coverage: 0, ownGreenShare: 0 };
}

export type { Plantation };
const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
