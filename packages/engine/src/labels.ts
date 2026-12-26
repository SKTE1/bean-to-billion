import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { groupMoney, raiseCash } from "./groupCash";
import { CHAIN_KINDS, chainRefitCost, chainWeek, chainWorth, chains, cityLevel, likedGoal, releaseChain, roomFor, storeCo, type ChainKind, type ChainPrice, type StoreChain } from "./stores";
import { bossChoices, clamp, fmtM, type Boss } from "./sisters";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Chains you start yourself. You think up the store and open the first one; shoppers tell you what they miss, and you change
 * it while it is still small and cheap to change. Once it works, a CEO makes it big: you choose the cities, the pace and the
 * money, and now and then something comes up that only you can decide. One chain of your own for every kind of store.
 */
export type Feel = "warm" | "modern" | "grand";
export type Range = "picked" | "wide" | "special";
export type Service = "self" | "friendly" | "expert";
export interface Formula { price: ChainPrice; service: Service; range: Range; feel: Feel }
export type Dim = keyof Formula;
export const DIMS: Dim[] = ["price", "service", "range", "feel"];

interface Option { id: string; label: string; sub: string; /** Added to what is left of a sale, times the fixed costs, times the cost of building. */ margin?: number; fixed?: number; build?: number; /** What a shopper says who wants this, and who has it. */ wish: string; happy: string }
export const FORMULA: Record<Dim, { label: string; weight: number; /** Part of the price of a store that a change costs in every store. */ change: number; /** Weeks before shoppers say what they think of it. */ after: number; options: Option[] }> = {
  price: { label: "Prices", weight: 0.3, change: 0, after: 1, options: [
    { id: "sharp", label: "Low", sub: "many small sales", margin: -0.018, wish: "I look at the price first, and I left again.", happy: "Nobody here is cheaper." },
    { id: "fair", label: "Normal", sub: "like the others", wish: "A normal price for a good thing, that is all I ask.", happy: "Good value, I come back for that." },
    { id: "dear", label: "High", sub: "more on every sale", margin: 0.02, wish: "Such a price? Then it can't be any good.", happy: "I gladly pay a bit more here." },
  ] },
  service: { label: "Service", weight: 0.22, change: 0.006, after: 2, options: [
    { id: "self", label: "Help yourself", sub: "few staff", fixed: 0.9, wish: "Someone keeps asking if I need help. Let me look!", happy: "In and out in five minutes." },
    { id: "friendly", label: "Friendly", sub: "a hand if you need it", wish: "I miss a kind face in here.", happy: "They know my name here." },
    { id: "expert", label: "Experts", sub: "real advice, more wages", fixed: 1.12, wish: "I had a question and nobody knew the answer.", happy: "They really know what they sell." },
  ] },
  range: { label: "On the shelves", weight: 0.26, change: 0.04, after: 3, options: [
    { id: "picked", label: "Well picked", sub: "less, but good", margin: 0.008, fixed: 0.97, wish: "There is too much here. I can't choose.", happy: "Whatever I take here is good." },
    { id: "wide", label: "Everything", sub: "bigger stock", fixed: 1.05, wish: "They never have what I need.", happy: "One stop and I have it all." },
    { id: "special", label: "Nowhere else", sub: "special finds", margin: 0.012, fixed: 1.04, wish: "I can buy all of this around the corner.", happy: "I always find something I've never seen." },
  ] },
  feel: { label: "The look", weight: 0.22, change: 0.1, after: 4, options: [
    { id: "warm", label: "Warm", sub: "wood and plants", wish: "It's cold in here. I don't want to stay.", happy: "It's so cosy, I stay too long." },
    { id: "modern", label: "Modern", sub: "light and clean", build: 1.04, wish: "It's dark and old-fashioned inside.", happy: "So light and calm. Lovely." },
    { id: "grand", label: "Grand", sub: "marble and gold", build: 1.15, wish: "For something special I go somewhere nicer.", happy: "I feel like a star when I walk in." },
  ] },
};
const option = (d: Dim, id: string) => FORMULA[d].options.find((o) => o.id === id)!;

export type CeoStyle = "grower" | "maker" | "trader";
export const CEO_STYLES: Record<CeoStyle, { label: string; text: string; /** Stores opened per wave, harm of growing, weekly costs. */ speed: number; harm: number; costs: number }> = {
  grower: { label: "Wants to grow", text: "Opens a third more stores at a time. Some of them are a bit sloppy.", speed: 1.35, harm: 1.15, costs: 1 },
  maker: { label: "Watches the quality", text: "Opens fewer stores at a time, and every one is as good as the first.", speed: 0.75, harm: 0.55, costs: 1 },
  trader: { label: "Watches the money", text: "Runs the stores for less, at a normal pace.", speed: 1, harm: 1, costs: 0.95 },
};
export interface Ceo extends Boss { style: CeoStyle }
export type Pace = "calm" | "steady" | "fast";
/** `share` of the stores you have opens in one round, and at least `least`. */
export const PACES: Record<Pace, { label: string; share: number; least: number }> = { calm: { label: "Calm", share: 0.12, least: 1 }, steady: { label: "Steady", share: 0.25, least: 2 }, fast: { label: "Fast", share: 0.5, least: 3 } };

export type AskKind = "war" | "units" | "own" | "star" | "staff" | "trend" | "recall" | "corner";
export interface LabelAsk { kind: AskKind; city: CityId; week: number; until: number; n?: number; dim?: Dim; to?: string }
interface Mod { what: string; until: number; city?: CityId; sales?: number; margin?: number; costs?: number }
export interface StoreLabel extends Formula {
  id: string; name: string; kind: ChainKind; color: string; home: CityId; founded: number;
  /** When each part of the formula was last changed. */
  changed: Record<Dim, number>;
  /** 0..1: how much every store is like the best one. Growing fast hurts it. */
  grip: number;
  ceo?: Ceo | null; pace: Pace; /** Where the CEO may open stores. */ cities: CityId[];
  /** May the CEO spend the profit, and what your group adds every week; `kitty` is what stands ready. */
  grow: boolean; extra: Cents; kitty: Cents;
  asked?: CityId[]; ask?: LabelAsk; nextAsk: number; lastAsks?: AskKind[]; mods?: Mod[]; corners?: CityId[];
}

export type LabelDecision =
  | { type: "startLabel"; kind: ChainKind; city: CityId; name: string; color: string; formula: Formula } | { type: "setFormula"; labelId: string; dim: Dim; to: string } | { type: "setLabel"; labelId: string; name?: string; pace?: Pace; grow?: boolean; extra?: Cents; city?: CityId }
  | { type: "openLabel"; labelId: string; city: CityId; n: number } | { type: "askCity"; labelId: string; city: CityId } | { type: "hireCeo"; labelId: string; bossId: string } | { type: "fireCeo"; labelId: string }
  | { type: "answerLabel"; labelId: string; pick: number } | { type: "convertChain"; chainId: string } | { type: "stopLabel"; labelId: string };

export const LABEL_WEEKS = 8, CONVERT_WEEKS = 12, KEEP_AN_EYE = 3, LABEL_COLORS = ["#c0563b", "#2f7d6b", "#3a6ea5", "#8a5aa8", "#c98a1b", "#c14f7d"];
export const EXTRAS: Cents[] = [0, 100_000_00, 250_000_00, 500_000_00, 1_000_000_00, 2_500_000_00];
const ASK_WEEKS = 4;

export const labels = (s: GameState): StoreLabel[] => s.storeGroup?.labels ?? [];
export const labelOf = (s: GameState, id: string | undefined): StoreLabel | undefined => (id ? s.storeGroup?.labels?.find((l) => l.id === id) : undefined);
export const labelFor = (s: GameState, kind: ChainKind): StoreLabel | undefined => labels(s).find((l) => l.kind === kind);
/** Its stores, one record for every city. */
export const branches = (s: GameState, l: StoreLabel): StoreChain[] => chains(s).filter((c) => c.label === l.id);
export const branchIn = (s: GameState, l: StoreLabel, city: CityId): StoreChain | undefined => chains(s).find((c) => c.label === l.id && c.city === city);
export const storesOf = (s: GameState, l: StoreLabel): number => branches(s, l).reduce((a, c) => a + c.stores, 0);

// ───────────────────────── What shoppers want ─────────────────────────

/** How much shoppers of a city like each of the three ways, 0..1. One is clearly best; cities have a lot in common. */
export function taste(s: GameState, kind: ChainKind, city: CityId, dim: Dim): number[] {
  const all = Rng.fromSeed(s.seed, `taste:${kind}:${dim}`), here = Rng.fromSeed(s.seed, `taste:${kind}:${dim}:${city}`), rich = CITIES[city].purchasingPower - 1;
  const raw = [0, 1, 2].map((i) => 0.55 * all.next() + 0.45 * here.next() + (dim === "price" ? (i - 1) * (0.35 * rich + (kind === "food" ? -0.12 : 0.05)) : 0));
  const hi = Math.max(...raw), lo = Math.min(...raw), out = raw.map((x) => 0.12 + 0.83 * ((x - lo) / Math.max(0.001, hi - lo)));
  const turn = s.storeGroup?.tastes?.[`${kind}:${city}:${dim}`];
  if (turn !== undefined) return out.map((x, i) => (i === turn ? 0.95 : Math.min(x, 0.5)));
  return out;
}
const indexOf = (dim: Dim, id: string) => FORMULA[dim].options.findIndex((o) => o.id === id);
export const likesIt = (s: GameState, kind: ChainKind, city: CityId, dim: Dim, id: string): number => taste(s, kind, city, dim)[indexOf(dim, id)] ?? 0.5;
/** How well a formula fits the shoppers of a city, 0..1. */
export const fitOf = (s: GameState, kind: ChainKind, city: CityId, f: Formula): number => DIMS.reduce((a, d) => a + FORMULA[d].weight * likesIt(s, kind, city, d, f[d]), 0);

export interface Opinion { dim: Dim; /** What they would like even better, or miss. */ rather?: string; /** Still unknown: weeks until they say something. */ inWeeks: number; mood: "love" | "fine" | "no" | null; quote: string }
/** What shoppers in one city say, a new thing nearly every week after something opened or changed. */
export function opinions(s: GameState, l: StoreLabel, c: StoreChain): Opinion[] {
  return DIMS.map((dim) => {
    const since = c.opened === undefined ? s.week : Math.max(c.opened, l.changed[dim]), inWeeks = Math.max(c.opened === undefined ? 1 : 0, FORMULA[dim].after - (s.week - since)), t = taste(s, l.kind, c.city, dim), at = indexOf(dim, l[dim]), best = t.indexOf(Math.max(...t));
    if (inWeeks > 0) return { dim, inWeeks, mood: null, quote: "" };
    const mood = at === best ? "love" : t[at]! >= 0.55 ? "fine" : "no";
    return { dim, inWeeks: 0, mood, ...(mood !== "love" ? { rather: FORMULA[dim].options[best]!.label } : {}), quote: mood === "love" ? option(dim, l[dim]).happy : mood === "fine" ? "It's all right here." : FORMULA[dim].options[best]!.wish };
  });
}

/** Sales of a store against an ordinary one: shoppers who love it come back, the others walk past. */
const fitSales = (fit: number, grip: number) => 0.15 + 1.1 * fit * (0.5 + 0.5 * grip);

/** What the formula, the CEO and the news do to the figures of a store. Used by `chainWeek`. */
export function labelEffect(s: GameState, c: StoreChain, f?: Partial<Formula> & { known?: number; grip?: number; plain?: boolean }) {
  const l = labelOf(s, c.label); if (!l) return null;
  const F: Formula = { price: f?.price ?? l.price, service: f?.service ?? l.service, range: f?.range ?? l.range, feel: f?.feel ?? l.feel }, fit = fitOf(s, l.kind, c.city, F), grip = f?.grip ?? l.grip, known = f?.known ?? c.known ?? 1, now = f?.plain ? [] : (l.mods ?? []).filter((m) => m.until > s.week && (!m.city || m.city === c.city));
  const add = (k: "sales" | "margin" | "costs") => now.reduce((a, m) => a + (m[k] ?? 0), 0);
  const opts = DIMS.map((d) => option(d, F[d]));
  return {
    fit, sales: fitSales(fit, grip) * (0.5 + 0.5 * known) * Math.max(0.4, 1 + add("sales")) * (l.corners?.includes(c.city) ? 1.08 : 1),
    margin: opts.reduce((a, o) => a + (o.margin ?? 0), 0) + add("margin"), fixed: opts.reduce((a, o) => a * (o.fixed ?? 1), 1) * (l.ceo ? CEO_STYLES[l.ceo.style].costs : 1) * (1 + add("costs")),
    liked: 0.4 * (fit * (0.55 + 0.45 * grip) - 0.45), skill: l.ceo?.skill ?? 0.3,
  };
}

// ───────────────────────── Prices and forecasts ─────────────────────────

const build = (f: Pick<Formula, "feel">) => option("feel", f.feel).build ?? 1;
/** A supermarket of your own starts small: no parking, no warehouse behind it. */
const SMALLER: Record<ChainKind, number> = { food: 0.6, beauty: 1, home: 1.05 };
/** One more store. */
export const storeCost = (kind: ChainKind, city: CityId, f: Pick<Formula, "feel">): Cents => cents(CHAIN_KINDS[kind].open * SMALLER[kind] * CITIES[city].constructionIndex * (0.4 + 0.6 * cityLevel(city)) * build(f));
export const changeCost = (s: GameState, l: StoreLabel, dim: Dim, to: string): Cents => (l[dim] === to ? 0 : branches(s, l).reduce((a, c) => a + Math.round(storeCost(l.kind, c.city, dim === "feel" ? { feel: to as Feel } : l) * FORMULA[dim].change * c.stores), 0));
export const askCityCost = (city: CityId): Cents => Math.round(cents(60_000 * CITIES[city].constructionIndex) / 1000_00) * 1000_00;
export const convertCost = (l: StoreLabel, c: StoreChain): Cents => cents(CHAIN_KINDS[c.kind].refit * 2.5 * CITIES[c.city].constructionIndex * c.stores * build(l));

const afterTax = (city: CityId, x: Cents) => Math.round(x - Math.max(0, x) * CITIES[city].corporateTax);
const blank = (l: Pick<StoreLabel, "id" | "kind" | "name">, city: CityId, week: number): StoreChain => ({ id: `${l.id}-${city}`, city, kind: l.kind, name: l.name, stores: 0, look: 1, liked: 0.42, ownBrand: 0.05, years: 7.5, since: week, paid: 0, price: "fair", goal: 0.15, history: [], districtId: `${city}:shopping`, label: l.id, known: 0.3 });

/** What a first store could bring a week after tax once people know it: when shoppers hardly like the formula, and when they love it. */
export function firstStoreRange(s: GameState, kind: ChainKind, city: CityId, f: Formula): { low: Cents; high: Cents } {
  const at = (fit: number) => {
    const K = CHAIN_KINDS[kind], c = { ...blank({ id: "try", kind, name: "" }, city, s.week), stores: 1, label: undefined, liked: 0.35 + 0.4 * fit }, opts = DIMS.map((d) => option(d, f[d])), x = chainWeek(s, c, { boss: 0.3, fresh: true });
    const sales = x.sales * fitSales(fit, 1), moves = x.sales * K.moves;
    return afterTax(city, Math.round(sales * (1 - x.goods / x.sales + opts.reduce((a, o) => a + (o.margin ?? 0), 0) - K.moves) - (x.costs - moves) * opts.reduce((a, o) => a * (o.fixed ?? 1), 1)));
  };
  return { low: at(0.28), high: at(0.92) };
}
/** What `n` more stores add in a city a week after tax, once people there know the chain. */
export function branchGain(s: GameState, l: StoreLabel, city: CityId, n: number): Cents {
  const c = branchIn(s, l, city) ?? blank(l, city, s.week), have = c.stores + (c.opening?.stores ?? 0), t = { known: 1, plain: true, liked: Math.max(c.liked, 0.5) };
  return afterTax(city, chainWeek(s, c, { ...t, stores: have + n }).profit - (have ? chainWeek(s, c, { ...t, stores: have }).profit : 0));
}
/** What a chain you took over earns more a week after tax as part of your own chain, once people are used to the new name. */
export function convertGain(s: GameState, l: StoreLabel, c: StoreChain): Cents {
  const as: StoreChain = { ...c, label: l.id, known: 1, look: 0.9 }, grip = gripGoal(s, l, c.stores), had = branchIn(s, l, c.city);
  return afterTax(c.city, chainWeek(s, as, { grip, liked: likedGoal(s, as, { grip }), known: 1, plain: true, stores: c.stores + (had?.stores ?? 0) }).profit) - afterTax(c.city, chainWeek(s, c, { liked: likedGoal(s, c) }).profit) - (had ? afterTax(c.city, chainWeek(s, had, { plain: true }).profit) : 0);
}
/** How much worse the stores get on average when so many open at once. */
export function gripLoss(s: GameState, l: StoreLabel, n: number): number { const have = storesOf(s, l); return have === 0 ? 0 : 0.55 * (n / (have + n)) * (l.ceo ? CEO_STYLES[l.ceo.style].harm * (1.25 - 0.5 * l.ceo.skill) : 1.1); }
/** Where the quality goes when nothing opens. Alone you can watch three stores. */
export const gripGoal = (s: GameState, l: StoreLabel, more = 0): number => (l.ceo ? 0.62 + 0.37 * l.ceo.skill : clamp(1 - 0.09 * (storesOf(s, l) + more - KEEP_AN_EYE), 0.3, 1));
/** Does it work already? What a store earns a year for every dollar it cost. */
export const provenYield = (s: GameState, l: StoreLabel): number => { const b = branches(s, l).filter((c) => c.stores > 0); const cost = b.reduce((a, c) => a + storeCost(l.kind, c.city, l) * c.stores, 0); return cost ? (b.reduce((a, c) => a + chainWeek(s, c, { plain: true }).profit, 0) * 52) / cost : 0; };

const ceoPay = (skill: number) => 2_500 + 13_000 * skill * skill;
/** Three who want the job, each with a way of their own. */
export function ceoChoices(s: GameState, l: StoreLabel): Ceo[] {
  const ways: CeoStyle[] = ["grower", "maker", "trader"], turn = Math.floor(s.week / 6) % 3;
  return bossChoices(s, `ceo:${l.id}`, ceoPay, l.ceo ? [l.ceo.id] : []).map((b) => ({ ...b, style: ways[(Number(b.id.split("-").at(-1)) + turn) % 3]! }));
}

export function labelBlocked(s: GameState, kind: ChainKind): string | null {
  if (!s.storeGroup) return "Start a store company first.";
  const have = labelFor(s, kind);
  return have ? `${have.name} already sells this.` : null;
}

// ───────────────────────── Questions only you can answer ─────────────────────────

export interface AskOption { label: string; sub: string; cost?: Cents; tone?: "pos" | "neg" }
const week = (s: GameState, l: StoreLabel, city?: CityId) => branches(s, l).filter((c) => !city || c.city === city).reduce((a, c) => a + chainWeek(s, c).sales, 0);
const round = (x: Cents) => Math.max(5_000_00, Math.round(x / 5_000_00) * 5_000_00);
/** The question on the table, with what each answer costs and does. */
export function askText(s: GameState, l: StoreLabel, a: LabelAsk): { icon: string; title: string; text: string; options: AskOption[]; /** What happens when you say nothing. */ quiet: number } {
  const city = CITIES[a.city].name, c = branchIn(s, l, a.city), one = storeCost(l.kind, a.city, l), local = week(s, l, a.city), all = week(s, l), by = (g: number, m: number, t: number) => (l.ceo ? { grower: g, maker: m, trader: t }[l.ceo.style] : -1);
  switch (a.kind) {
    case "war": { const lose = Math.round(26 * (1 - (c?.liked ?? 0.5))), cost = round(local * 0.6); return { icon: "swords", title: `Price war in ${city}`, text: `A rival there cuts all its prices. ${(c?.liked ?? 0) > 0.6 ? "People like your stores, so many will stay." : "People don't love your stores yet, so they will look."}`, quiet: Math.max(1, by(0, 2, 1)),
      options: [{ label: "Cut ours too", sub: `Everyone stays, 5 cents less on a dollar, 12 weeks` }, { label: "Let them", sub: `${lose}% fewer sales, 12 weeks` }, { label: "Show who we are", sub: `A campaign: ${Math.round(lose / 3)}% fewer sales, and people like us more`, cost }] }; }
    case "units": { const n = a.n ?? 4, r = gripLoss(s, l, n); return { icon: "key", title: `${n} empty shops in ${city}`, text: "A shoe chain closes there. We can have its shops for a third less, but only now.", quiet: Math.max(2, by(1, 2, 2)),
      options: [{ label: `Take all ${n}`, sub: r > 0.12 ? "Many new people at once: quality drops" : "Quality drops a little", cost: Math.round(one * 0.67) * n }, { label: "Take the best two", sub: "Hardly any risk", cost: Math.round(one * 0.8) * 2 }, { label: "Leave it", sub: "Another chain takes them" }] }; }
    case "own": return { icon: "star", title: "Products of our own", text: "A factory wants to make things with our name on them. What kind of name do we want?", quiet: Math.max(2, by(0, 2, 0)),
      options: [{ label: "Good and cheap", sub: "Own brand 12% bigger: more on every sale", cost: round(all * 0.5) }, { label: "Something special", sub: l.price === "sharp" ? "Few will pay for it at our low prices" : "1.5 cents more on a dollar, a year long", cost: round(all * 0.9) }, { label: "Not now", sub: "Nothing changes" }] };
    case "star": return { icon: "party", title: "A famous face", text: `A well-known actor from ${city} wants to be in our windows.`, quiet: Math.max(2, by(0, 2, 1)),
      options: [{ label: "The big contract", sub: "2 in 3: 16% more sales for 16 weeks. 1 in 3: a scandal", cost: round(all * 1.2) }, { label: "One poster", sub: "4% more sales for 10 weeks", cost: round(all * 0.25) }, { label: "No thanks", sub: "Our stores speak for themselves" }] };
    case "staff": return { icon: "people", title: "Staff want better pay", text: "They get more at the store across the street. The best ones look around.", quiet: Math.max(2, by(1, 0, 1)),
      options: [{ label: "Pay them well", sub: "4% more costs for a year, quality goes up" }, { label: "Meet halfway", sub: "2% more costs for a year, a few leave" }, { label: "Say no", sub: "The best leave: quality drops a lot" }] };
    case "trend": { const D = FORMULA[a.dim!], to = option(a.dim!, a.to!); return { icon: "heart", title: `${city} wants something else`, text: `Shoppers there now ask for: ${D.label.toLowerCase()}, "${to.label.toLowerCase()}". We have "${option(a.dim!, l[a.dim!]).label.toLowerCase()}". A change goes for all our stores, in every city.`, quiet: 1,
      options: [{ label: `Change to ${to.label.toLowerCase()}`, sub: "In all our stores", cost: changeCost(s, l, a.dim!, a.to!) }, { label: "Stay who we are", sub: `${city} will like us less` }] }; }
    case "recall": return { icon: "warning", title: "Something is wrong with a product", text: "A few customers got a rash. Maybe it is nothing. The tests take two weeks.", quiet: Math.max(1, by(1, 0, 1)),
      options: [{ label: "Take it back now", sub: "Costs money, people trust us more", cost: round(all * 0.7) }, { label: "Wait for the tests", sub: "Half a chance that it is nothing, half a chance of bad news" }] };
    case "corner": return { icon: "pin", title: `The best corner of ${city}`, text: "Everybody walks past it. Normally you wait ten years for a place like this.", quiet: Math.max(2, by(0, 0, 2)),
      options: [{ label: "Our showpiece", sub: `8% more sales in ${city}, for good`, cost: Math.round(one * 3.5) }, { label: "A normal store there", sub: "One more store", cost: Math.round(one * 1.25) }, { label: "Leave it", sub: "Too dear for us" }] };
  }
}

function newAsk(s: GameState, l: StoreLabel, rng: Rng): LabelAsk | undefined {
  const open = branches(s, l).filter((c) => c.stores > 0), n = storesOf(s, l), c = open.length ? rng.pick(open) : undefined;
  if (!c) return undefined;
  const room = roomFor(c).most - c.stores - (c.opening?.stores ?? 0), can: Record<AskKind, boolean> = { war: true, units: n >= 5 && room >= 4 && !c.opening, own: n >= 4 && c.ownBrand < 0.35, star: n >= 3, staff: n >= 3, trend: n >= 4, recall: n >= 2, corner: n >= 3 && room >= 1 && !c.opening && !l.corners?.includes(c.city) };
  const kinds = (Object.keys(can) as AskKind[]).filter((k) => can[k] && !(l.lastAsks ?? []).includes(k)); if (!kinds.length) return undefined;
  const kind = rng.pick(kinds), a: LabelAsk = { kind, city: c.city, week: s.week, until: s.week + ASK_WEEKS };
  if (kind === "units") a.n = clamp(Math.round(n * 0.4), 3, Math.min(8, room));
  if (kind === "trend") {
    a.dim = rng.pick(["service", "range", "feel"] as Dim[]); const at = indexOf(a.dim, l[a.dim]), to = rng.pick([0, 1, 2].filter((i) => i !== at));
    a.to = FORMULA[a.dim].options[to]!.id; (s.storeGroup!.tastes ??= {})[`${l.kind}:${c.city}:${a.dim}`] = to;
  }
  l.lastAsks = [...(l.lastAsks ?? []), kind].slice(-4);
  return a;
}

function answer(s: GameState, e: Entity, l: StoreLabel, pick: number, say: Say): string | null {
  const a = l.ask!, t = askText(s, l, a), o = t.options[pick], c = branchIn(s, l, a.city);
  if (!o) return "Choose one of the answers.";
  if (o.cost && e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  const builds = a.kind === "units" || a.kind === "corner", mod = (m: Omit<Mod, "until"> & { weeks: number }) => { const { weeks, ...x } = m; (l.mods ??= []).push({ ...x, until: s.week + weeks }); }, like = (x: number, only?: CityId) => { for (const b of branches(s, l)) if (!only || b.city === only) b.liked = clamp(b.liked + x, 0.05, 0.97); }, rng = Rng.fromSeed(s.seed, `answer:${l.id}:${a.week}`), city = CITIES[a.city].name;
  if (o.cost && !builds && a.kind !== "trend") expense(e, a.kind === "recall" ? "cogs" : "marketing", o.cost);
  let news = "", tone: "good" | "neutral" | "bad" = "neutral";
  switch (a.kind) {
    case "war": { const lose = 0.26 * (1 - (c?.liked ?? 0.5)); if (pick === 0) mod({ what: `Low prices in ${city}`, city: a.city, margin: -0.05, weeks: 12 }); else mod({ what: `Price war in ${city}`, city: a.city, sales: pick === 1 ? -lose : -lose / 3, weeks: 12 }); if (pick === 2) like(0.05, a.city); news = pick === 0 ? "cuts its prices too" : pick === 1 ? "leaves the price war to others" : "shows people why it is worth a little more"; break; }
    case "units": if (pick < 2 && c) { const n = pick === 0 ? a.n! : 2, no = startStores(s, e, l, a.city, n, o.cost!, say); if (no) return no; } news = pick === 2 ? "leaves the empty shops" : ""; break;
    case "own": if (pick === 0) for (const b of branches(s, l)) { b.ownBrand = clamp(b.ownBrand + 0.12, 0, 0.5); b.goal = Math.max(b.goal, b.ownBrand); } else if (pick === 1) { mod({ what: "Special products of our own", margin: l.price === "sharp" ? 0.004 : 0.015, weeks: 52 }); if (l.price === "dear") like(0.03); } news = pick === 2 ? "" : "puts its own name on the shelves"; tone = "good"; break;
    case "star": if (pick === 0) { if (rng.chance(2 / 3)) { mod({ what: "A famous face in the windows", sales: 0.16, weeks: 16 }); news = "is the talk of the town with a famous face"; tone = "good"; } else { mod({ what: "The scandal", sales: -0.08, weeks: 8 }); like(-0.05); news = "takes the posters down: its famous face is in a scandal"; tone = "bad"; } } else if (pick === 1) mod({ what: "The poster", sales: 0.04, weeks: 10 }); break;
    case "staff": if (pick < 2) mod({ what: "Better pay", costs: pick === 0 ? 0.04 : 0.02, weeks: 52 }); l.grip = clamp(l.grip + [0.08, -0.03, -0.15][pick]!, 0.2, 1); news = pick === 2 ? "loses some of its best people" : "pays its people better"; tone = pick === 2 ? "bad" : "good"; break;
    case "trend": if (pick === 0) { const no = change(s, e, l, a.dim!, a.to!, say); if (no) return no; } else like(-0.03, a.city); break;
    case "recall": if (pick === 0) { like(0.03); news = "takes a product back before anyone asks"; tone = "good"; } else if (rng.chance(0.5)) { news = "had nothing to hide: the tests are fine"; tone = "good"; } else { like(-0.12); mod({ what: "Bad news about a product", sales: -0.12, weeks: 10 }); news = "knew about a bad product and said nothing"; tone = "bad"; } break;
    case "corner": if (pick < 2 && c) { const no = startStores(s, e, l, a.city, 1, o.cost!, say); if (no) return no; if (pick === 0) { (l.corners ??= []).push(a.city); like(0.04, a.city); news = `opens a showpiece on the best corner of ${city}`; tone = "good"; } } break;
  }
  delete l.ask; l.nextAsk = s.week + rng.int(6, 11);
  if (news) say(`${tone === "bad" ? "⚠️" : "🛍️"} ${l.name} ${news}.`, tone);
  return null;
}

// ───────────────────────── What you can do ─────────────────────────

const logo = { icon: "🛍️", color: "#b5543c" };
function pay(s: GameState, e: Entity, c: StoreChain | undefined, cost: Cents): string | null {
  if (e.ledger.cash < cost && raiseCash(s, e.id, cost)) return `${e.name} needs ${fmtM(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]);
  if (c) c.paid = (c.paid ?? 0) + cost;
  return null;
}
function startStores(s: GameState, e: Entity, l: StoreLabel, city: CityId, n: number, cost: Cents, say: Say): string | null {
  let c = branchIn(s, l, city);
  if (c?.opening) return `The builders in ${CITIES[city].name} are still at work.`;
  if (c?.refit) return `The stores in ${CITIES[city].name} are being rebuilt.`;
  const fresh = !c; c ??= blank(l, city, s.week);
  if (c.stores + n > roomFor(c).most) return `${CITIES[city].name} has no room for more.`;
  const no = pay(s, e, c, cost); if (no) return no;
  if (fresh) s.chains![c.id] = c;
  c.opening = { stores: n, weeksLeft: LABEL_WEEKS };
  if (!l.cities.includes(city)) l.cities.push(city);
  say(`🏗️ ${l.name} builds ${n === 1 ? "a store" : `${n} stores`} in ${CITIES[city].name} for ${fmtM(cost)}.`, "good");
  return null;
}
function change(s: GameState, e: Entity, l: StoreLabel, dim: Dim, to: string, say: Say): string | null {
  if (!FORMULA[dim]?.options.some((o) => o.id === to)) return "Choose one of the three.";
  if (l[dim] === to) return null;
  const cost = changeCost(s, l, dim, to); if (e.ledger.cash < cost) return `${e.name} needs ${fmtM(cost)}.`;
  if (cost > 0) expense(e, dim === "service" ? "wages" : dim === "range" ? "cogs" : "maintenance", cost);
  Object.assign(l, { [dim]: to }); l.changed[dim] = s.week;
  if (dim === "feel") for (const c of branches(s, l)) c.look = Math.max(c.look, 0.95);
  if (cost > 0) say(`🔧 ${l.name} changes: ${FORMULA[dim].label.toLowerCase()} "${option(dim, to).label.toLowerCase()}", for ${fmtM(cost)}.`, "neutral");
  return null;
}
/** Lets the CEO go, with two months of pay. */
function letGo(e: Entity, l: StoreLabel): void { if (l.ceo) expense(e, "wages", l.ceo.salaryWeek * 8); l.ceo = null; }

export function applyLabels(s: GameState, d: LabelDecision, say: Say): string | null {
  const G = s.storeGroup, e = storeCo(s);
  if (!G || !e) return "Start a store company first.";
  if (d.type === "startLabel") {
    if (!CHAIN_KINDS[d.kind]) return "Choose what to sell.";
    const why = labelBlocked(s, d.kind); if (why) return why;
    if (!s.cities.includes(d.city)) return `Open a café in ${CITIES[d.city]?.name ?? "this city"} first.`;
    if (DIMS.some((x) => !FORMULA[x].options.some((o) => o.id === d.formula[x]))) return "Choose one of the three every time.";
    const cost = storeCost(d.kind, d.city, d.formula); if (e.ledger.cash < cost) return `${e.name} needs ${fmtM(cost)}.`;
    const id = `own${(G.made = (G.made ?? 0) + 1)}`, name = d.name.trim().slice(0, 24) || "My Store", { price, service, range, feel } = d.formula;
    const l: StoreLabel = { id, name, kind: d.kind, color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : LABEL_COLORS[0]!, home: d.city, founded: s.week, price, service, range, feel, changed: { price: s.week, service: s.week, range: s.week, feel: s.week }, grip: 1, pace: "steady", cities: [d.city], grow: true, extra: 0, kitty: 0, nextAsk: s.week + LABEL_WEEKS + 9 };
    G.labels = [...(G.labels ?? []), l];
    startStores(s, e, l, d.city, 1, cost, () => {});
    say(`🛍️ ${e.name} builds the first ${name} in ${CITIES[d.city].name}.`, "good", { headline: `A new name in ${CITIES[d.city].name}: ${name}`, body: `${s.entities[s.mainCompanyId]!.name.replace(/\.$/, "")} opens its own ${CHAIN_KINDS[d.kind].one}. One store for now.`, company: name, logo: { ...logo, color: l.color }, tag: "New store", badge: "you", section: "coffee", importance: 82, kind: "other" });
    return null;
  }
  if (d.type === "convertChain") {
    const c = s.chains?.[d.chainId], l = c && labelFor(s, c.kind);
    if (!c || c.since === undefined) return "This chain is not yours.";
    if (!l || c.label) return "There is no chain of your own to turn it into.";
    if (c.refit || c.opening || branchIn(s, l, c.city)?.opening) return "The builders are already at work there.";
    const cost = convertCost(l, c), no = pay(s, e, c, cost); if (no) return no;
    c.refit = { weeksLeft: CONVERT_WEEKS, from: c.look, to: l.id };
    say(`🔨 ${c.name} becomes ${l.name}: ${c.stores} stores get rebuilt for ${fmtM(cost)}.`, "good", { headline: `${c.name} disappears`, body: `All ${c.stores} stores in ${CITIES[c.city].name} will be called ${l.name}.`, company: l.name, logo: { ...logo, color: l.color }, tag: "New name", badge: "you", section: "coffee", importance: 78, kind: "other" });
    return null;
  }
  const l = labelOf(s, d.labelId); if (!l) return "Chain not found.";
  switch (d.type) {
    case "setFormula": return change(s, e, l, d.dim, d.to, say);
    case "setLabel":
      if (d.name?.trim()) { l.name = d.name.trim().slice(0, 24); for (const c of branches(s, l)) c.name = l.name; }
      if (d.pace && PACES[d.pace]) l.pace = d.pace;
      if (d.grow !== undefined) l.grow = d.grow;
      if (d.extra !== undefined && Number.isFinite(d.extra)) l.extra = clamp(Math.round(d.extra), 0, EXTRAS.at(-1)!);
      if (d.city && s.cities.includes(d.city)) l.cities = l.cities.includes(d.city) ? l.cities.filter((x) => x !== d.city) : [...l.cities, d.city];
      return null;
    case "openLabel": {
      if (!s.cities.includes(d.city)) return `Open a café in ${CITIES[d.city]?.name ?? "this city"} first.`;
      const n = clamp(Math.round(d.n) || 1, 1, 10), no = startStores(s, e, l, d.city, n, storeCost(l.kind, d.city, l) * n, say);
      if (!no) l.grip = clamp(l.grip - gripLoss(s, l, n), 0.2, 1);
      return no;
    }
    case "askCity": {
      if (!s.cities.includes(d.city)) return "You are not in this city.";
      if (l.asked?.includes(d.city)) return null;
      const cost = askCityCost(d.city); if (e.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
      expense(e, "marketing", cost); l.asked = [...(l.asked ?? []), d.city];
      return null;
    }
    case "hireCeo": {
      const b = ceoChoices(s, l).find((x) => x.id === d.bossId); if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * 4) return "Not enough cash.";
      letGo(e, l); expense(e, "fees", b.salaryWeek * 4); l.ceo = { ...b, since: s.week };
      say(`🤝 ${b.name} now runs ${l.name}.`, "good");
      return null;
    }
    case "fireCeo": if (!l.ceo) return "Nobody runs it."; say(`👋 ${l.ceo.name} leaves ${l.name}.`, "neutral"); letGo(e, l); return null;
    case "answerLabel": {
      if (!l.ask) return "This is already settled.";
      const units = l.ask.kind === "units" && d.pick < 2 ? (d.pick === 0 ? l.ask.n! : 2) : 0, loss = units ? gripLoss(s, l, units) : 0, no = answer(s, e, l, d.pick, say);
      if (!no && loss) l.grip = clamp(l.grip - loss, 0.2, 1);
      return no;
    }
    case "stopLabel": {
      const own = branches(s, l), price = own.reduce((a, c) => a + chainWorth(s, c), 0), paid = own.reduce((a, c) => a + (c.paid ?? 0), 0), book = Math.min(paid, Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
      letGo(e, l); post(e, [["cash", price], ["fixed_assets", -book], ["other_income", -(price - book)]]);
      for (const c of own) releaseChain(s, c);
      G.labels = labels(s).filter((x) => x !== l);
      say(`💰 ${e.name} sells ${l.name} for ${fmtM(price)}.`, "neutral", { headline: `${l.name} sold`, body: `A new owner pays ${fmtM(price)} for the stores.`, company: l.name, logo: { ...logo, color: l.color }, tag: "Sale", badge: "you", section: "coffee", importance: 74, kind: "sale" });
      return null;
    }
  }
}

// ───────────────────────── The week ─────────────────────────

/** A converted chain gets the name and the shoppers' eye of your own; stores you had there already join it. */
function joinLabel(s: GameState, l: StoreLabel, c: StoreChain): void {
  const had = branchIn(s, l, c.city), loss = gripLoss(s, l, c.stores);
  Object.assign(c, { label: l.id, name: l.name, known: 0.75, look: 1, liked: clamp(c.liked, 0.35, 0.7), opened: s.week });
  if (had && had !== c) { c.stores += had.stores; c.paid = (c.paid ?? 0) + (had.paid ?? 0); c.known = Math.max(0.75, had.known ?? 0); delete s.chains![had.id]; }
  if (!l.cities.includes(c.city)) l.cities.push(c.city);
  l.grip = clamp(l.grip - loss, 0.2, 1);
}

/** Before the stores trade: works that end, the CEO at work, and a question now and then. */
export function runLabels(s: GameState, e: Entity, say: Say, pnl: Partial<Record<Account, Cents>>): void {
  for (const l of labels(s)) {
    const own = branches(s, l), n = storesOf(s, l);
    if (l.ceo) expense(e, "wages", l.ceo.salaryWeek, pnl);
    l.grip = clamp(l.grip + (gripGoal(s, l) - l.grip) * 0.05, 0.2, 1);
    if (l.mods?.length) l.mods = l.mods.filter((m) => m.until > s.week);
    for (const c of own) if (c.stores > 0) c.known = clamp((c.known ?? 1) + (1 - (c.known ?? 1)) * 0.055, 0, 1);
    // Money for growth: what the stores earned last week, and what your group adds. Never more than the next few rounds cost.
    const earned = own.reduce((a, c) => a + (c.history.at(-1)?.profit ?? 0), 0) - (l.ceo?.salaryWeek ?? 0), add = (l.grow ? Math.max(0, earned) : 0) + l.extra;
    l.kitty = l.ceo ? clamp(l.kitty + add, 0, storeCost(l.kind, l.home, l) * Math.max(4, waveOf(s, l) * 3)) : 0;
    if (l.ceo && s.week % 2 === 0) grow(s, e, l, say);
    if (l.ask && s.week >= l.ask.until) {
      const t = askText(s, l, l.ask), pick = t.options[t.quiet] ? t.quiet : t.options.length - 1, o = t.options[pick]!;
      const who = l.ceo ? `${l.ceo.name} decides at ${l.name}` : `Nobody decided at ${l.name}`, final = l.ceo && (o.cost ?? 0) <= Math.min(e.ledger.cash, groupMoney(s) * 0.2) ? pick : l.ceo ? t.options.length - 1 : pick;
      say(`🛍️ ${who}, ${t.title.toLowerCase()}: ${t.options[final]!.label.toLowerCase()}.`, "neutral");
      if (answer(s, e, l, final, say)) { delete l.ask; l.nextAsk = s.week + 6; }
    } else if (!l.ask && s.week >= l.nextAsk && n >= 2) { l.ask = newAsk(s, l, Rng.fromSeed(s.seed, `ask:${l.id}:${s.week}`)); if (!l.ask) l.nextAsk = s.week + 3; }
  }
}

/** The years in which a new store has to pay itself back, or the CEO leaves it. */
const CEO_YEARS = 5;
interface Spot { city: CityId; c?: StoreChain; cost: Cents; back: number; room: number }
/** Cities where the CEO may open and where it pays, the best first. `eye` is how well they judge it. */
function spots(s: GameState, l: StoreLabel, eye: () => number = () => 1): Spot[] {
  return l.cities.filter((x) => s.cities.includes(x)).map((city) => {
    const c = branchIn(s, l, city), room = c?.opening || c?.refit ? 0 : roomFor(c ?? blank(l, city, s.week)).most - (c?.stores ?? 0), cost = storeCost(l.kind, city, l);
    return { city, c, room, cost, back: room > 0 ? cost / Math.max(1, branchGain(s, l, city, 1) * eye()) : Infinity };
  }).filter((x) => x.back < 52 * CEO_YEARS).sort((a, b) => a.back - b.back);
}
/** Would the CEO open a store here at all? Only where it pays itself back in time. */
export const cityPays = (s: GameState, l: StoreLabel, city: CityId): boolean => storeCost(l.kind, city, l) < 52 * CEO_YEARS * branchGain(s, l, city, 1);
/** How many stores the CEO opens in one round. */
export const waveOf = (s: GameState, l: StoreLabel, pace: Pace = l.pace): number => Math.max(1, Math.round(Math.max(storesOf(s, l) * PACES[pace].share, PACES[pace].least) * (l.ceo ? CEO_STYLES[l.ceo.style].speed : 1)));
const purse = (s: GameState, l: StoreLabel) => Math.min(l.kitty, groupMoney(s) * 0.4);
/** What the CEO is doing about growing, in a few words. */
export function ceoPlan(s: GameState, l: StoreLabel): { text: string; tone: "pos" | "warn" | "" } {
  const busy = branches(s, l).reduce((a, c) => a + (c.opening?.stores ?? 0), 0), next = spots(s, l)[0];
  if (busy >= waveOf(s, l)) return { text: `Building ${busy === 1 ? "a store" : `${busy} stores`} now`, tone: "pos" };
  if (l.pace !== "fast" && l.grip < 0.45) return { text: "Waits until the stores are good again", tone: "warn" };
  if (!l.cities.length) return { text: "Waits for you to choose a city", tone: "warn" };
  // With shabby quality no new store pays, wherever it is.
  if (!next && l.grip < gripGoal(s, l) - 0.1) return { text: "Waits until the stores are good again", tone: "warn" };
  if (!next) return { text: "Sees no city where another store pays: change the store, or allow more cities", tone: "warn" };
  if (purse(s, l) < next.cost) { const add = (l.grow ? Math.max(0, branches(s, l).reduce((a, c) => a + (c.history.at(-1)?.profit ?? 0), 0) - (l.ceo?.salaryWeek ?? 0)) : 0) + l.extra; return add <= 0 ? { text: "Has no money to open a store", tone: "warn" } : l.kitty >= next.cost ? { text: "Waits: too little money in your group", tone: "warn" } : { text: `Saves for a store in ${CITIES[next.city].name}: ${Math.ceil((next.cost - l.kitty) / add)} weeks to go`, tone: "" }; }
  return { text: `Next: ${CITIES[next.city].name}`, tone: "pos" };
}

/** The CEO opens stores where they bring the most, from the money that stands ready, and keeps the old ones fresh. */
function grow(s: GameState, e: Entity, l: StoreLabel, say: Say): void {
  const ceo = l.ceo!, rng = Rng.fromSeed(s.seed, `grow:${l.id}:${s.week}`);
  for (const c of branches(s, l)) if (!c.refit && !c.opening && c.stores > 0 && c.look < 0.6 && chainRefitCost(c) <= purse(s, l)) { const cost = chainRefitCost(c); if (!pay(s, e, c, cost)) { l.kitty -= cost; c.refit = { weeksLeft: 10, from: c.look }; } }
  // A wave is over once most of it stands; a CEO does not open on top of a mess.
  let left = waveOf(s, l) - branches(s, l).reduce((a, c) => a + (c.opening?.stores ?? 0), 0);
  if (left <= 0 || storesOf(s, l) === 0 || (l.pace !== "fast" && l.grip < 0.45)) return;
  for (const w of spots(s, l, () => rng.range(0.7 + 0.25 * ceo.skill, 1.3 - 0.25 * ceo.skill))) {
    const n = Math.min(left, w.room, w.c ? 6 : 2, Math.floor(purse(s, l) / w.cost));
    if (n < 1) continue;
    const loss = gripLoss(s, l, n); if (startStores(s, e, l, w.city, n, w.cost * n, say)) continue;
    l.kitty -= w.cost * n; l.grip = clamp(l.grip - loss, 0.2, 1); left -= n;
    if (left <= 0) break;
  }
}

/** Called when the works of a branch end. */
export function labelWorksDone(s: GameState, c: StoreChain, say: Say): void {
  const l = labelOf(s, c.refit?.to); if (l) { joinLabel(s, l, c); say(`✨ All ${c.stores} stores in ${CITIES[c.city].name} are now called ${l.name}.`, "good"); }
}
