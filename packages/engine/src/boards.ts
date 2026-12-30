import { cents, type Cents } from "./money";
import { groupValue } from "./ipo";
import { activeFunds, fundSharesIn, fundsValue } from "./funds";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES, CITY_ORDER as CITY_IDS } from "./data/cities";
import { BEAN_TIERS } from "./data/menu";
import { leverageRatio } from "./credit";
import { bankView } from "./bankView";
import { creditFirst, takeLoan } from "./finance";
import { EXEC_INFO, SIGNING_WEEKS, execLocked, execSalary } from "./execs";
import { groupMoney, groupWeeklyCosts, raiseCash, safeCash } from "./groupCash";
import { RESEARCH, RESEARCH_IDS, researchBlocked, researched, startResearch } from "./research";
import { buildRoastery, roasteryBuildCost } from "./roastery";
import { groupCoValue, groupCompanyId, type GroupKind } from "./bids";
import { MIN_CONTROL, debtOf, distributable, payDividend, stakeOf, valuation } from "./ownership";
import { openCity } from "./game";
import { applyStartupDecision, bump as applyBump, buildStartupDecision, fmtMoney, logoOf, meters as startupMeters, runwayWeeks, startupAgenda, startupMeetingKinds, startupSeats, startupStakes, startupValue, type Startup } from "./startups";
import { LISTED_SEATS, LISTED_SEAT_FROM, buildListedDecision, listedAgenda, listedEffect, listedMeetingKinds, listedOf, listedSeats, listedSituation, listedStakes, marketCap, yourStake, priceIn } from "./exchange";
import { optionWorth, repVotes, yourPart } from "./rep";
import type { BeanTier, BoardOutcome, PendingEffect, CityId, Entity, ExecRole, GameState, NewsItem, Shop, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Types ─────────────────────────

export type Leaning = "growth" | "cash" | "payout" | "people" | "loyal" | "numbers";
export type Tag = "growth" | "cash" | "payout" | "people";
export type DecisionKind =
  | "dividend" | "price" | "new_city" | "campaign" | "staff_pay" | "cut_costs" | "raise_money" | "pay_debt"
  | "star_exec" | "team_shares" | "research" | "partnership" | "buy_rival" | "bean_quality" | "opening_hours" | "roastery";

export interface BoardOption { label: string; hint: string; tags: Tag[] }
export interface BoardFact { label: string; value: string; tone?: "good" | "bad" | "warn" }
export interface BoardDecision {
  id: string;
  kind: string;
  question: string;
  facts: BoardFact[];
  options: BoardOption[];
  /** What management proposes (and what happens if the board decides without you). */
  pick: number;
  data: Record<string, number | string>;
  /** You put it on the agenda. */
  yours?: boolean;
}
export interface Meeting { id: string; special: boolean; title: string; quarter: number; decisions: BoardDecision[]; weeksLeft: number; openedWeek: number }
export interface CompanyBoard {
  companyId: string;
  nextMeetingWeek: number;
  meeting: Meeting | null;
  /** The item you added for the next meeting. */
  requested: string | null;
  autoVote: boolean;
  /** You vote here yourself, although you have a board representative. */
  self?: boolean;
  votes: number;
  passed: number;
  log: { week: number; text: string }[];
  /** How investors feel after recent decisions (−0.2..+0.2), fades over time. */
  mood?: number;
  /** Private company: the week you last decided each item yourself (one decision per item a quarter). */
  decided?: Record<string, number>;
}
export interface Director { id: string; name: string; leaning: Leaning; note: string; investorId?: string }

export const SEATS = 5;
export const MEETING_EVERY = 13;
export const MEETING_WAITS = 3;

export const LEANING_TEXT: Record<Leaning, string> = {
  growth: "Wants the biggest gain.", cash: "Careful with cash.", payout: "Wants dividends.",
  people: "Looks after the team.", loyal: "Goes with you.", numbers: "Follows the numbers.",
};

// ───────────────────────── Seats & directors ─────────────────────────

export const startupOf = (s: GameState, id: string): Startup | undefined => s.startups?.[id];
export const boardOf = (s: GameState, id: string): CompanyBoard | undefined => s.boards?.[id] ?? startupOf(s, id)?.board ?? listedOf(s, id)?.board;
export const boardName = (s: GameState, id: string) => s.entities[id]?.name ?? startupOf(s, id)?.name ?? listedOf(s, id)?.name ?? id;
/** Seats on this board: 7 for a listed company, 5 otherwise. */
export const seatsOf = (s: GameState, id: string) => (listedOf(s, id) ? LISTED_SEATS : SEATS);

/** Your own company before it lists: no board, you decide alone. */
export const ownPrivate = (s: GameState, id: string) => id === s.mainCompanyId && !s.ownListing;
/** A private company decides each item at most once a quarter. */
export const OWNER_COOLDOWN = 13;

export function yourSeats(s: GameState, companyId: string): number {
  const st = startupOf(s, companyId);
  if (st) return startupSeats(s, st);
  const lc = listedOf(s, companyId);
  if (lc) return listedSeats(s, lc);
  if (ownPrivate(s, companyId)) return SEATS;
  const co = s.entities[companyId]!;
  return Math.max(1, Math.min(SEATS, Math.round(stakeOf(co, s.holdingId) * SEATS)));
}

const DIRECTOR_NAMES = ["Hélène Vasseur", "Kwame Asante", "Ines Calderón", "Joost de Wit", "Priya Raman", "Tobias Lindqvist", "Mei-Ling Chow", "Rafael Nunes", "Grace Okafor", "Anders Holm"];
const hashOf = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Directors in the seats you don't hold: investors with a board seat first. */
export function directorsOf(s: GameState, companyId: string): Director[] {
  const free = seatsOf(s, companyId) - yourSeats(s, companyId);
  const st = startupOf(s, companyId);
  if (st) return st.directors.slice(0, free);
  const lc = listedOf(s, companyId);
  if (lc) return lc.directors.slice(0, free);
  const out: Director[] = [];
  for (const inv of s.ownership.investors.filter((x) => x.boardSeat)) {
    if (out.length >= free) break;
    const leaning: Leaning = inv.kind === "vc" ? "growth" : inv.kind === "family_office" ? "payout" : "numbers";
    out.push({ id: `dir:${inv.id}`, name: DIRECTOR_NAMES[hashOf(inv.id) % DIRECTOR_NAMES.length]!, leaning, note: `For ${inv.name}.`, investorId: inv.id });
  }
  const indie: Leaning[] = ["numbers", "cash", "people", "loyal"];
  for (let i = 0; out.length < free; i++) {
    out.push({ id: `dir:ind${i}`, name: DIRECTOR_NAMES[(hashOf(companyId) + i * 3) % DIRECTOR_NAMES.length]!, leaning: indie[i % indie.length]!, note: "Independent director." });
  }
  return out;
}

/** Which option a director backs. */
export function directorPick(d: Director, dec: BoardDecision, yours: number): number {
  if (d.leaning === "loyal") return yours;
  if (d.leaning === "numbers") return dec.pick;
  const score = (o: BoardOption) => (o.tags.includes(d.leaning as Tag) ? 1 : 0);
  const best = Math.max(...dec.options.map(score));
  if (best === 0) return dec.pick;
  const tops = dec.options.map((o, i) => (score(o) === best ? i : -1)).filter((i) => i >= 0);
  return tops.includes(yours) ? yours : tops.includes(dec.pick) ? dec.pick : tops[0]!;
}

export interface VoteResult { forSeats: number; againstSeats: number; passed: boolean; votes: { director: Director; agrees: boolean }[] }
export function tally(s: GameState, companyId: string, dec: BoardDecision, choice: number): VoteResult {
  const mine = yourSeats(s, companyId);
  const votes = directorsOf(s, companyId).map((director) => ({ director, agrees: directorPick(director, dec, choice) === choice }));
  const forSeats = mine + votes.filter((v) => v.agrees).length;
  const againstSeats = seatsOf(s, companyId) - forSeats;
  return { forSeats, againstSeats, passed: forSeats > againstSeats, votes };
}

// ───────────────────────── Readings ─────────────────────────

const ownOpen = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId);
const lastWeekRevenue = (co: Entity) => co.credit?.weekly.at(-1)?.revenue ?? 0;
const quarterProfit = (co: Entity) => (co.credit?.weekly ?? []).slice(-13).reduce((a, x) => a + (x.profit ?? 0), 0);
/** How many weeks the balance of the whole group lasts. */
export const cashWeeks = (s: GameState): number => Math.max(0, Math.round(groupMoney(s) / Math.max(1, groupWeeklyCosts(s))));
/** What is on the balance above a few weeks of costs of the whole group. */
const spareCash = (s: GameState, times = 1) => groupMoney(s) - Math.round(safeCash(s) * times);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const lastKpi = (sh: Shop) => sh.history.at(-1);
const util = (s: GameState) => avg(ownOpen(s).map((x) => lastKpi(x)?.utilization ?? 0));
const satisfaction = (s: GameState) => avg(ownOpen(s).map((x) => lastKpi(x)?.satisfaction ?? 0));
const morale = (s: GameState) => avg(ownOpen(s).flatMap((x) => x.staff.map((b) => b.morale)));
const brandAvg = (s: GameState) => avg(s.cities.map((c) => s.brand?.[c] ?? 0));
const grade = (v: number, lo: number, hi: number) => (v >= hi ? "strong" : v >= lo ? "fair" : "weak");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const cashReading = (s: GameState) => { const w = cashWeeks(s); return `Cash: ${w} weeks (${w >= 26 ? "good" : w >= 10 ? "fair" : "low"}).`; };
const cashFact = (s: GameState): BoardFact => { const w = cashWeeks(s); return { label: "Cash lasts", value: `${w} weeks`, tone: w >= 26 ? "good" : w >= 10 ? "warn" : "bad" }; };

function roundTo(c: Cents, step: Cents) { return Math.max(step, Math.round(c / step) * step); }

// ───────────────────────── Decision library ─────────────────────────

interface Def {
  title: string;
  /** null when it can go on the agenda, otherwise why not. */
  blocked(s: GameState): string | null;
  reading(s: GameState): string;
  build(s: GameState, rng: Rng): Omit<BoardDecision, "id" | "kind">;
  apply(s: GameState, co: Entity, d: BoardDecision, option: number, say: Say): void;
  /** How keen management is to raise it on its own (0 = only if you ask). */
  weight(s: GameState): number;
}

const opt = (label: string, hint: string, ...tags: Tag[]): BoardOption => ({ label, hint, tags });

const DEFS: Record<DecisionKind, Def> = {
  dividend: {
    title: "A dividend",
    blocked: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      if (quarterProfit(co) <= 0) return "No profit last quarter.";
      if (distributable(co) <= 0) return "No profits to pay out yet.";
      if (spareCash(s) <= 0) return "You need your cash for the bills.";
      return null;
    },
    reading: (s) => `Profit last quarter: ${fmt(quarterProfit(s.entities[s.mainCompanyId]!))}.`,
    weight: (s) => (cashWeeks(s) > 20 ? 3 : 1),
    build: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      const amount = Math.max(10_000, Math.floor(Math.min(distributable(co), Math.round(quarterProfit(co) * 0.6), spareCash(s)) / 10_000) * 10_000);
      const mine = stakeOf(co, s.holdingId);
      return {
        question: `Should ${co.name} pay a dividend?`,
        facts: [{ label: "Profit last quarter", value: fmt(quarterProfit(co)), tone: "good" }, { label: "Profits you may pay out", value: fmt(distributable(co)) }, cashFact(s)],
        options: [
          opt(`Pay ${fmt(amount)}`, `${fmt(Math.round(amount * mine))} reaches your wallet. Less cash for growth.`, "payout"),
          opt(`Pay ${fmt(Math.round(amount / 2))}`, "Some for the owners, some kept in the company.", "payout", "cash"),
          opt("Reinvest it", "Keeps the cash for new cafés and rainy days.", "growth", "cash"),
        ],
        pick: cashWeeks(s) > 20 ? 1 : 2, data: { amount },
      };
    },
    apply: (s, _co, d, o, say) => {
      if (o === 2) return;
      const co = s.entities[s.mainCompanyId]!;
      const amt = Math.min(Math.round(Number(d.data.amount) / (o === 0 ? 1 : 2)), distributable(co), groupMoney(s));
      if (amt > 0) raiseCash(s, co.id, amt);
      const err = amt > 0 ? payDividend(s, amt, say) : "nothing left to pay out";
      if (err) say(`💸 No dividend: ${err}`, "bad");
    },
  },

  price: {
    title: "Price",
    blocked: (s) => (s.executives?.cmo ? "Your CMO sets prices." : ownOpen(s).length ? null : "No open cafés."),
    reading: (s) => `Satisfaction: ${Math.round(satisfaction(s) * 100)} of 100 (${grade(satisfaction(s), 0.55, 0.75)}).`,
    weight: (s) => (util(s) > 0.85 || util(s) < 0.35 ? 2 : 0.6),
    build: (s) => {
      const u = util(s);
      const idx = avg(ownOpen(s).map((x) => x.menu.cappuccino.price / 100 / CITIES[x.city].cappuccinoPrice));
      return {
        question: "What should we do about our prices?",
        facts: [{ label: "Our prices vs the city norm", value: `${idx >= 1 ? "+" : ""}${Math.round((idx - 1) * 100)}%` }, { label: "Cafés busy", value: pct(u), tone: u > 0.85 ? "warn" : undefined }, { label: "Satisfaction", value: `${Math.round(satisfaction(s) * 100)} of 100` }],
        options: [
          opt("Raise prices 8%", "More per cup, but some guests go elsewhere.", "cash", "payout"),
          opt("Cut prices 8%", "More guests, thinner margins.", "growth"),
          opt("Keep prices", "Nothing changes."),
        ],
        pick: u > 0.85 ? 0 : u < 0.35 ? 1 : 2, data: {},
      };
    },
    apply: (s, _co, _d, o, say) => {
      if (o === 2) return;
      const f = o === 0 ? 1.08 : 0.92;
      for (const sh of ownOpen(s)) for (const e of Object.values(sh.menu)) e.price = Math.round((e.price * f) / 10) * 10;
      say(`💲 Prices ${o === 0 ? "up" : "down"} 8% in every café.`, "neutral");
    },
  },

  new_city: {
    title: "A new city",
    blocked: (s) => (ownOpen(s).length < 2 ? "Needs 2 cafés first." : CITY_IDS.every((c) => s.cities.includes(c)) ? "You're in every city." : null),
    reading: (s) => `Cafés: ${ownOpen(s).length} in ${s.cities.length} ${s.cities.length === 1 ? "city" : "cities"}.`,
    weight: (s) => (cashWeeks(s) > 30 && ownOpen(s).length >= 4 ? 1.2 : 0.3),
    build: (s, rng) => {
      const options = CITY_IDS.filter((c) => !s.cities.includes(c));
      const city: CityId = rng.pick(options);
      const c = CITIES[city];
      return {
        question: `Should we go to ${c.name}?`,
        facts: [{ label: "Coffee price there", value: `$${c.cappuccinoPrice.toFixed(2)} a cappuccino` }, { label: "Barista wage", value: `$${c.baristaWageHourly}/h` }, cashFact(s)],
        options: [
          opt(`Enter ${c.name} now`, "Opens the city and a small launch buzz; cafés still cost money.", "growth"),
          opt("Look again next year", "No cost now.", "cash"),
          opt("Stay focused", "Use the time to make current cafés better.", "cash", "people"),
        ],
        pick: cashWeeks(s) > 30 ? 0 : 1, data: { city },
      };
    },
    apply: (s, _co, d, o, say) => {
      if (o !== 0) return;
      const city = d.data.city as CityId;
      openCity(s, city);
      s.brand[city] = Math.max(s.brand[city] ?? 0, 0.05);
      say(`🌍 The board backs a move to ${CITIES[city].name}. The city is open to you.`, "good");
    },
  },

  campaign: {
    title: "A marketing push",
    blocked: (s) => (ownOpen(s).length ? null : "No open cafés."),
    reading: (s) => `Brand: ${Math.round(brandAvg(s) * 100)} of 100 (${grade(brandAvg(s), 0.25, 0.5)}).`,
    weight: (s) => (brandAvg(s) < 0.3 ? 1.5 : 0.5),
    build: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      const big = roundTo(Math.max(cents(3000), lastWeekRevenue(co)), 50_000);
      return {
        question: "Should we push the brand?",
        facts: [{ label: "Brand", value: `${Math.round(brandAvg(s) * 100)} of 100` }, { label: "Revenue last week", value: fmt(lastWeekRevenue(co)) }, cashFact(s)],
        options: [
          opt(`Big campaign (${fmt(big)})`, "Brand and awareness up about 5 points everywhere.", "growth"),
          opt(`Small campaign (${fmt(Math.round(big / 3))})`, "About 2 points.", "growth", "cash"),
          opt("No campaign", "Saves the money.", "cash", "payout"),
        ],
        pick: brandAvg(s) < 0.3 && cashWeeks(s) > 12 ? 1 : 2, data: { big },
      };
    },
    apply: (s, co, d, o, say) => {
      if (o === 2) return;
      const cost = o === 0 ? Number(d.data.big) : Math.round(Number(d.data.big) / 3);
      if (raiseCash(s, co.id, cost)) return say("📣 No campaign: there is not enough cash for it.", "bad");
      const lift = o === 0 ? 0.05 : 0.02;
      expense(co, "marketing", cost);
      for (const c of s.cities) s.brand[c] = Math.min(0.95, (s.brand[c] ?? 0) + lift);
      for (const sh of ownOpen(s)) sh.awareness = Math.min(0.97, sh.awareness + lift);
      say(`📣 Board-approved campaign: ${fmt(cost)}, brand +${Math.round(lift * 100)} everywhere.`, "good");
    },
  },

  staff_pay: {
    title: "Pay rise or bonus",
    blocked: (s) => (ownOpen(s).some((x) => x.staff.length) ? null : "No staff yet."),
    reading: (s) => `Morale: ${Math.round(morale(s) * 100)} of 100 (${grade(morale(s), 0.5, 0.7)}).`,
    weight: (s) => (morale(s) < 0.55 ? 2 : 0.4),
    build: (s) => {
      const weekWages = ownOpen(s).reduce((a, x) => a + x.staff.reduce((b, y) => b + y.hourlyWage * y.hoursPerWeek, 0), 0);
      return {
        question: "Should the team get more?",
        facts: [{ label: "Staff morale", value: `${Math.round(morale(s) * 100)} of 100`, tone: morale(s) < 0.5 ? "bad" : undefined }, { label: "Wages a week", value: fmt(weekWages) }, cashFact(s)],
        options: [
          opt("A 5% raise for everyone", "Morale up for good; costs every week.", "people"),
          opt(`A one-off bonus (${fmt(weekWages)})`, "A quick lift; fades.", "people", "cash"),
          opt("Nothing now", "Saves money; morale may slide.", "cash", "payout"),
        ],
        pick: morale(s) < 0.5 ? 1 : 2, data: { weekWages },
      };
    },
    apply: (s, co, d, o, say) => {
      if (o === 2) return;
      if (o === 1 && raiseCash(s, co.id, Number(d.data.weekWages))) return say("🤝 No bonus: there is not enough cash for it.", "bad");
      for (const sh of ownOpen(s)) for (const b of sh.staff) {
        if (o === 0) b.hourlyWage = Math.round(b.hourlyWage * 1.05);
        b.morale = Math.min(1, b.morale + (o === 0 ? 0.08 : 0.05));
      }
      if (o === 1) expense(co, "wages", Number(d.data.weekWages));
      say(o === 0 ? "🤝 Everyone gets a 5% raise." : "🤝 The team gets a one-off bonus.", "good");
    },
  },

  cut_costs: {
    title: "Cut the burn",
    blocked: (s) => (quarterProfit(s.entities[s.mainCompanyId]!) < 0 || cashWeeks(s) < 10 ? null : "Not needed: the company makes money."),
    reading: cashReading,
    weight: (s) => (quarterProfit(s.entities[s.mainCompanyId]!) < 0 ? 2.5 : 0),
    build: (s) => ({
      question: "Should we cut costs?",
      facts: [{ label: "Profit last quarter", value: fmt(quarterProfit(s.entities[s.mainCompanyId]!)), tone: "bad" }, cashFact(s)],
      options: [
        opt("Deep cuts", "An hour less every day and half the marketing.", "cash"),
        opt("Trim marketing", "Half the marketing, same hours.", "cash", "people"),
        opt("Hold on", "Keep investing and wait for it to turn.", "growth"),
      ],
      pick: cashWeeks(s) < 8 ? 0 : 1, data: {},
    }),
    apply: (s, _co, _d, o, say) => {
      if (o === 2) return;
      for (const sh of ownOpen(s)) {
        sh.marketingPerWeek = Math.round(sh.marketingPerWeek / 2);
        if (o === 0) sh.hoursPerDay = Math.max(6, sh.hoursPerDay - 1);
      }
      say(o === 0 ? "✂️ Deep cuts: shorter hours, half the marketing." : "✂️ Marketing halved.", "neutral");
    },
  },

  raise_money: {
    title: "Raise money",
    // A board only exists on the exchange, where nobody invests privately: this is about a loan.
    blocked: (s) => { const co = s.entities[s.mainCompanyId]!; return creditFirst(co) > 0 ? "First pay back your credit line." : lastWeekRevenue(co) > 0 ? null : "No sales yet."; },
    reading: cashReading,
    weight: (s) => (cashWeeks(s) < 10 ? 2 : 0.4),
    build: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      const loan = roundTo(lastWeekRevenue(co) * 8, 1_000_000);
      return {
        question: "Should we borrow money?",
        facts: [cashFact(s), { label: "Company value", value: fmt(valuation(s).equity) }, { label: "Debt", value: fmt(debtOf(co)) }],
        options: [
          opt(`A 10-year bank loan of ${fmt(loan)}`, "Keeps all shares; adds interest.", "growth", "payout"),
          opt("Not now", "No new money, no strings.", "cash"),
        ],
        // Without your answer nothing is borrowed.
        pick: 1, data: { loan, loanOnly: 1, years: 10 },
      };
    },
    apply: (s, co, d, o, say) => {
      // Meetings opened by an older version still have "Invite investors" as their first answer.
      if (o === (d.data.loanOnly ? 0 : 1)) { const r = takeLoan(s, co, Number(d.data.loan), Number(d.data.years ?? 5)); say(typeof r === "string" ? `🏦 The bank said no: ${r}` : `🏦 Loan of ${fmt(Number(d.data.loan))} approved at ${(r.annualRate * 100).toFixed(1)}%.`, typeof r === "string" ? "bad" : "good"); }
    },
  },

  pay_debt: {
    title: "Pay down debt",
    blocked: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      if (debtOf(co) <= 0) return "No debt.";
      return spareCash(s, 1.5) > 0 ? null : "Not enough spare cash.";
    },
    reading: (s) => `Debt: ${fmt(debtOf(s.entities[s.mainCompanyId]!))}.`,
    weight: (s) => (leverageRatio(bankView(s)) > 2.5 ? 2 : 0.5),
    build: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      const amount = roundTo(Math.min(debtOf(co), spareCash(s)), 10_000);
      const lev = leverageRatio(bankView(s));
      return {
        question: "Should we pay down debt?",
        facts: [{ label: "Debt", value: fmt(debtOf(co)) }, { label: "Debt / a year's EBITDA", value: Number.isFinite(lev) ? `${lev.toFixed(1)}×` : "—", tone: lev > 2.5 ? "warn" : undefined }, cashFact(s)],
        options: [
          opt(`Repay ${fmt(amount)}`, "Less interest, less cash.", "cash"),
          opt(`Repay ${fmt(Math.round(amount / 2))}`, "A middle way.", "cash", "growth"),
          opt("Keep the debt", "Cash stays free for growth.", "growth", "payout"),
        ],
        pick: lev > 2.5 ? 0 : 2, data: { amount },
      };
    },
    apply: (s, co, d, o, say) => {
      if (o === 2) return;
      let left = Math.max(0, Math.min(groupMoney(s), debtOf(co), Math.round(Number(d.data.amount) / (o === 0 ? 1 : 2))));
      raiseCash(s, co.id, left);
      const paid = left;
      if (co.creditLine && co.creditLine.drawn > 0) { const x = Math.min(left, co.creditLine.drawn); co.creditLine.drawn -= x; post(co, [["cash", -x], ["credit_line", x]]); left -= x; }
      for (const l of [...co.loans].sort((a, b) => b.annualRate - a.annualRate)) { if (left <= 0) break; const x = Math.min(left, l.balance); l.balance -= x; post(co, [["cash", -x], ["loans", x]]); left -= x; }
      co.loans = co.loans.filter((l) => l.balance > 0);
      say(`🏦 Paid back ${fmt(paid - left)} of debt.`, "good");
    },
  },

  star_exec: {
    title: "A star hire",
    blocked: (s) => execLocked(s) ?? (STAR_ROLES.some((r) => !s.executives?.[r]) ? null : "Every C-suite seat is filled."),
    reading: (s) => `C-suite: ${STAR_ROLES.filter((r) => s.executives?.[r]).length} of 4 seats filled.`,
    weight: () => 0.6,
    build: (s) => {
      const role = STAR_ROLES.find((r) => !s.executives?.[r])!;
      const star = execSalary(s, 0.85), inside = execSalary(s, 0.55);
      return {
        question: `Should we hire a star ${EXEC_INFO[role].title.toLowerCase()}?`,
        facts: [{ label: "What they'd do", value: EXEC_INFO[role].does }, cashFact(s)],
        options: [
          opt(`Hire the star (skill 85, ${fmt(star)}/wk)`, "Costs 1% of the company in shares on top of the pay.", "growth"),
          opt(`Promote from inside (skill 55, ${fmt(inside)}/wk)`, "Cheaper and the team likes it.", "people", "cash"),
          opt("No hire", "Saves the salary.", "cash", "payout"),
        ],
        pick: 2, data: { role },
      };
    },
    apply: (s, co, d, o, say) => {
      if (o === 2) return;
      const role = d.data.role as ExecRole;
      const skill = o === 0 ? 0.85 : 0.55;
      const salaryWeek = execSalary(s, skill);
      if (raiseCash(s, co.id, salaryWeek * SIGNING_WEEKS)) return say("🎩 No new face at the top: there is not enough cash for the signing bonus.", "bad");
      expense(co, "wages", salaryWeek * SIGNING_WEEKS);
      const name = o === 0 ? STAR_NAMES[hashOf(role + s.week) % STAR_NAMES.length]! : INSIDE_NAMES[hashOf(role + s.week) % INSIDE_NAMES.length]!;
      s.executives[role] = { id: `exec${s.nextId++}`, role, name, skill, salaryWeek, bio: o === 0 ? "Headhunted star." : "Promoted from your own ranks.", hiredWeek: s.week };
      if (o === 0) issueShares(s, co, "team", 0.01);
      say(`🎩 ${name} joins as ${EXEC_INFO[role].short}${o === 0 ? " (1% of the company in shares)" : ""}.`, "good");
    },
  },

  team_shares: {
    title: "Shares for the team",
    blocked: (s) => {
      const co = s.entities[s.mainCompanyId]!;
      if (ownOpen(s).length < 3) return "Needs 3 cafés.";
      if (stakeOf(co, "team") >= 0.05) return "The team already holds 5%.";
      return stakeOf(co, s.holdingId) - 0.03 < MIN_CONTROL ? "You'd drop below control." : null;
    },
    reading: (s) => `Team: ${Math.round(morale(s) * 100)} of 100 (${grade(morale(s), 0.5, 0.7)}).`,
    weight: () => 0.3,
    build: (s) => ({
      question: "Should the team own a piece of the company?",
      facts: [{ label: "Staff morale", value: `${Math.round(morale(s) * 100)} of 100` }, { label: "Your stake", value: pct(stakeOf(s.entities[s.mainCompanyId]!, s.holdingId)) }],
      options: [
        opt("Give 3%", "Morale up for good and fewer people leave; your stake shrinks.", "people"),
        opt("Give 1%", "A smaller gesture.", "people", "cash"),
        opt("None", "You keep every share.", "payout", "cash"),
      ],
      pick: morale(s) < 0.55 ? 1 : 2, data: {},
    }),
    apply: (s, co, _d, o, say) => {
      if (o === 2) return;
      issueShares(s, co, "team", o === 0 ? 0.03 : 0.01);
      for (const sh of ownOpen(s)) for (const b of sh.staff) b.morale = Math.min(1, b.morale + (o === 0 ? 0.12 : 0.05));
      for (const sh of ownOpen(s)) if (sh.manager) sh.manager.weeksEmployed += 0;
      say(`🤝 ${o === 0 ? "3%" : "1%"} of the company goes to the team.`, "good");
    },
  },

  research: {
    title: "A research project",
    blocked: (s) => (RESEARCH_IDS.some((id) => !researchBlocked(s, id)) ? null : s.research?.current ? "A project is already running." : "Nothing to research right now."),
    reading: (s) => `Projects done: ${RESEARCH_IDS.filter((id) => researched(s, id)).length} of ${RESEARCH_IDS.length}.`,
    weight: () => 0.6,
    build: (s) => {
      const open = RESEARCH_IDS.filter((id) => !researchBlocked(s, id)).sort((a, b) => RESEARCH[a].cost - RESEARCH[b].cost);
      const a = open[0]!, b = open[1] ?? open[0]!;
      return {
        question: "Which research should we fund?",
        facts: [cashFact(s), { label: "Cheapest open project", value: `${RESEARCH[a].label}, ${fmt(RESEARCH[a].cost)}` }],
        options: [
          opt(`${RESEARCH[b].label} (${fmt(RESEARCH[b].cost)}, ${RESEARCH[b].weeks} wk)`, RESEARCH[b].what, "growth"),
          opt(`${RESEARCH[a].label} (${fmt(RESEARCH[a].cost)}, ${RESEARCH[a].weeks} wk)`, RESEARCH[a].what, "growth", "cash"),
          opt("Not now", "Saves the money.", "cash", "payout"),
        ],
        pick: cashWeeks(s) > 20 ? 1 : 2, data: { a, b },
      };
    },
    apply: (s, _co, d, o, say) => {
      if (o === 2) return;
      const id = (o === 0 ? d.data.b : d.data.a) as (typeof RESEARCH_IDS)[number];
      if (!startResearch(s, id)) say(`🧪 The board funds ${RESEARCH[id].label}.`, "good");
    },
  },

  partnership: {
    title: "A partnership",
    blocked: (s) => (ownOpen(s).length < 2 ? "Needs 2 cafés." : s.modifiers.some((m) => m.label === PARTNER) ? "A delivery deal is already running." : null),
    reading: (s) => `Cafés busy: ${pct(util(s))}.`,
    weight: (s) => (util(s) < 0.5 ? 0.8 : 0.3),
    build: (s) => ({
      question: "Should we sign with a delivery app?",
      facts: [{ label: "Cafés busy", value: pct(util(s)) }, { label: "Their cut", value: "Packaging and fees raise cup costs by half" }],
      options: [
        opt("Sign for a year, every city", "+8% guests everywhere; dearer cups.", "growth"),
        opt(`Try it in ${CITIES[s.startCity].name}`, "Same deal, one city.", "growth", "cash"),
        opt("No", "Nothing changes.", "cash"),
      ],
      pick: util(s) < 0.5 ? 1 : 2, data: {},
    }),
    apply: (s, _co, _d, o, say) => {
      if (o === 2) return;
      const city = o === 1 ? s.startCity : undefined;
      s.modifiers.push({ kind: "demand", value: 1.08, weeksLeft: 52, label: PARTNER, ...(city ? { city } : {}) });
      s.modifiers.push({ kind: "cupCost", value: 1.5, weeksLeft: 52, label: PARTNER, ...(city ? { city } : {}) });
      say(`🛵 Delivery deal signed${city ? ` in ${CITIES[city].name}` : ""} for a year.`, "good");
    },
  },

  buy_rival: {
    title: "Buy a rival",
    blocked: (s) => (rivalTarget(s) ? (groupMoney(s) > rivalPrice(s, rivalTarget(s)!) * 0.6 ? null : "Not enough cash.") : "No rival chain in your cities."),
    reading: cashReading,
    weight: (s) => (rivalTarget(s) && cashWeeks(s) > 40 ? 0.7 : 0),
    build: (s) => {
      const r = rivalTarget(s)!;
      const price = rivalPrice(s, r);
      return {
        question: `Should we buy ${r.name} and close its cafés?`,
        facts: [{ label: "Their cafés in your cities", value: String(r.stores.filter((x) => s.cities.includes(x.city)).length) }, { label: "Their profit last week", value: fmt(r.lastWeekProfit), tone: r.lastWeekProfit < 0 ? "good" : undefined }, cashFact(s)],
        options: [
          opt(`Bid ${fmt(price)}`, "They accept; their guests look for a new café.", "growth"),
          opt(`Low bid ${fmt(Math.round(price * 0.6))}`, "About a 50% chance they say yes.", "growth", "cash"),
          opt("No", "Keep the cash.", "cash", "payout"),
        ],
        pick: 2, data: { id: r.id, price },
      };
    },
    apply: (s, co, d, o, say) => {
      if (o === 2) return;
      const r = s.rivalChains[String(d.data.id)];
      if (!r || r.status !== "active") return;
      const price = o === 0 ? Number(d.data.price) : Math.round(Number(d.data.price) * 0.6);
      if (o === 1 && !Rng.fromSeed(s.seed, `bid:${r.id}:${s.week}`).chance(0.5)) { say(`🙅 ${r.name} turns down your low bid.`, "bad"); return; }
      if (raiseCash(s, co.id, price)) return say("Not enough cash to complete the purchase.", "bad");
      post(co, [["fixed_assets", price], ["cash", -price]]);
      r.status = "defunct"; r.stores = [];
      say(`🏁 You bought ${r.name} for ${fmt(price)} and closed its cafés.`, "good");
    },
  },

  bean_quality: {
    title: "Bean quality",
    blocked: (s) => (ownOpen(s).length ? null : "No open cafés."),
    reading: (s) => `Satisfaction: ${Math.round(satisfaction(s) * 100)} of 100 (${grade(satisfaction(s), 0.55, 0.75)}).`,
    weight: (s) => (satisfaction(s) < 0.55 ? 1.2 : 0.3),
    build: (s) => ({
      question: "Should we change the beans?",
      facts: [{ label: "Satisfaction", value: `${Math.round(satisfaction(s) * 100)} of 100` }, { label: "Beans now", value: [...new Set(ownOpen(s).map((x) => BEAN_TIERS[x.beanTier].label))].join(", ") }],
      options: [
        opt("One tier better everywhere", "Happier guests; dearer beans.", "growth", "people"),
        opt("One tier cheaper everywhere", "Better margins; guests notice.", "cash", "payout"),
        opt("Keep the beans", "Nothing changes."),
      ],
      pick: satisfaction(s) < 0.55 ? 0 : 2, data: {},
    }),
    apply: (s, _co, _d, o, say) => {
      if (o === 2) return;
      const tiers: BeanTier[] = ["commodity", "specialty", "single_origin"];
      for (const sh of ownOpen(s)) sh.beanTier = tiers[Math.max(0, Math.min(2, tiers.indexOf(sh.beanTier) + (o === 0 ? 1 : -1)))]!;
      say(o === 0 ? "☕ Better beans in every café." : "☕ Cheaper beans in every café.", "neutral");
    },
  },

  opening_hours: {
    title: "Opening hours",
    blocked: (s) => (ownOpen(s).length ? null : "No open cafés."),
    reading: (s) => `Cafés busy: ${pct(util(s))}.`,
    weight: (s) => (util(s) > 0.85 || util(s) < 0.3 ? 1 : 0.2),
    build: (s) => ({
      question: "Should we change our opening hours?",
      facts: [{ label: "Cafés busy", value: pct(util(s)) }, { label: "Average hours a day", value: avg(ownOpen(s).map((x) => x.hoursPerDay)).toFixed(1) }],
      options: [
        opt("One hour longer everywhere", "More sales; more staff hours.", "growth"),
        opt("One hour shorter everywhere", "Lower costs; fewer guests.", "cash"),
        opt("Keep the hours", "Nothing changes."),
      ],
      pick: util(s) > 0.85 ? 0 : util(s) < 0.3 ? 1 : 2, data: {},
    }),
    apply: (s, _co, _d, o, say) => {
      if (o === 2) return;
      for (const sh of ownOpen(s)) sh.hoursPerDay = Math.max(6, Math.min(18, sh.hoursPerDay + (o === 0 ? 1 : -1)));
      say(`🕗 Every café opens an hour ${o === 0 ? "longer" : "shorter"}.`, "neutral");
    },
  },

  roastery: {
    title: "Our own roastery",
    blocked: (s) => (!researched(s, "roasting") ? "Research roasting first." : s.supply?.roastery ? "You have one." : ownOpen(s).length < 5 ? "Needs 5 cafés." : null),
    reading: (s) => `Cafés: ${ownOpen(s).length}.`,
    weight: (s) => (researched(s, "roasting") && !s.supply?.roastery && ownOpen(s).length >= 8 ? 1.2 : 0),
    build: (s) => {
      const city = s.hqCity ?? s.startCity;
      return {
        question: `Should we build a roastery in ${CITIES[city].name}?`,
        facts: [{ label: "Cost", value: fmt(roasteryBuildCost(city)) }, { label: "Cafés to supply", value: String(ownOpen(s).length) }, cashFact(s)],
        options: [
          opt("Build it now", "Cheaper beans for every café from next week.", "growth"),
          opt("Wait a year", "Keep the cash for now.", "cash"),
          opt("No roastery", "Keep buying beans.", "cash", "payout"),
        ],
        pick: ownOpen(s).length >= 8 ? 0 : 1, data: { city },
      };
    },
    apply: (s, co, d, o, say) => {
      if (o !== 0) return;
      const err = buildRoastery(s, co, d.data.city as (typeof CITY_IDS)[number]);
      say(err ? `🔥 Roastery not built: ${err}` : "🔥 The board approves your roastery.", err ? "bad" : "good");
    },
  },
};
export const BOARD_DECISIONS = DEFS;

const STAR_ROLES: ExecRole[] = ["coo", "cmo", "chro", "cfo"];
const STAR_NAMES = ["Valentina Rossi-Hart", "Julian Achterberg", "Naomi Takahashi", "Omar Haddad"];
const INSIDE_NAMES = ["Lucía Ferreira", "Ben Okoro", "Sanne Visser", "Diego Morales"];
const PARTNER = "Delivery app deal";

function rivalTarget(s: GameState) {
  return Object.values(s.rivalChains ?? {}).filter((r) => r.status === "active" && r.stores.some((x) => s.cities.includes(x.city)))
    .sort((a, b) => a.lastWeekProfit - b.lastWeekProfit)[0];
}
function rivalPrice(s: GameState, r: NonNullable<ReturnType<typeof rivalTarget>>): Cents {
  return r.stores.reduce((a, x) => a + cents(70_000 * Math.sqrt(CITIES[x.city].constructionIndex)), 0);
}

/** New shares for someone else (team, stars): dilutes everybody. */
export function issueShares(s: GameState, co: Entity, holder: string, stake: number): void {
  const n = Math.round((co.sharesOutstanding * stake) / (1 - stake));
  co.shareholders[holder] = (co.shareholders[holder] ?? 0) + n;
  co.sharesOutstanding += n;
}

// ───────────────────────── Meetings ─────────────────────────

export function newBoard(companyId: string, week: number): CompanyBoard {
  return { companyId, nextMeetingWeek: week + MEETING_EVERY, meeting: null, requested: null, autoVote: false, votes: 0, passed: 0, log: [] };
}

/** Items you can put on the next meeting's agenda, with the reading they rest on. */
export function agendaOptions(s: GameState, companyId: string = s.mainCompanyId) {
  const st = startupOf(s, companyId);
  if (st) return startupAgenda(s, st);
  const lc = listedOf(s, companyId);
  if (lc) return listedAgenda(s, lc);
  const decided = ownPrivate(s, companyId) ? boardOf(s, companyId)?.decided ?? {} : {};
  return (Object.keys(DEFS) as DecisionKind[]).map((kind) => {
    const d = DEFS[kind];
    const last = decided[kind];
    const wait = last !== undefined ? last + OWNER_COOLDOWN - s.week : 0;
    const blocked = wait > 0 ? `Decided recently: again in ${wait} week${wait === 1 ? "" : "s"}.` : d.blocked(s);
    return { kind, title: d.title, reading: blocked ? `Not now: ${blocked}` : d.reading(s), blocked };
  }).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked));
}

function makeDecision(s: GameState, kind: string, rng: Rng, yours = false, companyId = s.mainCompanyId): BoardDecision {
  const st = startupOf(s, companyId);
  if (st) return buildStartupDecision(s, st, kind, yours);
  const lc = listedOf(s, companyId);
  if (lc) return buildListedDecision(s, lc, kind, yours);
  return { id: `bd${s.nextId++}`, kind, ...DEFS[kind as DecisionKind].build(s, rng), ...(yours ? { yours } : {}) };
}

export function openMeeting(s: GameState, board: CompanyBoard, special = false): Meeting {
  const rng = Rng.fromSeed(s.seed, `board:${board.companyId}:${s.week}`);
  const st = startupOf(s, board.companyId);
  const lc = listedOf(s, board.companyId);
  // A seat you earned (5%+) takes effect at this meeting.
  if (lc) lc.seated = yourStake(s, lc) >= LISTED_SEAT_FROM;
  const kinds: string[] = st ? startupMeetingKinds(s, st, rng) : lc ? listedMeetingKinds(s, lc, rng) : [];
  if (!st && !lc) {
  const pool = (Object.keys(DEFS) as DecisionKind[]).filter((k) => !DEFS[k].blocked(s) && k !== board.requested);
  const n = rng.int(1, 2);
  for (let i = 0; i < n && pool.length; i++) {
    const w = pool.map((k) => DEFS[k].weight(s));
    const total = w.reduce((a, b) => a + b, 0);
    if (total <= 0) break;
    let r = rng.range(0, total), idx = 0;
    while (r > w[idx]! && idx < pool.length - 1) { r -= w[idx]!; idx++; }
    kinds.push(pool.splice(idx, 1)[0]!);
  }
  }
  const decisions = kinds.map((k) => makeDecision(s, k, rng, false, board.companyId));
  if (board.requested && !requestBlocked(s, board.companyId, board.requested)) decisions.push(makeDecision(s, board.requested, rng, true, board.companyId));
  board.requested = null;
  const quarter = Math.floor((s.week % 52) / 13) + 1;
  const m: Meeting = { id: lc ? `mt-${lc.id}-${s.week}` : `mt${s.nextId++}`, special, title: special ? "Special meeting" : `Board meeting, quarter ${quarter}`, quarter, decisions, weeksLeft: special ? 2 : MEETING_WAITS, openedWeek: s.week };
  board.meeting = decisions.length ? m : null;
  return m;
}

/** What the representative votes for: the best option that can win, seen the sharper the better they are. */
export function repChoice(s: GameState, companyId: string, d: BoardDecision): number {
  const skill = s.executives.rep?.skill ?? 0, rng = Rng.fromSeed(s.seed, `rep:${companyId}:${d.id}`);
  const worth = optionWorth(s, companyId, d, (tags) => timing(s, companyId, tags)).map((x) => x + rng.normal(0, (1 - skill) * 0.12));
  return worth.reduce((best, x, i) => ((i === d.pick || tally(s, companyId, d, i).passed) && x > worth[best]! ? i : best), d.pick);
}

/** Vote on every decision of the open meeting. `choices` null = the board decides without you. `rep`: your representative votes. */
export function voteMeeting(s: GameState, companyId: string, choices: number[] | null, say: Say, rep = false): string | null {
  const board = boardOf(s, companyId);
  const m = board?.meeting;
  if (!board || !m) return "No meeting is open.";
  const co = s.entities[companyId];
  const st = startupOf(s, companyId);
  const lc = listedOf(s, companyId);
  const holds = st ? (st.shareholders[s.holdingId] ?? 0) > 0 : lc ? (lc.holders[s.holdingId] ?? 0) > 0 : true;
  const quiet = (!!st || !!lc) && !yourSeats(s, companyId) && !holds;
  const lines: string[] = [];
  const show = !quiet;
  m.decisions.forEach((d, i) => {
    const mine = choices?.[i] ?? d.pick;
    const t = tally(s, companyId, d, mine);
    const chosen = t.passed ? mine : d.pick;
    if (choices) { board.votes++; if (t.passed) board.passed++; }
    const fit = situationFit(s, companyId, d.options[chosen]?.tags ?? [], Rng.fromSeed(s.seed, `fit:${companyId}:${d.id}`));
    const effect: PendingEffect = {
      releaseWeek: s.week + (listedCompany(s, companyId) ? Rng.fromSeed(s.seed, `lag:${d.id}`).int(1, 2) : 1),
      companyId, question: d.question, choice: d.options[chosen]!.label, fit, voted: !!choices, outvoted: !!choices && mine !== chosen, ...(rep ? { rep } : {}),
    };
    const record = rep && s.executives.rep ? (s.executives.rep.record ??= { votes: 0, turned: 0, gain: 0, sold: 0 }) : null;
    if (record) { record.votes++; if (chosen !== d.pick) record.turned++; }
    if (st) {
      const b = applyStartupDecision(s, st, d, chosen, say, fit);
      if (b) effect.bump = b;
    } else if (lc) {
      const b = listedEffect(lc, d.kind, chosen, fit);
      if (b) effect.listed = b;
    } else {
      DEFS[d.kind as DecisionKind].apply(s, co!, d, chosen, say);
      effect.mood = fit * 0.05;
    }
    if (st && st.status !== "active") { effect.bump = undefined; if (record) record.sold++; }
    (s.boardPending ??= []).push(effect);
    if (ownPrivate(s, companyId)) (board.decided ??= {})[d.kind] = s.week;
    if (show) recordOutcome(s, companyId, d, chosen, fit, t, !!choices, mine, rep);
    lines.push(`${titleOf(s, companyId, d.kind)}: "${d.options[chosen]!.label}"${choices && mine !== chosen ? " (you were outvoted)" : ""}`);
  });
  const text = `${m.title} — ${lines.join("; ")}.`;
  board.log.unshift({ week: s.week, text });
  board.log = board.log.slice(0, 12);
  board.meeting = null;
  void text;
  return null;
}

// ───────────────────────── Outcomes ─────────────────────────

/**
 * How well an option suits the company right now, about −1 (bad timing) to +1 (a great call).
 * Growth helps when there's room and demand; saving helps when cash is tight; payouts hurt then.
 */
export const situationFit = (s: GameState, companyId: string, tags: Tag[], rng: Rng): number => Math.max(-1, Math.min(1, timing(s, companyId, tags) + rng.normal(0, 0.3)));
/** The same without the luck: what a good reader of the numbers can know. */
export function timing(s: GameState, companyId: string, tags: Tag[]): number {
  const st = startupOf(s, companyId);
  let tight: boolean, room: boolean, people: boolean, demand: boolean;
  const lc = listedOf(s, companyId);
  if (st) {
    const w = runwayWeeks(st);
    tight = w < 20; room = w > 45; people = st.team < 45; demand = st.market >= 55 && st.product >= 50;
  } else if (lc) {
    ({ tight, room, people, demand } = listedSituation(lc));
  } else {
    const cw = cashWeeks(s);
    tight = cw < 8; room = cw > 26; people = ownOpen(s).length > 0 && satisfaction(s) < 0.6; demand = util(s) > 0.75 || (valuation(s).growth ?? 0) > 0.03;
  }
  let f = 0;
  for (const t of tags) {
    if (t === "growth") f += (demand ? 0.35 : -0.2) + (tight ? -0.4 : room ? 0.1 : 0);
    else if (t === "cash") f += tight ? 0.45 : room ? -0.2 : 0.05;
    else if (t === "payout") f += room ? 0.25 : tight ? -0.55 : -0.05;
    else if (t === "people") f += people ? 0.4 : -0.05;
  }
  return tags.length ? f / Math.sqrt(tags.length) : (tight ? -0.1 : 0);
}

export function companyValue(s: GameState, companyId: string): Cents {
  const st = startupOf(s, companyId);
  if (st) return st.status === "active" ? startupValue(st) : (st.exit?.value ?? 0);
  const lc = listedOf(s, companyId);
  if (lc) return marketCap(lc);
  return valuation(s).equity;
}
export function companyLogo(s: GameState, companyId: string): { icon: string; color: string } {
  const st = startupOf(s, companyId);
  return st ? logoOf(st) : listedOf(s, companyId)?.logo ?? { icon: "☕", color: "#c8873a" };
}

/** Listed companies take 1–2 weeks before the market prices a decision in. */
function listedCompany(s: GameState, companyId: string): boolean {
  return !!listedOf(s, companyId);
}

const verdict = (fit: number): BoardOutcome["direction"] => (fit > 0.25 ? "up" : fit < -0.25 ? "down" : "flat");

/** Right after the vote you only learn whether it looked like a good call. */
function recordOutcome(s: GameState, companyId: string, d: BoardDecision, chosen: number, fit: number, t: VoteResult, voted: boolean, mine: number, rep = false): void {
  const st = startupOf(s, companyId);
  const name = boardName(s, companyId);
  const label = d.options[chosen]!.label;
  const outvoted = voted && mine !== chosen;
  const sold = !!st && st.status !== "active";
  const direction = sold ? "up" : verdict(fit);
  const headline = sold ? `${name} is sold`
    : outvoted ? `The board outvotes you: "${label}"`
    : direction === "up" ? `"${label}" looks like a good call`
    : direction === "down" ? `"${label}" looks like a bad call`
    : `${name} goes with "${label}"`;
  const body = sold ? "The money lands in your wallet." : direction === "up" ? "The timing feels right." : direction === "down" ? "The timing feels wrong." : "Hard to say if it will matter.";
  const value = companyValue(s, companyId);
  const o: BoardOutcome = {
    week: s.week, companyId, company: name, logo: companyLogo(s, companyId), question: d.question, choice: label,
    headline, body: `${body} What it does shows in next week's paper.`,
    votes: ownPrivate(s, companyId) ? "Your decision as the owner." : `${t.passed ? t.forSeats : seatsOf(s, companyId) - t.forSeats} of ${seatsOf(s, companyId)} votes.${rep ? ` ${s.executives.rep!.name} voted for you.` : ""}`, voted, outvoted, ...(rep ? { rep } : {}), valueBefore: value, valueAfter: value, direction,
  };
  (s.boardResults ??= []).push(o);
}

/** Weekly: the effects of earlier decisions hit the company and make the paper. */
export function releaseBoardEffects(s: GameState, say: Say): void {
  const due = (s.boardPending ?? []).filter((p) => p.releaseWeek <= s.week);
  if (!due.length) return;
  s.boardPending = (s.boardPending ?? []).filter((p) => p.releaseWeek > s.week);
  for (const p of due) {
    const st = startupOf(s, p.companyId);
    if (st && st.status !== "active") continue;
    const board = boardOf(s, p.companyId);
    if (!board) continue;
    const before = companyValue(s, p.companyId), partBefore = yourPart(s, p.companyId);
    const metersBefore = st ? (startupMeters(st) as unknown as Record<string, number>) : null;
    const lc = listedOf(s, p.companyId);
    if (st && p.bump) applyBump(st, p.bump);
    // While someone pays a fixed price for every share, a vote changes nothing about it.
    if (lc && p.listed && lc.story?.kind !== "bid") priceIn(s, lc, p.listed);
    if (!st && !lc && p.mood) board.mood = Math.max(-0.2, Math.min(0.2, (board.mood ?? 0) + p.mood));
    const after = companyValue(s, p.companyId);
    if (p.rep && s.executives.rep) (s.executives.rep.record ??= { votes: 0, turned: 0, gain: 0, sold: 0 }).gain += yourPart(s, p.companyId) - partBefore;
    const held = st ? (st.shareholders[s.holdingId] ?? 0) > 0 : lc ? (lc.holders[s.holdingId] ?? 0) > 0 : true;
    if (!held) continue;
    const name = boardName(s, p.companyId);
    const change = before > 0 ? (after - before) / before : 0;
    const dir = change > 0.015 ? "up" : change < -0.015 ? "down" : "flat";
    const pct = `${Math.abs(Math.round(change * 1000) / 10)}%`;
    const reaction = dir === "flat" ? (st ? "Investors barely noticed." : "The market barely noticed.")
      : dir === "up" ? (p.fit > 0.45 ? `Good timing: value up ${pct}.` : `Investors liked it: value up ${pct}.`)
      : (p.fit < -0.45 ? `Bad timing: value down ${pct}.` : `Investors were wary: value down ${pct}.`);
    const moved: string[] = [];
    if (st && metersBefore) {
      const now = startupMeters(st) as unknown as Record<string, number>;
      for (const k of ["team", "product", "market", "traction"]) if (now[k] !== metersBefore[k]) moved.push(`${k[0]!.toUpperCase()}${k.slice(1)} went from ${metersBefore[k]} to ${now[k]}.`);
    }
    const headline = dir === "up" ? `${name}: "${p.choice}" pays off` : dir === "down" ? `${name}: "${p.choice}" backfires` : `${name}: "${p.choice}"`;
    lc?.news.unshift({ week: s.week, text: headline, move: change });
    say(`🏛️ ${headline}. ${reaction}`, dir === "down" ? "bad" : dir === "up" ? "good" : "neutral", {
      headline, body: [`${p.question}`, reaction, ...moved].join(" "), company: name, logo: companyLogo(s, p.companyId), tag: st ? undefined : "Your company",
      kind: "vote", badge: p.voted && !p.rep ? "vote" : "hold", move: change, section: st ? "startups" : lc ? "markets" : "coffee", importance: (p.voted && !p.rep ? 55 : 30) + Math.min(25, Math.abs(change) * 200), ...(st ? { startupId: st.id } : {}), ...(lc ? { listedId: lc.id, tag: lc.ticker } : {}),
    });
  }
}

/** Put one item on the next meeting (or the open one, if it has room). */
function requestBlocked(s: GameState, companyId: string, kind: string): string | null {
  const o = agendaOptions(s, companyId).find((x) => x.kind === kind);
  return o ? o.blocked : "Unknown item.";
}
function titleOf(s: GameState, companyId: string, kind: string): string {
  if (kind === "buyout") return "A takeover offer";
  return agendaOptions(s, companyId).find((o) => o.kind === kind)?.title ?? kind;
}

export function requestItem(s: GameState, companyId: string, kind: string): string | null {
  const board = boardOf(s, companyId);
  if (!board) return "No board.";
  if (startupOf(s, companyId) && !yourSeats(s, companyId)) return "You need a board seat (10%+) to set the agenda.";
  if (listedOf(s, companyId) && !yourSeats(s, companyId)) return "You need a board seat (5%+, from the next meeting) to set the agenda.";
  const why = requestBlocked(s, companyId, kind);
  if (why) return why;
  if (ownPrivate(s, companyId)) {
    // No board yet: the decision is yours, right now.
    const d = makeDecision(s, kind, Rng.fromSeed(s.seed, `own:${s.week}:${kind}`), true, companyId);
    if (board.meeting) {
      if (board.meeting.decisions.some((x) => x.kind === kind)) return "You're already deciding that.";
      board.meeting.decisions.push(d);
    } else board.meeting = { id: `mt${s.nextId++}`, special: true, title: "Your decision", quarter: Math.floor((s.week % 52) / 13) + 1, decisions: [d], weeksLeft: 2, openedWeek: s.week };
    return null;
  }
  if (board.meeting && board.meeting.decisions.length < 3 && !board.meeting.decisions.some((d) => d.yours)) {
    if (board.meeting.decisions.some((d) => d.kind === kind)) return "That's already on the agenda.";
    board.meeting.decisions.push(makeDecision(s, kind, Rng.fromSeed(s.seed, `req:${s.week}:${kind}`), true, companyId));
    return null;
  }
  board.requested = kind;
  return null;
}

/** Does an open meeting wait for your vote? Selling a whole company is always yours to decide, also when other meetings go on without you. */
export const waitsForYou = (s: GameState, b: CompanyBoard): boolean => !!b.meeting && !repVotes(s, b) && (!b.autoVote || b.meeting.decisions.some((d) => d.kind === "buyout"));

/** Weekly: open meetings when due, let late ones decide without you. */
export function allBoards(s: GameState): CompanyBoard[] {
  return [...Object.values(s.boards ?? {}), ...Object.values(s.startups ?? {}).filter((x) => x.status === "active").map((x) => x.board), ...Object.values(s.exchange?.companies ?? {}).map((x) => x.board)];
}

const repMeeting = (s: GameState, b: CompanyBoard, say: Say) => voteMeeting(s, b.companyId, b.meeting!.decisions.map((d) => repChoice(s, b.companyId, d)), say, true);

export function runBoards(s: GameState, say: Say): void {
  releaseBoardEffects(s, say);
  for (const b of Object.values(s.boards ?? {})) if (b.mood) b.mood = Math.abs(b.mood) < 0.002 ? 0 : b.mood * 0.96;
  for (const board of allBoards(s)) {
    const st = startupOf(s, board.companyId);
    if (st && st.status !== "active") continue;
    const lcb = listedOf(s, board.companyId);
    if (lcb && !(lcb.holders[s.holdingId] || fundSharesIn(s, lcb.holders))) {
      // You have nothing in it: the exchange itself tells what such boards decide.
      board.meeting = null;
      if (s.week >= board.nextMeetingWeek) board.nextMeetingWeek = s.week + MEETING_EVERY;
      continue;
    }
    const absent = (!!st || !!lcb) && yourSeats(s, board.companyId) === 0;
    if (board.meeting) {
      board.meeting.weeksLeft -= 1;
      if (!absent && repVotes(s, board)) repMeeting(s, board, say);
      else if (absent || !waitsForYou(s, board) || board.meeting.weeksLeft <= 0) voteMeeting(s, board.companyId, null, say);
      continue;
    }
    if (ownPrivate(s, board.companyId)) continue;
    if (s.week >= board.nextMeetingWeek) {
      board.nextMeetingWeek = s.week + MEETING_EVERY;
      const m = openMeeting(s, board);
      if (board.meeting) {
        if (!absent && repVotes(s, board)) repMeeting(s, board, say);
        else if (absent || board.autoVote) voteMeeting(s, board.companyId, null, say);
        else say(`🏛️ ${m.title} of ${boardName(s, board.companyId)}: ${m.decisions.length} decision${m.decisions.length === 1 ? "" : "s"} wait${m.decisions.length === 1 ? "s" : ""} for your vote (${m.weeksLeft} weeks).`, "neutral");
      }
    }
  }
}

// ───────────────────────── Net worth ─────────────────────────

export interface NetWorthPart { id: string; label: string; value: Cents; kind: "company" | "wallet" | "startups" | "shares" | "group" | "funds" }
export function netWorthParts(s: GameState): NetWorthPart[] {
  const co = s.entities[s.mainCompanyId]!;
  const holding = s.entities[s.holdingId]!;
  return [
    // Listed: what the market pays for your shares. Private: what an investor would pay.
    { id: co.id, label: co.name, value: s.ownListing ? s.ownListing.price * (co.shareholders[s.holdingId] ?? 0) : Math.round(valuation(s).equity * stakeOf(co, s.holdingId)), kind: "company" },
    { id: "wallet", label: "Wallet", value: holding.ledger.cash, kind: "wallet" },
    ...(s.startups && Object.keys(s.startups).length ? [{ id: "startups", label: "Startups", value: startupStakes(s).reduce((a, x) => a + x.value, 0), kind: "startups" as const }] : []),
    ...(listedStakes(s).length ? [{ id: "shares", label: "Shares", value: listedStakes(s).reduce((a, x) => a + x.value, 0), kind: "shares" as const }] : []),
    ...(Object.keys(s.group ?? {}).length ? [{ id: "group", label: "Group companies", value: groupValue(s), kind: "group" as const }] : []),
    ...(activeFunds(s).length ? [{ id: "funds", label: "Funds", value: fundsValue(s), kind: "funds" as const }] : []),
  ];
}
/** Always the same order, so everything keeps its place in the ring. */
const IN_ORDER: GroupKind[] = ["dining", "hotels", "property", "ai", "stores", "sports", "air", "energy", "mega", "industry"];
export type WorthId = GroupKind | "coffee" | "cash" | Exclude<NetWorthPart["kind"], "company">;
/** The group taken apart: the cafés, every company it owns and the cash of all of them. Together exactly what the group is worth. */
export function groupParts(s: GameState): { id: GroupKind | "coffee" | "cash"; value: Cents }[] {
  const co = s.entities[s.mainCompanyId]!, purse = (id: string, most: Cents, times = 1) => Math.min(Math.max(0, most), Math.round(Math.max(0, s.entities[id]!.ledger.cash) * times));
  const sisters = IN_ORDER.flatMap((id) => { const company = groupCompanyId(s, id); if (!company) return []; const all = groupCoValue(s, id), cash = purse(company, all); return [{ id, value: all - cash, cash }]; });
  const own = valuation(s).equity - sisters.reduce((a, x) => a + x.value + x.cash, 0), cash = purse(co.id, own, 1 + (s.boards?.[co.id]?.mood ?? 0));
  return [{ id: "coffee" as const, value: own - cash }, ...sisters.map(({ id, value }) => ({ id, value })), { id: "cash" as const, value: cash + sisters.reduce((a, x) => a + x.cash, 0) }];
}
/** Your wealth in small parts: your share of everything in the group, at what the market or an investor pays, and what you hold outside it. */
export function worthSplit(s: GameState): { group: { id: WorthId; value: Cents }[]; outside: { id: WorthId; value: Cents }[] } {
  const all = netWorthParts(s), total = all.find((p) => p.kind === "company")!.value, parts = groupParts(s), whole = parts.reduce((a, p) => a + p.value, 0);
  const group = whole > 0 ? parts.map((p) => ({ id: p.id, value: Math.round((p.value / whole) * total) })) : [{ id: "coffee" as const, value: total }];
  // Cents lost in rounding go to the biggest part, so the list always adds up.
  group.reduce((a, p) => (p.value > a.value ? p : a)).value += total - group.reduce((a, p) => a + p.value, 0);
  return { group, outside: all.flatMap((p) => (p.kind === "company" ? [] : [{ id: p.kind, value: p.value }])) };
}
export const netWorth = (s: GameState) => netWorthParts(s).reduce((a, p) => a + p.value, 0);

export function recordNetWorth(s: GameState): void {
  const parts = Object.fromEntries(netWorthParts(s).map((p) => [p.id, p.value]));
  s.netWorthHistory = [...(s.netWorthHistory ?? []), { week: s.week, total: netWorth(s), parts }].slice(-104);
}

