import type { LandmarkId } from "@b2b/plan";
import type { FeatureCtx, Say } from "./features";
import type { CityId, GameState } from "./types";

export type { LandmarkId } from "@b2b/plan";

/** The sights of the ten cities: they draw tourists to the streets around them, and money can buy them. */
export interface MonumentDef { id: LandmarkId; city: CityId; name: string }

const def = (city: CityId, ...xs: [LandmarkId, string][]) => xs.map(([id, name]) => [id, { id, city, name }] as const);
export const MONUMENTS = Object.fromEntries([
  ...def("lisbon", ["belem_tower", "Belém Tower"], ["castle_hill", "São Jorge Castle"], ["triumph_arch", "Rua Augusta Arch"]),
  ...def("madrid", ["royal_palace", "Royal Palace"], ["alcala_gate", "Puerta de Alcalá"], ["crystal_palace", "Crystal Palace"]),
  ...def("brussels", ["atomium", "Nine Spheres"], ["town_hall", "Old Town Hall"], ["jubilee_arch", "Jubilee Arch"]),
  ...def("osaka", ["osaka_castle", "Osaka Castle"], ["billiken_tower", "Lucky Tower"], ["harbor_wheel", "Harbour Wheel"]),
  ...def("dubai", ["needle_tower", "The Needle"], ["sail_hotel", "Sail Hotel"], ["golden_frame", "Golden Frame"]),
  ...def("paris", ["iron_tower", "Eiffel Tower"], ["star_arch", "Arc de Triomphe"], ["cathedral", "Notre-Dame"]),
  ...def("sydney", ["opera_house", "Opera House"], ["harbour_bridge", "Harbour Bridge"], ["sydney_tower", "Sky Tower"]),
  ...def("london", ["clock_tower", "Big Ben"], ["tower_bridge", "Tower Bridge"], ["river_wheel", "River Wheel"]),
  ...def("los_angeles", ["observatory", "Hill Observatory"], ["pier_wheel", "Pier Wheel"], ["city_hall", "City Hall"]),
  ...def("new_york", ["liberty_statue", "Statue of Liberty"], ["empire_tower", "Empire Tower"], ["brooklyn_bridge", "Brooklyn Bridge"]),
]) as Record<LandmarkId, MonumentDef>;

export const monumentsIn = (city: CityId): MonumentDef[] => Object.values(MONUMENTS).filter((m) => m.city === city);

/** Stored in the save. */
export interface MonumentState { owned: Partial<Record<LandmarkId, { since: number }>> }

export type MonumentDecision = { type: "buyMonument"; id: LandmarkId };

/** Factor on the people passing a spot thanks to the sights nearby (1 = none near). */
export function sightsFactor(_s: GameState, _p: { city: CityId; lot?: string }): number { return 1; }
/** Factor on the rent landlords ask at a spot. */
export function sightsRent(_s: GameState, _p: { city: CityId; lot?: string }): number { return 1; }

/** Returns what went wrong, or null. */
export function applyMonument(_s: GameState, _d: MonumentDecision, _say: Say): string | null { return "Not for sale yet."; }
export function runMonuments(_s: GameState, _c: FeatureCtx): void {}
export function ensureMonuments(s: GameState): void { s.monuments ??= { owned: {} }; }
