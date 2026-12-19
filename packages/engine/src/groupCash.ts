import type { Cents } from "./money";
import type { Entity, GameState } from "./types";
import { drawCredit } from "./finance";
import { fundDining } from "./restaurant";
import { fundProperty } from "./property";
import { fundHotels } from "./hotel";
import { fundAi } from "./ai";

/**
 * Money across the group. The top bar shows the cash of every company together, but each
 * company pays its own bills. These helpers move money where a purchase needs it:
 * from the subsidiaries (keeping 10% there) and the coffee company's credit line.
 */
type Sub = { id: string; fund: (s: GameState, amount: Cents) => string | null };

const subs = (s: GameState): Sub[] => [
  s.dining && { id: s.dining.companyId, fund: fundDining },
  s.property && { id: s.property.companyId, fund: fundProperty },
  s.hotelGroup && { id: s.hotelGroup.companyId, fund: fundHotels },
  s.ai && { id: s.ai.companyId, fund: fundAi },
].filter(Boolean) as Sub[];

const spare = (e: Entity | undefined) => (e && !e.bankrupt ? Math.max(0, Math.floor(e.ledger.cash * 0.9)) : 0);
const creditRoom = (e: Entity) => (e.creditLine ? Math.max(0, e.creditLine.limit - e.creditLine.drawn) : 0);

/** What `payerId` could spend right now if the rest of the group chipped in. */
export function groupSpendable(s: GameState, payerId: string): Cents {
  const main = s.entities[s.mainCompanyId]!;
  const others = subs(s).filter((x) => x.id !== payerId).reduce((a, x) => a + spare(s.entities[x.id]), 0);
  const fromMain = Math.max(0, main.ledger.cash) + others + creditRoom(main);
  if (payerId === s.mainCompanyId) return fromMain;
  return Math.max(0, s.entities[payerId]?.ledger.cash ?? 0) + fromMain;
}

/**
 * Makes sure `payerId` holds at least `amount` in cash, moving money in from the rest of the
 * group if needed. Returns an error (and moves nothing) when the group can't cover it.
 */
export function raiseCash(s: GameState, payerId: string, amount: Cents): string | null {
  const payer = s.entities[payerId];
  if (!payer) return "Company not found.";
  if (payer.ledger.cash >= amount) return null;
  if (groupSpendable(s, payerId) < amount) return `The group can't free up ${Math.round(amount / 100).toLocaleString("en-US")} USD right now.`;
  const main = s.entities[s.mainCompanyId]!;
  const mainNeed = payerId === s.mainCompanyId ? amount : amount - payer.ledger.cash;
  // Bring the coffee company up to what it needs: other subsidiaries first, then the credit line.
  let short = mainNeed - main.ledger.cash;
  for (const x of subs(s)) {
    if (short <= 0) break;
    if (x.id === payerId) continue;
    const take = Math.min(short, spare(s.entities[x.id]));
    if (take > 0 && !x.fund(s, -take)) short -= take;
  }
  if (short > 0 && creditRoom(main) > 0) {
    const before = main.ledger.cash;
    drawCredit(main, Math.min(short, creditRoom(main)));
    short -= main.ledger.cash - before;
  }
  if (payerId !== s.mainCompanyId) {
    const need = amount - payer.ledger.cash;
    const sub = subs(s).find((x) => x.id === payerId);
    if (need > 0 && sub) sub.fund(s, need);
  }
  return payer.ledger.cash >= amount ? null : "Not enough cash in the group.";
}
