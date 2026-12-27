import type { Cents } from "./money";
import type { GameState } from "./types";

/** What a rival can bid on, and then own. */
export interface Thing { what: "club" | "hotel" | "chain"; id: string }

/** The rival who bids on this right now. While that goes on it is not for sale at the normal price: the bidding decides. */
export const contestedBy = (s: GameState, id: string) => s.moguls?.list.find((m) => m.battle?.thing?.id === id);
/** Why you can't just buy this now, or null. `hammer`: the price at which the bidding ended, for the one who won it. */
export const contestBlocked = (s: GameState, x: { id: string; hammer?: Cents }): string | null => {
  const m = x.hammer === undefined ? contestedBy(s, x.id) : undefined;
  return m ? `${m.name} bids on this too. Answer them on the page of your rivals.` : null;
};
/** You bought something from a rival: that is one for you. */
export function takenBack(s: GameState, rivalId: string | undefined, id: string, name: string): void {
  const m = s.moguls?.list.find((x) => x.id === rivalId);
  if (!m) return;
  m.owns = m.owns.filter((x) => x.id !== id);
  m.you += 1;
  m.last = [{ week: s.week, text: `You took ${name} from them`, who: "you" as const }, ...m.last].slice(0, 12);
}
