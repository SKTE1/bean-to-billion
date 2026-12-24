import { cents, mulRate, type Cents } from "./money";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { BEAN_TIERS } from "./data/menu";
import { monthOf } from "./calendar";
import { expense, post } from "./ledger";
import { researched } from "./research";
import { ROAST_SIZE, roasteryWeek } from "./roastery";
import type { Account, BeanTier, CityId, Entity, GameState, NewsItem, Origin, Plantation } from "./types";

type Say = (t: string, tone: NewsItem["tone"]) => void;

// ───────────────────────── Green coffee market ─────────────────────────

/** Green (unroasted) coffee, $/kg delivered to your roastery, at index 1. */
export const GREEN_PRICE: Record<BeanTier, number> = { commodity: 3.8, specialty: 7, single_origin: 12 };
export const ROAST_LOSS = 1.18;          // 18% weight lost in roasting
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

/** Once a year, in the month of the country, and never in the first half year. */
const harvestDue = (f: Plantation, week: number): boolean =>
  monthOf(week) === ORIGINS[f.origin].harvestMonth && (f.lastHarvestWeek === null || week - f.lastHarvestWeek >= 40) && week - f.boughtWeek >= 26;
/** The week this farm harvests next; `from` itself counts. */
export function nextHarvestWeek(f: Plantation, from: number): number {
  let w = from;
  while (!harvestDue(f, w)) w++;
  return w;
}

export interface FarmOutlook {
  /** Green beans of your own farms that wait for the roastery, and for how many weeks that is enough. */
  stockKg: number; stockWeeks: number;
  /** Green beans a year: what your farms bring in normal weather, and what the roastery uses as it runs now. */
  growKg: number; needKg: number;
  /** The part of your roast that your farms can cover, 0..1. */
  share: number;
  next: { week: number; kg: number; origins: Origin[] } | null;
}
/** Do your farms bring enough for your roastery, and when do new beans come in? */
export function farmOutlook(s: GameState): FarmOutlook {
  const { farms, roastery: r, greenKg } = s.supply, bring = (f: Plantation) => f.hectares * ORIGINS[f.origin].yieldKgHa;
  const w = r ? roasteryWeek(s, r) : null, perWeek = w ? (w.bottlesKg + w.cafesKg + w.soldKg + w.shelfKg) * ROAST_LOSS : 0;
  const growKg = farms.reduce((a, f) => a + bring(f), 0), needKg = perWeek * 52;
  const due = farms.map((f) => ({ f, week: nextHarvestWeek(f, s.week) })), week = Math.min(...due.map((d) => d.week)), first = due.filter((d) => d.week === week);
  return {
    stockKg: greenKg, stockWeeks: perWeek > 0 ? Math.floor(greenKg / perWeek) : 0, growKg, needKg, share: needKg > 0 ? Math.min(1, growKg / needKg) : 0,
    next: first.length ? { week, kg: first.reduce((a, d) => a + bring(d.f), 0), origins: [...new Set(first.map((d) => d.f.origin))] } : null,
  };
}

/** Farms cost money every week and harvest once a year — weather decides how much. */
export function runFarms(s: GameState, co: Entity, weekPnl: Partial<Record<Account, Cents>>, say: Say): void {
  for (const f of s.supply.farms) {
    const o = ORIGINS[f.origin];
    expense(co, "cogs", farmOpexWeek(f.origin), weekPnl);
    if (!harvestDue(f, s.week)) continue;
    const rng = Rng.fromSeed(s.seed, `harvest:${f.id}:${s.week}`);
    const shock = worldBeanMod(s) > 1.2 ? 0.6 : 1;
    const weather = rng.range(f.origin === "ethiopia" ? 0.6 : 0.75, 1.2) * shock;
    const kg = Math.round(f.hectares * o.yieldKgHa * weather);
    f.lastHarvestKg = kg;
    f.lastHarvestWeek = s.week;
    if (s.supply.roastery) {
      // Keep a year of roasting; sell the rest at the farm gate.
      const keep = Math.max(0, Math.min(kg, ROAST_SIZE[s.supply.roastery.size]!.kg * 52 * ROAST_LOSS - s.supply.greenKg));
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
