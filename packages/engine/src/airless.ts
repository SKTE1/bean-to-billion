import type { Cents } from "./money";
import { crisisName, crisisNow, hard } from "./crisisdata";
import { airCo, airStory, asFlying, bossSkill, flies, fly, planesOn, routeAhead, type AirState, type Route } from "./air";
import { usualFuel } from "./airplan";
import type { Say } from "./features";
import type { GameState } from "./types";

/**
 * Flying less while the whole world stays at home. Empty planes cost fuel, places and pay, so part of them can wait on the
 * ground. It saves money now, and costs some later: the crew that waits gets half its pay and doesn't like it, people get
 * used to another airline, and planes only come back a few at a time.
 */
export const EMPTY = 0.85;
/** What the crew gets that waits at home, the least that keeps flying or you lose your places, and how much comes back a week. */
export const WAIT_PAY = 0.5, LEAST = 0.2, COME_BACK = 0.25;
/** So much of the people who know you forgets you in a week in which nothing flies, and what waiting does to the mood of the crew. */
const FORGET = 0.015, SULK = 0.3;
/** What a week on the ground costs afterwards, as a part of what the route brings in good times. */
const LATER = 0.5;

/** Bad times in which so few people fly that it can be better to stay on the ground. */
export const noFlyers = (s: GameState): boolean => !!crisisNow(s) && hard(s, "air") < EMPTY;

/** A week of a route when only this part of the flights leaves, with what the crew that waits still costs. */
export function partWeek(s: GameState, r: Route, part: number): { profit: Cents; sales: Cents; wait: Cents } {
  const a = s.air!, w = fly(s, asFlying(a, r, planesOn(a, r.id).filter((p) => flies(s, p))), { week: s.week, luck: 1, part }), wait = Math.round((w.crew / part) * (1 - part) * WAIT_PAY);
  return { profit: w.profit - wait, sales: w.sales, wait };
}
/** The part of the flights that is best now, with an eye on the day when everybody wants to fly again. */
export function bestPart(s: GameState, r: Route): number {
  const later = Math.max(0, routeAhead(usualFuel(s), r).profit) * LATER, now = (part: number) => partWeek(s, r, part).profit - later * (1 - part);
  let best = 1, top = now(1);
  for (let i = 9; i >= LEAST * 10; i--) { const x = now(i / 10); if (x > top) { top = x; best = i / 10; } }
  return best;
}
export interface AirChoice { /** All routes together this week, when everything flies and when only the best part does. */ all: Cents; less: Cents; sales: Cents; /** Planes that would stay on the ground, and all of them. */ still: number; planes: number }
export function airChoice(s: GameState): AirChoice {
  const a = s.air!, out: AirChoice = { all: 0, less: 0, sales: 0, still: 0, planes: 0 };
  for (const r of a.routes) {
    const n = planesOn(a, r.id).filter((p) => flies(s, p)).length;
    if (!n) continue;
    const all = partWeek(s, r, 1), part = bestPart(s, r);
    out.all += all.profit; out.sales += all.sales; out.less += part === 1 ? all.profit : partWeek(s, r, part).profit; out.still += n * (1 - part); out.planes += n;
  }
  out.still = Math.round(out.still);
  return out;
}
/** Whether it makes a difference worth talking about. In most bad times nearly every flight still pays for itself. */
export const worthLess = (x: AirChoice): boolean => x.still >= Math.max(1, x.planes * 0.05) && x.less > x.all;
/** Whether planes stay on the ground next week: you say so, or else whoever runs the airline. Good ones see it sooner. */
export function flyLess(s: GameState): boolean {
  const a = s.air, c = crisisNow(s);
  if (!a || !c || !noFlyers(s)) return false;
  if (a.fly) return a.fly === "less";
  if (!a.boss) return false;
  if (a.less !== undefined) return true;
  if (s.week - c.week < 2 + Math.round((1 - bossSkill(a)) * 8)) return false;
  const x = airChoice(s);
  return x.less - x.all > x.sales * 0.1;
}
/** The part of all planes that waits now. */
export const waiting = (s: GameState): { still: number; planes: number } => { let still = 0, planes = 0; for (const r of s.air?.routes ?? []) { const n = planesOn(s.air!, r.id).filter((p) => flies(s, p)).length; planes += n; still += n * (1 - (r.part ?? 1)); } return { still: Math.round(still), planes }; };

/** Every week, before the planes leave: how many of them do. */
export function setParts(s: GameState, a: AirState, say: Say): void {
  const less = flyLess(s), e = airCo(s)!, c = crisisNow(s), was = a.less;
  if (less) a.less ??= s.week;
  if (a.less !== undefined) for (const r of a.routes) {
    const now = r.part ?? 1, goal = less ? bestPart(s, r) : 1, next = Math.round(Math.min(goal, goal < now ? goal : now + COME_BACK) * 100) / 100;
    if (next < 1) r.part = next; else delete r.part;
  }
  if (less && was === undefined) {
    const { still, planes } = waiting(s);
    if (still > 0) say(`🛬 ${a.boss && !a.fly ? `${a.boss.name} keeps` : "You keep"} ${still} of ${planes} planes on the ground until people fly again.`, "neutral", airStory(s, `${still} planes of ${e.name} stay on the ground`, `They stand in a long row at the end of the runway, with covers over their engines. It is because of ${crisisName(c!.kind)}.`, 58));
  }
  if (!less && a.less !== undefined && !a.routes.some((r) => r.part !== undefined)) { delete a.less; say(`🛫 Every plane of ${e.name} flies again. It takes a while before everybody finds you back.`, "good"); }
  // The next time you decide again.
  if (!c && a.less === undefined) delete a.fly;
}
/** How well people know a route after this week. */
export const knownAfter = (r: Route): number => { const x = r.part ?? 1; return r.known + (1 - r.known) * 0.06 * x - r.known * FORGET * (1 - x); };
/** What waiting does to the crew. */
export const sulk = (s: GameState): number => { const { still, planes } = waiting(s); return planes ? (SULK * still) / planes : 0; };
