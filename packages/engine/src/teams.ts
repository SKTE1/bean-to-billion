import type { FeatureCtx, Say } from "./features";
import type { CityId, Department, GameState } from "./types";

/** Office teams: every department floor has a team whose size and pay you set. */
export type TeamDecision = { type: "setTeam"; city: CityId; dept: Department; size?: number; pay?: number };

/** How well a department works: 1 = the standard team of today. */
export function teamPower(_s: GameState, _dept: Department, _city?: CityId): number { return 1; }

export function applyTeam(_s: GameState, _d: TeamDecision, _say: Say): string | null { return null; }
export function runTeams(_s: GameState, _c: FeatureCtx): void {}
export function ensureTeams(_s: GameState): void {}
