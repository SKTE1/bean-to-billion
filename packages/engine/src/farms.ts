import { cents, mulRate, type Cents } from "./money";
import { Rng } from "./rng";
import { monthOf } from "./calendar";
import { expense, post } from "./ledger";
import { researched } from "./research";
import { ROAST_LOSS, greenPrice, worldBeanMod } from "./supply";
import { roasteryWeek } from "./roastery";
import type { Account, BeanTier, Entity, FarmOffer, FarmTrait, GameState, NewsItem, Origin, Plantation } from "./types";

type Say = (t: string, tone: NewsItem["tone"]) => void;

/**
 * Coffee farms. Three things keep it a choice instead of buying the same farm again and again:
 * every country grows one kind of bean and every cup needs its own kind, green beans stay good for nine
 * months while a country harvests once a year, and what is for sale changes.
 */
interface OriginDef {
  label: string; flag: string; /** The kind of bean that grows here. */ tier: BeanTier;
  pricePerHa: number; yieldKgHa: number; opexHaYear: number; harvestMonth: number;
  /** Chance of a bad year, and how big farms are here. */
  risk: number; size: number;
  bad: string; note: string; names: string[];
}
export const ORIGINS: Record<Origin, OriginDef> = {
  vietnam: { label: "Vietnam", flag: "🇻🇳", tier: "commodity", pricePerHa: 8_500, yieldKgHa: 2200, opexHaYear: 3200, harvestMonth: 11, risk: 0.25, size: 1, bad: "dry", note: "Strong beans, and a lot of them.", names: ["Doi Gio", "Suoi Da", "Red Hill", "Long Valley"] },
  brazil: { label: "Brazil", flag: "🇧🇷", tier: "commodity", pricePerHa: 6_000, yieldKgHa: 1500, opexHaYear: 2150, harvestMonth: 6, risk: 0.28, size: 1.4, bad: "cold", note: "Big and flat, but frost can come.", names: ["Fazenda Boa Luz", "Rio Manso", "Serra Alta", "Campo Novo"] },
  india: { label: "India", flag: "🇮🇳", tier: "commodity", pricePerHa: 4_600, yieldKgHa: 1200, opexHaYear: 1750, harvestMonth: 2, risk: 0.13, size: 0.8, bad: "dry", note: "In the shade of big trees, so few bad years.", names: ["Nilam Estate", "Kadu Estate", "Pepper Hill", "Elephant Creek"] },
  colombia: { label: "Colombia", flag: "🇨🇴", tier: "specialty", pricePerHa: 8_300, yieldKgHa: 950, opexHaYear: 2700, harvestMonth: 10, risk: 0.18, size: 1, bad: "wet", note: "Good beans, year after year.", names: ["La Niebla", "El Mirador", "Dos Quebradas", "Buena Vista"] },
  guatemala: { label: "Guatemala", flag: "🇬🇹", tier: "specialty", pricePerHa: 7_000, yieldKgHa: 800, opexHaYear: 2300, harvestMonth: 1, risk: 0.24, size: 0.8, bad: "dry", note: "Rich soil between volcanoes.", names: ["Tres Volcanes", "El Cedro", "La Ceiba", "Piedra Negra"] },
  peru: { label: "Peru", flag: "🇵🇪", tier: "specialty", pricePerHa: 5_600, yieldKgHa: 650, opexHaYear: 1800, harvestMonth: 7, risk: 0.16, size: 0.7, bad: "wet", note: "Cheap land, small harvests.", names: ["Chacra Alta", "Valle Sereno", "Puente Inti", "Rio Claro"] },
  ethiopia: { label: "Ethiopia", flag: "🇪🇹", tier: "single_origin", pricePerHa: 9_000, yieldKgHa: 550, opexHaYear: 2350, harvestMonth: 11, risk: 0.34, size: 0.6, bad: "dry", note: "Beans that taste of flowers. Many dry years.", names: ["Bunna Ridge", "Selam Forest", "Tena Hill", "Old Forest"] },
  rwanda: { label: "Rwanda", flag: "🇷🇼", tier: "single_origin", pricePerHa: 8_200, yieldKgHa: 480, opexHaYear: 2250, harvestMonth: 5, risk: 0.2, size: 0.5, bad: "dry", note: "Sweet beans from a thousand hills.", names: ["Lake Terrace", "Ikawa Hill", "Morning Hill", "Green Slope"] },
  panama: { label: "Panama", flag: "🇵🇦", tier: "single_origin", pricePerHa: 7_300, yieldKgHa: 420, opexHaYear: 1950, harvestMonth: 2, risk: 0.18, size: 0.4, bad: "wet", note: "Small farms with famous beans.", names: ["Alto Claro", "Quetzal Ridge", "Neblina", "Cloud House"] },
};
export const ORIGIN_IDS = Object.keys(ORIGINS) as Origin[];

/** The three kinds of green beans, and where each one goes. */
export const BEANS: Record<BeanTier, { label: string; what: string }> = {
  commodity: { label: "Blend beans", what: "Cold brew, House blend, simple cafés" },
  specialty: { label: "Specialty beans", what: "Most cafés, sacks, Fine roast" },
  single_origin: { label: "Single origin beans", what: "Top cafés, Single farm packs" },
};
export const BEAN_IDS = Object.keys(BEANS) as BeanTier[];
export const perBean = <T>(f: (t: BeanTier) => T): Record<BeanTier, T> => ({ commodity: f("commodity"), specialty: f("specialty"), single_origin: f("single_origin") });

/** What makes one farm different from the next. */
export const FARM_TRAITS: Record<FarmTrait, { label: string; text: string; price: number; kg: number; opex: number }> = {
  river: { label: "By a river", text: "A bad year hurts it much less.", price: 1.08, kg: 1, opex: 1 },
  drying: { label: "Own drying house", text: "Nothing spoils: 12% more coffee.", price: 1.1, kg: 1.12, opex: 1 },
  machines: { label: "Works with machines", text: "It costs 20% less to run.", price: 1.1, kg: 1, opex: 0.8 },
  young: { label: "Young trees", text: "Half a harvest at first, a big one after two years.", price: 0.78, kg: 1.15, opex: 1 },
  hurry: { label: "In a hurry to sell", text: "The owner wants to leave, so it is cheap.", price: 0.8, kg: 1, opex: 1 },
};
const TRAIT_IDS = Object.keys(FARM_TRAITS) as FarmTrait[];

/** Green beans stay good for nine months. What does not fit in is sold at the farm. */
export const BEAN_WEEKS = 39;
/** Bringing your own beans over, per kilo. */
export const FARM_SHIP = 0.8;
const GATE = 0.5, SELL_BACK = 0.85, FIRST_HARVEST = 26;
/** What you get for a kilo at the farm, when you can't roast it yourself. */
export const farmGatePrice = (s: GameState, o: Origin) => greenPrice(s, ORIGINS[o].tier) * GATE;

type Land = Pick<Plantation, "origin" | "hectares"> & { trait?: FarmTrait | null; boughtWeek?: number };
export const farmOpexWeek = (f: Land): Cents => cents((ORIGINS[f.origin].opexHaYear * f.hectares * (f.trait ? FARM_TRAITS[f.trait].opex : 1)) / 52);
/** Kilos in a year with normal weather. Young trees grow into it; without a week it is what the farm brings once they are big. */
export function farmYieldKg(f: Land, week?: number): number {
  const grown = f.trait === "young" && week !== undefined ? 0.45 + 0.55 * Math.min(1, Math.max(0, week - (f.boughtWeek ?? week)) / 104) : 1;
  return f.hectares * ORIGINS[f.origin].yieldKgHa * (f.trait ? FARM_TRAITS[f.trait].kg : 1) * grown;
}

// ───────────────────────── Weather ─────────────────────────

export type Weather = "bad" | "normal" | "great";
/** The weather of a country in the year of this week: the same for every farm there. */
export function weatherOf(s: Pick<GameState, "seed">, origin: Origin, week: number): { kind: Weather; factor: number } {
  const rng = Rng.fromSeed(s.seed, `weather:${origin}:${Math.floor(week / 52)}`), roll = rng.next(), risk = ORIGINS[origin].risk;
  if (roll < risk) return { kind: "bad", factor: rng.range(0.42, 0.68) };
  if (roll > 0.8) return { kind: "great", factor: rng.range(1.15, 1.3) };
  return { kind: "normal", factor: rng.range(0.9, 1.1) };
}
/** From this many weeks before the harvest you can see what kind of year it is. */
const SEEN_AHEAD = 12;
export const forecastOf = (s: GameState, f: Plantation): Weather | null => { const w = nextHarvestWeek(f, s.week); return w - s.week <= SEEN_AHEAD ? weatherOf(s, f.origin, w).kind : null; };
/** "a dry year", "a normal year". */
export const weatherWord = (o: Origin, w: Weather): string => (w === "bad" ? `a ${ORIGINS[o].bad} year` : w === "great" ? "a great year" : "a normal year");

/** Once a year, in the month of the country, and never in the first half year. */
const harvestDue = (f: Plantation, week: number): boolean =>
  monthOf(week) === ORIGINS[f.origin].harvestMonth && (f.lastHarvestWeek === null || week - f.lastHarvestWeek >= 40) && week - f.boughtWeek >= FIRST_HARVEST;
/** The week this farm harvests next; `from` itself counts. */
export function nextHarvestWeek(f: Plantation, from: number): number {
  let w = from;
  while (!harvestDue(f, w)) w++;
  return w;
}

// ───────────────────────── For sale ─────────────────────────

const FOR_SALE = 5;
/** A bigger roastery gets offered bigger farms: tons of green beans a year. */
const SIZES: [number, number][] = [[6, 12], [10, 20], [18, 38], [30, 65], [50, 110], [80, 190], [120, 290], [200, 480]];

function makeOffer(s: GameState, rng: Rng): FarmOffer {
  const list = s.supply.forSale, count = (t: BeanTier) => list.filter((x) => ORIGINS[x.origin].tier === t).length, fewest = Math.min(...BEAN_IDS.map(count));
  const pick = <T>(xs: T[]): T => xs[rng.int(0, xs.length - 1)]!;
  const tier = pick(BEAN_IDS.filter((t) => count(t) === fewest)), here = ORIGIN_IDS.filter((o) => ORIGINS[o].tier === tier), fresh = here.filter((o) => !list.some((x) => x.origin === o));
  const origin = pick(fresh.length ? fresh : here), o = ORIGINS[origin], [lo, hi] = SIZES[Math.min(SIZES.length - 1, s.supply.roastery?.size ?? 0)]!;
  const ha = (rng.range(lo, hi) * o.size * 1000) / o.yieldKgHa, hectares = ha > 30 ? Math.round(ha / 5) * 5 : Math.max(4, Math.round(ha)), trait = rng.chance(0.7) ? pick(TRAIT_IDS) : null;
  const taken = new Set([...list, ...s.supply.farms].filter((x) => x.origin === origin).map((x) => x.name)), names = o.names.filter((n) => !taken.has(n));
  const price = Math.round((o.pricePerHa * hectares * rng.range(0.88, 1.14) * (trait ? FARM_TRAITS[trait].price : 1)) / 1000) * 1000;
  return { id: `land${s.nextId++}`, origin, name: pick(names.length ? names : o.names), hectares, trait, price: cents(price), until: s.week + rng.int(5, 11) };
}

/** Farms for sale come and go. A new game, or one that just learned direct trade, starts with a full list. */
export function tickFarmMarket(s: GameState): void {
  const S = s.supply;
  if (!researched(s, "direct_trade")) return;
  const rng = Rng.fromSeed(s.seed, `land:${s.week}`);
  if (!S.farmsOpen) { S.farmsOpen = true; while (S.forSale.length < FOR_SALE) S.forSale.push(makeOffer(s, rng)); return; }
  S.forSale = S.forSale.filter((x) => x.until > s.week);
  if (S.forSale.length < FOR_SALE && rng.chance(S.forSale.length < 3 ? 0.7 : 0.35)) S.forSale.push(makeOffer(s, rng));
}

export function buyPlantation(s: GameState, co: Entity, offerId: string): Plantation | string {
  if (!researched(s, "direct_trade")) return "Research direct trade first.";
  const x = s.supply.forSale.find((y) => y.id === offerId);
  if (!x) return "This farm is no longer for sale.";
  if (co.ledger.cash < x.price) return "Not enough cash.";
  post(co, [["fixed_assets", x.price], ["cash", -x.price]]);
  s.supply.forSale = s.supply.forSale.filter((y) => y !== x);
  const farm: Plantation = { id: `farm${s.nextId++}`, origin: x.origin, name: x.name, ...(x.trait ? { trait: x.trait } : {}), hectares: x.hectares, boughtWeek: s.week, lastHarvestKg: 0, lastHarvestWeek: null, price: x.price };
  s.supply.farms.push(farm);
  return farm;
}

/** What you get for a farm: a bit less than you paid, or all of it for farms from before every country had its own bean. */
export const farmWorth = (s: Pick<GameState, "week">, f: Plantation): Cents => ((f.fullPriceUntil ?? 0) > s.week ? f.price : mulRate(f.price, SELL_BACK));
export function sellPlantation(s: GameState, co: Entity, farmId: string): string | null {
  const f = s.supply.farms.find((x) => x.id === farmId);
  if (!f) return "Farm not found.";
  const back = farmWorth(s, f);
  post(co, [["cash", back], ["fixed_assets", -f.price], ["fees", f.price - back]]);
  s.supply.farms = s.supply.farms.filter((x) => x !== f);
  return null;
}

// ───────────────────────── Does it fit your roastery? ─────────────────────────

/** Green kilos a year of each kind, as the roastery runs now, with every supermarket at full speed. */
export function beanNeed(s: GameState): Record<BeanTier, number> {
  const r = s.supply?.roastery, w = r ? roasteryWeek(s, r, undefined, true) : null;
  return perBean((t) => (w ? w.use[t] * ROAST_LOSS * 52 : 0));
}

interface FarmYear { /** Kilos you roast and kilos sold at the farm, in a normal year. */ usedKg: number; soldKg: number; /** Part of each month you roast your own beans, 0..1. */ months: number[] }
/** One year after another with normal weather, until every year is the same. */
function farmYear(need: number, farms: Land[]): FarmYear {
  const crop = Array<number>(12).fill(0), week = need / 52, room = week * BEAN_WEEKS;
  for (const f of farms) crop[ORIGINS[f.origin].harvestMonth]! += farmYieldKg(f);
  let stock = 0, out: FarmYear = { usedKg: 0, soldKg: 0, months: [] };
  for (let y = 0; y < 3; y++) {
    const months = Array<number>(12).fill(0), size = Array<number>(12).fill(0);
    out = { usedKg: 0, soldKg: 0, months };
    for (let w = 0; w < 52; w++) {
      const m = monthOf(w);
      if (size[m] === 0 && crop[m]! > 0) { const keep = Math.max(0, Math.min(crop[m]!, room - stock)); stock += keep; out.soldKg += crop[m]! - keep; }
      size[m]! += 1;
      const use = Math.min(stock, week);
      stock -= use; out.usedKg += use;
      months[m]! += week > 0 ? use / week : 0;
    }
    for (let m = 0; m < 12; m++) months[m]! /= Math.max(1, size[m]!);
  }
  return out;
}

const ofKind = <T extends Land>(xs: T[], t: BeanTier) => xs.filter((x) => ORIGINS[x.origin].tier === t);
const yearMoney = (s: GameState, t: BeanTier, need: number, farms: Land[]): number => {
  const y = farmYear(need, farms), price = greenPrice(s, t);
  return y.usedKg * (price - FARM_SHIP) + y.soldKg * price * GATE - farms.reduce((a, f) => a + (farmOpexWeek(f) / 100) * 52, 0);
};

export interface FarmPromise { /** Kilos in a normal year, and how many of them you would roast yourself. */ kg: number; useKg: number; /** Extra money a year, after the costs of the farm. */ gain: Cents; /** Years until it has paid for itself; null when it does not. */ payback: number | null; /** Part of each month you roast your own beans of this kind, without and with this farm. */ before: number[]; months: number[] }
/** What a farm for sale would bring you in a normal year, next to the farms you have. */
export function farmPromise(s: GameState, x: Land & { price: Cents }, need = beanNeed(s)): FarmPromise {
  const t = ORIGINS[x.origin].tier, mine = ofKind<Land>(s.supply.farms, t), all = [...mine, x], gain = cents(yearMoney(s, t, need[t], all) - yearMoney(s, t, need[t], mine));
  const a = farmYear(need[t], mine), b = farmYear(need[t], all), wait = x.trait === "young" ? 0.8 : 0;
  return { kg: farmYieldKg(x), useKg: Math.max(0, b.usedKg - a.usedKg), gain, payback: gain > 0 ? x.price / gain + wait : null, before: a.months, months: b.months };
}

export interface BeanOutlook {
  tier: BeanTier;
  /** Where these beans go now. */
  uses: { bottles: boolean; cafes: number; sacks: boolean; shelves: number };
  /** Green beans in stock, and for how many weeks that is enough. */
  stockKg: number; stockWeeks: number;
  /** Green beans a year: what your farms bring in normal weather, and what the roastery needs. */
  growKg: number; needKg: number;
  /** The part of the year you roast your own beans, 0..1, and the same for every month. */
  share: number; months: number[];
}
export interface FarmOutlook { kinds: BeanOutlook[]; next: { week: number; kg: number; origins: Origin[] } | null }
/** Do your farms bring enough of every kind, and when do new beans come in? */
export function farmOutlook(s: GameState): FarmOutlook {
  const { farms, roastery: r, green } = s.supply, need = beanNeed(s), w = r ? roasteryWeek(s, r) : null;
  const cafes = Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId), shelves = Object.values(s.supply.shelves ?? {});
  const kinds = BEAN_IDS.map((tier): BeanOutlook => {
    const mine = ofKind(farms, tier), y = farmYear(need[tier], mine), week = (w?.use[tier] ?? 0) * ROAST_LOSS;
    return {
      tier, stockKg: green[tier], stockWeeks: week > 0 ? Math.floor(green[tier] / week) : 0, growKg: mine.reduce((a, f) => a + farmYieldKg(f), 0), needKg: need[tier],
      share: need[tier] > 0 ? Math.min(1, y.usedKg / need[tier]) : 0, months: y.months,
      uses: { bottles: tier === "commodity" && (w?.bottlesKg ?? 0) > 0, cafes: r ? cafes.filter((x) => x.beanTier === tier).length : 0, sacks: tier === "specialty" && (w?.soldKg ?? 0) > 0, shelves: shelves.filter((x) => x && packTier(x.pack) === tier).length },
    };
  });
  const due = farms.map((f) => ({ f, week: nextHarvestWeek(f, s.week) })), week = Math.min(...due.map((d) => d.week)), first = due.filter((d) => d.week === week);
  return { kinds, next: first.length ? { week, kg: first.reduce((a, d) => a + farmYieldKg(d.f, week), 0), origins: [...new Set(first.map((d) => d.f.origin))] } : null };
}
/** A kind of your own beans that ran out (or soon will), so that the roastery has to buy them: what that costs a week, and when your farms bring new ones. */
export interface BeansGone { tier: BeanTier; /** Weeks of stock left; 0 = you bought them last week. */ left: number; cost: Cents; /** Weeks until the next harvest of this kind; 0 = new beans are in already. */ wait: number }
export function beansGone(s: GameState): BeansGone | null {
  const S = s.supply, r = S?.roastery;
  if (!r?.last) return null;
  const now = roasteryWeek(s, r), found = BEAN_IDS.flatMap((tier): BeansGone[] => {
    const mine = ofKind(S.farms, tier), week = now.use[tier] * ROAST_LOSS, have = week > 0 ? S.green[tier] / week : 99, bought = r.last!.use[tier] > 100 && (S.ownShare?.[tier] ?? 0) < 0.9;
    // Without a harvest of this kind so far you always bought them.
    if (week < 100 || !mine.some((f) => f.lastHarvestWeek !== null)) return [];
    const next = Math.min(...mine.map((f) => nextHarvestWeek(f, s.week))) - s.week, wait = Math.max(1, next + 1);
    if (!bought && (have >= 5 || have >= next)) return [];
    const net = (kg: number) => roasteryWeek({ ...s, supply: { ...S, green: { ...S.green, [tier]: kg } } }, r).net, cost = net(week * 9) - net(0);
    return cost > 0 ? [{ tier, left: bought ? 0 : Math.floor(have), cost: Math.round(cost), wait: bought && have >= 4 ? 0 : wait }] : [];
  });
  return found.sort((a, b) => a.left - b.left || b.cost - a.cost)[0] ?? null;
}
const packTier = (p: "house" | "fine" | "farm"): BeanTier => (p === "house" ? "commodity" : p === "fine" ? "specialty" : "single_origin");

// ───────────────────────── Every week ─────────────────────────

const tons = (kg: number) => `${(kg / 1000).toLocaleString("en-US", { maximumFractionDigits: kg < 20_000 ? 1 : 0 })} t`;
/** Farms cost money every week and harvest once a year. The weather of the country decides how much. */
export function runFarms(s: GameState, co: Entity, weekPnl: Partial<Record<Account, Cents>>, say: Say): void {
  for (const f of s.supply.farms) expense(co, "cogs", farmOpexWeek(f), weekPnl);
  for (const origin of new Set(s.supply.farms.map((f) => f.origin))) {
    const o = ORIGINS[origin], here = s.supply.farms.filter((f) => f.origin === origin), due = here.filter((f) => harvestDue(f, s.week));
    if (here.some((f) => nextHarvestWeek(f, s.week) === s.week + 8) && weatherOf(s, origin, s.week + 8).kind === "bad") say(`🌱 ${o.flag} It is ${weatherWord(origin, "bad")} in ${o.label}. The harvest in eight weeks will be small.`, "bad");
    if (!due.length) continue;
    // Frost in Brazil makes coffee dear everywhere, but only the farms there lose their harvest.
    const w = weatherOf(s, origin, s.week), frost = origin === "brazil" && worldBeanMod(s) > 1.2, weather = frost ? Math.min(0.6, w.factor) : w.factor;
    let kg = 0;
    for (const f of due) {
      const mild = f.trait === "river" && weather < 1 ? 1 - (1 - weather) * 0.4 : weather;
      f.lastHarvestKg = Math.round(farmYieldKg(f, s.week) * mild);
      f.lastHarvestWeek = s.week;
      kg += f.lastHarvestKg;
    }
    const keep = Math.round(Math.max(0, Math.min(kg, (beanNeed(s)[o.tier] / 52) * BEAN_WEEKS - s.supply.green[o.tier]))), rev = cents((kg - keep) * farmGatePrice(s, origin));
    s.supply.green[o.tier] += keep;
    if (rev > 0) post(co, [["cash", rev], ["revenue", -rev]], weekPnl);
    const year = weatherWord(origin, frost ? "bad" : w.kind), from = due.length > 1 ? ` from ${due.length} farms` : "";
    say(`🌱 ${o.flag} ${o.label} harvest: ${tons(kg)}${from} (${year}). ${keep > 0 ? `${tons(keep)} goes to your roastery${rev > 0 ? `, the rest sold for ${fmt(rev)}` : ""}.` : `Sold at the farm for ${fmt(rev)}${s.supply.roastery ? `, because you roast no ${BEANS[o.tier].label.toLowerCase()} or have enough` : ". With a roastery you could use it yourself"}.`}`, keep > 0 || !s.supply.roastery ? "good" : "neutral");
  }
}

// ───────────────────────── Older games ─────────────────────────

/** Before, all beans were one heap and any farm could fill every cup. What lies there stays good for what you roast now; farms can go back for what you paid. */
export function sortOldBeans(s: GameState): void {
  const S = s.supply as GameState["supply"] & { greenKg?: number; ownGreenShare?: number }, heap = S.greenKg ?? 0;
  delete S.greenKg; delete S.ownGreenShare;
  S.green = perBean(() => 0); S.ownShare = perBean(() => 0); S.forSale = [];
  if (S.roastery?.last) S.roastery.last.use ??= perBean(() => 0);
  const need = beanNeed(s), all = BEAN_IDS.reduce((a, t) => a + need[t], 0);
  for (const t of BEAN_IDS) S.green[t] = Math.round(heap * (all > 0 ? need[t] / all : t === "specialty" ? 1 : 0));
  for (const f of S.farms) f.fullPriceUntil = s.week + 26;
}

const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
