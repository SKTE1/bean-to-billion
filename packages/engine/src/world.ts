import { Rng } from "./rng";
import { clamp } from "./sisters";
import type { Say } from "./features";
import { USUAL_OIL, oilBurns, oilLean, oilPull } from "./energydata";
import type { GameState } from "./types";

/** What happens in the world, whoever you are: the price of oil. */

/**
 * Oil drifts, comes back, and jumps now and then. When it was cheap for long the countries that sell it agree to pump less, and when it
 * was dear for long everybody pumps at once. Everybody who burns it or sells it feels it.
 */
export function tickOil(s: GameState, say: Say): void {
  const o = (s.oil ??= { price: s.air?.fuel ?? 1, past: [] }), rng = Rng.fromSeed(s.seed, `fuel:${s.week}`), was = o.price;
  const { to, part } = oilPull(s), called = s.exchange?.dates.some((d) => d.id === "oil_meeting"), lean = oilLean(s), cheap = clamp(-lean / 0.25, 0, 1), dear = clamp(lean / 0.3, 0, 1), meet = o.price < USUAL_OIL && !called && oilBurns(s) === 1 ? 0.045 * cheap : 0, flood = o.price > USUAL_OIL * 1.1 ? 0.03 * dear : 0;
  let l = Math.log(o.price) + (Math.log(to) - Math.log(o.price)) * part + rng.normal(0, 0.044), why: "meet" | "flood" | undefined;
  if (o.held && o.held.until <= s.week) delete o.held;
  if (o.held) l += (Math.log(o.held.at) - l) * 0.2;
  else if (rng.chance(0.011 + meet)) { l += rng.range(0.25, 0.55); if (meet > 0.011) why = "meet"; } else if (rng.chance(0.009 * (1 - cheap) + flood)) { l -= rng.range(0.2, 0.38); if (flood > 0.009) why = "flood"; }
  o.price = Math.round(clamp(Math.exp(l), 0.45, 2.6) * 100) / 100; o.past = [...o.past, o.price].slice(-104);
  if (s.air) { s.air.fuel = o.price; s.air.fuelPast = o.past; }
  // The exchange tells about it in the same week, and the shares move with it.
  if (o.price > was * 1.22 || o.price < was * 0.85) o.jump = { week: s.week, x: Math.log(o.price / was), ...(why ? { why } : {}) };
  if (!s.air && !s.energy) return;
  const pct = Math.round(Math.abs(o.price / was - 1) * 100);
  if (o.price > was * 1.22) say(`🛢️ ${why ? `The oil countries pump less: oil is ${pct}% dearer.` : `Oil is suddenly ${pct}% dearer.`}${s.air && !s.energy ? (s.air.fixed ? " Your planes don't feel it: their price is fixed." : " Your planes feel it at once.") : ""}`, s.energy ? "good" : s.air?.fixed ? "neutral" : "bad");
  else if (o.price < was * 0.85) say(why ? `🛢️ Everybody pumps as much as they can: oil is ${pct}% cheaper.` : `🛢️ Oil is suddenly ${pct}% cheaper.`, s.energy ? "bad" : "good");
}

/** The countries that sell oil came together and decided something: the price moves at once. When oil was cheap for long they nearly always agree. */
export const oilAgreed = (s: GameState, rng: Rng): boolean => rng.chance(clamp(0.5 - oilLean(s) * 1.8, 0.12, 0.93));
export function moveOil(s: GameState, x: number): void {
  const o = s.oil;
  if (!o || o.held) return;
  o.price = Math.round(clamp(o.price * Math.exp(x), 0.45, 2.6) * 100) / 100; o.past = [...o.past.slice(0, -1), o.price];
  if (s.air) { s.air.fuel = o.price; s.air.fuelPast = o.past; }
}
