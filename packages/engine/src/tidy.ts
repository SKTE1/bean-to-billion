import type { Cents } from "./money";
import { Rng } from "./rng";
import { emptyLedger, post } from "./ledger";
import { depositFor } from "./game";
import { simulateShopWeek, stockValue } from "./shop";
import { nearOf } from "./lots";
import { diningCo, nearIn, ordinaryProfit, restaurants, type Restaurant } from "./restaurant";
import type { Entity, GameState, NewsItem, Shop } from "./types";

/**
 * A clean-up for one time only. The growth advisor used to add restaurants without counting what your own
 * places nearby lose by it. It does now, but games from before have streets that are too full. So it goes
 * through all your places once, and says which ones you had better close. New games never see this.
 */
export interface TidyPlace {
  kind: "cafe" | "restaurant";
  id: string;
  /** What it earns itself in an ordinary week. */
  own: Cents;
  /** What your other places there would earn more without it. */
  takes: Cents;
  /** What you get back: the deposit, and the fit-out for what it stands in the books. */
  back: Cents;
}
export interface Tidy { until: number; list: TidyPlace[] }

/** How long the list stays, and the least a week that makes closing worth the trouble. */
export const TIDY_WEEKS = 26;
const WORTH_IT = 250_00;

function byStreet<T extends { districtId: string }>(xs: T[]): T[][] {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(x.districtId, [...(m.get(x.districtId) ?? []), x]);
  return [...m.values()];
}

/** Takes the worst place out of a street, looks again at what is left, and so on until closing brings nothing more. */
function worst<T extends { id: string }>(kind: TidyPlace["kind"], street: T[], may: (x: T) => boolean, own: (x: T, all: T[]) => Cents, back: (x: T) => Cents): TidyPlace[] {
  const out: TidyPlace[] = [];
  let left = street;
  while (left.length) {
    let best: { x: T; own: Cents; takes: Cents } | null = null;
    for (const x of left) {
      if (!may(x)) continue;
      const rest = left.filter((y) => y !== x), mine = own(x, left);
      const takes = rest.reduce((a, y) => a + Math.max(0, own(y, rest) - own(y, left)), 0);
      if (takes - mine >= WORTH_IT && (!best || takes - mine > best.takes - best.own)) best = { x, own: mine, takes };
    }
    if (!best) break;
    const gone = best.x;
    out.push({ kind, id: gone.id, own: best.own, takes: best.takes, back: back(gone) });
    left = left.filter((y) => y !== gone);
  }
  return out;
}

/** The same place with the same number of neighbours earns the same: work it out once. */
function once<T extends { id: string }>(f: (x: T, near: number) => Cents): (x: T, near: number) => Cents {
  const known = new Map<string, Cents>();
  return (x, near) => {
    const k = `${x.id}:${near}`;
    const v = known.get(k) ?? f(x, near);
    known.set(k, v);
    return v;
  };
}

/** The places you had better close, the biggest gain first. */
export function tooMany(s: GameState): TidyPlace[] {
  // In a building of your own the rent stays with you, so closing would bring less than it seems.
  const home = new Set(Object.values(s.buildings ?? {}).map((b) => b.tenant?.id));
  const eat = once<Restaurant>((r, near) => ordinaryProfit(s, r, near));
  const out = byStreet(restaurants(s).filter((r) => r.status !== "closed")).flatMap((street) =>
    worst("restaurant", street, (r) => !home.has(r.id), (r, all) => eat(r, nearIn(all, r)), (r) => r.capex - r.depreciated + r.deposit));

  // Cafés: what they earned the last half year, and more of it with fewer of yours around.
  const main = s.entities[s.mainCompanyId]!, late = { ...s, week: s.week + 54 };
  const weekKnown = new Map<string, Cents>(), week = (x: Shop, all: Shop[]): Cents => { const k = `${x.id}:${nearOf(all, x)}`, v = weekKnown.get(k) ?? oneWeek(x, all); weekKnown.set(k, v); return v; };
  const oneWeek = (x: Shop, all: Shop[]): Cents => {
    const e: Entity = { ...main, id: "tidy", ledger: emptyLedger(), quarterPnl: {}, loans: [], creditLine: null };
    const world = { ...late, shops: Object.fromEntries(all.map((o) => [o.id, o])) };
    return simulateShopWeek(world, { ...structuredClone(x), ownerId: "tidy" }, e, Rng.fromSeed(1, `tidy:${x.id}`)).kpis.profit;
  };
  const past = (x: Shop) => { const h = x.history.slice(-26); return Math.round(h.reduce((a, k) => a + k.profit, 0) / Math.max(1, h.length)); };
  for (const street of byStreet(Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId))) {
    out.push(...worst("cafe", street, (x) => !home.has(x.id) && x.history.length >= 26,
      (x, all) => past(x) + week(x, all) - week(x, street), (x) => x.capex - x.depreciated + depositFor(x.rentPerWeek)));
  }
  return out.sort((a, b) => b.takes - b.own - (a.takes - a.own));
}

/** Once, when a game from before is opened for the first time. */
export function startTidy(s: GameState): void {
  s.tidy = { until: s.week + TIDY_WEEKS, list: [] };
  tickTidy(s);
}

/** Looks again every week, until you have answered or half a year has passed. */
export function tickTidy(s: GameState): void {
  if (!s.tidy) return;
  const list = s.week <= s.tidy.until ? tooMany(s) : [];
  if (list.length) s.tidy.list = list;
  else s.tidy = undefined;
}

/** Your answer: these close, the rest stays, and the list is gone for good. */
export function tidyUp(s: GameState, close: string[], say: (t: string, tone: NewsItem["tone"]) => void): string | null {
  if (!s.tidy) return "That list is no longer there.";
  const names: string[] = [];
  let back = 0;
  for (const x of s.tidy.list) {
    if (!close.includes(x.id)) continue;
    const cafe = x.kind === "cafe" ? s.shops[x.id] : undefined, r = x.kind === "restaurant" ? s.restaurants?.[x.id] : undefined;
    const p = cafe ?? r, e = cafe ? s.entities[s.mainCompanyId] : diningCo(s);
    if (!p || !e || p.status === "closed") continue;
    const deposit = Math.min(Math.max(0, e.ledger.deposits), r ? r.deposit : depositFor(p.rentPerWeek)), left = p.capex - p.depreciated;
    post(e, [["cash", deposit + left], ["deposits", -deposit], ["fixed_assets", -p.capex], ["accum_depreciation", p.depreciated]]);
    if (cafe) leaveCafe(s, cafe, e);
    if (r) { r.status = "closed"; r.chef = null; r.gm = null; }
    names.push(p.name);
    back += deposit + left;
  }
  s.tidy = undefined;
  if (names.length) say(`🔒 ${names.length === 1 ? names[0] : `${names.length} places`} closed, so your others there get the guests. You got $${Math.round(back / 100).toLocaleString("en-US")} back.`, "neutral");
  return null;
}

/** Takes a café out of the chain, with everything that points at it. */
function leaveCafe(s: GameState, x: Shop, e: Entity): void {
  const stock = stockValue(x, s);
  if (stock > 0) post(e, [["spoilage", stock], ["inventory", -stock]]);
  s.shops = Object.fromEntries(Object.entries(s.shops).filter(([id]) => id !== x.id));
  s.modifiers = s.modifiers.filter((m) => m.shopId !== x.id);
  s.poachOffers = (s.poachOffers ?? []).filter((o) => o.shopId !== x.id);
  s.pendingEvents = s.pendingEvents.filter((v) => v.shopId !== x.id);
}
