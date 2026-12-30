import type { Cents } from "./money";
import { groupCovers, groupMoney } from "./groupCash";
import { AIRPORTS, PLANES, PLANE_IDS, kmBetween, type PlaneId } from "./airdata";
import { applyAir, bestPrice, flies, newRouteAhead, planesFor, planesOn, routeAhead, routeBlocked, routeCost, routeName, slotsFor, isFlown, withPlanes, type AirState, type Route } from "./air";
import { USUAL_OIL } from "./energydata";
import { fmtM } from "./sisters";
import { Rng } from "./rng";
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
export interface MorePlanes { n: number; cost: Cents; /** More profit a week, with fuel at its usual price. */ week: Cents; /** The same with the price of today. */ today: Cents; back: number }
/** How many more at once: the factory and the people of one route can't take more. */
const AT_ONCE = 12;
/** Fuel as it usually is. A new plane comes in months and flies for 25 years, so the price of this week says little. */
export const usualFuel = (s: GameState): GameState => ({ ...s, air: { ...s.air!, fuel: USUAL_OIL, fixed: undefined } });
/** What a route brings with `n` planes and the ticket that fits best then: with more seats that is another one. */
const atBest = (s: GameState, r: Route, n: number): Cents => routeAhead(s, r, { n, price: bestPrice((price) => routeAhead(s, r, { n, price })) }).profit;
/** More planes on a route you fly: as many as each pay for themselves (`pays`, a part of the price a year), for `max` at most. */
export function morePlanes(s: GameState, r: Route, max = Infinity, pays = PLANE_PAYS): MorePlanes | null {
  const on = planesOn(s.air!, r.id).length, usual = usualFuel(s);
  if (!on) return null;
  const start = atBest(usual, r, on);
  let n = 0, cost = 0, last = start;
  while (n < AT_ONCE) {
    const slots = slotsFor(s, r.a, r.b, n + 1);
    if (slots.full) break;
    const c = slots.cost + planesFor(s, r.plane, n + 1, "new").cost, w = atBest(usual, r, on + n + 1);
    if (c > max || w <= last || (w - last) * YEAR < (c - cost) * pays) break;
    n++; cost = c; last = w;
  }
  if (!n) return null;
  return { n, cost, week: last - start, today: atBest(s, r, on + n) - atBest(s, r, on), back: cost > 0 ? ((last - start) * YEAR) / cost : Infinity };
}

/** From this part of the seats on, people call a route full. */
export const FULL = 0.9;
/** Less than this a year and nobody even brings it up. */
const WORTH_A_LOOK = 0.05;
export interface PlaneWish extends MorePlanes { route: Route; /** It pays as well as planes should. */ good: boolean }
export interface TicketWish { route: Route; price: number; week: Cents }
export interface AirPlan { /** The best first. All of them together fit on the airports. */ planes: PlaneWish[]; /** Routes with a price of your own that is far from the best one. */ tickets: TicketWish[]; /** Full, but one more plane would earn too little. */ enough: Route[]; /** Full, and the planes for it are being built. */ coming: Route[]; /** Full, and no room for more take-offs there. */ packed: { route: Route; city: CityId }[] }
/** Every route in one go: where more planes pay, where the ticket is wrong, and where all is well. */
export function airPlan(s: GameState): AirPlan {
  const a = s.air, out: AirPlan = { planes: [], tickets: [], enough: [], coming: [], packed: [] };
  // Nobody asks for more planes while the others wait on the ground.
  if (!a || a.strike !== undefined || a.less !== undefined) return out;
  const flown = a.routes.filter((r) => r.last && r.war === undefined);
  for (const r of flown) if (r.mine) {
    const price = bestPrice((p) => routeAhead(s, r, { price: p })), now = routeAhead(s, r), week = routeAhead(s, r, { price }).profit - now.profit;
    if (Math.abs(price - r.price) > 0.045 && week > Math.max(20_000_00, now.sales * 0.02)) out.tickets.push({ route: r, price, week });
  }
  out.tickets.sort((x, y) => y.week - x.week);
  // Who waits for planes already only hears about more when they really pay.
  const waits = (r: Route) => planesOn(a, r.id).some((p) => !flies(s, p));
  const look = (x: GameState, r: Route): PlaneWish | null => { const good = morePlanes(x, r), m = good ?? (waits(r) ? null : morePlanes(x, r, Infinity, WORTH_A_LOOK)); return m && { ...m, route: r, good: !!good }; };
  const full = flown.filter((r) => r.last!.full >= FULL).map((r) => ({ r, x: look(s, r) })).sort((p, q) => (q.x?.back ?? -1) - (p.x?.back ?? -1));
  // One after the other: two routes from the same city share the room there.
  let then = s;
  for (const { r } of full) {
    const x = look(then, r);
    if (x) { out.planes.push(x); then = withPlanes(then, r, x.n); continue; }
    const city = slotsFor(then, r.a, r.b, 1).full?.city;
    if (waits(r)) out.coming.push(r); else if (city) out.packed.push({ route: r, city }); else out.enough.push(r);
  }
  return out;
}

/** The boss looks at all routes now and then, and writes down what is too big to decide alone. */
export function wishAir(s: GameState, a: AirState): void {
  if (a.wish && a.wish.until <= s.week) delete a.wish;
  if (s.week < (a.nextWish ?? 0) || a.wish) return;
  const money = groupMoney(s), list: PlaneWish[] = [];
  for (const x of airPlan(s).planes) if (x.good && x.cost + list.reduce((c, y) => c + y.cost, 0) <= money) list.push(x);
  const sum = (f: (x: PlaneWish) => number) => list.reduce((c, x) => c + f(x), 0);
  if (list.length) a.wish = { until: s.week + WISH_WEEKS, week: s.week, routes: list.length, n: sum((x) => x.n), cost: sum((x) => x.cost), gain: sum((x) => x.week) };
  a.nextWish = s.week + Rng.fromSeed(s.seed, `airwish:${s.week}`).int(list.length ? 9 : 3, list.length ? 18 : 6);
}
const WISH_WEEKS = 4;

/** The boss puts what the airline earns into more planes on routes that are full. New routes stay yours to draw. */
export function growAir(s: GameState, a: AirState, earned: Cents, say: Say): void {
  if (!a.boss || !a.grow) { delete a.kitty; return; }
  a.kitty = Math.max(0, Math.min(Math.round((a.kitty ?? 0) + earned * 0.79), groupMoney(s)));
  if ((s.week - (a.boss.since ?? 0)) % 4 !== 0 || a.strike !== undefined || a.less !== undefined) return;
  const best = a.routes.filter((r) => r.war === undefined && r.known > 0.8).map((r) => ({ r, x: morePlanes(s, r, a.kitty!, PLANE_PAYS * 1.1) })).filter((y) => y.x).sort((p, q) => q.x!.back - p.x!.back)[0];
  const e = s.entities[a.companyId];
  if (!best || !e || !groupCovers(s, e, best.x!.cost)) return;
  const n = planesOn(a, best.r.id).length;
  if (applyAir(s, { type: "setRoute", routeId: best.r.id, n: n + best.x!.n, how: "new" }, 0, () => { throw new Error("no new company here"); }, say)) return;
  a.kitty -= best.x!.cost;
  say(`🛫 ${a.boss.name} orders ${best.x!.n === 1 ? `a ${PLANES[best.r.plane].name}` : `${best.x!.n} ${PLANES[best.r.plane].name}s`} for ${routeName(best.r)}, for ${fmtM(best.x!.cost)}.`, "neutral");
}
