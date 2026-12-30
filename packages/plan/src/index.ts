import { generate } from "./generate";
import { lisbon } from "./cities/lisbon";
import { madrid } from "./cities/madrid";
import { brussels } from "./cities/brussels";
import { osaka } from "./cities/osaka";
import { dubai } from "./cities/dubai";
import { paris } from "./cities/paris";
import { sydney } from "./cities/sydney";
import { london } from "./cities/london";
import { los_angeles } from "./cities/los_angeles";
import { new_york } from "./cities/new_york";
import { uv } from "./geom";
import type { CityPlan, CitySpec, Lot, PlanCity } from "./types";

export * from "./types";
export * from "./geom";
export { generate } from "./generate";
export { OUTSKIRTS } from "./outskirts";
export { HEART_FORMS, isHeart } from "./hearts";
export { ENERGY_FIELD, INDUSTRY_FIELD, ISLE, MEGA_FIELD } from "./outskirts";
export { AIRFIELDS, STRIP_WIDTH, taxiZ, type AirHall, type AirStrip, type Airfield } from "./airfields";

/** One world unit in metres, for distances shown in the game. */
export const METERS_PER_UNIT = 16;

export const SPECS: Record<PlanCity, CitySpec> = { lisbon, madrid, brussels, osaka, dubai, paris, sydney, london, los_angeles, new_york };

const cache = new Map<PlanCity, CityPlan>();
const byId = new Map<PlanCity, Map<string, Lot>>();

/** The plan of a city: always the same, made once. */
export function planFor(city: PlanCity): CityPlan {
  let p = cache.get(city);
  if (!p) cache.set(city, (p = generate(SPECS[city])));
  return p;
}

/** A plan that was made elsewhere (a worker), so that nobody has to wait for it here. The first one wins. */
export function keepPlan(plan: CityPlan): void { if (!cache.has(plan.city)) cache.set(plan.city, plan); }
export const hasPlan = (city: PlanCity): boolean => cache.has(city);

export function lotById(city: PlanCity, id: string): Lot | undefined {
  let m = byId.get(city);
  if (!m) byId.set(city, (m = new Map(planFor(city).lots.map((l) => [l.id, l]))));
  return m.get(id);
}

/** Can a finger bring this spot into view? Around that stand more houses, so that the edge of the map is never empty. */
export function onMap(p: CityPlan, at: { x: number; z: number }): boolean {
  const [u, v] = uv(at.x, at.z);
  return Math.abs(u) < p.roam.w / 2 - 2.5 && Math.abs(v - p.roam.v) < p.roam.h / 2 - 3;
}

/** Straight-line distance in metres between two points of the same city. */
export const metersBetween = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.round(Math.hypot(a.x - b.x, a.z - b.z) * METERS_PER_UNIT);
