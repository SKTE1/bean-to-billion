import { hiringPlan, maxSeats, newGame, openingCost, resolveWeek, type CityId, type Decision, type GameState, type Listing, type WeekReport } from "../src";

export const fit = (l: Listing) => ({ machine: 2 as const, decor: 1 as const, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" as const });

/** Opens the cheapest listing in week 0, then plays on autopilot. */
export function cheapestOpen(s: GameState): Decision[] {
  if (Object.keys(s.shops).length > 0) return [];
  const l = [...s.listings].sort((a, b) => openingCost(a, fit(a)).grandTotal - openingCost(b, fit(b)).grandTotal)[0]!;
  return [{ type: "openShop", listingId: l.id, name: "Test Café", fitout: fit(l) }];
}

export function play(weeks: number, city: CityId = "lisbon", seed = 7, strategy = cheapestOpen) {
  let state = newGame({ seed, startCity: city, playerName: "T", companyName: "Test Co" });
  const reports: WeekReport[] = [];
  const states: GameState[] = [state];
  for (let i = 0; i < weeks && !state.gameOver; i++) {
    const r = resolveWeek(state, [...strategy(state), ...founderHires(state)]);
    state = r.state;
    reports.push(r.report);
    states.push(state);
  }
  return { state, reports, states };
}

/** Nobody rich looks at you: for tests about something else that run for a long time. */
export const noRivals = (s: GameState): GameState => { s.moguls = { list: [], next: 1e9, arrive: 1e9, turn: 0, met: [], beaten: [], loyal: {}, recent: [] }; return s; };

/** The founder keeps their cafés staffed (hiring is the player's job until a manager or CHRO does it). */
export const founderHires = (s: GameState): Decision[] =>
  Object.values(s.shops).filter((x) => x.status !== "closed" && !x.manager).flatMap((x) => hiringPlan(s, x));
