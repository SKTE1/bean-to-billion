import { lately } from "./scale";
import { HAULED, feel, oilyX, powerBill } from "./links";
import { OWN_PRICE } from "./industrydata";
import { SHORT_BITE, shelfPart, shelfShort } from "./ownwork";
import { cheap, hard } from "./crisisdata";
import { contestBlocked, takenBack } from "./contest";
import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { SUPERMARKETS } from "./shelves";
import { gapOf } from "./economy";
import { energyGuests } from "./energydata";
import { groupMoney, raiseCash } from "./groupCash";
import { payTaxNow } from "./finance";
import { FIND_WEEKS, grown, bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, stillYoung, type Boss, type MakeEntity } from "./sisters";
import { EXTRAS, labelEffect, labelWorksDone, labelOf, runLabels, type Formula, type StoreLabel } from "./labels";
import { HAUL, allStores, applyRegions, fullChains, newOut, openRegions, outCost, outGain, outSales, pricesOf, regionOf, runRegions, startOut, wiseOut, type Depot, type StoreRegion, type RegionDecision } from "./regions";
import { PLANS, USUAL_RIVAL, applyChainLife, modsOf, planOf, rivalGoal, rivalTakes, runChainLife, servicesDo, type ChainLifeDecision, type ChainMod, type Rival, type SceneKind, type ServiceId, type StorePlan, type StoreScene } from "./chainlife";
import { applyHoard, hoardDoes, runHoard, type Hoard, type HoardDecision, type HoardLog } from "./hoard";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Chains of stores. Every city has three that others built: the supermarket that may already sell your coffee, a beauty chain
 * and one for the home. You take over a whole chain, not a store. Then you choose how it sells, and a boss does the rest.
 * A chain you start yourself (labels.ts) has one record like these for every city it is in.
 */
export type ChainKind = "food" | "beauty" | "home";
export type ChainPrice = "sharp" | "fair" | "dear";
type Pnl = Partial<Record<Account, Cents>>;

export const CHAIN_KINDS: Record<ChainKind, {
  label: string; one: string; text: string; /** Sales of one store in a week, in dollars, for a normal city. */ sales: number; /** What is left of a dollar of sales after buying the goods. */ gross: number;
  /** Costs of a store: the part that is always there and the part that goes with sales. */ fixed: number; moves: number; /** How much people save on it in bad times. */ economy: number;
  /** How much people look at prices here, 1 = normal. */ care: number; /** What a full own-brand range adds to the margin. */ own: number; refit: number; open: number;
}> = {
  food: { label: "Supermarkets", one: "supermarket", text: "Huge sales, a small margin, steady in bad times", sales: 120_000, gross: 0.25, fixed: 0.12, moves: 0.08, economy: 0.3, care: 1.35, own: 0.045, refit: 350_000, open: 1_900_000 },
  beauty: { label: "Perfume and beauty", one: "beauty store", text: "Small stores, the best margin", sales: 40_000, gross: 0.47, fixed: 0.19, moves: 0.145, economy: 0.9, care: 0.62, own: 0.07, refit: 110_000, open: 900_000 },
  home: { label: "Home and living", one: "home store", text: "Good margin, but people wait in bad times", sales: 105_000, gross: 0.42, fixed: 0.19, moves: 0.125, economy: 1.7, care: 0.85, own: 0.07, refit: 320_000, open: 2_250_000 },
};
export const CHAIN_KIND_IDS = Object.keys(CHAIN_KINDS) as ChainKind[];
/** Prices: what they do to the margin and to how much people like it there. */
export const CHAIN_PRICES: Record<ChainPrice, { label: string; margin: number; liked: number }> = {
  sharp: { label: "Low", margin: -0.014, liked: 0.14 }, fair: { label: "Normal", margin: 0, liked: 0 }, dear: { label: "High", margin: 0.015, liked: -0.14 },
};

const NAMES: Record<CityId, Record<"beauty" | "home", string>> = {
  lisbon: { beauty: "Flor & Sal", home: "Casa Azulejo" }, madrid: { beauty: "Azahar", home: "Hogar Prado" }, brussels: { beauty: "Maison Lila", home: "Huis & Haard" }, paris: { beauty: "Rose Minuit", home: "Atelier Logis" }, london: { beauty: "Primrose & Co.", home: "Hearthwick" },
  new_york: { beauty: "Velvet Avenue", home: "Loft & Lantern" }, los_angeles: { beauty: "Sunset Glow", home: "Canyon Home" }, osaka: { beauty: "Hanami Beauty", home: "Kurashi House" }, dubai: { beauty: "Oud Atelier", home: "Dune Living" }, sydney: { beauty: "Wattle & Rose", home: "Southern Nest" },
};

export interface ChainWeek { week: number; sales: Cents; profit: Cents; liked: number }
export interface StoreChain {
  id: string; city: CityId; kind: ChainKind; name: string; stores: number;
  /** 0..1: how fresh the stores look, and how much people like to shop there. */
  look: number; liked: number;
  /** Part of the sales that is your own label. */
  ownBrand: number;
  /** Years of profit the owners ask, and whether they are looking for a buyer. */
  years: number; eager?: number; /** The rival it belongs to; and your price, while you win a bidding. */ mogul?: string; hammer?: Cents;
  /** Yours since this week, and what you put into it. */
  since?: number; paid?: Cents; price: ChainPrice; goal: number;
  /** `to`: the chain of your own that it becomes. */
  refit?: { weeksLeft: number; from: number; to?: string }; opening?: { stores: number; weeksLeft: number };
  history: ChainWeek[];
  /** Part of a chain you started yourself: which one, how many people know it here (0..1), and since when it is open. */
  label?: string; known?: number; opened?: number;
  /** Stores in the regions around the city (regions.ts), and those the builders are at work on. */
  out?: Record<string, number>; outNew?: { region: string; stores: number; weeksLeft: number }[];
  /** Chains you took over (chainlife.ts): the rival in this city, what the stores offer next to their goods, what goes on now, and a place in the station. */
  rival?: Rival; services?: ServiceId[]; adding?: { id: ServiceId; weeksLeft: number }; mods?: ChainMod[]; spot?: boolean;
  /** The flagship on the map. */
  districtId: string; lot?: string;
}
export type StorePurse = "none" | "profit";
export interface StoreGroup { companyId: string; founded: number; boss?: Boss | null; /** Does what the stores earn go into new stores? */ purse: StorePurse; /** What your group adds a week, and what stands ready for the boss. */ extra?: Cents; kitty?: Cents;
  /** What the boss works for, and what waits for your answer. */
  plan?: StorePlan; scene?: StoreScene; nextScene?: number; lastScenes?: SceneKind[];
  /** Chains you started yourself, how many you ever made, and where shoppers changed their minds. */
  labels?: StoreLabel[]; made?: number; tastes?: Record<string, number>;
  /** Regions with a depot, or one that is being built. */
  regions?: Record<string, Depot>;
  /** People empty the shelves of your supermarkets, now and before. */
  hoard?: Hoard; hoards?: HoardLog }

export type StoreDecision =
  | { type: "foundStores"; name: string } | { type: "buyChain"; chainId: string } | { type: "sellChain"; chainId: string } | { type: "setChain"; chainId: string; price?: ChainPrice; goal?: number }
  | { type: "refitChain"; chainId: string } | { type: "openStores"; chainId: string; /** How many, 1 to 10. */ n?: number } | { type: "hireStoreBoss"; bossId: string } | { type: "fireStoreBoss" } | { type: "setStorePurse"; purse: StorePurse; extra?: Cents } | ChainLifeDecision | RegionDecision | HoardDecision;

export const STORES_MIN_VALUE: Cents = cents(10_000_000);
export const STORE_STEP = 5, CHAIN_REFIT_WEEKS = 10, OPEN_WEEKS = 14, CHAIN_TAX = 0.02;
const OWN_LABEL_WEEK = 0.004, WEAR = 0.0021, YEARS_WORTH = 7.5;

export const chains = (s: GameState): StoreChain[] => Object.values(s.chains ?? {});
export const myChains = (s: GameState): StoreChain[] => chains(s).filter((c) => c.since !== undefined);
export const storeCo = (s: GameState): Entity | undefined => (s.storeGroup ? s.entities[s.storeGroup.companyId] : undefined);
/** Your own supermarket chain in this city, if you have it. */
export const ownMarket = (s: GameState, city: CityId): StoreChain | undefined => { const c = s.chains?.[`${city}-food`]; return c?.since !== undefined ? c : undefined; };

/** How many stores a city has room for before they take each other's customers, and the most it will ever hold. */
export const roomFor = (c: Pick<StoreChain, "city" | "kind"> & Partial<Pick<StoreChain, "label" | "id">>): { best: number; most: number } => {
  const best = c.kind === "food" ? SUPERMARKETS[c.city].stores : Math.round(c.kind === "beauty" ? 14 + 18 * CITIES[c.city].sizeFactor : 6 + 10 * CITIES[c.city].sizeFactor);
  // A new name has less room next to the chain that was already there; one that took that chain over has all of it.
  if (c.label && c.id !== `${c.city}-${c.kind}`) { const own = Math.max(4, Math.round(best * 0.6)); return { best: own, most: Math.round(own * 1.5) }; }
  return { best, most: Math.round((best * 1.5) / STORE_STEP) * STORE_STEP };
};

/** The three chains of every city, the same for the same game. */
export function ensureChains(s: GameState): void {
  if (s.chains) return;
  s.chains = {};
  for (const city of Object.keys(CITIES) as CityId[]) for (const kind of CHAIN_KIND_IDS) {
    const rng = Rng.fromSeed(s.seed, `chain:${city}:${kind}`), look = Math.round(rng.range(0.42, 0.75) * 100) / 100, id = `${city}-${kind}`;
    s.chains[id] = {
      id, city, kind, name: kind === "food" ? SUPERMARKETS[city].name : NAMES[city][kind], stores: Math.round(roomFor({ city, kind }).best * rng.range(0.7, 0.95)), look, liked: Math.round((0.18 + 0.45 * look + rng.range(-0.06, 0.06)) * 100) / 100,
      ownBrand: Math.round(rng.range(0.03, 0.14) * 100) / 100, years: Math.round(rng.range(6.6, 8.4) * 10) / 10, ...(rng.chance(0.3) ? { eager: s.week + rng.int(12, 40) } : {}), price: "fair", goal: 0, history: [], districtId: `${city}:shopping`,
    };
  }
}

// ───────────────────────── What a chain earns ─────────────────────────

/** What people here spend, 1 = normal. */
export const cityLevel = (city: CityId) => (CITIES[city].cappuccinoPrice / 3.5) * (0.75 + 0.4 * CITIES[city].purchasingPower);
/** What a kind of store sells in this week of the year, against a usual one: Christmas for perfume and gifts, autumn for the home; food hardly moves. */
export const storeSeason = (kind: ChainKind, week: number) => { const w = ((week % 52) + 52) % 52; return kind === "food" ? (w >= 49 ? 1.12 : 1) : kind === "beauty" ? (w >= 47 ? 1.55 : w >= 5 && w <= 7 ? 1.15 : 0.955) : w >= 38 && w <= 50 ? 1.16 : 0.95; };
/** What suppliers give a big buyer: all your chains together. */
export const buyingPower = (s: GameState): number => { const sales = myChains(s).reduce((a, c) => a + (c.history.at(-1)?.sales ?? 0), 0) / 100; return 0.014 * (sales / (sales + 12e6)); };

type Try = Partial<Pick<StoreChain, "stores" | "liked" | "ownBrand" | "price">> & { boss?: number; known?: number; grip?: number; plain?: boolean; /** The week as it really is: bad times in the world count. */ now?: boolean; /** The same week, if the shelves were full. */ full?: boolean; /** A new name: nobody comes just because it is the only one. */ fresh?: boolean; formula?: Partial<Formula>; services?: ServiceId[]; rival?: number; out?: Record<string, number> };
/** One week, before the boss is paid: sales, goods, costs and what is left. `luck` and the season are 1 in a forecast. */
export function chainWeek(s: GameState, c: StoreChain, t: Try = {}, luck = 1, seasonal = 1) {
  const K = CHAIN_KINDS[c.kind], n = t.stores ?? c.stores, { best } = roomFor(c), ref = K.sales * cityLevel(c.city), own = labelEffect(s, c, { ...t.formula, known: t.known, grip: t.grip, plain: t.plain }), boss = t.boss ?? own?.skill ?? (c.since !== undefined ? s.storeGroup?.boss?.skill ?? 0 : 0.35);
  // Another chain of yours next door sells to the same people.
  const beside = c.since === undefined ? 0 : 0.5 * chains(s).reduce((a, x) => a + (x !== c && x.id !== c.id && x.since !== undefined && x.city === c.city && x.kind === c.kind ? x.stores : 0), 0), all = Math.max(1, n + beside);
  const crowd = Math.pow(best / all, all > best ? 0.34 : t.fresh || (c.label && c.id !== `${c.city}-${c.kind}`) ? 0 : 0.1), mood = clamp(1 + 0.05 * gapOf(s, c.city) * K.economy, 0.8, 1.12) * (c.since === undefined ? 1 : energyGuests(s) * (t.now ? hard(s, c.kind) : 1));
  // A chain you took over has a rival, extra services and good and bad times of its own.
  const taken = c.since !== undefined && !c.label, X = taken || t.services ? servicesDo(s, c, t.services) : null, now = taken && !t.plain ? modsOf(s, c) : [], add = (k: "sales" | "margin" | "costs") => now.reduce((a, m) => a + (m[k] ?? 0), 0);
  const away = taken || t.rival !== undefined ? rivalTakes(s, c, t) : 0, drawn = (1 - away) * (1 + (X?.sales ?? 0)) * Math.max(0.3, 1 + add("sales")) * (c.spot ? 1.04 : 1);
  const liked = t.liked ?? c.liked, one = ref * (0.77 + 0.48 * liked) * mood * luck * seasonal * (own?.sales ?? 1), city = one * n * crowd * drawn;
  // Stores in the regions around the city: other shoppers, cheaper ground, a longer drive.
  let far = 0, farCosts = 0;
  for (const [id, k] of Object.entries(t.out ?? c.out ?? {})) { const r = k > 0 && regionOf(id); if (r) { far += one * k * (1 + (X?.sales ?? 0)) * Math.max(0.3, 1 + add("sales")) * outSales(s, c, r, k, t.price ?? (t.formula?.price as ChainPrice | undefined) ?? pricesOf(s, c), liked); farCosts += k * r.cost; } }
  const sales = city + far;
  const gross = K.gross + K.own * ((t.ownBrand ?? c.ownBrand) / 0.5) + (own ? own.margin : CHAIN_PRICES[t.price ?? c.price].margin) + (c.since !== undefined ? buyingPower(s) : 0.003) + (X?.margin ?? 0) + add("margin");
  const costs = far * HAUL + ref * (n + farCosts) * K.fixed * (own?.fixed ?? 1) * (1 - 0.05 * boss) * (X?.fixed ?? 1) * (taken ? PLANS[planOf(s)].fixed : 1) * (1 + add("costs")) + sales * K.moves;
  // What your own factory makes costs less; what stands still there leaves holes on the shelves.
  const mine = c.since !== undefined && !t.plain, hole = mine ? 1 - SHORT_BITE * shelfShort(s) : 1, run = mine && t.now && !t.full && c.kind === "food" ? hoardDoes(s) : { sales: 1, goods: 1 }, goods = sales * run.sales * (1 - gross) * hole * run.goods, less = mine ? goods * shelfPart(s) * (1 - OWN_PRICE) : 0;
  const sold = sales * hole * run.sales, spent = costs + sales * (run.sales - 1) * K.moves;
  return { sales: cents(sold), goods: cents(goods - less), need: cents(sales * (1 - gross)), costs: cents(spent), profit: cents(sold - goods + less - spent) };
}

/** How much shoppers here look at prices: more in a poor city and in bad times. */
export const priceCare = (s: GameState, c: Pick<StoreChain, "city" | "kind">): number => CHAIN_KINDS[c.kind].care * clamp(1.32 - 0.45 * CITIES[c.city].purchasingPower - 0.35 * gapOf(s, c.city), 0.5, 1.8);

/** Where the liking of shoppers goes with this way of selling. */
export function likedGoal(s: GameState, c: StoreChain, t: { look?: number; price?: ChainPrice; ownBrand?: number; boss?: number; grip?: number } = {}): number {
  const own = t.ownBrand ?? c.ownBrand, mine = labelEffect(s, c, { grip: t.grip }), boss = t.boss ?? mine?.skill ?? s.storeGroup?.boss?.skill ?? 0;
  return clamp(0.14 + 0.45 * (t.look ?? c.look) + 0.17 * boss + (mine ? mine.liked : CHAIN_PRICES[t.price ?? c.price].liked * priceCare(s, c)) - 0.6 * Math.max(0, own - 0.3) + 0.08 * (s.brand?.[c.city] ?? 0) + (c.kind === "food" && s.supply.shelves?.[c.city] ? 0.03 : 0) + (c.since !== undefined && !c.label ? servicesDo(s, c).liked + PLANS[planOf(s)].liked : 0), 0.05, 0.97);
}

export const afterTax = (city: CityId, x: Cents) => Math.round(x - Math.max(0, x) * CITIES[city].corporateTax);
/** What it earns a week after tax: as it runs today, and once fresh stores, an own brand and a good boss have done their work. */
export function chainForecast(s: GameState, c: StoreChain) {
  const boss = Math.max(0.7, s.storeGroup?.boss?.skill ?? 0), best = (Object.keys(CHAIN_PRICES) as ChainPrice[]).map((price) => chainWeek(s, c, { price, boss, ownBrand: 0.3, rival: USUAL_RIVAL, liked: likedGoal(s, c, { look: 0.9, price, ownBrand: 0.3, boss }) }).profit).reduce((a, b) => Math.max(a, b));
  const total = chainAsk(s, c) + Math.round(chainAsk(s, c) * CHAIN_TAX), fix = chainRefitCost(c);
  return { today: afterTax(c.city, chainWeek(s, c).profit), later: afterTax(c.city, best), total, fix };
}
/** What the owners want: years of profit, more when they are not looking for a buyer. */
export function chainAsk(s: GameState, c: StoreChain): Cents {
  if (c.hammer !== undefined) return c.hammer;
  const year = chainWeek(s, c).profit * 52, floor = cents(CHAIN_KINDS[c.kind].open * c.stores * 0.45 * CITIES[c.city].constructionIndex);
  return Math.round((Math.max(floor, year * c.years) * (c.mogul ? 1.6 : c.eager !== undefined ? 1 : 1.2) * cheap(s, "stores")) / 100_000_00) * 100_000_00;
}
/** What a buyer pays you for one of yours. A name you made up yourself has no long past, so it brings less. */
export const chainWorth = (s: GameState, c: StoreChain): Cents => Math.round(Math.max(cents(CHAIN_KINDS[c.kind].open * allStores(c) * (c.label ? 0.22 : 0.37) * CITIES[c.city].constructionIndex), chainWeek(s, c, { plain: true }).profit * 52 * YEARS_WORTH * (c.label ? 0.7 : 1)) * cheap(s, "stores") / 100_000_00) * 100_000_00;
export const chainRefitCost = (c: StoreChain): Cents => cents(CHAIN_KINDS[c.kind].refit * CITIES[c.city].constructionIndex * allStores(c) * clamp(1.05 - c.look, 0.1, 1));
export const openCost = (c: StoreChain, n = 1): Cents => cents(CHAIN_KINDS[c.kind].open * CITIES[c.city].constructionIndex) * n;
/** The most new stores in one go, and the years in which a good one pays itself back. */
export const MOST_AT_ONCE = 10, GOOD_YEARS = 5;
const standing = (c: StoreChain) => c.stores + (c.opening?.stores ?? 0);
/** How a chain of yours stands in a year when you go on like today: builders done, own brand grown, shoppers used to it. */
export function inAYear(s: GameState, c: StoreChain) {
  const ownBrand = c.ownBrand + clamp(c.goal - c.ownBrand, -52 * OWN_LABEL_WEEK, 52 * OWN_LABEL_WEEK), look = clamp((c.refit ? 1 : c.look) - 26 * WEAR, 0.2, 1);
  return { ownBrand, liked: c.liked + (likedGoal(s, c, { look, ownBrand }) - c.liked) * 0.93 };
}
/** What `n` more stores add a week after tax in a year, with what they take from the others. */
export function openGain(s: GameState, c: StoreChain, n = 1, have = standing(c)): Cents {
  // A rival that is still small will not stay small: it goes where rivals go in a city where people like you this much.
  const t = { ...inAYear(s, c), ...(c.since !== undefined && !c.label ? { rival: Math.max(c.rival?.strength ?? 0, rivalGoal(s, c)), plain: true } : {}) };
  return afterTax(c.city, chainWeek(s, c, { ...t, stores: have + n }).profit - chainWeek(s, c, { ...t, stores: have }).profit);
}
/** How many new stores are a good plan now: as long as the last one still pays itself back in time. */
export function wiseOpen(s: GameState, c: StoreChain, years = GOOD_YEARS): number {
  const have = standing(c), most = Math.min(MOST_AT_ONCE, roomFor(c).most - have); let n = 0;
  while (n < most && openCost(c) <= 52 * years * openGain(s, c, 1, have + n)) n++;
  return n;
}

/** The chains you took over. Those you started yourself have a CEO of their own. */
export const takenOver = (s: GameState): StoreChain[] => myChains(s).filter((c) => !c.label);

export const storesValue = (s: GameState): Cents => sisterValue(storeCo(s), YEARS_WORTH, myChains(s).reduce((a, c) => a + stillYoung(s, c.paid ?? 0, c.since!), 0));

// ───────────────────────── What you can do ─────────────────────────

export function storesBlocked(s: GameState, coValue: Cents): string | null {
  if (s.storeGroup) return "You already run a store company.";
  return coValue < STORES_MIN_VALUE ? `Your company needs to be worth ${fmtM(STORES_MIN_VALUE)} (now ${fmtM(coValue)}).` : null;
}
export const storesPay = (s: GameState) => (k: number): number => (8_000 + 32_000 * k * k) * grown(lately(s.entities[s.storeGroup?.companyId ?? ""]).sales, 3e6);
export const storeBosses = (s: GameState): Boss[] => bossChoices(s, "stores", storesPay(s), s.storeGroup?.boss ? [s.storeGroup.boss.id] : []);

const logo = { icon: "🛍️", color: "#b5543c" };
export function applyStores(s: GameState, d: StoreDecision, coValue: Cents, make: MakeEntity, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  ensureChains(s);
  if (d.type === "foundStores") {
    const why = storesBlocked(s, coValue);
    if (why) return why;
    const e = foundSister(s, "stores", d.name || `${co.name.replace(/[.\s]+$/, "")} Stores`, make);
    s.storeGroup = { companyId: e.id, founded: s.week, purse: "profit" };
    say(`🛍️ ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", { headline: `${co.name} goes shopping`, body: `${e.name} wants to take over chains of stores.`, company: e.name, logo, tag: "Stores", badge: "you", section: "coffee", importance: 88, kind: "other" });
    return null;
  }
  const G = s.storeGroup, e = storeCo(s);
  if (!G || !e) return "Start a store company first.";
  if (d.type === "setStorePurse") { G.purse = d.purse; if (d.extra !== undefined && Number.isFinite(d.extra)) G.extra = clamp(Math.round(d.extra), 0, EXTRAS.at(-1)!); return null; }
  if (d.type === "answerStores" || d.type === "addService" || d.type === "dropService" || d.type === "setStorePlan") return applyChainLife(s, e, d, say);
  if (d.type === "openRegion" || d.type === "closeRegion" || d.type === "openOut") return applyRegions(s, d, say);
  if (d.type === "setHoard") return applyHoard(s, d.plan);
  if (d.type === "fireStoreBoss") {
    if (!G.boss) return "Nobody runs your stores.";
    say(`👋 ${G.boss.name} leaves ${e.name}.`, "neutral");
    expense(e, "wages", G.boss.salaryWeek * 8); G.boss = null;
    return null;
  }
  if (d.type === "hireStoreBoss") {
    const b = storeBosses(s).find((x) => x.id === d.bossId);
    if (!b) return "This candidate took another job.";
    if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
    expense(e, "fees", b.salaryWeek * FIND_WEEKS);
    G.boss = { ...b, since: s.week };
    say(`🤝 ${b.name} now runs ${e.name}.`, "good");
    return null;
  }
  const c = s.chains![d.chainId];
  if (!c) return "Chain not found.";
  if (d.type === "buyChain") {
    if (c.since !== undefined) return `${c.name} is already yours.`;
    if (!s.cities.includes(c.city)) return `Open a café in ${CITIES[c.city].name} first.`;
    const no = contestBlocked(s, c);
    if (no) return no;
    const ask = chainAsk(s, c), total = ask + Math.round(ask * CHAIN_TAX), from = c.mogul;
    if (e.ledger.cash < total) return `${e.name} needs ${fmtM(total)}.`;
    post(e, [["fixed_assets", total], ["cash", -total]]);
    c.since = s.week; c.paid = total; delete c.eager; delete c.mogul; takenBack(s, from, c.id, c.name); c.history = []; c.goal = c.ownBrand;
    say(`🛍️ ${e.name} takes over ${c.name}: ${c.stores} stores in ${CITIES[c.city].name} for ${fmtM(ask)}.`, "good", { headline: `${c.name} has a new owner`, body: `${e.name} takes over all ${c.stores} stores in ${CITIES[c.city].name} for ${fmtM(ask)}.`, company: c.name, logo, tag: "Takeover", badge: "you", section: "coffee", importance: 86, kind: "sale" });
    return null;
  }
  if (c.since === undefined) return `${c.name} is not yours.`;
  if (d.type === "setChain") {
    if (d.price && CHAIN_PRICES[d.price]) c.price = d.price;
    if (d.goal !== undefined && Number.isFinite(d.goal)) c.goal = clamp(d.goal, 0, 0.5);
    return null;
  }
  if (d.type === "refitChain") return startRefit(s, e, c, say);
  if (d.type === "openStores" && c.label) return "Open stores from the page of your own chain.";
  if (d.type === "openStores") return startOpening(s, e, c, d.n ?? STORE_STEP, say);
  // Selling: what is left over the books is profit, and taxed.
  const price = chainWorth(s, c), book = Math.min(c.paid ?? 0, Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
  post(e, [["cash", price], ["fixed_assets", -book], ["other_income", -(price - book)]]);
  const tax = payTaxNow(e);
  const l = labelOf(s, c.label);
  releaseChain(s, c);
  if (l && !chains(s).some((x) => x.label === l.id)) { if (l.ceo) expense(e, "wages", l.ceo.salaryWeek * 8); G.labels = G.labels!.filter((x) => x !== l); }
  say(`💰 ${e.name} sells ${c.name} for ${fmtM(price)}${tax ? `, with ${fmtM(tax)} of tax on the profit` : ""}.`, "neutral", { headline: `${c.name} sold`, body: `A new owner pays ${fmtM(price)} for the ${allStores(c)} stores.`, company: c.name, logo, tag: "Sale", badge: "you", section: "coffee", importance: 74, kind: "sale" });
  return null;
}

/** A chain that is no longer yours: one you took over gets its old name back, a new one of your own closes. */
export function releaseChain(s: GameState, c: StoreChain): void {
  if (c.id !== `${c.city}-${c.kind}`) { delete s.chains![c.id]; return; }
  if (c.label) c.name = c.kind === "food" ? SUPERMARKETS[c.city].name : NAMES[c.city][c.kind];
  Object.assign(c, { years: 8.2, price: "fair", history: [] }); for (const k of ["since", "paid", "refit", "opening", "label", "known", "opened", "rival", "services", "adding", "mods", "spot", "out", "outNew"] as const) delete c[k];
}

function works(s: GameState, e: Entity, c: StoreChain, cost: Cents): string | null {
  if (e.ledger.cash < cost) return `${e.name} needs ${fmtM(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]);
  c.paid = (c.paid ?? 0) + cost;
  return null;
}
function startRefit(s: GameState, e: Entity, c: StoreChain, say: Say, by?: string): string | null {
  if (c.refit) return "The builders are already at work.";
  const cost = chainRefitCost(c), no = works(s, e, c, cost);
  if (no) return no;
  c.refit = { weeksLeft: CHAIN_REFIT_WEEKS, from: c.look };
  say(`🔨 ${by ? `${by} gives ${c.name} a new look` : `${c.name} gets new stores`} for ${fmtM(cost)}, ready in ${CHAIN_REFIT_WEEKS} weeks.`, "good");
  return null;
}
function startOpening(s: GameState, e: Entity, c: StoreChain, wish: number, say: Say, by?: string): string | null {
  if (c.opening) return "New stores are already on their way.";
  const n = Math.min(clamp(Math.round(wish) || 1, 1, MOST_AT_ONCE), roomFor(c).most - c.stores);
  if (n < 1) return `${CITIES[c.city].name} has no room for more.`;
  const cost = openCost(c, n), no = works(s, e, c, cost);
  if (no) return no;
  c.opening = { stores: n, weeksLeft: OPEN_WEEKS };
  say(`🏗️ ${by ? `${by} opens ${n === 1 ? "a new store" : `${n} new stores`} of ${c.name}` : `${c.name} builds ${n === 1 ? "a new store" : `${n} more stores`}`} for ${fmtM(cost)}.`, "good");
  return null;
}

// ───────────────────────── The week ─────────────────────────

/** What the boss wants to do next with the chains you took over: tired stores first, then new ones where they pay back soonest. */
interface Wish { c: StoreChain; does: "refit" | "open" | "out"; region?: StoreRegion; cost: Cents; /** How many stores are a good plan. */ n: number }
function bossWishes(s: GameState): Wish[] {
  const b = s.storeGroup?.boss;
  if (!b) return [];
  const P = PLANS[planOf(s)], list = takenOver(s), tired = (c: StoreChain) => !c.refit && c.look < 0.62 + 0.15 * b.skill;
  return [...list.filter(tired).sort((x, y) => x.look - y.look).map((c): Wish => ({ c, does: "refit", cost: chainRefitCost(c), n: 0 })),
    ...[...list.filter((c) => !c.opening && !tired(c)).map((c) => ({ w: { c, does: "open", cost: openCost(c), n: P.batch ? Math.min(wiseOpen(s, c, P.years), P.batch) : 0 } as Wish, back: openCost(c) / Math.max(1, openGain(s, c)) })),
      ...(P.batch ? list.filter((c) => !c.refit && !tired(c)) : []).flatMap((c) => openRegions(s, c).map((region) => ({ w: { c, does: "out", region, cost: outCost(s, c, region), n: wiseOut(s, c, region, P.years, P.batch) } as Wish, back: outCost(s, c, region) / Math.max(1, outGain(s, c, region)) })))].filter((x) => x.w.n > 0).sort((x, y) => x.back - y.back).map((x) => x.w)];
}
/** May the boss build: from what the stores earn, from what your group adds, or from both? */
export const bossBuilds = (s: GameState): boolean => { const G = s.storeGroup; return !!G?.boss && (G.purse === "profit" || (G.extra ?? 0) > 0); };
/** What the boss gets every week for new stores and new looks. */
export function bossAdds(s: GameState): Cents {
  const G = s.storeGroup;
  if (!G?.boss || !bossBuilds(s)) return 0;
  return (G.purse === "profit" ? Math.max(0, takenOver(s).reduce((a, c) => a + (c.history.at(-1)?.profit ?? 0), 0) - G.boss.salaryWeek) : 0) + (G.extra ?? 0);
}
/** What stands ready for the boss. A new boss starts with what the stores earned in the past three months. */
export const bossKitty = (s: GameState): Cents => s.storeGroup?.kitty ?? (s.storeGroup?.purse === "profit" ? Math.max(0, takenOver(s).reduce((a, c) => a + c.history.slice(-13).reduce((x, h) => x + h.profit, 0), 0)) : 0);
/** No single plan takes more than this part of the money of your group. */
const BOSS_PART = 0.4;

/** What the boss does about growing, for all chains or for one, and how far the money for it is. */
export function bossPlan(s: GameState, chain?: StoreChain): { text: string; tone: "pos" | "warn" | ""; have?: Cents; need?: Cents } | null {
  if (!bossBuilds(s)) return null;
  const all = bossWishes(s), w = chain ? all.find((x) => x.c === chain) : all[0], have = bossKitty(s), add = bossAdds(s), where = (x: StoreChain) => (chain ? "" : ` for ${x.name}`);
  if (chain?.opening) return { text: `Builds ${chain.opening.stores === 1 ? "a store" : `${chain.opening.stores} stores`} now`, tone: "pos" };
  if (chain?.outNew) { const n = newOut(chain); return { text: `Builds ${n === 1 ? "a store" : `${n} stores`} in ${chain.outNew.map((x) => regionOf(x.region)?.name).join(" and ")} now`, tone: "pos" }; }
  const Y = PLANS[planOf(s)].years;
  if (!w && !Y) return { text: "Opens no new stores: this year is for earning", tone: "" };
  if (!w && !takenOver(s).some((c) => c.opening || c.outNew) && (chain ? [chain] : takenOver(s)).some((c) => fullChains(s).includes(c))) return { text: chain ? `${CITIES[chain.city].name} has enough of these stores. Open a region around it, and it grows on` : "Your cities are full. Open a region, and your chains grow on", tone: "warn" };
  if (!w) return { text: chain ? `Opens no more here: a new store would not pay itself back in ${Y} years` : takenOver(s).some((c) => c.opening || c.outNew) ? "Builds now, and then looks further" : `Sees no store that pays itself back in ${Y} years. Another chain gives room to grow`, tone: "" };
  const what = w.does === "refit" ? "a new look" : w.region ? `a new store in ${w.region.name}` : "a new store";
  if (w !== all[0]) return { text: `Saves for ${all[0]!.c.name} first, then for ${what} here`, tone: "" };
  if (w.cost > groupMoney(s) * BOSS_PART) return { text: `Waits with ${what}${where(w.c)} until there is ${fmtM(w.cost / BOSS_PART)} on your balance`, tone: "warn", have, need: w.cost };
  const weeks = add > 0 ? Math.max(1, Math.ceil((w.cost - have) / add)) : have >= w.cost ? 1 : 0;
  if (!weeks) return { text: "Has no money to build: the stores earn too little", tone: "warn", have, need: w.cost };
  return weeks === 1 ? { text: `Starts ${w.does === "refit" ? "a new look" : "to build"}${where(w.c)} next week`, tone: "pos", have, need: w.cost } : { text: `Saves for ${what}${where(w.c)}: ${weeks} weeks to go`, tone: "", have, need: w.cost };
}

/** The boss sets prices and the own brand, keeps the stores fresh and opens more where it pays, from the money that stands ready. */
function bossWorks(s: GameState, e: Entity, G: StoreGroup, say: Say): void {
  // Your own chains have a CEO of their own.
  const list = takenOver(s), name = G.boss!.name;
  if (s.week % 4 === 0) for (const c of list) {
    c.goal = 0.3;
    c.price = (Object.keys(CHAIN_PRICES) as ChainPrice[]).map((price) => ({ price, x: chainWeek(s, c, { price, liked: likedGoal(s, c, { price }) }).profit })).reduce((a, x) => (x.x > a.x ? x : a)).price;
  }
  if (!bossBuilds(s)) return;
  const wishes = bossWishes(s);
  // Never more than the next plans cost: what the boss does not need stays with your group.
  G.kitty = clamp(bossKitty(s) + bossAdds(s), 0, Math.max(0, ...list.map((c) => openCost(c, MOST_AT_ONCE)), ...wishes.map((w) => w.cost)));
  for (const w of wishes) {
    if (w.cost > G.kitty) break; // saves for the best plan, and does not spend it on a lesser one
    const most = Math.min(G.kitty, groupMoney(s) * BOSS_PART), n = w.does === "refit" ? 1 : Math.min(w.n, Math.floor(most / w.cost)), cost = w.cost * n;
    if (n < 1 || cost > most || (e.ledger.cash < cost && raiseCash(s, e.id, cost))) continue;
    if (!(w.does === "refit" ? startRefit(s, e, w.c, say, name) : w.region ? startOut(s, e, w.c, w.region, n, say, name) : startOpening(s, e, w.c, n, say, name))) G.kitty -= cost;
  }
}

export function runStores(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, G = s.storeGroup, e = storeCo(s);
  if (!s.chains) return pnl;
  const rng = Rng.fromSeed(s.seed, `stores:${s.week}`);
  // The chains of others live on: they wear, get painted, and their owners change their minds.
  for (const c of chains(s)) {
    if (c.since !== undefined) continue;
    c.look = clamp(c.look - WEAR + (rng.chance(0.012) ? 0.25 : 0), 0.35, 0.85);
    c.liked = clamp(c.liked + (0.18 + 0.45 * c.look - c.liked) * 0.04 + rng.normal(0, 0.006), 0.1, 0.8);
    if (c.eager !== undefined && s.week >= c.eager) delete c.eager;
    else if (c.eager === undefined && rng.chance(0.008) && !c.mogul) c.eager = s.week + rng.int(16, 40);
  }
  if (!G || !e || e.bankrupt) return pnl;
  if (G.boss) { expense(e, "wages", G.boss.salaryWeek, pnl); bossWorks(s, e, G, say); }
  runLabels(s, e, say, pnl);
  runRegions(s, e, say, pnl);
  runChainLife(s, e, say, pnl);
  runHoard(s, say);
  for (const c of myChains(s)) {
    if (c.refit && (c.refit.weeksLeft -= 1) <= 0) { c.look = 1; if (c.refit.to) labelWorksDone(s, c, say); else say(`✨ All stores of ${c.name} look new.`, "good"); delete c.refit; }
    if (c.opening && (c.opening.weeksLeft -= 1) <= 0) {
      const n = c.opening.stores; c.stores += n; delete c.opening; if (c.label) c.opened ??= s.week;
      say(c.stores === 1 ? `🎉 The first ${c.name} in ${CITIES[c.city].name} is open.` : `🎉 ${c.name} opens ${n === 1 ? "a new store" : `${n} new stores`} in ${CITIES[c.city].name}, ${c.stores} in all.`, "good");
    }
    if (!s.chains[c.id] || c.stores === 0) continue;
    const x = chainWeek(s, c, { now: true }, clamp(rng.normal(1, 0.025), 0.92, 1.08), storeSeason(c.kind, s.week)), p: Pnl = {};
    post(e, [["cash", x.sales], ["revenue", -x.sales]], p);
    const haul = Math.round(x.goods * (oilyX(s, HAULED.stores) - 1)); feel(s, "oil", "stores", -haul);
    expense(e, "cogs", x.goods + haul, p);
    const wages = Math.round(x.costs * 0.58), rent = Math.round(x.costs * 0.24), light = Math.round(x.costs * 0.1);
    expense(e, "wages", wages, p); expense(e, "rent", rent, p); expense(e, "utilities", powerBill(s, "stores", c.city, light), p); expense(e, "marketing", x.costs - wages - rent - light, p);
    for (const [k, v] of Object.entries(p)) pnl[k as Account] = (pnl[k as Account] ?? 0) + (v ?? 0);
    if (!c.refit) c.look = clamp(c.look - WEAR, 0.2, 1);
    c.ownBrand = clamp(c.ownBrand + clamp(c.goal - c.ownBrand, -OWN_LABEL_WEEK, OWN_LABEL_WEEK), 0, 0.5);
    c.liked = clamp(c.liked + (likedGoal(s, c) - c.liked) * 0.05, 0.05, 0.97);
    c.history = [...c.history, { week: s.week, sales: x.sales, profit: x.profit, liked: Math.round(c.liked * 100) / 100 }].slice(-104);
  }
  return pnl;
}

/** What all your chains together buy in a week, for the usual price. */
export const storeGoods = (s: GameState): Cents => (s.storeGroup ? myChains(s).reduce((x, c) => x + (c.stores || c.out ? chainWeek(s, c).need : 0), 0) : 0);
export const storesUpstream = (s: GameState): Cents => sisterUpstream(s, storeCo(s), Math.max(1_000_000_00, myChains(s).reduce((a, c) => a + chainWeek(s, c).costs, 0) * 2));
