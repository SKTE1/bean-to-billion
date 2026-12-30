import { bankFear, bankOpen } from "./crisisdata";
import { mulRate, type Cents } from "./money";
import { CITIES } from "./data/cities";
import { post, preTaxProfitOf, expense } from "./ledger";
import { rateIn } from "./economy";
import { areaOf, ownBankCut } from "./banking";
import { homeArea, loanArea, owedIn, ownedIn } from "./owned";
import { valuation } from "./ownership";
import { loanPayment, ratingOf, ratingTerms } from "./credit";
import type { Account, Entity, GameState, Loan, RateArea } from "./types";


export const OVERDRAFT_RATE = 0.18;
/** Weeks of negative cash the bank tolerates before it pulls the plug. */
export const INSOLVENCY_WEEKS = 10;

/**
 * Every week the bank makes three offers: a small short loan, a medium one and a large long one. The amounts follow what
 * the whole group is worth and what you owe already; the rate is fixed when you take one. A loan is there to build with, so
 * it runs as long as what you buy needs to pay for itself: two years for a café, ten for a hotel. The longer, the lower the
 * weekly payment and the higher the rate.
 */
export type LoanTerm = 2 | 5 | 10;
export const LOAN_TERMS: LoanTerm[] = [2, 5, 10];
export const LOAN_PRODUCTS: Record<LoanTerm, { label: string; spread: number; shareOfCapacity: number }> = {
  2: { label: "Short", spread: 0.023, shareOfCapacity: 0.25 },
  5: { label: "Medium", spread: 0.027, shareOfCapacity: 0.55 },
  10: { label: "Long", spread: 0.031, shareOfCapacity: 1 },
};

export const totalDebt = (e: Entity): Cents => e.loans.reduce((s, l) => s + l.balance, 0) + (e.creditLine?.drawn ?? 0);

/** Equity = assets − liabilities, straight from the ledger. */
export function equityOf(e: Entity): Cents {
  const l = e.ledger;
  const assets = l.cash + l.inventory + l.fixed_assets + l.accum_depreciation + l.deposits;
  return assets + l.loans + l.credit_line + l.vat_payable;
}

/** Up to this value a group may owe as much as it is worth; of everything above it 15%. */
const STARTER_WORTH: Cents = 10_000_000;
/** What the bank lends against: the value of the whole group, so every company and every good year counts. */
export const lendingBase = (s: GameState): Cents => { const worth = valuation(s).equity; return Math.round(worth * 0.15 + Math.min(worth, STARTER_WORTH) * 0.85); };

/** Credit is for a bad week, and you pay it back from what you earn. Whoever could move it into a cheap loan at once would never feel what it costs. */
export const creditFirst = (e: Entity): Cents => e.creditLine?.drawn ?? 0;
/** What you can still borrow: the base × a multiple that grows with the credit rating, less what you owe. Nothing as long as you use your credit line. */
export function borrowingCapacity(s: GameState): Cents {
  const e = s.entities[s.mainCompanyId]!;
  if (e.credit?.covenant.status === "breach" || creditFirst(e) > 0) return 0;
  return Math.max(0, Math.round(lendingBase(s) * ratingTerms(e).capacity * bankOpen(s)) - totalDebt(e));
}

/** Whole thousands, and for big amounts three figures: $43,000, $2,180,000. */
const tidy = (c: Cents): Cents => { const unit = Math.max(100_000, Math.pow(10, Math.floor(Math.log10(Math.max(1, c))) - 2)); return Math.floor(c / unit) * unit; };

/**
 * Every bank lends at the rate of its own country. In the country of your head office it lends against your whole group. Anywhere
 * else it lends at most what you own there, so cheap money from Japan is for whoever builds something in Japan.
 */
export interface AreaRoom { area: RateArea; home: boolean; owned: Cents; owed: Cents; room: Cents }
export function areaRooms(s: GameState): AreaRoom[] {
  const own = ownedIn(s), home = homeArea(s), all = borrowingCapacity(s);
  return (Object.keys(own) as RateArea[]).map((area) => { const owed = owedIn(s, area); return { area, home: area === home, owned: own[area], owed, room: area === home ? all : Math.max(0, Math.min(all, own[area] - owed)) }; });
}
export const areaRoom = (s: GameState, area: RateArea): Cents => (area === homeArea(s) ? borrowingCapacity(s) : areaRooms(s).find((x) => x.area === area)!.room);
/** What a bank offers now for so many years. Without `area`: the bank at home, which lends the most. */
export const loanOffer = (s: GameState, years: LoanTerm, area?: RateArea): Cents => offerOf(area ? areaRoom(s, area) : borrowingCapacity(s), years);
export const offerOf = (room: Cents, years: LoanTerm): Cents => tidy(room * LOAN_PRODUCTS[years].shareOfCapacity);

export function annuityWeeklyPayment(principal: Cents, annualRate: number, weeks: number): Cents {
  const r = annualRate / 52;
  if (r === 0) return Math.ceil(principal / weeks);
  return Math.ceil((principal * r) / (1 - Math.pow(1 + r, -weeks)));
}

/** What the bank always wants on top of the central bank's rate, also from its best client. */
const LEAST_MARGIN = 0.0025;
export function loanRate(state: GameState, entity: Entity, years: LoanTerm = 10, area: RateArea = areaOf(entity.hqCity)): number {
  const margin = Math.max(LEAST_MARGIN, LOAN_PRODUCTS[years].spread + ratingTerms(entity).spread - 0.005 * teamPower(state, "finance"));
  return Math.max(0.01, rateIn(state, area) + margin - ownBankCut(state) + bankFear(state));
}

import { hasDept } from "./office";
import { teamPower } from "./teams";
export { hasDept };

// ───────────────────────── Credit line (kaskrediet) ─────────────────────────

/** Part of the lending base (see above) for a company rated B; a better rating makes it larger. */
export const CREDIT_LINE_SHARE = 0.3;
/** Money for a bad week, there at once and without an end date: far dearer than any loan, just under a balance below zero. */
export const CREDIT_LINE_SPREAD = 0.11;
export const CREDIT_LINE_MOST = OVERDRAFT_RATE - 0.005;

export function creditLineMax(state: GameState): Cents {
  const co = state.entities[state.mainCompanyId];
  if (!co) return 0;
  return tidy(lendingBase(state) * CREDIT_LINE_SHARE * ratingTerms(co).capacity * bankOpen(state)) + Math.round(10 * teamPower(state, "finance")) * 100_000;
}

/** Variable rate on the credit line: the central bank of the country where your head office stands + spread + rating. */
export function creditLineRate(state: GameState, entity: Entity): number {
  return Math.min(CREDIT_LINE_MOST, Math.max(0.02, rateIn(state, homeArea(state)) + CREDIT_LINE_SPREAD + ratingTerms(entity).spread - ownBankCut(state) + bankFear(state)));
}

/**
 * Every company with a bank account has a credit line. Its limit follows the value of the group every week: nothing to open, no fee.
 * After a bad week it shrinks slowly, so that it still helps when you need it.
 */
export function updateCreditLine(state: GameState): void {
  const e = state.entities[state.mainCompanyId]!, drawn = e.creditLine?.drawn ?? 0;
  const closed = e.bankrupt || ratingOf(e) === "D" || e.credit?.covenant.status === "breach";
  e.creditLine = { limit: closed ? drawn : Math.max(drawn, creditLineMax(state), Math.floor(((e.creditLine?.limit ?? 0) * 0.95) / 100_000) * 100_000), drawn, annualRate: creditLineRate(state, e), ...(e.creditLine?.past ? { past: e.creditLine.past } : {}), ...(e.creditLine?.moved !== undefined ? { moved: e.creditLine.moved } : {}) };
}

export function drawCredit(entity: Entity, amount: Cents): string | null {
  const cl = entity.creditLine;
  if (!cl) return "The bank gives you no credit now.";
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

/** Weekly interest on what is used. Nothing is ever drawn by itself: only the player borrows. */
export function serviceCreditLine(state: GameState, entity: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  const cl = entity.creditLine;
  if (!cl) return;
  cl.annualRate = creditLineRate(state, entity);
  const interest = mulRate(cl.drawn, cl.annualRate / 52);
  if (interest > 0) expense(entity, "interest", interest, weekPnl);
  if (cl.drawn > 0) cl.past = [...(cl.past ?? []), cl.drawn].slice(-CREDIT_MOVE.weeks); else delete cl.past;
}

/**
 * The bank takes over a part of your credit, on its own terms: at most half of what you used for eight weeks in a row, once a
 * year, at your bank at home, and dearer than a loan you took at once. A way out of trouble, never a cheap way to borrow.
 */
export const CREDIT_MOVE = { weeks: 8, part: 0.5, dear: 0.03, every: 52, years: 10 } as const;
export interface CreditMove { amount: Cents; rate: number; week: Cents; /** Weeks until it is possible. */ wait: number; /** You have to use it longer first, or the last time is less than a year ago. */ why?: "early" | "again" }
export function creditMove(s: GameState): CreditMove {
  const e = s.entities[s.mainCompanyId]!, cl = e.creditLine, past = cl?.past ?? [], early = Math.max(0, CREDIT_MOVE.weeks - past.length), again = cl?.moved === undefined ? 0 : Math.max(0, cl.moved + CREDIT_MOVE.every - s.week);
  const amount = ratingOf(e) === "D" ? 0 : tidy(Math.min(cl?.drawn ?? 0, ...past) * CREDIT_MOVE.part * bankOpen(s)), rate = loanRate(s, e, CREDIT_MOVE.years, homeArea(s)) + CREDIT_MOVE.dear;
  return { amount, rate, week: annuityWeeklyPayment(amount, rate, CREDIT_MOVE.years * 52), wait: Math.max(early, again), ...(early > again ? { why: "early" as const } : again ? { why: "again" as const } : {}) };
}
export function moveCredit(s: GameState): Loan | string {
  const e = s.entities[s.mainCompanyId]!, cl = e.creditLine, m = creditMove(s);
  if (!cl || cl.drawn <= 0) return "You use no credit.";
  if (m.why === "early") return `The bank takes over a part after ${CREDIT_MOVE.weeks} weeks: ${m.wait} more to go.`;
  if (m.why === "again") return `The bank does this once a year: ${m.wait} more weeks.`;
  if (m.amount <= 0) return "The bank won't take over your credit now.";
  const loan: Loan = { id: `loan${s.nextId++}`, principal: m.amount, balance: m.amount, annualRate: m.rate, weeklyPayment: m.week, weeksLeft: CREDIT_MOVE.years * 52, area: homeArea(s), dear: CREDIT_MOVE.dear };
  if (ownBankCut(s)) loan.bankCut = ownBankCut(s);
  e.loans.push(loan);
  post(e, [["credit_line", m.amount], ["loans", -m.amount]]);
  cl.drawn -= m.amount; cl.moved = s.week;
  if (e.credit && e.credit.covenant.firstBorrowWeek === null) e.credit.covenant.firstBorrowWeek = s.week;
  return loan;
}

export function takeLoan(state: GameState, entity: Entity, amount: Cents, years: number, from?: RateArea): Loan | string {
  if (amount <= 0) return "Loan amount must be positive.";
  if (!LOAN_TERMS.includes(years as LoanTerm)) return "The bank offers loans of 2, 5 or 10 years.";
  if (ratingOf(entity) === "D") return "The bank won't lend to a company in default.";
  if (entity.credit?.covenant.status === "breach") return "The bank won't lend more until you meet your loan covenant again.";
  if (creditFirst(entity) > 0) return "First pay back your credit line: the bank gives no new loan while you use it.";
  const area = from ?? homeArea(state), offer = loanOffer(state, years as LoanTerm, area);
  if (amount > offer) return `For a ${years}-year loan the bank lends you at most $${(offer / 100).toLocaleString("en-US")} now.`;
  const rate = loanRate(state, entity, years as LoanTerm, area);
  const weeks = Math.round(years * 52);
  const loan: Loan = {
    id: `loan${state.nextId++}`,
    principal: amount,
    balance: amount,
    annualRate: rate,
    weeklyPayment: annuityWeeklyPayment(amount, rate, weeks),
    weeksLeft: weeks,
    area,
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
    if (loan.fresh) { delete loan.fresh; continue; }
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

/** Profit tax of this quarter that is not booked yet, if `gain` came on top of the profit so far. */
function taxOpen(entity: Entity, gain: Cents, taxFactor = 1): Cents {
  const taxable = Math.max(0, preTaxProfitOf(entity.quarterPnl) + gain - entity.taxLossCarryforward);
  return mulRate(taxable, CITIES[entity.hqCity].corporateTax * taxFactor) - (entity.quarterPnl.corporate_tax ?? 0);
}
/** The tax you would pay on a sale with this much profit. */
export const taxOnGain = (entity: Entity, gain: Cents): Cents => Math.max(0, taxOpen(entity, gain) - taxOpen(entity, 0));
/**
 * After a sale the tax on its profit is paid at once. Left for the end of the week it would look
 * like a loss that week, and the money would seem yours to spend in between.
 */
export function payTaxNow(entity: Entity): Cents {
  const tax = taxOpen(entity, 0);
  if (tax !== 0) expense(entity, "corporate_tax", tax);
  return Math.max(0, tax);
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
  const tax = taxOpen(entity, 0, taxFactor);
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
export const termFor = (weeksLeft: number): LoanTerm => (weeksLeft <= 104 ? 2 : weeksLeft <= 260 ? 5 : 10);

/** Rate the bank would charge today to refinance this loan (same remaining term, same country). */
export const refinanceRate = (state: GameState, entity: Entity, loan: Loan) => loanRate(state, entity, termFor(loan.weeksLeft), loanArea(state, loan)) + (loan.dear ?? 0);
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
