import {
  CITIES, hiringPlan, loanOffer, maxSeats, openingCost, resolveWeek, rivalCount, type Decision, type Fitout, type GameState, type Listing,
} from "@b2b/engine";

export type Strategy = (s: GameState) => Decision[];

/** Score a listing by expected traffic per dollar of rent. */
export function scoreListing(s: GameState, l: Listing): number {
  const d = s.districts[l.districtId]!;
  return (d.footfall * (0.6 + 0.6 * l.visibility)) / (rivalCount(s, d.id) + 1) / (l.rentPerWeek / 100);
}

export const standardFitout = (l: Listing): Fitout => ({
  machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 24), beanTier: "specialty",
});

/** Sensible newcomer: open the best-value affordable listing in week 0, then leave it on autopilot. */
export const sensible: Strategy = (s) => {
  if (Object.keys(s.shops).length > 0) return [];
  const co = s.entities[s.mainCompanyId]!;
  const cash = co.ledger.cash;
  const offer = loanOffer(co, 10);
  const budget = (cash + offer) * 0.72;
  const options = s.listings
    .filter((l) => openingCost(l, standardFitout(l)).grandTotal < budget)
    .sort((a, b) => scoreListing(s, b) - scoreListing(s, a));
  const l = options[0];
  if (!l) return [];
  const out: Decision[] = [];
  const cost = openingCost(l, standardFitout(l)).grandTotal;
  // Borrow what's needed plus a cushion of working capital.
  const borrow = Math.min(offer, Math.max(0, Math.ceil((cost - cash * 0.7) / 100_000) * 100_000));
  if (borrow > 0 && co.loans.length === 0) out.push({ type: "takeLoan", amount: borrow, years: 10 });
  out.push({ type: "openShop", listingId: l.id, name: "Bean & Co.", fitout: standardFitout(l) });
  return out;
};

/** Reckless: most expensive prime-ish location, designer fit-out. */
export const flashy: Strategy = (s) => {
  if (Object.keys(s.shops).length > 0) return [];
  const cash = s.entities[s.mainCompanyId]!.ledger.cash;
  const fit = (l: Listing): Fitout => ({ machine: 3, decor: 3, seats: maxSeats(l.sizeM2), beanTier: "single_origin" });
  const offer = loanOffer(s.entities[s.mainCompanyId]!, 10);
  const l = s.listings.filter((x) => openingCost(x, fit(x)).grandTotal < cash + offer).sort((a, b) => b.rentPerWeek - a.rentPerWeek)[0];
  if (!l) return [];
  return [{ type: "takeLoan", amount: offer, years: 10 }, { type: "openShop", listingId: l.id, name: "Flashy", fitout: fit(l) }];
};

export const STRATEGIES: Record<string, Strategy> = { sensible, flashy };

export function run(seed: number, city: keyof typeof CITIES, strategy: Strategy, weeks: number) {
  let s = (globalThis as any).__newGame({ seed, startCity: city, playerName: "Sim", companyName: "Sim Co" }) as GameState;
  const reports = [];
  for (let i = 0; i < weeks && !s.gameOver; i++) {
    const hires = Object.values(s.shops).filter((x) => x.status !== "closed" && !x.manager).flatMap((x) => hiringPlan(s, x));
    const r = resolveWeek(s, [...strategy(s), ...hires]);
    s = r.state;
    reports.push(r.report);
  }
  return { state: s, reports };
}
