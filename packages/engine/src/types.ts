import type { Cents } from "./money";
import type { RngState } from "./rng";

/** Binding contract between engine and UI. Extend, never silently repurpose. */
export const SCHEMA_VERSION = 1;

export type CityId =
  | "lisbon" | "madrid" | "brussels" | "paris" | "london"
  | "dubai" | "osaka" | "sydney" | "new_york" | "los_angeles";

export type EntityId = string;

/** Every business is its own legal entity with shareholders (holding owns stakes). */
export interface Entity {
  id: EntityId;
  name: string;
  kind: "holding" | "company";
  sector: "holding" | "coffee";
  hqCity: CityId;
  cash: Cents;
  /** shareholderId -> shares */
  shareholders: Record<string, number>;
  sharesOutstanding: number;
}

export interface GameState {
  schemaVersion: number;
  seed: number;
  week: number; // 0-based week index since start
  startCity: CityId;
  playerName: string;
  companyName: string;
  holdingId: EntityId;
  entities: Record<EntityId, Entity>;
  rng: Record<string, RngState>;
}

export interface NewGameOptions {
  seed: number;
  startCity: CityId;
  playerName: string;
  companyName: string;
}

export type Decision = { type: "noop" };

export interface WeekReport {
  week: number;
  cashStart: Cents;
  cashEnd: Cents;
  lines: { label: string; amount: Cents }[];
  news: string[];
}
