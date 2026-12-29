import { mulRate, type Cents } from "./money";
import { expense } from "./ledger";
import type { CreditRating, CreditState, CreditWeek, Entity, NewsItem } from "./types";

export const RATINGS: CreditRating[] = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC", "D"];

/** Minimum smoothed score for each grade (D is only for companies in default). */
const THRESHOLD: [CreditRating, number][] = [["AAA", 90], ["AA", 82], ["A", 72], ["BBB", 60], ["BB", 48], ["B", 36], ["CCC", 0]];

/** What a grade means at the bank. */
export const RATING_TERMS: Record<CreditRating, { spread: number; capacity: number; label: string }> = {
  AAA: { spread: -0.022, capacity: 2, label: "Prime" },
  AA: { spread: -0.018, capacity: 1.75, label: "Very strong" },
  A: { spread: -0.013, capacity: 1.5, label: "Strong" },
  BBB: { spread: -0.008, capacity: 1.25, label: "Solid" },
  BB: { spread: -0.003, capacity: 1.1, label: "Fair" },
  B: { spread: 0, capacity: 1, label: "Small business" },
  CCC: { spread: 0.02, capacity: 0.5, label: "Risky" },
  D: { spread: 0.05, capacity: 0, label: "In default" },
};

/** Net debt may be at most this many times yearly EBITDA. */
export const COVENANT_MAX_LEVERAGE = 4;
/** The limit for this company: stricter when its loans are at a bank you own. */
export const covenantLimit = (e: Entity) => e.credit?.covenant.limit ?? COVENANT_MAX_LEVERAGE;
/** Covenant tests start this many weeks after the first loan. */
export const COVENANT_GRACE_WEEKS = 52;

export function newCredit(): CreditState {
  return {
    rating: "B", score: 40, weekly: [],
    covenant: { status: "ok", breaches: 0, lastTestWeek: null, lastRatio: null, firstBorrowWeek: null },
    history: [],
  };
}

export const ratingOf = (e: Entity): CreditRating => e.credit?.rating ?? "B";
export const ratingTerms = (e: Entity) => RATING_TERMS[ratingOf(e)];

/** Trailing results, annualised from up to the last 52 weeks. */
export function trailing(e: Entity) {
  const w = e.credit?.weekly ?? [];
  const n = w.length;
  const sum = (f: (x: CreditWeek) => number) => w.reduce((a, x) => a + f(x), 0);
  const k = n ? 52 / n : 0;
  return {
    weeks: n,
    revenue: Math.round(sum((x) => x.revenue) * k),
    ebitda: Math.round(sum((x) => x.ebitda) * k),
    interest: Math.round(sum((x) => x.interest) * k),
    negWeeks: w.filter((x) => x.negCash).length,
  };
}

const debtOf = (e: Entity): Cents => e.loans.reduce((s, l) => s + l.balance, 0) + (e.creditLine?.drawn ?? 0);

/** Net debt ÷ EBITDA over the last year (Infinity when EBITDA ≤ 0 and there is debt). */
export function leverageRatio(e: Entity): number {
  const t = trailing(e);
  const secured = e.loans.reduce((a, l) => a + (l.secured ? l.balance : 0), 0);
  const net = Math.max(0, debtOf(e) - secured - Math.max(0, e.ledger.cash));
  if (net === 0) return 0;
  return t.ebitda > 0 ? net / t.ebitda : Infinity;
}

export interface ScoreFactor { id: string; label: string; points: number; max: number; note: string }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The bank's scorecard: leverage, interest cover, margin, cash buffer, size and track record. */
export function creditFactors(e: Entity): ScoreFactor[] {
  const t = trailing(e);
  const debt = debtOf(e);
  const lev = leverageRatio(e);
  const margin = t.revenue > 0 ? t.ebitda / t.revenue : 0;
  const weeklyCosts = Math.max(1, (t.revenue - t.ebitda) / 52);
  const cashWeeks = Math.max(0, e.ledger.cash) / weeklyCosts;
  const cover = t.interest > 0 ? t.ebitda / t.interest : Infinity;
  const revenue$ = t.revenue / 100;
  return [
    { id: "leverage", label: "Debt vs. earnings", max: 25,
      points: debt === 0 ? 25 : lev === Infinity ? 0 : 25 * clamp01((5 - lev) / 4.5),
      note: debt === 0 ? "No debt" : lev === Infinity ? "Debt but no earnings yet" : `${lev.toFixed(1)}× yearly EBITDA` },
    { id: "cover", label: "Interest cover", max: 10,
      points: cover === Infinity ? 10 : 10 * clamp01((cover - 1) / 7),
      note: cover === Infinity ? "No interest to pay" : `Earnings cover interest ${Math.max(0, cover).toFixed(1)}×` },
    { id: "margin", label: "Profit margin", max: 15, points: 15 * clamp01(margin / 0.2), note: `EBITDA margin ${(margin * 100).toFixed(0)}%` },
    { id: "cash", label: "Cash buffer", max: 10, points: 10 * clamp01(cashWeeks / 8), note: t.weeks === 0 ? "No results yet" : cashWeeks > 52 ? "Over a year of costs in the bank" : `${cashWeeks.toFixed(0)} weeks of costs in the bank` },
    { id: "size", label: "Company size", max: 30, points: 30 * clamp01(Math.log10(Math.max(1, revenue$) / 100_000) / 2.3), note: `${revenue$ >= 1e9 ? `$${(revenue$ / 1e9).toFixed(1)}B` : revenue$ >= 1e6 ? `$${(revenue$ / 1e6).toFixed(1)}M` : `$${Math.round(revenue$ / 1000)}K`} of sales a year` },
    { id: "track", label: "Track record", max: 10, points: Math.max(0, 10 * clamp01(t.weeks / 52) - t.negWeeks * 1.5),
      note: t.negWeeks ? `${t.negWeeks} week${t.negWeeks === 1 ? "" : "s"} overdrawn this year` : `${t.weeks} weeks of history` },
  ];
}

export function rawScore(e: Entity): number {
  if ((e.credit?.weekly.length ?? 0) < 8) return 40;
  let s = creditFactors(e).reduce((a, f) => a + f.points, 0);
  const cov = e.credit?.covenant.status;
  if (cov === "breach") s -= 12; else if (cov === "waiver") s -= 6;
  return Math.max(0, Math.min(100, s));
}

/** Small companies can't get top grades however healthy they are. */
export function sizeCap(e: Entity): { max: CreditRating; nextAt: number | null } {
  const rev = trailing(e).revenue / 100;
  if (rev < 500_000) return { max: "BBB", nextAt: 500_000 };
  if (rev < 2_000_000) return { max: "A", nextAt: 2_000_000 };
  if (rev < 10_000_000) return { max: "AA", nextAt: 10_000_000 };
  return { max: "AAA", nextAt: null };
}

/** New companies get a start-up grace period: no downgrade below B in the first half year. */
export const STARTUP_WEEKS = 26;

function gradeFor(e: Entity, score: number): CreditRating {
  const g = THRESHOLD.find(([, min]) => score >= min)![0];
  const cap = sizeCap(e).max;
  let out = RATINGS.indexOf(g) < RATINGS.indexOf(cap) ? cap : g;
  if ((e.credit?.weekly.length ?? 0) < STARTUP_WEEKS && RATINGS.indexOf(out) > RATINGS.indexOf("B")) out = "B";
  return out;
}

/** Records the week's results; every 4 weeks the bank re-rates the company. `seen`: what it looks at, for the company that borrows for a whole group. */
export function updateCredit(e: Entity, week: number, w: Omit<CreditWeek, "week">, say: (t: string, tone: NewsItem["tone"]) => void, seen: () => Entity = () => e): void {
  const c = (e.credit ??= newCredit());
  c.weekly = [...c.weekly, { week, ...w }].slice(-52);
  if (e.weeksInsolvent >= 4 || e.bankrupt) {
    if (c.rating !== "D") { c.rating = "D"; c.history.push({ week, rating: "D" }); say(`🔻 The bank downgraded ${e.name} to D (in default): you've been overdrawn for weeks.`, "bad"); }
    return;
  }
  const view = seen();
  c.score = Math.round((c.score * 0.75 + rawScore(view) * 0.25) * 10) / 10;
  if (week % 4 !== 3) return;
  const target = gradeFor(view, c.score);
  const cur: CreditRating = c.rating === "D" ? "CCC" : c.rating;
  const ti = RATINGS.indexOf(target), ci = RATINGS.indexOf(cur);
  // Hysteresis: move one notch at a time, and only when clearly past the line (caps apply at once).
  let next: CreditRating = cur;
  const capped = target !== THRESHOLD.find(([, min]) => c.score >= min)![0];
  if (ti < ci && (c.score >= (THRESHOLD.find(([g]) => g === RATINGS[ci - 1])?.[1] ?? 0) + 1.5)) next = RATINGS[ci - 1]!;
  if (ti > ci && (capped || c.score < (THRESHOLD.find(([g]) => g === cur)?.[1] ?? 0) - 1.5)) next = RATINGS[ci + 1]!;
  if (next !== c.rating) {
    const up = RATINGS.indexOf(next) < RATINGS.indexOf(c.rating);
    c.rating = next;
    c.history.push({ week, rating: next });
    say(up
      ? `⭐ Credit upgrade: ${e.name} is now rated ${next}. Cheaper loans and more borrowing room at the bank.`
      : `🔻 Credit downgrade: ${e.name} is now rated ${next}. New loans cost more.`, up ? "good" : "bad");
  }
}

/**
 * Quarterly covenant test: net debt ≤ 4× yearly EBITDA, starting a year after
 * the first loan. First miss → waiver fee and +1% on loans; second miss in a
 * row → the bank halves the remaining term (higher payments) and stops lending.
 */
export function testCovenant(e: Entity, week: number, weekPnl: Parameters<typeof expense>[3], say: (t: string, tone: NewsItem["tone"]) => void, seen: Entity = e): void {
  const c = e.credit;
  if (!c) return;
  const cov = c.covenant;
  if (e.loans.length === 0) {
    if (cov.status !== "ok") say("Your loans are repaid — the bank lifts all covenant measures.", "good");
    cov.status = "ok"; cov.breaches = 0; cov.lastRatio = null;
    return;
  }
  if (cov.firstBorrowWeek === null || week - cov.firstBorrowWeek < COVENANT_GRACE_WEEKS) return;
  const ratio = leverageRatio(seen);
  cov.lastTestWeek = week;
  cov.lastRatio = Number.isFinite(ratio) ? Math.round(ratio * 100) / 100 : null;
  const limit = covenantLimit(e);
  if (ratio <= limit) {
    if (cov.status !== "ok") {
      for (const l of e.loans) setPenalty(l, 0);
      say(`✅ Covenant met again (${ratio.toFixed(1)}× EBITDA). The bank drops the penalty rate.`, "good");
    }
    cov.status = "ok"; cov.breaches = 0;
    return;
  }
  cov.breaches += 1;
  const shown = Number.isFinite(ratio) ? `${ratio.toFixed(1)}×` : "no earnings";
  if (cov.breaches === 1) {
    cov.status = "waiver";
    const fee = mulRate(e.loans.reduce((a, l) => a + l.balance, 0), 0.0025);
    if (fee > 0) expense(e, "fees", fee, weekPnl);
    for (const l of e.loans) setPenalty(l, 0.01);
    say(`⚠️ Loan covenant broken: net debt is ${shown} yearly EBITDA (limit ${limit}×). The bank grants a waiver for a $${Math.round(fee / 100).toLocaleString("en-US")} fee and adds 1% to your loans until you're back under the limit.`, "bad");
  } else {
    cov.status = "breach";
    for (const l of e.loans) {
      if (l.weeksLeft > 26) {
        l.weeksLeft = Math.max(26, Math.round(l.weeksLeft / 2));
        l.weeklyPayment = payment(l);
      }
    }
    say(`🚨 Covenant broken again (${shown}). The bank shortens your loans — weekly payments go up — and won't lend more until debt is under ${limit}× EBITDA.`, "bad");
  }
}

function payment(l: Entity["loans"][number]): Cents {
  const r = (l.annualRate + (l.penalty ?? 0)) / 52;
  if (r === 0) return Math.ceil(l.balance / l.weeksLeft);
  return Math.ceil((l.balance * r) / (1 - Math.pow(1 + r, -l.weeksLeft)));
}

function setPenalty(l: Entity["loans"][number], p: number) {
  l.penalty = p;
  l.weeklyPayment = payment(l);
}

export const loanPayment = payment;
