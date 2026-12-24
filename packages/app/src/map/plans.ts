import type { CityId } from "@b2b/engine";
import { hasPlan, keepPlan, planFor, type CityPlan } from "@b2b/plan";

/** The 3D part is a big file: it comes after the first screen, and everybody shares the same copy. */
let part: Promise<typeof import("@b2b/city")> | null = null;
export const loadCityPart = () => (part ??= import("@b2b/city").catch((e: unknown) => { part = null; throw e; }));

/** Run something when the browser has nothing better to do (Safari on iPhone has no requestIdleCallback). */
export const whenIdle = (f: () => void, wait = 250): (() => void) => {
  if ("requestIdleCallback" in window) { const id = window.requestIdleCallback(f, { timeout: 4000 }); return () => window.cancelIdleCallback(id); }
  const id = setTimeout(f, wait);
  return () => clearTimeout(id);
};

/** Makes one plan in a worker. Resolves when it is ready to use, also when there is no worker (then nothing is made). */
let worker: Worker | null | undefined;
const make = (city: CityId) => new Promise<void>((done) => {
  try { worker ??= worker === null ? null : new Worker(new URL("./planWorker.ts", import.meta.url), { type: "module" }); } catch { worker = null; }
  if (!worker) return done();
  worker.onmessage = (e: MessageEvent<CityPlan>) => { keepPlan(e.data); done(); };
  worker.onerror = () => { worker = null; done(); };
  worker.postMessage(city);
});

/**
 * Get the plans of these cities ready one by one, because the next week needs all of them. A worker makes them (about
 * 100 ms each); only without one this happens here, in quiet moments and not while `busy` (a finger on the map).
 * Returns a function that stops it.
 */
export function preparePlans(cities: readonly CityId[], busy: () => boolean): () => void {
  let stop = () => {}, over = false;
  const next = () => {
    const c = cities.find((x) => !hasPlan(x));
    if (over) return;
    if (!c) { worker?.terminate(); worker = undefined; return; }
    if (busy()) { stop = whenIdle(next); return; }
    void make(c).then(() => { if (over) return; if (!worker) planFor(c); stop = whenIdle(next); });
  };
  stop = whenIdle(next, 600);
  return () => { over = true; stop(); };
}

/** On the title screen: fetch the 3D part and make the plans of the saved game, so that "Continue" is quick. */
export function warmUp(saved: () => Promise<readonly CityId[]>): () => void {
  let off = () => {};
  const stop = whenIdle(() => {
    void loadCityPart().catch(() => {});
    void saved().then((cities) => { off = preparePlans(cities, () => false); }, () => {});
  }, 900);
  return () => { stop(); off(); };
}
