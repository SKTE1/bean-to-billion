/** Parts of the game that appear one after the other; see unlock.ts. Free of imports, so that every file can ask. */
import type { GameState } from "./types";

export type PartId = "law" | "roastery" | "exchange" | "dining" | "hub" | "property" | "stores" | "funds" | "hotels" | "sports" | "ai" | "air" | "energy" | "industry" | "mega";
/** Week in which each part appeared. */
export type OpenParts = Partial<Record<PartId, number>>;
/** Does this part of the game show? A game from before this shows everything. */
export const partOpen = (s: Pick<GameState, "parts">, id: PartId): boolean => !s.parts || id in s.parts;
