import type { Listing } from "@b2b/engine";
import { lotById, planFor, type LandmarkId } from "@b2b/plan";

/** World units a person walks in a minute: about 80 metres at 14 metres a unit. */
const PER_MINUTE = 5.5;
/** Monuments within a short walk, nearest first. */
export function sightsNear(l: Pick<Listing, "city" | "lot">): { id: LandmarkId; minutes: number }[] {
  const lot = l.lot ? lotById(l.city, l.lot) : undefined;
  if (!lot) return [];
  return planFor(l.city).landmarks.map((m) => ({ id: m.id, minutes: Math.max(1, Math.round((Math.abs(m.x - lot.x) + Math.abs(m.z - lot.z)) / PER_MINUTE)) })).filter((m) => m.minutes <= 6).sort((a, b) => a.minutes - b.minutes).slice(0, 3);
}
