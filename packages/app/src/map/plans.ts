import type { CityId } from "@b2b/engine";
import { planFor } from "@b2b/plan";

/** The 3D part is a big file: it comes after the first screen, and everybody shares the same copy. */
let part: Promise<typeof import("@b2b/city")> | null = null;
export const loadCityPart = () => (part ??= import("@b2b/city").catch((e: unknown) => { part = null; throw e; }));

/** Run something when the browser has nothing better to do (Safari on iPhone has no requestIdleCallback). */
export const whenIdle = (f: () => void, wait = 250): (() => void) => {
  if ("requestIdleCallback" in window) { const id = window.requestIdleCallback(f, { timeout: 4000 }); return () => window.cancelIdleCallback(id); }
  const id = setTimeout(f, wait);
  return () => clearTimeout(id);
};

const ready = new Set<CityId>();
/**
 * Work out the plans of these cities one by one in quiet moments, because the next week needs all of them.
 * Waits while `busy` (a finger on the map). Returns a function that stops it.
 */
export function preparePlans(cities: readonly CityId[], busy: () => boolean): () => void {
  let stop = () => {};
  const next = () => {
    const c = cities.find((x) => !ready.has(x));
    if (!c) return;
    if (!busy()) { planFor(c); ready.add(c); }
    stop = whenIdle(next);
  };
  stop = whenIdle(next, 600);
  return () => stop();
}
