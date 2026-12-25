import { watchSiteLoans } from "./buildPay";
import { loanPayment } from "./credit";
import { RATE_AREA, WORLD_BETA, countryOf, rateMove, rateTarget } from "./economy";
import { stakeCap, yourStake, type ListedCo } from "./exchange";
import type { FeatureCtx, Say } from "./features";
import { expense } from "./ledger";
import { mulRate, type Cents } from "./money";
import type { CityId, Entity, GameState, RateArea } from "./types";

/** Interest rates over time per central bank, and what owning a bank does for you. */
export type BankDecision = { type: "bankPerk"; on: boolean };

export interface BankingState {
  /** One value per week, oldest first; the last one belongs to `week`. Values before week 0 are the time before you started. */
  week: number;
  rates: Record<RateArea, number[]>;
  /** State of each country's economy (output gap, about −1 … +1). */
  gaps: Record<string, number[]>;
  /** Your loans are at the bank you own a part of. */
  own: { on: boolean; since: number; saved: Cents; costs: Cents };
}

// ───────────────────────── Rates over time ─────────────────────────

export const RATE_AREAS: RateArea[] = ["EUR", "GBP", "AED", "JPY", "AUD", "USD"];
export const RATE_MEETING_EVERY = 6;
const KEEP = 105;
const r4 = (x: number) => Math.round(x * 10000) / 10000, r2 = (x: number) => Math.round(x * 100) / 100;

export const areaCountries = (a: RateArea) => Object.keys(RATE_AREA).filter((c) => RATE_AREA[c] === a);
export const areaOf = (city: CityId): RateArea => RATE_AREA[countryOf(city)] ?? "EUR";
/** Your cities where this central bank sets the rate. */
export const areaCities = (s: GameState, a: RateArea): CityId[] => s.cities.filter((c) => areaOf(c) === a);
/** Weeks until the next meeting; 0 = at the end of this week. */
export const weeksToMeeting = (week: number) => (RATE_MEETING_EVERY - 1 - (week % RATE_MEETING_EVERY) + RATE_MEETING_EVERY) % RATE_MEETING_EVERY;

/** A believable past for games that did not keep one: the central bank's own rule along the world economy we do know. */
function pastOf(s: GameState): BankingState {
  const e = s.economy, last = s.week - 1, world = new Map(e.history.map((h) => [h.week, h.world]));
  const weeks = Array.from({ length: KEEP }, (_, i) => last - KEEP + 1 + i), oldest = e.history[0]?.world ?? e.world;
  const gaps: BankingState["gaps"] = {}, rates = {} as BankingState["rates"];
  for (const [c, x] of Object.entries(e.countries)) gaps[c] = weeks.map((w, i) => r2((world.get(w) ?? oldest) * (WORLD_BETA[c] ?? 1) + x.local * Math.pow(0.97, KEEP - 1 - i)));
  for (const a of RATE_AREAS) {
    const own = areaCountries(a), gap = (i: number) => own.reduce((sum, c) => sum + (gaps[c]?.[i] ?? 0), 0) / own.length;
    let r = e.history.length ? rateTarget(a, gap(0)) : e.rates[a];
    const line = weeks.map((w, i) => {
      if (e.history.length && ((w % RATE_MEETING_EVERY) + RATE_MEETING_EVERY) % RATE_MEETING_EVERY === RATE_MEETING_EVERY - 1) r += rateMove(a, r, gap(i));
      return r;
    });
    // Shift the line so that it ends at the rate of today.
    const shift = e.rates[a] - line.at(-1)!;
    rates[a] = line.map((x) => r4(Math.max(0, x + shift)));
  }
  return { week: last, rates, gaps, own: { on: false, since: 0, saved: 0, costs: 0 } };
}

/** Writes down this week's rates and economies (once a week, after the central banks met). */
function record(s: GameState): void {
  const b = s.banking!, add = (l: number[] | undefined, v: number) => [...(l ?? []), v].slice(-KEEP);
  for (const a of RATE_AREAS) b.rates[a] = add(b.rates[a], s.economy.rates[a]);
  for (const [c, x] of Object.entries(s.economy.countries)) b.gaps[c] = add(b.gaps[c], r2(x.gap));
  b.week = s.week;
}

/** Points [week, value] for a chart. */
export const rateLine = (s: GameState, a: RateArea): [number, number][] => { const l = s.banking?.rates[a] ?? []; return l.map((v, i) => [s.banking!.week - l.length + 1 + i, v]); };
export const gapLine = (s: GameState, country: string): [number, number][] => { const l = s.banking?.gaps[country] ?? []; return l.map((v, i) => [s.banking!.week - l.length + 1 + i, v]); };

export interface RateOutlook {
  rate: number; /** Change over the last year. */ yearChange: number;
  /** Week of the next meeting and how many weeks that is away. */ meeting: number; inWeeks: number;
  /** What the bank would do if it met today: −1 cut, 0 nothing, 1 rise; and how big the step is. */ move: -1 | 0 | 1; step: number;
  sure: "very likely" | "likely" | "probably"; why: string;
}

/** What the central bank will probably do at its next meeting, and why. */
export function rateOutlook(s: GameState, a: RateArea): RateOutlook {
  const e = s.economy, rate = e.rates[a], own = areaCountries(a);
  const gap = own.reduce((x, c) => x + (e.countries[c]?.gap ?? 0), 0) / own.length;
  const d = rateMove(a, rate, gap), move = d > 0 ? 1 : d < 0 ? -1 : 0, away = Math.abs(rateTarget(a, gap) - rate);
  const line = s.banking?.rates[a] ?? [], before = line.at(-53) ?? line[0] ?? rate;
  const where = own.length > 1 ? "the euro countries" : own[0] === "United Kingdom" || own[0] === "United States" || own[0] === "UAE" ? `the ${own[0]}` : own[0]!;
  const state = gap > 0.35 ? "is booming" : gap > 0.08 ? "is growing" : gap > -0.2 ? "is flat" : gap > -0.5 ? "is shrinking" : "is in recession";
  const why = move > 0 ? `The economy of ${where} ${state} and the rate is low for that. A higher rate keeps prices from running away.`
    : move < 0 ? `The economy of ${where} ${state} and the rate is high for that. A lower rate helps people and companies to spend.`
    : `The economy of ${where} ${state} and the rate fits that.`;
  const inWeeks = weeksToMeeting(s.week);
  return { rate, yearChange: r4(rate - before), meeting: s.week + inWeeks, inWeeks, move, step: Math.abs(d), sure: move === 0 ? "probably" : away > 0.006 ? "very likely" : away > 0.003 ? "likely" : "probably", why };
}

// ───────────────────────── A bank of your own ─────────────────────────

/** What a stake in the bank brings: cheaper loans, against the work of the supervisor who watches loans to owners. */
export const OWN_BANK_STEPS = [
  { stake: 0.1, cut: 0.003, audit: 50_000, label: "Preferred client" },
  { stake: 0.25, cut: 0.007, audit: 120_000, label: "House bank" },
  { stake: 0.51, cut: 0.012, audit: 300_000, label: "Your own bank" },
] as const;
/** One-off cost of moving your loans, as a part of what you owe. */
export const MOVE_FEE = 0.005;
/** Loans to an owner are watched more closely: less debt per dollar of earnings than the usual 4×. */
export const OWNER_COVENANT = 3;

export const bankCo = (s: GameState): ListedCo | undefined => Object.values(s.exchange?.companies ?? {}).find((c) => c.ticker === "ASHB");
export const bankStake = (s: GameState) => { const c = bankCo(s); return c ? yourStake(s, c) : 0; };
export function bankStep(s: GameState): (typeof OWN_BANK_STEPS)[number] | null {
  const x = bankStake(s) + 1e-9;
  return [...OWN_BANK_STEPS].reverse().find((t) => x >= t.stake) ?? null;
}
/** Off the yearly rate of your loans right now. */
export const ownBankCut = (s: GameState): number => (s.banking?.own.on ? bankStep(s)?.cut ?? 0 : 0);

const groupCos = (s: GameState): Entity[] => Object.values(s.entities).filter((e) => e.kind === "company");
/** What your companies owe: loans, mortgages and used credit lines. */
export const groupDebt = (s: GameState): Cents => groupCos(s).reduce((a, e) => a + e.loans.reduce((x, l) => x + l.balance, 0) + (e.creditLine?.drawn ?? 0), 0);

/** The same without what you owe your builders: only a bank asks interest. */
const bankDebt = (s: GameState): Cents => groupDebt(s) - groupCos(s).reduce((a, e) => a + e.loans.reduce((x, l) => x + (l.builder ? l.balance : 0), 0), 0);

/** Where you stand with your own bank, and what the next step brings. */
export function ownBank(s: GameState) {
  const co = bankCo(s);
  if (!co || !s.banking) return null;
  const stake = bankStake(s), step = bankStep(s), next = OWN_BANK_STEPS.find((t) => stake + 1e-9 < t.stake) ?? null, debt = bankDebt(s);
  const yearly = (t: { cut: number; audit: Cents }) => mulRate(debt, t.cut) - t.audit * 52;
  return {
    co, stake, step, next, debt, on: s.banking.own.on, since: s.banking.own.since, saved: s.banking.own.saved, costs: s.banking.own.costs,
    fee: mulRate(debt, MOVE_FEE), /** Interest saved minus audits, per year. */ yearNow: step ? yearly(step) : 0, yearNext: next ? yearly(next) : 0,
    /** Debt from which a step earns its audits back. */ breakEven: (t: { cut: number; audit: Cents }) => Math.round((t.audit * 52) / t.cut),
    /** Price of the shares you still need for the next step, at today's price. */
    nextPrice: next ? Math.ceil((next.stake - stake) * co.shares) * co.price : 0, needsSeat: !!next && next.stake > stakeCap(s, co),
  };
}

/** Puts the right discount on every loan: after moving, selling shares, or a new step. */
function syncLoans(s: GameState): void {
  const cut = ownBankCut(s);
  for (const e of groupCos(s)) {
    for (const l of e.loans) {
      if (l.builder) continue;
      const had = l.bankCut ?? 0;
      if (had === cut) continue;
      l.annualRate = Math.max(0.005, Math.round((l.annualRate + had - cut) * 1e6) / 1e6);
      if (cut) l.bankCut = cut; else delete l.bankCut;
      if (l.weeksLeft > 0) l.weeklyPayment = loanPayment(l);
    }
    if (e.credit) { if (s.banking!.own.on) e.credit.covenant.limit = OWNER_COVENANT; else delete e.credit.covenant.limit; }
  }
}

export function applyBank(s: GameState, d: BankDecision, say: Say): string | null {
  const b = s.banking, me = s.entities[s.mainCompanyId], co = bankCo(s);
  if (!b || !me || !co) return "There is no bank to move to.";
  if (b.own.on === d.on) return d.on ? "Your loans are already there." : "Your loans are not at your own bank.";
  if (d.on) {
    const step = bankStep(s);
    if (!step) return `You need at least ${OWN_BANK_STEPS[0].stake * 100}% of ${co.name}.`;
    if (me.credit && me.credit.covenant.status !== "ok") return "Not while a loan covenant is broken.";
    const fee = mulRate(bankDebt(s), MOVE_FEE);
    if (me.ledger.cash < fee) return "Not enough cash for the costs of moving your loans.";
    if (fee > 0) expense(me, "fees", fee);
    b.own = { ...b.own, on: true, since: s.week };
    say(`🏦 Your loans moved to ${co.name}: ${(step.cut * 100).toFixed(1)}% less interest. The supervisor now looks at every loan.`, "good");
  } else {
    b.own.on = false;
    say(`🏦 Your loans are back at City Bank, at the normal rate.`);
  }
  syncLoans(s);
  return null;
}

/** Every week: the supervisor's audits, and the discount goes when your stake gets too small. */
export function runBanking(s: GameState, c: FeatureCtx): void {
  const b = s.banking, me = s.entities[s.mainCompanyId];
  watchSiteLoans(s, c.say);
  if (!b?.own.on || !me) return;
  const step = bankStep(s);
  if (!step) {
    b.own.on = false;
    c.say(`🏦 Your stake in ${bankCo(s)?.name ?? "the bank"} is below ${OWN_BANK_STEPS[0].stake * 100}%: your loans are back at City Bank, at the normal rate.`, "bad");
  }
  syncLoans(s);
  if (!step) return;
  expense(me, "fees", step.audit, c.pnlFor(me));
  b.own.costs += step.audit;
  b.own.saved += groupCos(s).reduce((a, e) => a + e.loans.reduce((x, l) => x + mulRate(l.balance, (l.bankCut ?? 0) / 52), 0) + mulRate(e.creditLine?.drawn ?? 0, step.cut / 52), 0);
}

/** After the central banks met: keep this week's figures. */
export function recordRates(s: GameState): void { if (s.banking && s.banking.week < s.week) record(s); }

export function ensureBanking(s: GameState): void { if (s.economy) s.banking ??= pastOf(s); }
