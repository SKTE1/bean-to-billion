import { groupMoney, loanOffer, proposalBudget, type Cents, type Decision, type GameState, type Proposal } from "@b2b/engine";
import { usd0 } from "./format";

/** A purchase uses all cash of the group by itself (`groupMoney`). When that is not enough, the credit line may cover `short`. */
export function coverShortfall(game: GameState, short: Cents): { decisions: Decision[]; label: string } | null {
  const cl = game.entities[game.mainCompanyId]!.creditLine, need = Math.ceil(short / 100_00) * 100_00; // round up to $100
  if (short <= 0 || !cl || cl.limit - cl.drawn < need || groupMoney(game) < 0) return null;
  return { decisions: [{ type: "drawCredit", amount: need }], label: `${usd0(need)} from the credit line` };
}

/** Can the group pay for a plan now (`short` = 0), and if not, would a loan of this week's bank offers be enough? */
export function planMoney(game: GameState, p: Proposal): { budget: Cents; short: Cents; loan: boolean } {
  const budget = proposalBudget(game, p), short = Math.max(0, p.upfront - budget);
  return { budget, short, loan: short > 0 && loanOffer(game, 5) >= short };
}
