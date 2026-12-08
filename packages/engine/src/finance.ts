import { mulRate, type Cents } from "./money";
import { CITIES } from "./data/cities";
import { post, preTaxProfitOf, expense } from "./ledger";
import type { Account, Department, Entity, GameState, Loan } from "./types";

/** Annual policy base rate per country (approximate). Spread is added by credit risk. */
export const BASE_RATE: Record<string, number> = {
  Portugal: 0.032, Spain: 0.032, Belgium: 0.032, France: 0.032, "United Kingdom": 0.04,
  UAE: 0.045, Japan: 0.01, Australia: 0.04, "United States": 0.042,
};

/** Small-business starter loan: up to this amount, spread over base. */
export const STARTER_LOAN_MAX: Cents = 4_000_000; // $40k
export const STARTER_SPREAD = 0.045;
export const OVERDRAFT_RATE = 0.18;
export const INSOLVENCY_WEEKS = 8;
export const OVERDRAFT_LIMIT: Cents = -1_500_000; // -$15k

export function annuityWeeklyPayment(principal: Cents, annualRate: number, weeks: number): Cents {
  const r = annualRate / 52;
  if (r === 0) return Math.ceil(principal / weeks);
  return Math.ceil((principal * r) / (1 - Math.pow(1 + r, -weeks)));
}

export function loanRate(state: GameState, entity: Entity): number {
  const country = CITIES[entity.hqCity].country;
  return (BASE_RATE[country] ?? 0.035) + STARTER_SPREAD - (hasDept(state, "finance") ? 0.005 : 0);
}

export const hasDept = (state: GameState, d: Department) => !!state.office?.floors.some((f) => f.dept === d);

// ───────────────────────── Credit line (kaskrediet) ─────────────────────────

export const CREDIT_LINE_MAX: Cents = 1_500_000; // $15k for starters
export const CREDIT_LINE_SPREAD = 0.065;
export const CREDIT_COMMITMENT_FEE = 0.005;

export function creditLineMax(state: GameState): Cents {
  return CREDIT_LINE_MAX + (hasDept(state, "finance") ? 1_000_000 : 0);
}

export function openCreditLine(state: GameState, entity: Entity, limit: Cents): string | null {
  const max = creditLineMax(state);
  if (limit <= 0 || limit > max) return `The bank offers a credit line up to $${(max / 100).toLocaleString("en-US")}.`;
  if (entity.creditLine && entity.creditLine.drawn > limit) return "Repay the drawn amount below the new limit first.";
  expense(entity, "fees", Math.round(limit * 0.01)); // 1% arrangement fee
  entity.creditLine = {
    limit,
    drawn: entity.creditLine?.drawn ?? 0,
    annualRate: (BASE_RATE[CITIES[entity.hqCity].country] ?? 0.035) + CREDIT_LINE_SPREAD,
    commitmentFee: CREDIT_COMMITMENT_FEE,
  };
  return null;
}

export function drawCredit(entity: Entity, amount: Cents): string | null {
  const cl = entity.creditLine;
  if (!cl) return "Open a credit line first.";
  const take = Math.min(amount, cl.limit - cl.drawn);
  if (take <= 0) return "Your credit line is fully used.";
  post(entity, [["cash", take], ["credit_line", -take]]);
  cl.drawn += take;
  return null;
}

export function repayCredit(entity: Entity, amount: Cents): string | null {
  const cl = entity.creditLine;
  if (!cl || cl.drawn <= 0) return "Nothing to repay on the credit line.";
  const pay = Math.min(amount, cl.drawn, Math.max(0, entity.ledger.cash));
  if (pay <= 0) return "Not enough cash.";
  post(entity, [["credit_line", pay], ["cash", -pay]]);
  cl.drawn -= pay;
  return null;
}

/** Auto-draw to cover negative cash, then weekly interest on drawn + commitment fee on undrawn. */
export function serviceCreditLine(entity: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  const cl = entity.creditLine;
  if (!cl) return;
  if (entity.ledger.cash < 0) {
    const take = Math.min(-entity.ledger.cash, cl.limit - cl.drawn);
    if (take > 0) { post(entity, [["cash", take], ["credit_line", -take]]); cl.drawn += take; }
  }
  const interest = mulRate(cl.drawn, cl.annualRate / 52) + mulRate(cl.limit - cl.drawn, cl.commitmentFee / 52);
  if (interest > 0) expense(entity, "interest", interest, weekPnl);
}

export function takeLoan(state: GameState, entity: Entity, amount: Cents, years: number): Loan | string {
  const existing = entity.loans.reduce((s, l) => s + l.balance, 0);
  if (amount <= 0) return "Loan amount must be positive.";
  if (existing + amount > STARTER_LOAN_MAX) return `The bank caps small-business credit at $${STARTER_LOAN_MAX / 100} for now.`;
  if (years < 1 || years > 7) return "Loan term must be 1–7 years.";
  const rate = loanRate(state, entity);
  const weeks = Math.round(years * 52);
  const loan: Loan = {
    id: `loan${state.nextId++}`,
    principal: amount,
    balance: amount,
    annualRate: rate,
    weeklyPayment: annuityWeeklyPayment(amount, rate, weeks),
    weeksLeft: weeks,
  };
  entity.loans.push(loan);
  post(entity, [["cash", amount], ["loans", -amount]]);
  return loan;
}

export function serviceLoans(entity: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  for (const loan of entity.loans) {
    if (loan.balance <= 0) continue;
    const interest = mulRate(loan.balance, loan.annualRate / 52);
    let principalPart = Math.min(loan.balance, loan.weeklyPayment - interest);
    if (loan.weeksLeft <= 1) principalPart = loan.balance;
    principalPart = Math.max(0, principalPart);
    post(entity, [["interest", interest], ["loans", principalPart], ["cash", -(interest + principalPart)]], weekPnl);
    loan.balance -= principalPart;
    loan.weeksLeft -= 1;
  }
  entity.loans = entity.loans.filter((l) => l.balance > 0);
}

export function repayLoan(entity: Entity, loanId: string, amount: Cents): string | null {
  const loan = entity.loans.find((l) => l.id === loanId);
  if (!loan) return "Loan not found.";
  const pay = Math.min(amount, loan.balance);
  if (pay > entity.ledger.cash) return "Not enough cash.";
  post(entity, [["loans", pay], ["cash", -pay]]);
  loan.balance -= pay;
  if (loan.balance > 0) loan.weeklyPayment = annuityWeeklyPayment(loan.balance, loan.annualRate, loan.weeksLeft);
  entity.loans = entity.loans.filter((l) => l.balance > 0);
  return null;
}

/** Interest on a negative cash balance (bank overdraft). */
export function chargeOverdraft(entity: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  if (entity.ledger.cash >= 0) return;
  const interest = mulRate(-entity.ledger.cash, OVERDRAFT_RATE / 52);
  if (interest > 0) expense(entity, "interest", interest, weekPnl);
}

/**
 * Quarter end: settle VAT with the tax office and pay corporate income tax
 * on the quarter's profit, using loss carry-forward.
 */
export function quarterEnd(entity: Entity, weekPnl: Partial<Record<Account, Cents>>): { vat: Cents; tax: Cents } {
  const vat = -entity.ledger.vat_payable;
  if (vat !== 0) post(entity, [["vat_payable", vat], ["cash", -vat]]);

  const profit = preTaxProfitOf(entity.quarterPnl);
  let tax = 0;
  if (profit <= 0) {
    entity.taxLossCarryforward += -profit;
  } else {
    const offset = Math.min(profit, entity.taxLossCarryforward);
    entity.taxLossCarryforward -= offset;
    tax = mulRate(profit - offset, CITIES[entity.hqCity].corporateTax);
    if (tax > 0) expense(entity, "corporate_tax", tax, weekPnl);
  }
  entity.quarterPnl = {};
  return { vat, tax };
}
