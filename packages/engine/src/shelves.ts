import { CITIES } from "./data/cities";
import { expense } from "./ledger";
import { cents, type Cents } from "./money";
import type { Say } from "./features";
import { CHAIN_KINDS, cityLevel, myChains, type StoreChain } from "./stores";
import type { BeanTier, CityId, GameState } from "./types";

/**
 * Your coffee on the shelves of supermarkets: one chain in every city. They buy big and pay less than
 * a café would, so it is work for a roastery that has room left. The kilos and the money are part of
 * the roastery's week (`roasteryWeek`).
 */

export type PackId = "house" | "fine" | "farm";
export const PACKS: Record<PackId, { label: string; text: string; tier: BeanTier; /** Dollars a kilo in the shop, and what the supermarket pays you. */ shelf: number; pays: number; /** How much of it people buy. */ draw: number }> = {
  house: { label: "House blend", text: "Cheap and for every day", tier: "commodity", shelf: 13, pays: 7.3, draw: 1.6 },
  fine: { label: "Fine roast", text: "Good coffee for at home", tier: "specialty", shelf: 25, pays: 13.3, draw: 1 },
  farm: { label: "Single farm", text: "For people who really taste", tier: "single_origin", shelf: 43, pays: 21.5, draw: 0.5 },
};
export const PACK_IDS = Object.keys(PACKS) as PackId[];

export const SUPERMARKETS: Record<CityId, { name: string; stores: number; /** What its customers like best. */ likes: PackId }> = {
  lisbon: { name: "Mercado Claro", stores: 60, likes: "house" }, madrid: { name: "Superluna", stores: 95, likes: "house" }, brussels: { name: "Vandeput Marché", stores: 70, likes: "fine" },
  paris: { name: "Bonpanier", stores: 120, likes: "fine" }, london: { name: "Fairbrook", stores: 140, likes: "fine" }, new_york: { name: "Hudson Pantry", stores: 110, likes: "farm" },
  los_angeles: { name: "Sunny Basket", stores: 115, likes: "farm" }, osaka: { name: "Kitahama Mart", stores: 90, likes: "house" }, dubai: { name: "Palm Grocer", stores: 45, likes: "farm" }, sydney: { name: "Harbour Foods", stores: 75, likes: "farm" },
};

export interface Shelf {
  since: number; pack: PackId;
  /** Weeks in a row with half-empty shelves; after too many the supermarket stops. */
  short: number;
  /** Last week. */
  kg?: number; net?: Cents;
}
export type Shelves = Partial<Record<CityId, Shelf>>;
export type ShelfDecision = { type: "fillShelf"; city: CityId; pack: PackId } | { type: "leaveShelf"; city: CityId };

export const SHELF_FEE_PER_STORE: Cents = cents(900);
export const shelfFee = (city: CityId, s?: Pick<GameState, "chains">): Cents => (yours(s, city) ? 0 : SUPERMARKETS[city].stores * SHELF_FEE_PER_STORE);
/** Is the supermarket of this city your own? Then your coffee gets the best shelf, for free. */
const yours = (s: Pick<GameState, "chains"> | undefined, city: CityId): boolean => s?.chains?.[`${city}-food`]?.since !== undefined;
const BEST_SHELF = 1.4;
/** A supermarket of yours counts for more when it sells more: 1 is a store with normal sales in this city. */
const storesWorth = (c: StoreChain): number => (c.history.at(-1)?.sales ?? 0) / 100 / (CHAIN_KINDS.food.sales * cityLevel(c.city));
/** Your own supermarkets here: the chain you took over, and stores with a name of your own. */
export const ownFood = (s: Pick<GameState, "chains">, city: CityId): StoreChain[] => (s.chains ? myChains(s as GameState).filter((c) => c.city === city && c.kind === "food") : []);
/** Kilos a week that one supermarket chain of yours sells of your coffee: it follows the sales of the stores. */
const kgIn = (s: Pick<GameState, "week"> & Partial<GameState>, city: CityId, x: Pick<Shelf, "since" | "pack">, taste: number, stores: number, grown: number): number => stores * 9 * PACKS[x.pack].draw * packFit(city, x.pack) * (0.35 + 1.1 * (s.brand?.[city] ?? 0)) * (1 + 0.06 * taste) * grown;
export const ownCoffeeKg = (s: GameState, c: StoreChain): number => { const x = s.supply.shelves?.[c.city]; return x && s.supply.roastery ? kgIn(s, c.city, x, s.supply.roastery.taste, storesWorth(c) * BEST_SHELF, shelfGrown(s, x)) : 0; };
/** Bags, boxes and the van, per kilo. */
export const PACK_COST = 0.7;
export const SHELF_MIN_BRAND = 0.15, SHELF_PATIENCE = 6;
/** Below this part of what they ask, the shelves are half empty. */
export const FILLED = 0.7;
const GROW_WEEKS = 16;

const FIT: Record<PackId, Record<PackId, number>> = { house: { house: 1.35, fine: 0.9, farm: 0.6 }, fine: { house: 0.85, fine: 1.35, farm: 0.85 }, farm: { house: 0.6, fine: 0.9, farm: 1.35 } };
export const packFit = (city: CityId, pack: PackId): number => FIT[SUPERMARKETS[city].likes][pack];

/** How far people have found you on the shelf, 0.35..1. */
export const shelfGrown = (s: Pick<GameState, "week">, x: Pick<Shelf, "since">): number => 0.35 + 0.65 * Math.min(1, Math.max(0, s.week - x.since) / GROW_WEEKS);
/** Kilos a week this supermarket could sell of your coffee. */
export function shelfWantsKg(s: Pick<GameState, "week"> & Partial<GameState>, city: CityId, x: Pick<Shelf, "since" | "pack">, taste: number, grown = shelfGrown(s, x)): number {
  const mine = ownFood(s as GameState, city), took = mine.find((c) => c.id === `${city}-food`), rest = mine.filter((c) => c !== took).reduce((a, c) => a + storesWorth(c), 0);
  return kgIn(s, city, x, taste, (took ? (took.history.length ? storesWorth(took) : took.stores) * BEST_SHELF : SUPERMARKETS[city].stores) + rest * BEST_SHELF, grown);
}

export function shelfBlocked(s: GameState, city: CityId): string | null {
  const r = s.supply.roastery;
  if (!r) return "Build a roastery first.";
  if (r.sales < 1) return "Your roastery needs a packing line first.";
  if (!s.cities.includes(city)) return `Open a café in ${CITIES[city].name} first.`;
  if (!yours(s, city) && (s.brand?.[city] ?? 0) < SHELF_MIN_BRAND) return `Too few people know you in ${CITIES[city].name}: ${Math.round(SHELF_MIN_BRAND * 100)} of 100 needed.`;
  return null;
}

export function applyShelf(s: GameState, d: ShelfDecision, say: Say): string | null {
  const m = SUPERMARKETS[d.city], have = s.supply.shelves?.[d.city];
  if (!m) return "Pick a city.";
  if (d.type === "leaveShelf") {
    if (!have) return "You are not on the shelves there.";
    delete s.supply.shelves![d.city];
    say(`📦 You stop at ${m.name} in ${CITIES[d.city].name}.`, "neutral");
    return null;
  }
  if (!PACKS[d.pack]) return "Pick a coffee.";
  if (have) {
    if (have.pack === d.pack) return "That coffee is already on the shelf.";
    // Another bag on the shelf: some people have to find you again.
    s.supply.shelves![d.city] = { since: Math.max(have.since, s.week - 6), pack: d.pack, short: have.short };
    say(`📦 ${m.name} in ${CITIES[d.city].name} now sells your ${PACKS[d.pack].label.toLowerCase()}.`, "good");
    return null;
  }
  const why = shelfBlocked(s, d.city), co = s.entities[s.mainCompanyId]!, fee = shelfFee(d.city, s);
  if (why) return why;
  if (co.ledger.cash < fee) return "Not enough cash.";
  if (fee) expense(co, "marketing", fee);
  s.supply.shelves = { ...s.supply.shelves, [d.city]: { since: s.week, pack: d.pack, short: 0 } };
  say(`🛒 Your ${PACKS[d.pack].label.toLowerCase()} goes to ${m.stores} shops of ${m.name} in ${CITIES[d.city].name}.`, "good");
  return null;
}

/** After the roastery's week: were the shelves full? */
export function checkShelves(s: GameState, sent: Partial<Record<CityId, { kg: number; wants: number; net: Cents }>>, say: Say): void {
  const warn: CityId[] = [], stop: CityId[] = [], names = (l: CityId[]) => l.map((c) => SUPERMARKETS[c].name).join(", ").replace(/, ([^,]*)$/, " and $1");
  for (const [city, x] of Object.entries(s.supply.shelves ?? {}) as [CityId, Shelf][]) {
    const w = sent[city];
    x.kg = Math.round(w?.kg ?? 0);
    x.net = w?.net ?? 0;
    const full = w && w.wants > 0 ? w.kg / w.wants : 0;
    if (full >= FILLED) { x.short = Math.max(0, x.short - 1); continue; }
    x.short += 1;
    if (x.short >= SHELF_PATIENCE) { delete s.supply.shelves![city]; stop.push(city); } else if (x.short === 2) warn.push(city);
  }
  if (stop.length) say(`🛒 ${names(stop)} ${stop.length > 1 ? "stop" : "stops"} with your coffee: half-empty shelves for ${SHELF_PATIENCE} weeks.`, "bad");
  if (warn.length) say(`🛒 Your roastery has too little coffee for ${names(warn)}. ${warn.length > 1 ? "They stop" : "It stops"} in ${SHELF_PATIENCE - 2} weeks.`, "bad");
}
