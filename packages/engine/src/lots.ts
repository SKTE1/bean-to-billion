import { hash2, isHeart, lotById, metersBetween, onMap, planFor, type Lot } from "@b2b/plan";
import { CLUBS, type SportId } from "./data/clubs";
import type { CityId, GameState } from "./types";

/**
 * Where things stand. Every café, building, plot and rival has a lot of its own
 * on the city plan and keeps it. Lots come from the address of the place itself,
 * never from the game's random streams, so the plan has no effect on the numbers.
 */
export interface Placed { id: string; city: CityId; districtId: string; lot?: string }

/** In the outer quarter of its city? */
export const isOuter = (x: { districtId: string }): boolean => x.districtId.endsWith(":suburb");

/** What the place needs: a shop unit in a street or a plot of its own. */
type Need = "unit" | "big_unit" | "plot";
interface Spot { p: Placed; need: Need; /** How central it should be, 0..1. */ want: number }

const unit = (m2: number): Need => (m2 > 145 ? "big_unit" : "unit");

/** Everything with its own spot on the map (a building you bought around your café shares the café's lot). */
export function* spots(s: GameState): Generator<Spot> {
  for (const x of Object.values(s.shops)) if (x.status !== "closed") yield { p: x, need: unit(x.sizeM2), want: x.visibility };
  for (const x of Object.values(s.restaurants ?? {})) if (x.status !== "closed") yield { p: x, need: unit(x.sizeM2), want: x.visibility };
  for (const x of Object.values(s.hotels ?? {})) if (x.status !== "closed") yield { p: x, need: "plot", want: 0.6 };
  for (const x of Object.values(s.buildings ?? {})) if (x.status !== "sold" && !x.tenant) yield { p: x, need: "plot", want: 0.5 };
  for (const x of s.listings) yield { p: x, need: unit(x.sizeM2), want: x.visibility };
  for (const x of s.landPlots) yield { p: x, need: "plot", want: 0.4 };
  for (const x of s.property?.listings ?? []) yield { p: x, need: "plot", want: 0.5 };
  for (const x of Object.values(s.chains ?? {})) if (x.since !== undefined) yield { p: x, need: "plot", want: 0.8 };
  for (const x of s.brokers?.hotels ?? []) yield { p: x, need: "plot", want: 0.6 };
  for (const c of Object.values(s.rivalChains)) if (c.status === "active") for (const x of c.stores) yield { p: x, need: "unit", want: 0.6 };
}

/** Places of yours in a quarter, whatever they are. */
export const placesIn = (s: GameState, districtId: string): number => [s.shops, s.restaurants, s.hotels, s.buildings].reduce((a, l) => a + Object.values((l ?? {}) as Record<string, { districtId: string; status: string }>).filter((x) => x.districtId === districtId && x.status !== "closed" && x.status !== "sold").length, 0);
const rooms = new Map<string, number>();
/** From how many places of yours on a quarter counts as full. The larger it is on the map, the more fit in it. */
export function fullAt(d: { id: string; city: CityId; kind: string }): number {
  let n = rooms.get(d.id);
  if (n === undefined) { const plan = planFor(d.city); rooms.set(d.id, (n = plan.lots.filter((l) => !l.site && !l.edge && l.arena === undefined && (d.kind === "suburb" ? l.out : l.district === d.kind && !l.out) && onMap(plan, l)).length)); }
  return Math.max(12, Math.min(40, Math.round(n * 0.16)));
}
/** The quarters of your cities with the most room left, the emptiest first: how full they are by your own places, 0..1. */
export const emptyQuarters = (s: GameState, cities: readonly CityId[] = s.cities): { id: string; city: CityId; name: string; have: number; full: number; share: number }[] =>
  Object.values(s.districts).filter((d) => cities.includes(d.city)).map((d) => { const have = placesIn(s, d.id), full = fullAt(d); return { id: d.id, city: d.city, name: d.name, have, full, share: Math.min(1, have / full) }; }).filter((q) => q.share < 1).sort((a, b) => a.share - b.share);

/** The sports that are played in a city. Every one has a stadium; the first one has the biggest ground. */
export function sportsIn(city: CityId): SportId[] {
  const all = [...new Set(CLUBS[city].map((c) => c.sport))];
  return city === "los_angeles" || city === "new_york" ? all.sort((a, b) => Number(b === "baseball") - Number(a === "baseball")) : all;
}
/** The ground of a sport on the map of a city. */
export const stadiumOf = (city: CityId, sport: SportId): string | undefined => planFor(city).arenas[sportsIn(city).indexOf(sport)]?.id;

export function usedLots(s: GameState, city: CityId): Set<string> {
  const out = new Set<string>();
  for (const { p } of spots(s)) if (p.city === city && p.lot) out.add(p.lot);
  return out;
}

const text = (t: string) => { let h = 7; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; return h & 0xffffff; };
const MISMATCH: Record<Need, Record<Lot["size"], number>> = {
  unit: { s: 0, m: 0.1, l: 1.2 }, big_unit: { m: 0, l: 0.3, s: 0.8 }, plot: { l: 0, m: 0.7, s: 2 },
};

/** How far around a lot others count as neighbours. */
const CROWD = 9;

/** Pick a free lot that suits the place. The same place in the same town always gets the same one. */
export function findLot(s: GameState, p: Placed, need: Need, want: number, used: ReadonlySet<string> = usedLots(s, p.city)): string | undefined {
  const kind = p.districtId.slice(p.districtId.indexOf(":") + 1), key = text(`${s.seed}/${p.id}`);
  let best: string | undefined, score = Infinity;
  const plan = planFor(p.city), near = [...used].flatMap((id) => { const l = lotById(p.city, id); return l ? [l] : []; });
  for (const l of plan.lots) {
    if (l.site || l.edge || l.arena !== undefined || used.has(l.id)) continue;
    // Never leave the district while it has room; a back street, or a spot beyond the edge of
    // the map, only when nothing else is left.
    let v = ((kind === "suburb" ? l.out : l.district === kind && !l.out) ? 0 : l.out ? 20 : 6) + (l.play ? 0 : 3) + (onMap(plan, l) ? 0 : 20) + MISMATCH[need][l.size] + Math.abs(l.prime - want) * 0.8 + hash2(key, text(l.id)) * 0.5 + (isHeart(l) ? 0.9 : 0);
    if (v >= score) continue;
    // Spread over the whole district: not where the streets are full already, while others are empty.
    let crowd = 0; for (const o of near) { const far = Math.hypot(o.x - l.x, o.z - l.z); if (far < CROWD) crowd += 1 - far / CROWD; }
    // Less than the wrong size of plot, and far less than another district.
    v += 1.9 * (1 - Math.exp(-crowd * 0.6));
    if (v < score) { score = v; best = l.id; }
  }
  return best;
}

export const lotForUnit = (s: GameState, p: Placed & { sizeM2: number; visibility: number }): string | undefined => findLot(s, p, unit(p.sizeM2), p.visibility);
export const lotForPlot = (s: GameState, p: Placed): string | undefined => findLot(s, p, "plot", 0.4);

/** Give everything without a (still existing, free) lot one of its own. Safe to run every week. */
export function ensureLots(s: GameState): void {
  const used = new Map<CityId, Set<string>>();
  const missing: Spot[] = [];
  // Before 0.79 everything on offer stood close to the middle. Once, all offers look for a spot again. What you own stays.
  if (!s.spread) { for (const x of [...s.listings, ...s.landPlots, ...(s.property?.listings ?? []), ...(s.brokers?.hotels ?? [])]) delete x.lot; s.spread = 1; }
  for (const spot of spots(s)) {
    const { p } = spot, u = used.get(p.city) ?? used.set(p.city, new Set()).get(p.city)!;
    const lot = p.lot && !u.has(p.lot) ? lotById(p.city, p.lot) : undefined;
    // Older saves have places beyond the edge of the map, where nobody can see them: they move.
    if (lot && !lot.site && lot.arena === undefined && onMap(planFor(p.city), lot)) u.add(lot.id);
    else missing.push(spot);
  }
  for (const { p, need, want } of missing) {
    const u = used.get(p.city)!;
    p.lot = findLot(s, p, need, want, u);
    if (p.lot) u.add(p.lot);
  }
  // A club plays in the stadium of its sport. Only in your own cities: working out a whole city takes a moment.
  for (const c of Object.values(s.clubs ?? {})) if (s.cities.includes(c.city)) c.lot = stadiumOf(c.city, c.sport);
  // A building around your own café or restaurant is that café's lot.
  for (const b of Object.values(s.buildings ?? {})) if (b.tenant) b.lot = (b.tenant.kind === "shop" ? s.shops[b.tenant.id] : s.restaurants?.[b.tenant.id])?.lot ?? b.lot;
}

export const lotOf = (p: { city: CityId; lot?: string } | undefined): Lot | undefined => (p?.lot ? lotById(p.city, p.lot) : undefined);

/** Next door, and how fast it fades further away, in metres. The other end of a large quarter is another town to somebody who wants a coffee. */
const NEXT_DOOR = 250, FADES = 550, LEAST_NEAR = 0.12;
/** How much two places of yours in one quarter take each other's guests: 1 = all of them. */
export function closeness(a: { city: CityId; lot?: string }, b: { city: CityId; lot?: string }): number {
  const m = distanceM(a, b);
  return m === null || m <= NEXT_DOOR ? 1 : Math.max(LEAST_NEAR, Math.exp(-(m - NEXT_DOOR) / FADES));
}
/** The places of a list that stand near one of them, each for as much as it takes guests from it. */
export function nearOf<T extends Placed>(all: readonly T[], x: Placed, weight: (o: T) => number = () => 1): number {
  let n = 0;
  for (const o of all) if (o.id !== x.id && o.districtId === x.districtId) n += weight(o) * closeness(o, x);
  return Math.round(n * 20) / 20;
}

/** Metres between two places in the same city (null when either has no spot). */
export function distanceM(a: { city: CityId; lot?: string } | undefined, b: { city: CityId; lot?: string } | undefined): number | null {
  const x = lotOf(a), y = lotOf(b);
  return x && y && a!.city === b!.city ? metersBetween(x, y) : null;
}
