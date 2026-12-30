import { AIRPORTS } from "./airdata";
import { CHAIN_KINDS } from "./stores";
import { gapOf, plainDemand } from "./economy";
import { USUAL_OIL, oilPrice } from "./energydata";
import { ecoX, loanX, type Feels } from "./links";
import { SWINGS } from "./industry";
import { SEGMENT_IDS } from "./data/segments";
import type { CityId, GameState, SegmentId } from "./types";

/** What the world does to your companies, in words and figures for the screen. Nothing here changes the game. */

const mean = (l: number[]): number => (l.length ? l.reduce((a, x) => a + x, 0) / l.length : 0);
/** How much more or less than in an ordinary year every company of yours sells because of the economy. */
export function economyFelt(s: GameState): { who: Feels; x: number }[] {
  const crowd = (cities: CityId[], who: readonly SegmentId[]) => mean(cities.map((c) => mean(who.map((g) => plainDemand(s, c, g))) - 1)), open = (l: Record<string, { status: string; city: CityId }> | undefined) => Object.values(l ?? {}).filter((x) => x.status === "open").map((x) => x.city), out: [Feels, number][] = [];
  const cafes = open(s.shops), dining = open(s.restaurants), rooms = open(s.hotels), chains = Object.values(s.chains ?? {}).filter((c) => c.since !== undefined), clubs = Object.values(s.clubs ?? {}).filter((c) => c.since !== undefined), rail = s.mega?.projects.some((p) => p.kind === "rail" && p.parts.some((q) => q.opened !== undefined));
  if (cafes.length) out.push(["coffee", crowd(cafes, SEGMENT_IDS)]);
  if (dining.length) out.push(["dining", crowd(dining, SEGMENT_IDS)]);
  if (rooms.length) out.push(["hotels", crowd(rooms, ["office", "tourists"])]);
  if (chains.length) out.push(["stores", mean(chains.map((c) => 0.05 * gapOf(s, c.city) * CHAIN_KINDS[c.kind].economy))]);
  if (s.air?.routes.length) out.push(["air", crowd(s.air.routes.flatMap((r) => [r.a, r.b]), ["office", "tourists"])]);
  if (s.air && Object.keys(s.air.airports).length) out.push(["airports", crowd((Object.keys(AIRPORTS) as CityId[]).filter((c) => s.air!.airports[c]), ["office", "tourists"])]);
  if (rail) out.push(["mega", 0.1 * mean((["brussels", "paris", "london", "madrid", "lisbon"] as CityId[]).map((c) => gapOf(s, c)))]);
  if (s.industry?.factories.length) out.push(["industry", ecoX(s, mean(s.industry.factories.map((f) => SWINGS[f.product]))) - 1]);
  if (s.ai?.models.length) out.push(["ai", ecoX(s, 0.05) - 1]);
  if (clubs.length) out.push(["sports", 0.03 * mean(clubs.map((c) => gapOf(s, c.city)))]);
  return out.filter(([, x]) => Math.abs(x) >= 0.0025).map(([who, x]) => ({ who, x })).sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
}
/** What buyers pay for buildings and hotels because of what loans cost, over the cities where you own them. 0 = as usual. */
export function loansFelt(s: GameState): number | null {
  const at = [...Object.values(s.buildings ?? {}).filter((b) => b.status !== "sold").map((b) => b.city), ...Object.values(s.hotels ?? {}).map((h) => h.city)];
  return at.length ? mean(at.map((c) => loanX(s, c))) - 1 : null;
}
/** The oil price of now next to the usual one: -0.3 = 30% cheaper. */
export const oilOff = (s: GameState): number => oilPrice(s) / USUAL_OIL - 1;
/** Oil in the week report: when it jumps, and every now and then while it is far from usual. Not every week. */
export function oilTold(s: GameState): boolean {
  const f = s.felt, past = s.oil?.past ?? [], before = past.at(-5);
  if (!f || f.week !== s.week - 1 || Object.keys(f.oil).length < 3) return false;
  const off = Math.abs(oilOff(s)), jump = before ? Math.abs(oilPrice(s) / before - 1) : 0;
  return (off > 0.18 && jump > 0.15) || (off > 0.25 && f.week % 13 === 0);
}
