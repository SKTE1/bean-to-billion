import { mulRate, type Cents } from "./money";
import { CITIES } from "./data/cities";
import { post, preTaxProfitOf, expense } from "./ledger";
import { baseRate } from "./economy";
import { ownBankCut } from "./banking";
import { loanPayment, ratingOf, ratingTerms } from "./credit";
import type { Account, Entity, GameState, Loan } from "./types";


export const OVERDRAFT_RATE = 0.18;
/** Weeks of negative cash the bank tolerates before it pulls the plug. */
export const INSOLVENCY_WEEKS = 10;

/**
 * The bank offers three loan products. Borrowed money may be at most 50% of
 * total assets (debt ≤ equity). Short loans are small and pricier; long loans
 * are bigger and cheaper.
 */
export type LoanTerm = 1 | 5 | 10;
export const LOAN_TERMS: LoanTerm[] = [1, 5, 10];
export const LOAN_PRODUCTS: Record<LoanTerm, { label: string; spread: number; shareOfCapacity: number }> = {
  1: { label: "Short-term", spread: 0.055, shareOfCapacity: 0.3 },
  5: { label: "Business loan", spread: 0.045, shareOfCapacity: 0.6 },
  10: { label: "Long-term", spread: 0.038, shareOfCapacity: 1 },
};

export const totalDebt = (e: Entity): Cents => e.loans.reduce((s, l) => s + l.balance, 0) + (e.creditLine?.drawn ?? 0);

/** Equity = assets − liabilities, straight from the ledger. */
export function equityOf(e: Entity): Cents {
  const l = e.ledger;
  const assets = l.cash + l.inventory + l.fixed_assets + l.accum_depreciation + l.deposits;
  return assets + l.loans + l.credit_line + l.vat_payable;
}

/** Debt may be at most equity × a multiple that grows with the credit rating (B = 1×, i.e. half of assets). */
export function borrowingCapacity(e: Entity): Cents {
  if (e.credit?.covenant.status === "breach") return 0;
  return Math.max(0, Math.round(equityOf(e) * ratingTerms(e).capacity) - totalDebt(e));
}

export function loanOffer(e: Entity, years: LoanTerm): Cents {
  return Math.floor((borrowingCapacity(e) * LOAN_PRODUCTS[years].shareOfCapacity) / 100_000) * 100_000;
}

export function annuityWeeklyPayment(principal: Cents, annualRate: number, weeks: number): Cents {
  const r = annualRate / 52;
  if (r === 0) return Math.ceil(principal / weeks);
  return Math.ceil((principal * r) / (1 - Math.pow(1 + r, -weeks)));
}

export function loanRate(state: GameState, entity: Entity, years: LoanTerm = 5): number {
  return Math.max(0.01, baseRate(state, entity.hqCity) + LOAN_PRODUCTS[years].spread + ratingTerms(entity).spread - 0.005 * teamPower(state, "finance") - ownBankCut(state));
}

import { hasDept } from "./office";
import { teamPower } from "./teams";
export { hasDept };

// ───────────────────────── Credit line (kaskrediet) ─────────────────────────

export const CREDIT_LINE_MAX: Cents = 1_500_000; // $15k for starters
export const CREDIT_LINE_SPREAD = 0.065;
export const CREDIT_COMMITMENT_FEE = 0.005;

export function creditLineMax(state: GameState): Cents {
  const co = state.entities[state.mainCompanyId];
  const mult = co ? ratingTerms(co).creditLine : 1;
  return Math.round((CREDIT_LINE_MAX * mult) / 100_000) * 100_000 + Math.round(10 * teamPower(state, "finance")) * 100_000;
}

/** Variable rate on the credit line: central bank + spread + rating. */
export function creditLineRate(state: GameState, entity: Entity): number {
  return Math.max(0.02, baseRate(state, entity.hqCity) + CREDIT_LINE_SPREAD + ratingTerms(entity).spread - ownBankCut(state));
}

export function openCreditLine(state: GameState, entity: Entity, limit: Cents): string | null {
  const max = creditLineMax(state);
  if (limit <= 0 || limit > max) return `The bank offers a credit line up to $${(max / 100).toLocaleString("en-US")}.`;
  if (entity.creditLine && entity.creditLine.drawn > limit) return "Repay the drawn amount below the new limit first.";
  // 1% arrangement fee on the new or added limit; lowering it is free.
  const fee = Math.round(Math.max(0, limit - (entity.creditLine?.limit ?? 0)) * 0.01);
  if (fee > 0) expense(entity, "fees", fee);
  entity.creditLine = {
    limit,
    drawn: entity.creditLine?.drawn ?? 0,
    annualRate: creditLineRate(state, entity),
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
export function serviceCreditLine(state: GameState, entity: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  const cl = entity.creditLine;
  if (!cl) return;
  cl.annualRate = creditLineRate(state, entity);
  if (entity.ledger.cash < 0) {
    const take = Math.min(-entity.ledger.cash, cl.limit - cl.drawn);
    if (take > 0) { post(entity, [["cash", take], ["credit_line", -take]]); cl.drawn += take; }
  }
  const interest = mulRate(cl.drawn, cl.annualRate / 52) + mulRate(cl.limit - cl.drawn, cl.commitmentFee / 52);
  if (interest > 0) expense(entity, "interest", interest, weekPnl);
}

export function takeLoan(state: GameState, entity: Entity, amount: Cents, years: number): Loan | string {
  if (amount <= 0) return "Loan amount must be positive.";
  if (!LOAN_TERMS.includes(years as LoanTerm)) return "The bank offers 1, 5 or 10-year loans.";
  if (ratingOf(entity) === "D") return "The bank won't lend to a company in default.";
  if (entity.credit?.covenant.status === "breach") return "The bank won't lend more until you meet your loan covenant again.";
  const offer = loanOffer(entity, years as LoanTerm);
  if (amount > offer) return `For a ${years}-year loan the bank lends you at most $${(offer / 100).toLocaleString("en-US")} now.`;
  const rate = loanRate(state, entity, years as LoanTerm);
  const weeks = Math.round(years * 52);
  const loan: Loan = {
    id: `loan${state.nextId++}`,
    principal: amount,
    balance: amount,
    annualRate: rate,
    weeklyPayment: annuityWeeklyPayment(amount, rate, weeks),
    weeksLeft: weeks,
  };
  if (ownBankCut(state)) loan.bankCut = ownBankCut(state);
  entity.loans.push(loan);
  post(entity, [["cash", amount], ["loans", -amount]]);
  if (entity.credit && entity.credit.covenant.firstBorrowWeek === null) entity.credit.covenant.firstBorrowWeek = state.week;
  return loan;
}

export function serviceLoans(entity: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  for (const loan of entity.loans) {
    if (loan.balance <= 0) continue;
    const interest = mulRate(loan.balance, (loan.annualRate + (loan.penalty ?? 0)) / 52);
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
  if (loan.balance > 0) loan.weeklyPayment = loanPayment(loan);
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
 * Every week: pay this week's sales tax, and bring corporate tax up to date with the quarter so far.
 * Tax due = rate × (profit this quarter − losses carried forward). What was already paid this quarter
 * is subtracted, so a bad week gives some back. Over a quarter you pay exactly what a quarterly bill would be,
 * but spread out: no big drop at the end of each quarter.
 */
export function settleTaxes(entity: Entity, weekPnl: Partial<Record<Account, Cents>>, taxFactor = 1): { vat: Cents; tax: Cents } {
  const vat = -entity.ledger.vat_payable;
  if (vat !== 0) post(entity, [["vat_payable", vat], ["cash", -vat]]);
  const profit = preTaxProfitOf(entity.quarterPnl);
  const taxable = Math.max(0, profit - entity.taxLossCarryforward);
  const due = mulRate(taxable, CITIES[entity.hqCity].corporateTax * taxFactor);
  const tax = due - (entity.quarterPnl.corporate_tax ?? 0);
  if (tax !== 0) expense(entity, "corporate_tax", tax, weekPnl);
  return { vat, tax };
}

/** Quarter end: the last weekly settlement, then losses carry forward and a new quarter starts. */
export function quarterEnd(entity: Entity, weekPnl: Partial<Record<Account, Cents>>, taxFactor = 1): { vat: Cents; tax: Cents } {
  const { vat } = settleTaxes(entity, weekPnl, taxFactor);
  const profit = preTaxProfitOf(entity.quarterPnl);
  if (profit <= 0) entity.taxLossCarryforward += -profit;
  else entity.taxLossCarryforward -= Math.min(profit, entity.taxLossCarryforward);
  const tax = entity.quarterPnl.corporate_tax ?? 0;
  entity.quarterPnl = {};
  return { vat, tax };
}

/** The loan product that matches a loan's remaining term. */
export const termFor = (weeksLeft: number): LoanTerm => (weeksLeft <= 52 ? 1 : weeksLeft <= 260 ? 5 : 10);

/** Rate the bank would charge today to refinance this loan (same remaining term). */
export const refinanceRate = (state: GameState, entity: Entity, loan: Loan) => loanRate(state, entity, termFor(loan.weeksLeft));
export const REFINANCE_FEE = 0.01;

/** Swap a loan for today's rate (worth it after an upgrade or rate cuts). 1% fee. Returns the new rate or an error. */
export function refinanceLoan(state: GameState, entity: Entity, loanId: string): string | number {
  const loan = entity.loans.find((l) => l.id === loanId);
  if (!loan) return "Loan not found.";
  if (entity.credit && entity.credit.covenant.status !== "ok") return "Not while a covenant is broken.";
  const rate = refinanceRate(state, entity, loan);
  if (rate > loan.annualRate - 0.0025) return "Today's rate isn't lower than what you pay now.";
  const fee = mulRate(loan.balance, REFINANCE_FEE);
  if (entity.ledger.cash < fee) return "Not enough cash for the 1% refinancing fee.";
  expense(entity, "fees", fee);
  loan.annualRate = rate;
  if (ownBankCut(state)) loan.bankCut = ownBankCut(state); else delete loan.bankCut;
  loan.weeklyPayment = loanPayment(loan);
  return rate;
}
