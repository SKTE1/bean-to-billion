import type { CompanyBoard } from "./boards";
import { listedEffect, priceIn, yourShares, type ListedCo } from "./exchange";
import { STAGES, bump, roundBar, runwayWeeks, score, stakeIn, startupEffect, startupValue, type Startup } from "./startups";
import type { BoardDecision, Tag } from "./boards";
import type { GameState } from "./types";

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
