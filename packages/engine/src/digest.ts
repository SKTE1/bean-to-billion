import type { GameState, WeekReport } from "./types";

/** The richer part of the week report: what moved, what is coming, and how your people did. */
export interface WeekDigest { week: number }

/** `prev` = before the week, `state` = after it (week already counted up). Pure. */
export function weekDigest(_prev: GameState, state: GameState, _report: Omit<WeekReport, "digest">): WeekDigest { return { week: state.week - 1 }; }
