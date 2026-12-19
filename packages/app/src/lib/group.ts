import type { Decision, GameState } from "@b2b/engine";
import { usd0 } from "./format";

/**
 * The top bar shows the whole group's cash, but leases and fit-outs are paid by the coffee company.
 * Finds the cheapest way to cover `short` from money elsewhere: first the undrawn credit line,
 * then cash in the restaurant, hotel, property or AI companies (keeping a 10% cushion there).
 */
export function coverShortfall(game: GameState, short: number): { decisions: Decision[]; label: string } | null {
  if (short <= 0) return null;
  const need = Math.ceil(short / 100_00) * 100_00; // round up to $100
  const co = game.entities[game.mainCompanyId]!;
  const sources: { name: string; cash: number; take: (a: number) => Decision }[] = [];
  const sub = (id: string | undefined, name: string, take: (a: number) => Decision) => {
    const e = id ? game.entities[id] : undefined;
    if (e && e.ledger.cash > 0) sources.push({ name, cash: Math.floor(e.ledger.cash * 0.9), take });
  };
  sub(game.dining?.companyId, "restaurants", (a) => ({ type: "fundDining", amount: -a }));
  sub(game.hotelGroup?.companyId, "hotels", (a) => ({ type: "fundHotels", amount: -a }));
  sub(game.property?.companyId, "property", (a) => ({ type: "fundProperty", amount: -a }));
  sub(game.ai?.companyId, "AI lab", (a) => ({ type: "fundAi", amount: -a }));
  sources.sort((a, b) => b.cash - a.cash);
  const decisions: Decision[] = [];
  const parts: string[] = [];
  let left = need;
  for (const s of sources) {
    if (left <= 0) break;
    const a = Math.min(left, s.cash);
    if (a <= 0) continue;
    decisions.push(s.take(a));
    parts.push(`${usd0(a)} from ${s.name}`);
    left -= a;
  }
  const cl = co.creditLine;
  if (left > 0 && cl && cl.limit - cl.drawn > 0) {
    const a = Math.min(left, cl.limit - cl.drawn);
    decisions.push({ type: "drawCredit", amount: a });
    parts.push(`${usd0(a)} from the credit line`);
    left -= a;
  }
  if (left > 0) return null;
  return { decisions, label: `moves ${parts.join(" + ")} first` };
}
