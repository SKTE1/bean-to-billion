import type { FeatureCtx, Say } from "./features";
import type { GameState } from "./types";

/** Interest rates over time per central bank, and what owning a bank does for you. */
export type BankDecision = { type: "bankPerk"; on: boolean };

export function applyBank(_s: GameState, _d: BankDecision, _say: Say): string | null { return null; }
export function runBanking(_s: GameState, _c: FeatureCtx): void {}
export function ensureBanking(_s: GameState): void {}
