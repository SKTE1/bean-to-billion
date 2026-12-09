import { cents, mulRate, type Cents } from "./money";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { forecastShop } from "./forecast";
import { maxSeats } from "./game";
import { expense } from "./ledger";
import type { Account, CityId, Entity, Fitout, GameState, GrowthTier, Listing, NewsItem, Proposal } from "./types";

export interface GrowthTierDef {
  label: string;
  /** Weekly salary as a multiple of 40 h of the local barista wage. */
  wageMult: number;
  /** Weeks between proposals. */
  every: number;
  /** Typical error of the profit estimate (share of a café's weekly profit scale). */
  error: number;
  scope: "hq" | "all";
  pitch: string;
}

export const GROWTH_TIERS: Record<GrowthTier, GrowthTierDef> = {
  junior: { label: "Junior scout", wageMult: 2.5, every: 4, error: 0.45, scope: "hq", pitch: "Cheap. One city, one idea a month — and rough guesses. Double-check the numbers." },
  senior: { label: "Senior expansion manager", wageMult: 5, every: 2, error: 0.2, scope: "all", pitch: "All your cities, a plan every two weeks, decent forecasts." },
  partner: { label: "Chief Growth Officer", wageMult: 9, every: 1, error: 0.07, scope: "all", pitch: "Weekly plans across every city, near-exact forecasts, first pick of prime spots." },
};

const NAMES = ["Camille Laurent", "Diego Ferreira", "Hannah Weiss", "Kofi Mensah", "Lucía Ortega", "Mika Tanaka", "Noah Brennan", "Sana Iqbal", "Theo Vasquez", "Zara Ahmed"];
const MAX_OPEN_PROPOSALS = 3;

export const growthHqCity = (s: GameState): CityId => s.office?.city ?? s.startCity;

export function growthWeeklyCost(state: GameState, tier: GrowthTier): Cents {
  const city = CITIES[growthHqCity(state)];
  return mulRate(cents(city.baristaWageHourly * 40 * GROWTH_TIERS[tier].wageMult), 1 + city.employerPayrollTax);
}

/** Hire (or change) the Growth Officer: a signing fee of two weeks' salary, paid now. */
export function hireGrowthOfficer(state: GameState, company: Entity, tier: GrowthTier): string | null {
  if (state.growthOfficer?.tier === tier) return "You already have that advisor.";
  const fee = growthWeeklyCost(state, tier) * 2;
  if (company.ledger.cash < fee) return "Not enough cash for the signing fee (two weeks' salary).";
  expense(company, "wages", fee);
  const rng = Rng.fromSeed(state.seed, `growth:${state.week}:${tier}`);
  state.growthOfficer = { id: `go${state.nextId++}`, name: rng.pick(NAMES), tier, hiredWeek: state.week, nextProposalWeek: state.week + 1 };
  state.proposals = [];
  return null;
}

export function payGrowthOfficer(state: GameState, company: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  if (!state.growthOfficer) return;
  expense(company, "wages", growthWeeklyCost(state, state.growthOfficer.tier), weekPnl);
}

/** The officer's standard fit-out for a site, following the chain's bean standard. */
export function proposalFitout(state: GameState, l: Listing, tier: GrowthTier): Fitout {
  const big = tier === "partner" && l.sizeM2 >= 70;
  return { machine: big ? 3 : 2, decor: big ? 2 : 1, seats: Math.min(maxSeats(l.sizeM2), big ? 34 : 24), beanTier: state.template.beanTier };
}

/** Officer-specific, stable misjudgement of a site (same advisor, same site → same error). */
function estimateBias(state: GameState, officerId: string, listingId: string, error: number): number {
  return Rng.fromSeed(state.seed, `bias:${officerId}:${listingId}`).normal(0, error);
}

/**
 * Scouts the listings in reach, estimates each with the real forecast plus
 * the advisor's own error, and proposes the best-looking one.
 */
export function tickGrowth(state: GameState, say: (t: string, tone: NewsItem["tone"]) => void): void {
  state.proposals = state.proposals.filter((p) => state.listings.some((l) => l.id === p.listingId));
  const go = state.growthOfficer;
  if (!go || state.week < go.nextProposalWeek || state.proposals.length >= MAX_OPEN_PROPOSALS) return;
  const def = GROWTH_TIERS[go.tier];
  go.nextProposalWeek = state.week + def.every;
  const cities = def.scope === "hq" ? [growthHqCity(state)] : state.cities;
  const taken = new Set(state.proposals.map((p) => p.listingId));
  const candidates = state.listings.filter((l) => cities.includes(l.city) && !taken.has(l.id) && l.weeksLeft >= 1);
  let best: Proposal | null = null;
  let bestScore = -Infinity;
  for (const l of candidates) {
    const fitout = proposalFitout(state, l, go.tier);
    const f = forecastShop(state, l, fitout, 52);
    const scale = Math.max(Math.abs(f.steadyProfit), cents(300 * (CITIES[l.city].cappuccinoPrice / 4)));
    const bias = estimateBias(state, go.id, l.id, def.error);
    const est = Math.round(f.steadyProfit + bias * scale);
    if (est <= 0) continue;
    const payback = Math.ceil(f.upfront / est) + 2;
    const score = est / f.upfront + (go.tier === "partner" && l.prime ? 0.02 : 0);
    if (score > bestScore) {
      bestScore = score;
      const d = state.districts[l.districtId];
      best = {
        id: `prop${state.nextId}`, week: state.week, listingId: l.id, city: l.city, fitout, upfront: f.upfront,
        estWeeklyProfit: est,
        estVisitsPerDay: Math.round(f.steadyVisitsPerDay * Math.max(0.3, 1 + bias * 0.5)),
        estPaybackWeeks: payback,
        confidence: go.tier === "partner" ? "high" : go.tier === "senior" ? "medium" : "low",
        note: `${l.address}, ${d?.name ?? ""} · ${l.sizeM2} m²${l.prime ? " · prime corner" : ""}`,
      };
    }
  }
  if (!best) return;
  state.nextId += 1;
  state.proposals.push(best);
  say(`🚀 ${go.name} proposes a new café: ${best.note}. Est. ${fmt(best.estWeeklyProfit)}/week once established.`, "neutral");
}

const fmt = (c: Cents) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
