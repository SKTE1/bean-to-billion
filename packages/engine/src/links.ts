import { oilLately } from "./energydata";
import type { Cents } from "./money";
import { baseRate, NEUTRAL_RATE, RATE_AREA, countryOf } from "./economy";
import type { CityId, GameState } from "./types";

/**
 * How one price in the world reaches every company. Oil is burnt in planes, but it also drives trucks, warms halls, and is in plastic and
 * paint. Every company takes its part from here, and writes down what it felt, so you can see it.
 */

export type Force = "oil";
export type Feels = "coffee" | "dining" | "hotels" | "property" | "stores" | "sports" | "ai" | "air" | "airports" | "mega" | "industry" | "energy";
/** What it did to every company this week, in money: above zero is good for you. */
export interface Felt { week: number; oil: Partial<Record<Feels, Cents>> }
type Has = Pick<GameState, "oil">;

/** What light, heat and cooling cost next to usual: a good quarter of all power comes from oil and gas. */
export const powerX = (s: Has): number => 0.72 + 0.28 * oilLately(s);
/** The same in a city. Your own power plant there never lets it get dearer than usual. */
export const powerIn = (s: GameState, city: CityId): number => { const x = powerX(s); return x > 1 && s.energy?.plants.some((p) => p.city === city && p.ready <= s.week && p.shut === undefined) ? 1 : x; };
/** What goods cost to move and to make, when this part of the price is oil. */
export const oilyX = (s: Has, part: number): number => 1 + part * (oilLately(s) - 1);
/** Other airlines burn it too. When it is dear all tickets go up a little, and when it is cheap they go down. */
export const faresX = (s: Has): number => 1 + 0.06 * Math.max(-0.5, Math.min(1.2, oilLately(s) - 1));
/** Fewer people fly when it is dear, and some of them take the train. */
export const flyersX = (s: Has): number => 1 - 0.05 * Math.max(-0.6, Math.min(1.2, oilLately(s) - 1));
export const trainX = (s: Has): number => 1 + 0.07 * Math.max(-0.6, Math.min(1.2, oilLately(s) - 1));
/** The part of the goods in the stores, of coffee beans, and of what factories need, that is oil: trucks, ships, plastic. */
export const HAULED = { stores: 0.03, beans: 0.05 } as const;

// ───────────────────────── The economy and interest ─────────────────────────

/** The whole world: about -1 in a deep recession, 0.45 in good years. */
export const worldGap = (s: Pick<GameState, "economy">): number => s.economy?.world ?? 0;
/** How much more or less is sold for every step the world economy goes up or down. */
export const ecoX = (s: Pick<GameState, "economy">, part: number): number => 1 + part * worldGap(s);
/** What a building or a hotel fetches: buyers borrow, so they pay more when loans are cheap. */
export const loanX = (s: Pick<GameState, "economy">, city: CityId): number => Math.max(0.88, Math.min(1.12, 1 - 5 * (baseRate(s, city) - NEUTRAL_RATE[RATE_AREA[countryOf(city)] ?? "EUR"])));

/** Write down what a company felt. */
export function feel(s: GameState, force: Force, who: Feels, amount: Cents): void {
  if (!s.felt || s.felt.week !== s.week) s.felt = { week: s.week, oil: {} };
  if (amount) s.felt[force][who] = Math.round((s.felt[force][who] ?? 0) + amount);
}
/** A bill that follows the price of power: what it is now. */
export function powerBill(s: GameState, who: Feels, city: CityId, usual: Cents, part = 1): Cents {
  const more = Math.round(usual * part * (powerIn(s, city) - 1));
  feel(s, "oil", who, -more);
  return usual + more;
}
