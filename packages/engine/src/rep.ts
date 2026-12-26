import type { CompanyBoard } from "./boards";
import { listedEffect, priceIn, yourShares, type ListedCo } from "./exchange";
import { groupMoney, managersPay } from "./groupCash";
import { Rng } from "./rng";
import { STAGES, bump, investInStartup, packageNow, packagesLeft, roundBar, runwayWeeks, score, stakeIn, startupEffect, startupValue, startupsForSale, type Startup } from "./startups";
import type { BoardDecision, Tag } from "./boards";
import type { Cents } from "./money";
import type { GameState, NewsItem } from "./types";

/**
 * The board representative sits in for you at every startup and listed company where you have a seat,
 * and votes for what your shares gain by most. Your own company's board stays yours.
 */

/** Does the representative take this meeting? */
export function repVotes(s: GameState, b: CompanyBoard): boolean {
  if (!s.executives?.rep || b.self || !(s.startups?.[b.companyId] || s.exchange?.companies[b.companyId])) return false;
  return !s.execPolicy?.repAsks || !b.meeting?.decisions.some((d) => d.kind === "buyout");
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** How sure the next round is to fill, 0 to 1. */
const nextRound = (st: Startup) => (st.stage >= STAGES.length - 1 ? 0 : clamp((score(st) - roundBar(st.stage) + 10) / 20, 0, 1));
/** Your part of a startup, with the chance that it runs dry before anyone puts in more. */
function startupOutlook(s: GameState, st: Startup): number {
  const w = runwayWeeks(st), up = nextRound(st), dry = clamp(1 - w / 40, 0, 1) * (1 - up);
  return startupValue(st) * stakeIn(st, s.holdingId) * (1 - 0.7 * dry) * (1 + 0.5 * up);
}
/** What keeping it is worth against its value today, when a buyer calls. */
function keepWorth(st: Startup): number {
  const sc = score(st);
  return st.stage >= 4 && sc >= 70 ? 1.2 : st.stage >= STAGES.length - 1 ? 0.95 : 0.85 + 0.6 * nextRound(st);
}

/** What your shares are worth after each option, against today (1 = nothing changes). `timing`: how well tags suit the moment. */
export function optionWorth(s: GameState, companyId: string, d: BoardDecision, timing: (tags: Tag[]) => number): number[] {
  const st = s.startups?.[companyId], lc = s.exchange?.companies[companyId];
  if (st && d.kind === "buyout") {
    const now = Number(d.data.offer ?? startupValue(st)) / Math.max(1, startupValue(st)), keep = keepWorth(st);
    return [now, 0.5 * now * 1.25 + 0.5 * keep, keep];
  }
  return d.options.map((o, i) => {
    const fit = timing(o.tags);
    if (st) {
      const t = structuredClone(st), b = startupEffect(d.kind, i, fit);
      if (b) bump(t, b);
      // A round opens the next stage, and that is where the value is; offers from buyers cost nothing to hear.
      const extra = d.kind === "early_round" && i === 0 ? (nextRound(st) >= 0.65 ? 1.12 : 0.9) : d.kind === "bankers" && i < 2 && st.stage >= 3 ? 1.02 : 1;
      return (startupOutlook(s, t) / Math.max(1, startupOutlook(s, st))) * extra;
    }
    if (!lc) return 1;
    const t: ListedCo = structuredClone(lc), b = listedEffect(lc, d.kind, i, fit);
    if (b) priceIn(s, t, b);
    // The price, and a year of dividends.
    return (t.price + Math.max(0, t.lastEps) * t.payout * 4) / Math.max(1, lc.price + Math.max(0, lc.lastEps) * lc.payout * 4);
  });
}

/** Your shares in money: what a vote moves. */
export function yourPart(s: GameState, companyId: string): number {
  const st = s.startups?.[companyId], lc = s.exchange?.companies[companyId];
  if (st) return st.status === "active" ? Math.round(startupValue(st) * stakeIn(st, s.holdingId)) : 0;
  return lc ? yourShares(s, lc) * lc.price : 0;
}

// ───────────────────────── Buying shares for you ─────────────────────────

/** What the representative buys at the startup hub: nothing, what looks best to them, or everything that is for sale. */
export type RepBuys = "none" | "best" | "all";
export interface RepBuy { week: number; startupId: string; name: string; /** Part of the company. */ part: number; cost: Cents }
/** The most of your balance that may go into startups in four weeks. */
export const REP_SHARES = [0.05, 0.1, 0.2] as const;
const REP_WEEKS = 4, LEAST: Cents = 25_000_00;

/** Your order for the representative: nothing as long as nobody sits in the chair. */
export const repBuying = (s: GameState): RepBuys => (s.executives?.rep ? s.execPolicy?.repBuys ?? "none" : "none");
export const repShare = (s: GameState): number => s.execPolicy?.repShare ?? 0.1;
/** What the representative may still spend: a part of your balance every four weeks. */
export function repRoom(s: GameState): Cents {
  const spent = (s.hub?.repBuys ?? []).filter((x) => x.week > s.week - REP_WEEKS).reduce((a, x) => a + x.cost, 0);
  return Math.max(0, Math.round((groupMoney(s) + spent) * repShare(s)) - spent);
}
/** How good a startup looks to the representative, next to what investors want to see: 0 is just enough. Somebody better is wrong less often. */
export function repLikes(s: GameState, st: Startup): number {
  const off = Rng.fromSeed(s.seed, `rep:${st.id}:${st.round?.stage ?? st.stage}`).normal(0, 14 * (1 - (s.executives?.rep?.skill ?? 0)));
  return score(st) + off - roundBar(st.round?.stage ?? st.stage);
}
/** From here on a startup is promising: its round fills, and there is something to spare. */
const PROMISING = 3;
/** Looked at it, and leaves it to you. */
export const repPasses = (s: GameState, st: Startup): boolean => repBuying(s) === "best" && repLikes(s, st) < PROMISING;
const inShort = (c: Cents) => (c >= 1e11 ? `$${(c / 1e11).toFixed(1)}B` : c >= 1e8 ? `$${(c / 1e8).toFixed(1)}M` : `$${Math.round(c / 1e5)}K`);

/** Every week, after your funds had the first pick: buys what you asked for, best first, and only with money you have. */
export function repInvests(s: GameState, say: (t: string, tone: NewsItem["tone"]) => void): void {
  const e = s.executives?.rep, how = repBuying(s), main = s.entities[s.mainCompanyId]!;
  if (!e || !s.hub || how === "none") return;
  const list = startupsForSale(s).map((st) => ({ st, x: repLikes(s, st) })).filter((o) => how === "all" || o.x >= PROMISING).sort((a, b) => b.x - a.x);
  let room = repRoom(s);
  for (const { st } of list) for (const pct of packagesLeft(st).sort((a, b) => b - a)) {
    const cost = packageNow(st.round!, pct), before = stakeIn(st, s.holdingId);
    if (cost < LEAST || cost > room || !managersPay(s, main, cost)) continue;
    if (investInStartup(s, st.id, { kind: "package", pct }, () => {})) continue;
    room -= cost;
    const part = stakeIn(st, s.holdingId) - before, same = s.hub.repBuys?.find((x) => x.week === s.week && x.startupId === st.id);
    if (same) { same.cost += cost; same.part += part; }
    else s.hub.repBuys = [{ week: s.week, startupId: st.id, name: st.name, part, cost }, ...(s.hub.repBuys ?? [])].slice(0, 60);
  }
  const now = (s.hub.repBuys ?? []).filter((x) => x.week === s.week), sum = now.reduce((a, x) => a + x.cost, 0);
  if (now.length) say(`🚀 ${e.name} buys shares for you: ${now.map((x) => x.name).slice(0, 3).join(", ")}${now.length > 3 ? ` and ${now.length - 3} more` : ""}, for ${inShort(sum)}.`, "neutral");
}
