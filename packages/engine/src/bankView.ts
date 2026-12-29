import { covenantLimit, leverageRatio } from "./credit";
import { groupMoney } from "./groupCash";
import type { Cents } from "./money";
import type { CreditWeek, Entity, GameState } from "./types";

/**
 * Your whole group as the bank sees it: one borrower, with the results, the loans and the cash of all your companies together.
 * The company that borrows only runs the cafés and the head office. Judged alone, a group that earns billions looked like
 * a company that loses money: a poor rating, dear loans, and a broken agreement a year after every loan.
 */
export function bankView(s: GameState): Entity {
  const me = s.entities[s.mainCompanyId]!, others = Object.values(s.entities).filter((e) => e.kind === "company" && e.id !== me.id && !e.bankrupt);
  if (!others.length || !me.credit) return me;
  const weeks = new Map<number, CreditWeek>(me.credit.weekly.map((w) => [w.week, { ...w }]));
  for (const e of others) for (const w of e.credit?.weekly ?? []) {
    const x = weeks.get(w.week);
    if (x) { x.revenue += w.revenue; x.ebitda += w.ebitda; x.interest += w.interest; }
  }
  return { ...me, loans: [me, ...others].flatMap((e) => e.loans), ledger: { ...me.ledger, cash: groupMoney(s) }, credit: { ...me.credit, weekly: [...weeks.values()] } };
}

/** Profit of all your companies together, from so many weeks back up to (not with) another: -13 is the last quarter. */
export function groupProfit(s: GameState, from: number, to = 0): Cents {
  const now = s.entities[s.mainCompanyId]!.credit?.weekly.at(-1)?.week ?? s.week;
  return Object.values(s.entities).reduce((a, e) => a + (e.kind === "company" && !e.bankrupt ? (e.credit?.weekly ?? []).reduce((b, w) => b + (w.week > now + from && w.week <= now + to ? w.profit ?? 0 : 0), 0) : 0), 0);
}

/** You have a loan of the bank, and you are close to the most it lets you owe for what the group earns. */
export function covenantAtRisk(s: GameState): boolean {
  const me = s.entities[s.mainCompanyId]!;
  return me.loans.length > 0 && leverageRatio(bankView(s)) > covenantLimit(me) * 0.85;
}
