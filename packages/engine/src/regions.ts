import { CITIES } from "./data/cities";
import { REGIONS, type Region } from "./data/regions";
import { cents, type Cents } from "./money";
import { expense, post } from "./ledger";
import { groupMoney, raiseCash } from "./groupCash";
import { clamp, fmtM } from "./sisters";
import { OPEN_WEEKS, GOOD_YEARS, MOST_AT_ONCE, afterTax, chainWeek, inAYear, myChains, openCost, roomFor, storeCo, type ChainPrice, type StoreChain } from "./stores";
import { labelOf, storeCost, styleIn } from "./labels";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Beyond the city. A city has room for so many stores, and then a chain stands still. Every city has three regions around it.
 * You decide which one opens: a depot costs a lot, and its trucks and people cost money every week, also when hardly a store needs them.
 * All chains of that city may use it, so the second and the third are cheap. The boss and the CEOs then open the stores.
 */
export interface Depot { since: number; /** While it is being built. */ weeksLeft?: number }
export type RegionDecision = { type: "openRegion"; regionId: string } | { type: "closeRegion"; regionId: string } | { type: "openOut"; chainId: string; regionId: string; n?: number };

export const DEPOT_WEEKS = 16;
const PRICE_IDS: ChainPrice[] = ["sharp", "fair", "dear"];

export const regionOf = (id: string): Region | undefined => REGIONS.find((r) => r.id === id);
export const regionsOf = (city: CityId): Region[] => REGIONS.filter((r) => r.city === city);
export const depotOf = (s: GameState, id: string): Depot | undefined => s.storeGroup?.regions?.[id];
export const depotReady = (s: GameState, id: string): boolean => { const d = depotOf(s, id); return !!d && !d.weeksLeft; };
/** Stores in a region, all of them outside the city, and all together. */
export const outIn = (c: Pick<StoreChain, "out">, id: string): number => c.out?.[id] ?? 0;
export const outside = (c: Pick<StoreChain, "out">): number => Object.values(c.out ?? {}).reduce((a, n) => a + n, 0);
export const allStores = (c: Pick<StoreChain, "stores" | "out">): number => c.stores + outside(c);

/** What a depot costs to build, and every week. */
export const depotCost = (r: Region): Cents => Math.round(cents(40_000_000 * CITIES[r.city].constructionIndex * r.cost * (0.35 + r.size)) / 1_000_000_00) * 1_000_000_00;
export const depotWeek = (r: Region): Cents => Math.round(cents(260_000 * CITIES[r.city].constructionIndex * r.cost * (0.35 + r.size)) / 10_000_00) * 10_000_00;
/** The most stores of one chain that fit in a region. */
export const roomOut = (c: Pick<StoreChain, "city" | "kind"> & Partial<Pick<StoreChain, "label" | "id">>, r: Region): number => Math.max(3, Math.round(roomFor(c).best * r.size));
/** One more store out there: cheaper ground than in the city. */
export function outCost(s: GameState, c: StoreChain, r: Region, n = 1): Cents {
  const l = labelOf(s, c.label);
  return Math.round((l ? storeCost(c.kind, c.city, styleIn(l, c.city)) : openCost(c)) * r.cost) * n;
}

export const pricesOf = (s: GameState, c: StoreChain): ChainPrice => { const l = labelOf(s, c.label); return l ? styleIn(l, c.city).price as ChainPrice : c.price; };
/** How the prices of a chain fall in a region: just right, one step off, or the wrong store altogether. */
export const priceFit = (r: Region, price: ChainPrice): "good" | "fair" | "bad" => { const d = Math.abs(PRICE_IDS.indexOf(price) - PRICE_IDS.indexOf(r.price)); return d === 0 ? "good" : d === 1 ? "fair" : "bad"; };
const FIT = { good: 1.07, fair: 0.98, bad: 0.87 };
/** Sales of a store there against one in the city, before the shoppers' liking. */
export function outSales(s: GameState, c: StoreChain, r: Region, n: number, price: ChainPrice, liked: number): number {
  const best = roomOut({ city: c.city, kind: c.kind }, r), beside = 0.5 * myChains(s).reduce((a, x) => a + (x !== c && x.id !== c.id && x.city === c.city && x.kind === c.kind ? outIn(x, r.id) : 0), 0), all = Math.max(1, n + beside);
  return r.spend * FIT[priceFit(r, price)] * Math.pow(best / Math.max(all, best * 0.25), all > best ? 0.34 : 0.1) * (1 - 0.3 * r.locals * (1.2 - liked));
}
/** Trucks drive further: this part of the sales. */
export const HAUL = 0.006;

/** Stores the builders are at work on: in one region, or in all of them. */
export const newOut = (c: Pick<StoreChain, "outNew">, id?: string): number => (c.outNew ?? []).reduce((a, x) => a + (!id || x.region === id ? x.stores : 0), 0);
/** What `n` more stores there add a week after tax in a year. */
export function outGain(s: GameState, c: StoreChain, r: Region, n = 1, have = outIn(c, r.id) + newOut(c, r.id)): Cents {
  const t = { ...inAYear(s, c), plain: true, known: 1 }, at = (k: number) => chainWeek(s, c, { ...t, out: { ...c.out, [r.id]: k } }).profit;
  return afterTax(c.city, at(have + n) - at(have));
}
/** How many stores there are a good plan now. */
export function wiseOut(s: GameState, c: StoreChain, r: Region, years = GOOD_YEARS, most = MOST_AT_ONCE): number {
  const have = outIn(c, r.id), room = Math.min(most, roomOut(c, r) - have); let n = 0;
  while (n < room && outCost(s, c, r) <= 52 * years * outGain(s, c, r, 1, have + n)) n++;
  return n;
}
/** Regions where this chain can open more now, and where nobody is building for it yet. */
export const openRegions = (s: GameState, c: StoreChain): Region[] => regionsOf(c.city).filter((r) => depotReady(s, r.id) && !newOut(c, r.id) && outIn(c, r.id) < roomOut(c, r));

export interface RegionLook { r: Region; depot?: Depot; chains: { c: StoreChain; have: number; room: number; fit: "good" | "fair" | "bad"; /** A week after tax with what is there. */ now: Cents; /** A week after tax with every store that pays. */ later: Cents }[]; stores: number; room: number;
  /** What they earn there now, before the depot is paid; and what it could be with every store that pays, after the depot; the stores that takes, and the years until all of it is back. */ now: Cents; later: Cents; build: Cents; years: number }
/** What a region is, or could be, for the chains you have in its city. */
export function regionLook(s: GameState, r: Region): RegionLook {
  const mine = myChains(s).filter((c) => c.city === r.city && c.stores > 0), depot = depotOf(s, r.id);
  // Together they fill the region: count them all full, step by step, as long as one more store pays.
  const plan = mine.map((c) => {
    const have = outIn(c, r.id), room = roomOut(c, r), t = { ...inAYear(s, c), plain: true, known: 1 }, at = (k: number) => chainWeek(s, c, { ...t, out: { ...c.out, [r.id]: k } }).profit, one = outCost(s, c, r), zero = at(0);
    let n = room; const share = mine.filter((x) => x !== c && x.kind === c.kind).length ? 0.87 : 1;
    while (n > have && afterTax(c.city, at(n) - at(n - 1)) * 52 * GOOD_YEARS < one) n--;
    return { c, have, room, fit: priceFit(r, pricesOf(s, c)), now: have ? afterTax(r.city, chainWeek(s, c).profit - chainWeek(s, c, { out: { ...c.out, [r.id]: 0 } }).profit) : 0, later: Math.round(afterTax(c.city, at(n) - zero) * share), cost: one * Math.max(0, n - have) };
  });
  const now = plan.reduce((a, p) => a + p.now, 0);
  const later = plan.reduce((a, p) => a + p.later, 0) - afterTax(r.city, depotWeek(r)), build = plan.reduce((a, p) => a + p.cost, 0);
  return { r, depot, chains: plan, stores: plan.reduce((a, p) => a + p.have, 0), room: plan.reduce((a, p) => a + p.room, 0), now, later, build, years: later > 0 ? (depotCost(r) + build) / (later * 52) : Infinity };
}
/** Regions you can open now, the best first. */
export const nextRegions = (s: GameState): RegionLook[] => REGIONS.filter((r) => !depotOf(s, r.id) && myChains(s).some((c) => c.city === r.city && c.stores > 0)).map((r) => regionLook(s, r)).sort((a, b) => a.years - b.years);

/** Builders for stores out there. */
export function startOut(s: GameState, e: Entity, c: StoreChain, r: Region, wish: number, say: Say, by?: string): string | null {
  if (!depotReady(s, r.id)) return `${r.name} needs a depot first.`;
  if (r.city !== c.city) return `${c.name} is not in that country.`;
  if (c.refit || newOut(c, r.id)) return "The builders are still at work.";
  const n = Math.min(clamp(Math.round(wish) || 1, 1, MOST_AT_ONCE), roomOut(c, r) - outIn(c, r.id));
  if (n < 1) return `${r.name} has no room for more.`;
  const cost = outCost(s, c, r, n);
  if (e.ledger.cash < cost && raiseCash(s, e.id, cost)) return `${e.name} needs ${fmtM(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]); c.paid = (c.paid ?? 0) + cost;
  c.outNew = [...(c.outNew ?? []), { region: r.id, stores: n, weeksLeft: OPEN_WEEKS }];
  say(`🏗️ ${by ? `${by} opens` : `${c.name} builds`} ${n === 1 ? "a store" : `${n} stores`}${by ? ` of ${c.name}` : ""} in ${r.name} for ${fmtM(cost)}.`, "good");
  return null;
}

export function applyRegions(s: GameState, d: RegionDecision, say: Say): string | null {
  const G = s.storeGroup, e = storeCo(s), r = regionOf(d.regionId);
  if (!G || !e) return "Start a store company first.";
  if (!r) return "Region not found.";
  if (d.type === "openOut") { const c = s.chains?.[d.chainId]; return !c || c.since === undefined ? "That chain is not yours." : startOut(s, e, c, r, d.n ?? 5, say); }
  const mine = myChains(s).filter((c) => c.city === r.city), depot = depotOf(s, r.id);
  if (d.type === "closeRegion") {
    if (!depot) return "There is no depot.";
    if (mine.some((c) => outIn(c, r.id) || newOut(c, r.id))) return "Your stores there still need the depot.";
    delete G.regions![r.id]; say(`🚚 ${e.name} closes the depot in ${r.name}.`, "neutral");
    return null;
  }
  if (depot) return depot.weeksLeft ? "The builders are already at work." : "There is a depot already.";
  if (!mine.some((c) => c.stores > 0)) return `You have no stores in ${CITIES[r.city].name}.`;
  const cost = depotCost(r);
  if (e.ledger.cash < cost && raiseCash(s, e.id, cost)) return `${e.name} needs ${fmtM(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]);
  (G.regions ??= {})[r.id] = { since: s.week, weeksLeft: DEPOT_WEEKS };
  say(`🚚 ${e.name} builds a depot in ${r.name} for ${fmtM(cost)}.`, "good", { headline: `${e.name} goes to ${r.name}`, body: `A depot of ${fmtM(cost)} opens in ${DEPOT_WEEKS} weeks. After that the stores of ${CITIES[r.city].name} follow.`, company: e.name, logo: { icon: "🛍️", color: "#b5543c" }, tag: "New region", badge: "you", section: "coffee", importance: 80, kind: "other" });
  return null;
}

/** Depots that are finished, their costs, and stores that open. */
export function runRegions(s: GameState, e: Entity, say: Say, pnl: Partial<Record<Account, Cents>>): void {
  for (const [id, d] of Object.entries(s.storeGroup?.regions ?? {})) {
    const r = regionOf(id); if (!r) continue;
    if (d.weeksLeft) { d.weeksLeft -= 1; if (d.weeksLeft <= 0) { delete d.weeksLeft; say(`🚚 The depot in ${r.name} is ready. Your stores can go there now.`, "good"); } continue; }
    const week = depotWeek(r), wages = Math.round(week * 0.6);
    expense(e, "wages", wages, pnl); expense(e, "rent", week - wages, pnl);
  }
  for (const c of myChains(s)) for (const x of c.outNew ?? []) {
    if ((x.weeksLeft -= 1) > 0) continue;
    if (!(c.outNew = c.outNew!.filter((y) => y !== x)).length) delete c.outNew;
    c.out = { ...c.out, [x.region]: outIn(c, x.region) + x.stores };
    say(`🎉 ${c.name} opens ${x.stores === 1 ? "a store" : `${x.stores} stores`} in ${regionOf(x.region)?.name ?? "the country"}, ${allStores(c)} in all.`, "good");
  }
}
/** What all depots cost a week. */
export const depotsWeek = (s: GameState): Cents => Object.entries(s.storeGroup?.regions ?? {}).reduce((a, [id, d]) => { const r = regionOf(id); return a + (r && !d.weeksLeft ? depotWeek(r) : 0); }, 0);
/** Chains that can hardly grow in their own city any more. */
export const fullChains = (s: GameState): StoreChain[] => myChains(s).filter((c) => c.stores > 0 && !openRegions(s, c).length && c.stores + (c.opening?.stores ?? 0) >= roomFor(c).best);
/** The same in a sentence, without a full stop; null while there is room. */
export function fullText(s: GameState): string | null {
  const full = fullChains(s), all = myChains(s).filter((c) => c.stores > 0);
  return !full.length ? null : full.length === 1 ? `${full[0]!.name} has no room left in ${CITIES[full[0]!.city].name}` : `${full.length === all.length ? "Your" : full.length * 2 > all.length ? "Most of your" : "Some of your"} chains have no room left in their cities`;
}
/** Is there money for a depot without emptying your account? */
export const depotFits = (s: GameState, r: Region): boolean => depotCost(r) <= groupMoney(s) * 0.5;
export { REGIONS as STORE_REGIONS, type Region as StoreRegion };
