import { usdShort } from "./format";
import { groupMoney, loanOffer, type Cents, type GameState, type Proposal } from "@b2b/engine";

/** Can the group pay for a plan now (`short` = 0), and if not, would a loan of this week's bank offers be enough? */
export function planMoney(game: GameState, p: Proposal): { budget: Cents; short: Cents; loan: boolean } {
  const budget = Math.max(0, groupMoney(game)), short = Math.max(0, p.upfront - budget);
  return { budget, short, loan: short > 0 && loanOffer(game, 10) >= short };
}

/** "$1.2M to spend", or how far below zero you are. */
export const purse = (game: GameState, what = "to spend"): string => { const m = groupMoney(game); return m < 0 ? `${usdShort(-m)} below zero` : `${usdShort(m)} ${what}`; };
