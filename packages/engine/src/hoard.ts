import { crisisNow, crisisName } from "./crisisdata";
import { shelfPart } from "./ownwork";
import { Rng } from "./rng";
import { clamp } from "./sisters";
import type { Cents } from "./money";
import type { Say } from "./features";
import { allStores } from "./regions";
import { crisisStory } from "./crisis";
import { chainWeek, myChains, storeCo } from "./stores";
import type { GameState } from "./types";

/**
 * Empty shelves. When everybody stays at home, everybody buys food for three weeks in one afternoon, and the lorries can't follow.
 * First the supermarkets sell more than ever, then there is nothing left to sell, and later people first eat what they have at home.
 * You (or the boss) decide who gets the last packet. Goods from your own factories still arrive.
 */
export type HoardPlan = "first" | "ration" | "pay";
export const HOARD_PLANS: Record<HoardPlan, { label: string; icon: string; sub: string }> = {
  first: { label: "First come", icon: "cart", sub: "Whoever is early gets everything" },
  ration: { label: "Two each", icon: "team", sub: "Two packets for everybody, and a few long faces" },
  pay: { label: "Pay more", icon: "truck", sub: "Suppliers drive at night, for more money" },
};
export interface Hoard {
  crisis: string; since: number; /** How much more people want at the worst moment. */ peak: number;
  /** How full the shelves are, 1 = as always; and what people have at home, in weeks. */ stock: number; pantry: number;
  /** Sales against a week without it, the last time, and what the goods cost then. */ sold: number; goods: number; plan: HoardPlan; /** You chose it yourself. */ mine?: true;
  /** How full the shelves were, week by week. */ past: number[];
}
export interface HoardLog { crisis: string; /** How often in these bad times, and not again before this week. */ n: number; next: number }
export type HoardDecision = { type: "setHoard"; /** null: whoever runs the stores decides again. */ plan: HoardPlan | null };
/** What people want on top of the usual, week after week. */
const WANT = [0.5, 0.9, 1, 0.85, 0.62, 0.42, 0.26, 0.14, 0.06];
/** More of what your own factories make comes in, a little; paying more brings a lot more, and makes everything dearer. */
export const NIGHT = 0.2, NIGHT_COST = 0.035, ELSEWHERE = 0.6;
/** The part of the costs of a supermarket that goes up and down with its sales. */
const MOVES = 0.08;
type Step = Pick<Hoard, "stock" | "pantry">;
/** One week: how much is sold against usual, which part finds nothing, and what is left. `t` counts from 0, `own` is the part that comes from your own factories. */
export function hoardWeek(h: Step & Pick<Hoard, "peak">, t: number, own: number, plan: HoardPlan): Step & { sold: number; goods: number; miss: number; liked: number } {
  const eat = Math.min(0.28, h.pantry * 0.15), all = Math.max(0.5, 1 + h.peak * (WANT[t] ?? 0) - eat), want = plan === "ration" && all > 1 ? 1 + (all - 1) * 0.35 : all;
  // Lorries at night are only there as long as something is missing.
  const night = plan === "pay" && (all > 1.02 || h.stock < 0.9), comes = Math.min(1.5, 0.76 + 0.028 * t + 0.4 * own + (night ? NIGHT : 0)), there = h.stock + comes, found = Math.min(want, there * 0.94), miss = 1 - found / want;
  return {
    // Who doesn't find the pasta buys the sauce somewhere else too, and fills the cupboard there.
    sold: found * (1 - ELSEWHERE * miss), goods: night ? 1 + NIGHT_COST : 1, miss, stock: clamp(there - found, 0, 1), pantry: Math.max(0, h.pantry + (found + want) / 2 - 1),
    liked: -0.1 * miss - (plan === "ration" && all > 1.05 ? 0.005 : 0) + (all > 1.05 && miss < 0.02 && plan !== "ration" ? 0.004 : 0),
  };
}
const over = (h: Step, t: number): boolean => t >= 8 && h.stock > 0.9 && h.pantry * 0.15 < 0.06;

export const hoardNow = (s: GameState): Hoard | undefined => s.storeGroup?.hoard;
/** Who decides when you don't: the boss of the chains you took over, or the best CEO of your own. */
export const hoardBoss = (s: GameState): { name: string; skill: number } | undefined => { const G = s.storeGroup, all = [G?.boss, ...(G?.labels ?? []).map((l) => l.ceo)].filter((b) => !!b); return all.sort((a, b) => b!.skill - a!.skill)[0] ?? undefined; };
/** The part of the shelves that is full now, and what that does to this week: sales, and what the goods cost. */
export const hoardDoes = (s: GameState): { sales: number; goods: number } => { const h = hoardNow(s); return h ? { sales: h.sold, goods: h.goods } : { sales: 1, goods: 1 }; };

export interface HoardAhead { /** What all your supermarkets earn in a week, over the coming weeks. */ week: Cents; /** The emptiest the shelves get, and the most people who find nothing. */ low: number; miss: number; liked: number }
/** What each choice brings over the coming weeks. */
export function hoardAhead(s: GameState, weeks = 10): Record<HoardPlan, HoardAhead> {
  const h = hoardNow(s), own = shelfPart(s), sum = { sales: 0, goods: 0, costs: 0 };
  for (const c of myChains(s)) if (c.kind === "food" && allStores(c)) { const x = chainWeek(s, c, { now: true, full: true }); sum.sales += x.sales; sum.goods += x.goods; sum.costs += x.costs; }
  const go = (plan: HoardPlan): HoardAhead => {
    let at: Step = h ?? { stock: 1, pantry: 0 }, week = 0, low = 1, miss = 0, liked = 0;
    for (let i = 0; i < weeks; i++) {
      const x = hoardWeek({ ...at, peak: h?.peak ?? 0 }, (h ? s.week - h.since : 0) + i, own, plan); at = x; low = Math.min(low, x.stock); miss = Math.max(miss, x.miss); liked += x.liked;
      week += sum.sales * x.sold - sum.goods * x.sold * x.goods - sum.costs - sum.sales * (x.sold - 1) * MOVES;
    }
    return { week: Math.round(week / weeks), low, miss, liked };
  };
  return { first: go("first"), ration: go("ration"), pay: go("pay") };
}
/** The best for the coming weeks, when shoppers who stay away for half a year count too. */
export function hoardBest(s: GameState): HoardPlan {
  const x = hoardAhead(s), sales = myChains(s).reduce((a, c) => a + (c.kind === "food" && allStores(c) ? chainWeek(s, c).sales : 0), 0), worth = (p: HoardPlan) => x[p].week * 10 + x[p].liked * 0.4 * sales * 0.17 * 26;
  return (Object.keys(HOARD_PLANS) as HoardPlan[]).sort((a, b) => worth(b) - worth(a))[0]!;
}
export function applyHoard(s: GameState, plan: HoardPlan | null): string | null {
  const h = hoardNow(s);
  if (!h) return "The shelves are full.";
  if (plan === null) { if (!hoardBoss(s)) return "Nobody else runs your stores."; delete h.mine; h.plan = hoardBest(s); return null; }
  if (!HOARD_PLANS[plan]) return "Choose one of the three.";
  h.plan = plan; h.mine = true; return null;
}

/** Every week, before the stores open: whether people start to hoard, and what they leave on the shelves. */
export function runHoard(s: GameState, say: Say): void {
  const G = s.storeGroup!, c = crisisNow(s), food = myChains(s).filter((x) => x.kind === "food" && allStores(x)), rng = Rng.fromSeed(s.seed, `hoard:${s.week}`);
  let h = G.hoard;
  if (h && !food.length) { delete G.hoard; return; }
  if (!h) {
    const had = G.hoards?.crisis === c?.id ? G.hoards : undefined;
    if (!c || c.kind !== "home" || !food.length || c.depth < 0.5 || c.end - s.week < 8 || (had && (had.n >= 2 || s.week < had.next)) || !rng.chance(had ? 0.12 : 0.3)) return;
    h = G.hoard = { crisis: c.id, since: s.week, peak: Math.round((had ? rng.range(0.35, 0.6) : rng.range(0.6, 0.95)) * 100) / 100, stock: 1, pantry: 0, sold: 1, goods: 1, plan: "first", past: [] };
    G.hoards = { crisis: c.id, n: (had?.n ?? 0) + 1, next: 0 };
    say(had ? "🧻 People fill their cupboards again. The shelves of your supermarkets get empty." : "🧻 Everybody buys food for three weeks. The shelves of your supermarkets get empty.", "bad", crisisStory(s, had ? "The second queue for pasta" : "Nobody can find toilet paper", had ? "This time people bring a bigger car." : "A man leaves a supermarket with forty rolls. He lives alone. The lorries can't keep up with people like him.", 90, "🧻"));
  }
  const t = s.week - h.since, boss = hoardBoss(s);
  if (!h.mine && boss && t === 1 + Math.round((1 - boss.skill) * 3)) { const to = hoardBest(s); if (to !== h.plan) { h.plan = to; say(`🛒 ${boss.name} ${to === "ration" ? "lets everybody take two packets, and no more" : "pays suppliers more, so that they drive at night"}.`, "neutral"); } }
  const x = hoardWeek(h, t, shelfPart(s), h.plan);
  h.stock = Math.round(x.stock * 1000) / 1000; h.pantry = Math.round(x.pantry * 1000) / 1000; h.sold = Math.round(x.sold * 1000) / 1000; h.goods = x.goods; h.past = [...h.past, h.stock].slice(-30);
  for (const f of food) f.liked = clamp(f.liked + x.liked, 0.05, 0.97);
  if (over(h, t + 1)) { G.hoards!.next = s.week + 1 + rng.int(8, 14); delete G.hoard; say(`🛒 The shelves of your supermarkets are full again.${c ? ` Now only ${crisisName(c.kind)} has to end.` : ""}`, "good"); }
}
