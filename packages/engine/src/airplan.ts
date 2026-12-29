import type { Cents } from "./money";
import { groupCovers, groupMoney } from "./groupCash";
import { AIRPORTS, PLANES, PLANE_IDS, kmBetween, type PlaneId } from "./airdata";
import { applyAir, bestPrice, newRouteAhead, planesFor, planesOn, routeAhead, routeBlocked, routeCost, routeName, slotsFor, isFlown, type AirState, type Route } from "./air";
import { fmtM } from "./sisters";
import type { Say } from "./features";
import type { CityId, GameState } from "./types";

/** What to do next with an airline: the routes worth opening, and where more planes pay. */

/** Fifty-two weeks, with what the tax office leaves. */
const YEAR = 52 * 0.79;
/** A plane has to bring this part of its price in a year. */
export const PLANE_PAYS = 0.08;

export interface RouteIdea { a: CityId; b: CityId; plane: PlaneId; n: number; price: number; cost: Cents; week: Cents; full: number; /** A part of the cost that comes back in a year. */ back: number }
const COUNTS = [1, 2, 3, 4, 6, 8];
/** The best plane and number for two cities, as far as the airports have room. Null = nothing pays there now. */
export function routeIdea(s: GameState, a: CityId, b: CityId, max = Infinity): RouteIdea | null {
  let best: RouteIdea | null = null;
  for (const plane of PLANE_IDS) {
    if (kmBetween(a, b) > PLANES[plane].range) continue;
    let last: RouteIdea | null = null;
    for (const n of COUNTS) {
      const t = { a, b, plane, n, how: "new" as const };
      if (slotsFor(s, a, b, n).full) break;
      const cost = routeCost(s, t).total;
      if (cost > max) break;
      const price = bestPrice((p) => newRouteAhead(s, { ...t, price: p })), w = newRouteAhead(s, { ...t, price });
      // Another plane only when that one pays for itself too.
      if (last && ((w.profit - last.week) * YEAR) / (cost - last.cost) < PLANE_PAYS) break;
      last = { a, b, plane, n, price, cost, week: w.profit, full: w.full, back: (w.profit * YEAR) / cost };
    }
    if (last && last.back > 0 && (!best || last.back * Math.sqrt(last.week) > best.back * Math.sqrt(best.week))) best = last;
  }
  return best;
}
/** Every pair of cities you may fly and don't yet, the best first. */
export function routeIdeas(s: GameState, max = Infinity): RouteIdea[] {
  const all = Object.keys(AIRPORTS) as CityId[], out: RouteIdea[] = [];
  if (!s.air) return out;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = s.cities.includes(all[i]!) ? all[i]! : all[j]!, b = a === all[i] ? all[j]! : all[i]!;
    if (!s.cities.includes(a) || isFlown(s, a, b)) continue;
    const x = routeIdea(s, a, b, max);
    if (x) out.push(x);
  }
  return out.sort((x, y) => y.back - x.back);
}
/** More planes on a route you fly: how many at once, what they cost and bring. */
export function morePlanes(s: GameState, r: Route): { n: number; cost: Cents; week: Cents; back: number } | null {
  const on = planesOn(s.air!, r.id).length, n = Math.max(1, Math.round(on * 0.25)), slots = slotsFor(s, r.a, r.b, n);
  if (!on || slots.full) return null;
  const cost = slots.cost + planesFor(s, r.plane, n, "new").cost, week = routeAhead(s, r, { n: on + n }).profit - routeAhead(s, r).profit;
  return { n, cost, week, back: cost > 0 ? (week * YEAR) / cost : week > 0 ? Infinity : 0 };
}

/** The boss puts what the airline earns into more planes on routes that are full. New routes stay yours to draw. */
export function growAir(s: GameState, a: AirState, earned: Cents, say: Say): void {
  if (!a.boss || !a.grow) { delete a.kitty; return; }
  a.kitty = Math.max(0, Math.min(Math.round((a.kitty ?? 0) + earned * 0.79), groupMoney(s)));
  if ((s.week - (a.boss.since ?? 0)) % 4 !== 0 || a.strike !== undefined) return;
  const best = a.routes.filter((r) => r.war === undefined && r.known > 0.8).map((r) => ({ r, x: morePlanes(s, r) })).filter((y) => y.x && y.x.back >= PLANE_PAYS * 1.1 && y.x.cost <= a.kitty!).sort((p, q) => q.x!.back - p.x!.back)[0];
  const e = s.entities[a.companyId];
  if (!best || !e || !groupCovers(s, e, best.x!.cost)) return;
  const n = planesOn(a, best.r.id).length;
  if (applyAir(s, { type: "setRoute", routeId: best.r.id, n: n + best.x!.n, how: "new" }, 0, () => { throw new Error("no new company here"); }, say)) return;
  a.kitty -= best.x!.cost;
  say(`🛫 ${a.boss.name} orders ${best.x!.n === 1 ? `a ${PLANES[best.r.plane].name}` : `${best.x!.n} ${PLANES[best.r.plane].name}s`} for ${routeName(best.r)}, for ${fmtM(best.x!.cost)}.`, "neutral");
}
