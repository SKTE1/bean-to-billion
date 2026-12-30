import { netWorth } from "./boards";
import { emptyQuarters } from "./lots";
import { hasManyPlaces } from "./market";
import { smallOpen } from "./small";
import type { Cents } from "./money";
import type { GameState } from "./types";

/**
 * Features that turn up later in the game are told about once, in a popup: what it is, and how it works in three points.
 * Parts of the game (hotels, an airline) do the same through unlock.ts. Whoever adds a feature that shows later adds it here.
 */
export type TipId = "fill" | "small" | "playon";
export type TipDecision = { type: "tipSeen"; id: TipId };
export type TipsSeen = Partial<Record<TipId, number>>;

/** From this worth on you can let the weeks run: smaller companies still change every week, and then you would miss it. */
export const PLAY_ON_WORTH: Cents = 100_000_000_000_00;
/** Once you had it, it stays, also when the group gets poorer. */
export const playOnOpen = (s: GameState): boolean => s.tips?.playon !== undefined || netWorth(s) >= PLAY_ON_WORTH;

interface TipDef { now: (s: GameState) => boolean; /** You use it already: nothing to explain. */ used?: (s: GameState) => boolean }
const DEFS: Record<TipId, TipDef> = {
  fill: { now: (s) => !!s.growthOfficer && hasManyPlaces(s) && emptyQuarters(s).length > 0, used: (s) => !!s.growthOfficer?.fill },
  small: { now: smallOpen, used: (s) => !!s.small?.limit },
  playon: { now: playOnOpen },
};
export const TIP_IDS = Object.keys(DEFS) as TipId[];

/** What to tell now, or null. One a week at most, so that you can try it first. */
export function tipNow(s: GameState): TipId | null {
  if (s.gameOver || Object.values(s.tips ?? {}).includes(s.week)) return null;
  return TIP_IDS.find((id) => s.tips?.[id] === undefined && !DEFS[id].used?.(s) && DEFS[id].now(s)) ?? null;
}
export function applyTip(s: GameState, d: TipDecision): string | null {
  if (!TIP_IDS.includes(d.id)) return "There is nothing to tell about that.";
  (s.tips ??= {})[d.id] = s.week;
  return null;
}
