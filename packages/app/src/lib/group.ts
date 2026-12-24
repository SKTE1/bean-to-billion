import { groupMoney, type Cents, type Decision, type GameState } from "@b2b/engine";
import { usd0 } from "./format";

/** A purchase uses all cash of the group by itself (`groupMoney`). When that is not enough, the credit line may cover `short`. */
export function coverShortfall(game: GameState, short: Cents): { decisions: Decision[]; label: string } | null {
  const cl = game.entities[game.mainCompanyId]!.creditLine, need = Math.ceil(short / 100_00) * 100_00; // round up to $100
  if (short <= 0 || !cl || cl.limit - cl.drawn < need || groupMoney(game) < 0) return null;
  return { decisions: [{ type: "drawCredit", amount: need }], label: `${usd0(need)} from the credit line` };
}
