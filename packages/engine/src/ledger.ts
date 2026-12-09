import type { Cents } from "./money";
import type { Account, Entity, Ledger } from "./types";
import { PNL_ACCOUNTS } from "./types";

export const ACCOUNTS: Account[] = [
  "cash", "inventory", "fixed_assets", "accum_depreciation", "deposits", "investments",
  "loans", "credit_line", "vat_payable", "equity_capital", "retained_earnings",
  ...PNL_ACCOUNTS,
];

export function emptyLedger(): Ledger {
  return Object.fromEntries(ACCOUNTS.map((a) => [a, 0])) as Ledger;
}

/** A balanced journal entry: debits positive, credits negative, must sum to 0. */
export type Posting = [Account, Cents];

export function post(entity: Entity, postings: Posting[], weekPnl?: Partial<Record<Account, Cents>>): void {
  let sum = 0;
  for (const [, amt] of postings) {
    if (!Number.isInteger(amt)) throw new Error(`Non-integer cents in posting: ${amt}`);
    sum += amt;
  }
  if (sum !== 0) throw new Error(`Unbalanced journal entry (${sum}): ${JSON.stringify(postings)}`);
  for (const [acc, amt] of postings) {
    if (amt === 0) continue;
    entity.ledger[acc] += amt;
    if (PNL_ACCOUNTS.includes(acc)) {
      entity.quarterPnl[acc] = (entity.quarterPnl[acc] ?? 0) + amt;
      if (weekPnl) weekPnl[acc] = (weekPnl[acc] ?? 0) + amt;
    }
  }
}

/** Convenience: pay an expense in cash. */
export const expense = (entity: Entity, account: Account, amount: Cents, weekPnl?: Partial<Record<Account, Cents>>) =>
  post(entity, [[account, amount], ["cash", -amount]], weekPnl);

/** Profit of a P&L map (income is credit → negative balances). */
export const profitOf = (pnl: Partial<Record<Account, Cents>>): Cents =>
  -PNL_ACCOUNTS.reduce((s, a) => s + (pnl[a] ?? 0), 0);

export const preTaxProfitOf = (pnl: Partial<Record<Account, Cents>>): Cents =>
  profitOf(pnl) + (pnl.corporate_tax ?? 0);

/** Close P&L accounts into retained earnings (year end). */
export function closeYear(entity: Entity): void {
  const postings: Posting[] = [];
  let total = 0;
  for (const a of PNL_ACCOUNTS) {
    const bal = entity.ledger[a];
    if (bal !== 0) {
      postings.push([a, -bal]);
      total += bal;
    }
  }
  if (postings.length === 0) return;
  postings.push(["retained_earnings", total]);
  post(entity, postings);
  // closing entries are not part of the quarter's operating P&L
  for (const a of PNL_ACCOUNTS) delete entity.quarterPnl[a];
}

export const cashOf = (e: Entity) => e.ledger.cash;

export interface BalanceSheet {
  assets: Cents;
  liabilities: Cents;
  equity: Cents;
}

export function balanceSheet(e: Entity): BalanceSheet {
  const l = e.ledger;
  const assets = l.cash + l.inventory + l.fixed_assets + l.accum_depreciation + l.deposits;
  const liabilities = -(l.loans + l.credit_line + l.vat_payable);
  const equity = assets - liabilities;
  return { assets, liabilities, equity };
}
