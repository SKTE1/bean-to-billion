import { cents, type Cents } from "./money";
import { CITY_WORKS, OWN_FASTER, OWN_MOST, OWN_PRICE, PRODUCTS, PRODUCT_IDS, type HaltWhy, type ProductId } from "./industrydata";
import type { SiteWorks } from "./buildPay";
import type { CityId, GameState } from "./types";

/**
 * What your factories do for your other companies. Anybody who builds or orders something asks here first: a part comes from
 * your own store room or is made for it, for what it costs, and sooner. In return the site depends on it: when the factory
 * stands still and the store room is empty, the site waits.
 */
export interface Factory {
  id: string; city: CityId; product: ProductId; /** 0 while the first part is being built. */ level: 0 | 1 | 2 | 3; /** What each size cost. */ costs: Cents[]; worn: Cents; since: number;
  works?: SiteWorks & { to: 1 | 2 | 3; weeks: number };
  /** It stands still, or runs at half speed, until this week. */ halt?: { why: HaltWhy; until: number }; slow?: number;
  /** How the people like it there, 0..1. */ mood: number; /** Better ideas: more from the same halls. */ plus?: number; robots?: true; /** Its warmth goes to the houses next door. */ warm?: true;
  last?: { made: Cents; cost: Cents }; total?: Cents;
}
/** Something your factory still owes to a site or an order of your own. */
export interface Due { id: string; name: string; product: ProductId; left: Cents }

export const factoriesOf = (s: GameState, p?: ProductId): Factory[] => (s.industry?.factories ?? []).filter((f) => !p || f.product === p);
/** What it makes in a week when everything runs, for the usual price. */
export const factoryOut = (f: Pick<Factory, "city" | "product" | "plus">, level: number): Cents => (level < 1 ? 0 : Math.round(cents(PRODUCTS[f.product].sizes[level - 1]!.out) * CITY_WORKS[f.city].fit[f.product] * (1 + (f.plus ?? 0))));
/** How fast it runs: 0 = it stands still. */
export const factorySpeed = (s: GameState, f: Factory): number => (f.level < 1 || (f.halt && f.halt.until > s.week) ? 0 : f.slow !== undefined && f.slow > s.week ? 0.5 : 1);
export const bossOut = (s: GameState): number => 0.95 + 0.08 * (s.industry?.boss?.skill ?? 0.3);
/** All your factories for one thing together, a week, as they run now. */
export const makesNow = (s: GameState, p: ProductId): Cents => Math.round(factoriesOf(s, p).reduce((x, f) => x + factoryOut(f, f.level) * factorySpeed(s, f), 0) * bossOut(s));
/** The same when nothing stands still. */
export const makesFull = (s: GameState, p: ProductId): Cents => Math.round(factoriesOf(s, p).reduce((x, f) => x + factoryOut(f, f.level), 0) * bossOut(s));
const promised = (s: GameState, p: ProductId): Cents => (s.industry?.dues ?? []).reduce((x, d) => x + (d.product === p ? d.left : 0), 0) + (s.industry?.orders ?? []).reduce((x, o) => x + (o.product === p ? o.left : 0), 0);
/** What your own companies can still get within so many weeks. */
export const spareFor = (s: GameState, p: ProductId, weeks: number): Cents => (!s.industry || s.industry.use[p] === "all" ? 0 : Math.max(0, (s.industry.stock[p] ?? 0) + makesFull(s, p) * weeks - promised(s, p)));

export type Uses = Partial<Record<ProductId, number>>;
export interface OwnPart { product: ProductId; got: Cents; of: Cents }
export interface OwnDeal { cost: Cents; weeks: number; /** What it saves, and how many weeks sooner it is ready. */ save: Cents; sooner: number; parts: OwnPart[] }
/** The price and the weeks of something you build or order, with what your own factories can do for it. `uses`: which part of the price is what. */
export function ownDeal(s: GameState, cost: Cents, weeks: number, uses: Uses): OwnDeal {
  const plain: OwnDeal = { cost, weeks, save: 0, sooner: 0, parts: [] };
  if (!s.industry || cost <= 0) return plain;
  const all = PRODUCT_IDS.filter((p) => (uses[p] ?? 0) > 0), total = all.reduce((x, p) => x + uses[p]!, 0);
  for (const product of all) {
    const of = Math.round(cost * uses[product]!), got = Math.round(Math.min(of * OWN_MOST, spareFor(s, product, weeks)));
    if (got < of * 0.03) continue;
    plain.parts.push({ product, got, of });
  }
  const save = Math.round(plain.parts.reduce((x, p) => x + p.got * (1 - OWN_PRICE), 0) / 100_00) * 100_00, sooner = Math.min(weeks - 1, Math.round(weeks * OWN_FASTER * plain.parts.reduce((x, p) => x + (p.got / p.of) * (uses[p.product]! / total), 0)));
  return { ...plain, cost: cost - save, weeks: weeks - sooner, save, sooner };
}
/** Your factories start on it. */
export function takeOwn(s: GameState, d: OwnDeal, id: string, name: string): void {
  for (const p of d.parts) (s.industry!.dues ??= []).push({ id, name, product: p.product, left: p.got });
}
/** The factory that has to deliver stands still, and there is nothing left in the store room. */
export const empty = (s: GameState, p: ProductId): boolean => makesNow(s, p) <= 0 && (s.industry?.stock[p] ?? 0) <= 0;
/** What a site is waiting for, or null when the builders can go on. */
export const waitsFor = (s: GameState, id: string): ProductId | null => (s.industry?.dues ?? []).find((d) => d.id === id && d.left > 0 && empty(s, d.product))?.product ?? null;
/** What stores miss on the shelves now, 0..1, and which part of their goods comes from you. */
export const shelfShort = (s: GameState): number => { const x = s.industry?.shelf; return x ? Math.max(0, x.dep - x.part) : 0; };
export const shelfPart = (s: GameState): number => s.industry?.shelf?.part ?? 0;
/** People who don't find what they came for go somewhere else for the rest too. */
export const SHORT_BITE = 0.6;
