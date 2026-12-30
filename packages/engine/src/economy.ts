import { oilDrag } from "./energydata";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { airGuests } from "./airdata";
import { megaGuests } from "./megadata";
import type { CityId, EconomyPhase, EconomyState, GameState, NewsItem, RateArea, SegmentId } from "./types";

/** Which central bank sets the rate in each country. */
export const RATE_AREA: Record<string, RateArea> = {
  Portugal: "EUR", Spain: "EUR", Belgium: "EUR", France: "EUR", "United Kingdom": "GBP",
  UAE: "AED", Japan: "JPY", Australia: "AUD", "United States": "USD",
};

export const CENTRAL_BANK: Record<RateArea, string> = {
  EUR: "European Central Bank", GBP: "Bank of England", AED: "UAE Central Bank",
  JPY: "Bank of Japan", AUD: "Reserve Bank of Australia", USD: "Federal Reserve",
};

/** Neutral policy rate per area (roughly today's levels). */
export const NEUTRAL_RATE: Record<RateArea, number> = { EUR: 0.032, GBP: 0.04, AED: 0.045, JPY: 0.01, AUD: 0.04, USD: 0.042 };

/** How strongly each country follows the world cycle. */
export const WORLD_BETA: Record<string, number> = {
  Portugal: 0.9, Spain: 1, Belgium: 0.8, France: 0.85, "United Kingdom": 1, UAE: 0.7, Japan: 0.6, Australia: 0.75, "United States": 1.05,
};

const PHASE_TARGET: Record<EconomyPhase, number> = { expansion: 0.45, slowdown: 0.0, recession: -0.85, recovery: 0.2 };

export const PHASE_LABEL: Record<EconomyPhase, string> = {
  expansion: "Expansion", slowdown: "Slowdown", recession: "Recession", recovery: "Recovery",
};

/** How much each customer group feels the economy. Tourists and offices most, students least. */
const SEGMENT_CYCLICALITY: Record<SegmentId, number> = { tourists: 1.6, office: 1, snobs: 1.2, families: 0.8, students: 0.5 };

export function newEconomy(seed: number): EconomyState {
  const rng = Rng.fromSeed(seed, "economy:init");
  const countries: EconomyState["countries"] = {};
  for (const country of Object.keys(RATE_AREA)) {
    const local = rng.range(-0.1, 0.1);
    countries[country] = { local, gap: 0.3 * (WORLD_BETA[country] ?? 1) + local };
  }
  return {
    phase: "expansion",
    phaseWeeks: rng.int(0, 40),
    world: 0.3,
    countries,
    rates: { ...NEUTRAL_RATE },
    history: [],
  };
}

/** The rate a central bank would like for this state of the economy. */
export const rateTarget = (area: RateArea, gap: number) => Math.max(0, NEUTRAL_RATE[area] + 0.022 * gap);
/** What a meeting does to the rate: nothing, or a step of 0.25% (0.5% in a deep recession). */
export function rateMove(area: RateArea, rate: number, gap: number): number {
  const diff = rateTarget(area, gap) - rate;
  if (Math.abs(diff) < 0.0015) return 0;
  return Math.sign(diff) * (Math.abs(diff) > 0.006 && gap < -0.5 ? 0.005 : 0.0025);
}

export const countryOf = (city: CityId) => CITIES[city].country;

/** Output gap of a city's country (0 when the economy is not simulated). */
export function gapOf(state: Pick<GameState, "economy">, city: CityId): number {
  return state.economy?.countries[countryOf(city)]?.gap ?? 0;
}

/** Café demand multiplier for a customer group: ±~7% per unit of output gap. */
export function economyDemand(state: Pick<GameState, "economy" | "air" | "mega">, city: CityId, s: SegmentId): number {
  return plainDemand(state, city, s) * (s === "tourists" ? airGuests(state, city) * (1 + (megaGuests(state, city) - 1) * 2) : 1 + (megaGuests(state, city) - 1) * 0.5);
}
/** Without the visitors your own planes bring: for the planes themselves. */
export function plainDemand(state: Pick<GameState, "economy">, city: CityId, s: SegmentId): number {
  return 1 + 0.07 * gapOf(state, city) * SEGMENT_CYCLICALITY[s];
}

/** The rate of the central bank in the country of a city. */
export function baseRate(state: Pick<GameState, "economy">, city: CityId): number {
  return rateIn(state, RATE_AREA[countryOf(city)] ?? "EUR");
}
export const rateIn = (state: Pick<GameState, "economy">, area: RateArea): number => state.economy?.rates[area] ?? NEUTRAL_RATE[area];

export function economyMood(gap: number): { label: string; tone: "good" | "bad" | "neutral" } {
  if (gap > 0.35) return { label: "Booming", tone: "good" };
  if (gap > 0.08) return { label: "Growing", tone: "good" };
  if (gap > -0.2) return { label: "Flat", tone: "neutral" };
  if (gap > -0.5) return { label: "Shrinking", tone: "bad" };
  return { label: "Recession", tone: "bad" };
}

/**
 * One week of the world economy: the phase can turn, the world and each
 * country drift toward the phase target, and central banks move rates in
 * 0.25% steps at meetings every six weeks.
 */
export function tickEconomy(state: GameState, rng: Rng): void {
  const e = state.economy;
  if (!e) return;
  const say = (text: string, tone: NewsItem["tone"]) => state.news.push({ week: state.week, scope: "world", tone, text });
  e.phaseWeeks += 1;
  const w = e.phaseWeeks;
  let next: EconomyPhase | null = null;
  switch (e.phase) {
    case "expansion": if (w > 60 && rng.chance(1 / 80)) next = "slowdown"; break;
    case "slowdown": if (w > 13) { if (rng.chance(1 / 35)) next = "recession"; else if (rng.chance(1 / 45)) next = "expansion"; } break;
    case "recession": if (w > 20 && rng.chance(1 / 18)) next = "recovery"; break;
    case "recovery": if (w > 20 && rng.chance(1 / 30)) next = "expansion"; break;
  }
  if (next) {
    e.phase = next;
    e.phaseWeeks = 0;
    const text: Record<EconomyPhase, [string, NewsItem["tone"]]> = {
      expansion: ["📈 The world economy is growing strongly again. Consumers and tourists are spending.", "good"],
      slowdown: ["🌥️ Economists warn of a slowdown: orders are falling and companies hire less.", "neutral"],
      recession: ["📉 Recession: the world economy is shrinking. Expect fewer tourists and office workers to spend less.", "bad"],
      recovery: ["🌱 The recession is over: the economy is slowly recovering.", "good"],
    };
    say(...text[next]);
  }
  // Dear oil leaves less for everything else. In an oil shock the crisis does that already.
  e.world = clamp(e.world + (PHASE_TARGET[e.phase] + (state.oil?.held ? 0 : oilDrag(state)) - e.world) * 0.04 + rng.normal(0, 0.02), -1.2, 1.2);
  for (const [country, c] of Object.entries(e.countries)) {
    c.local = clamp(c.local * 0.97 + rng.normal(0, 0.02), -0.4, 0.4);
    c.gap = Math.round(clamp(e.world * (WORLD_BETA[country] ?? 1) + c.local, -1.3, 1.3) * 1000) / 1000;
  }
  e.history = [...e.history, { week: state.week, world: Math.round(e.world * 1000) / 1000 }].slice(-104);

  // Central banks meet every six weeks.
  if (state.week % 6 === 5) {
    const mine = new Set(state.cities.map((c) => RATE_AREA[countryOf(c)]));
    for (const area of Object.keys(e.rates) as RateArea[]) {
      const countries = Object.entries(RATE_AREA).filter(([, a]) => a === area).map(([c]) => c);
      const gap = countries.reduce((a, c) => a + (e.countries[c]?.gap ?? 0), 0) / Math.max(1, countries.length);
      const old = e.rates[area], move = rateMove(area, old, gap);
      if (move === 0) continue;
      e.rates[area] = Math.round(Math.max(0, old + move) * 10000) / 10000;
      if (e.rates[area] === old || !mine.has(area)) continue;
      const up = e.rates[area] > old;
      say(`🏦 The ${CENTRAL_BANK[area]} ${up ? "raises" : "cuts"} its rate to ${(e.rates[area] * 100).toFixed(2)}%. ${up ? "New loans get more expensive." : "Borrowing gets cheaper."}`, up ? "bad" : "good");
    }
  }
}

function clamp(x: number, lo: number, hi: number) { return Math.min(hi, Math.max(lo, x)); }
