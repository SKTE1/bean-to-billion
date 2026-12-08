import { cents } from "./money";
import { seedState } from "./rng";
import { SCHEMA_VERSION, type Decision, type GameState, type NewGameOptions, type WeekReport } from "./types";

export const STARTING_CASH = cents(60_000);

export function newGame(opts: NewGameOptions): GameState {
  const holdingId = "holding";
  return {
    schemaVersion: SCHEMA_VERSION,
    seed: opts.seed,
    week: 0,
    startCity: opts.startCity,
    playerName: opts.playerName,
    companyName: opts.companyName,
    holdingId,
    entities: {
      [holdingId]: {
        id: holdingId,
        name: opts.companyName,
        kind: "holding",
        sector: "holding",
        hqCity: opts.startCity,
        cash: STARTING_CASH,
        shareholders: { player: 1_000_000 },
        sharesOutstanding: 1_000_000,
      },
    },
    rng: { main: seedState(opts.seed, "main") },
  };
}

/** Pure: never mutates the input state. */
export function resolveWeek(state: GameState, _decisions: Decision[]): { state: GameState; report: WeekReport } {
  const next: GameState = structuredClone(state);
  const holding = next.entities[next.holdingId]!;
  const cashStart = holding.cash;
  next.week += 1;
  return {
    state: next,
    report: { week: next.week, cashStart, cashEnd: holding.cash, lines: [], news: [] },
  };
}
