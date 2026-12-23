import type { FeatureCtx, Say } from "./features";
import type { GameState, Listing, ShopId } from "./types";

/** Café looks: how a café looks outside and inside, and who feels at home there. */
export interface CafeLook { outside: string; inside: string }

export type LookDecision = { type: "restyle"; shopId: ShopId; look: Partial<CafeLook> };

/** The look a café gets when nobody chose one (managers, scouts, older saves). */
export function defaultLook(_s: GameState, _l: Pick<Listing, "id" | "city" | "districtId">): CafeLook { return { outside: "classic", inside: "classic" }; }

export function applyLook(_s: GameState, _d: LookDecision, _say: Say): string | null { return null; }
export function runLooks(_s: GameState, _c: FeatureCtx): void {}
export function ensureLooks(s: GameState): void { for (const x of Object.values(s.shops)) x.look ??= defaultLook(s, x); }
