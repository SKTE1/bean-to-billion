import { bankCo } from "./banking";
import { GROUP_KINDS, groupCompanyId, type GroupKind } from "./bids";
import { bankTakesAll, buildPay, buildSites, siteOf, type Site } from "./buildPay";
import { groupMoney, weeklySurplus } from "./groupCash";
import { billOf, inWork, megaTitle, partName } from "./mega";
import type { Cents } from "./money";
import { MONUMENTS, monumentLoan, ownedIds, type LandmarkId } from "./monuments";
import type { Entity, GameState, Loan } from "./types";

/** Everything your companies owe, in one list: loans of the bank, what the bank paid of your buildings, what the builders still get, and the city. */
export type DebtKind = GroupKind | "monuments" | "company" | "credit";
export interface Debt {
  id: string; kind: DebtKind; name: string; balance: Cents;
  /** What it was at the start. */
  start: Cents;
  perWeek: Cents; weeksLeft: number;
  /** A year, with what the bank adds now; and what that is in a week. */
  rate: number; interest: Cents;
  lender: "bank" | "builders" | "city";
  /** How you pay it off: a building, a monument, or the mortgage and loans of a company. */
  siteId?: string; monument?: LandmarkId; mortgage?: boolean; main?: boolean;
}
/** Sites that still go up while the bank or the builders wait for a part: that becomes a debt on the day they open. */
export interface DebtToCome { id: string; kind: DebtKind; name: string; balance: Cents; inWeeks: number; perWeek: Cents; weeks: number; rate: number; bank: boolean }

const kindOfCo = (s: GameState, e: Entity): DebtKind => GROUP_KINDS.find((k) => groupCompanyId(s, k) === e.id) ?? "company";
const rateOf = (l: Loan) => l.annualRate + (l.penalty ?? 0);
const short = (c: Cents): string => { const d = c / 100; return d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1e3)}K` : `$${Math.round(d).toLocaleString("en-US")}`; };

export function allDebts(s: GameState): Debt[] {
  const cities = new Map<string, LandmarkId>(), out: Debt[] = [];
  for (const id of ownedIds(s)) { const l = monumentLoan(s, id); if (l) cities.set(l.id, id); }
  for (const e of Object.values(s.entities)) {
    if (e.kind !== "company") continue;
    const kind = kindOfCo(s, e);
    for (const l of e.loans) {
      if (l.balance <= 0) continue;
      const city = cities.get(l.id), site = l.site ? siteOf(s, l.site) : undefined, rate = rateOf(l);
      const base = { id: l.id, balance: l.balance, start: Math.max(l.principal, l.balance), perWeek: Math.min(l.weeklyPayment, l.balance), weeksLeft: l.weeksLeft, rate, interest: Math.round((l.balance * rate) / 52) };
      if (city) out.push({ ...base, kind: "monuments", name: MONUMENTS[city].name, lender: "city", monument: city });
      else if (l.site) out.push({ ...base, kind, name: site?.name ?? "A building", lender: l.builder ? "builders" : "bank", siteId: l.site });
      else if (l.secured) out.push({ ...base, kind, name: "Mortgage on your buildings", lender: "bank", mortgage: true });
      else out.push({ ...base, kind, name: `Loan of ${short(l.principal)}`, lender: "bank", ...(e.id === s.mainCompanyId ? { main: true } : {}) });
    }
    const cl = e.creditLine;
    if (!cl || cl.drawn <= 0) continue;
    const interest = Math.round((cl.drawn * cl.annualRate) / 52);
    out.push({ id: `credit:${e.id}`, kind: "credit", name: "Credit line", balance: cl.drawn, start: cl.limit, perWeek: interest, weeksLeft: 0, rate: cl.annualRate, interest, lender: "bank", ...(e.id === s.mainCompanyId ? { main: true } : {}) });
  }
  return out.sort((a, b) => b.balance - a.balance);
}

export function debtsToCome(s: GameState): DebtToCome[] {
  const out: DebtToCome[] = [], sites = new Map(buildSites(s).map((x) => [x.id, x])), add = (kind: DebtKind, id: string) => {
    const x: Site | undefined = sites.get(id), w = x?.status === "building" ? x.works : null, later = w?.later ?? 0;
    if (!x || !w || later <= 0) return;
    const p = buildPay(s, x.city, x.buildCost, w.weeksLeft, !!w.bank, x.years), perWeek = w.bank ? Math.round((p.backPerWeek * later) / Math.max(1, p.later)) : w.perWeek;
    out.push({ id, kind, name: x.name, balance: later, inWeeks: w.weeksLeft, perWeek, weeks: w.bank ? x.years * 52 : Math.ceil(later / Math.max(1, w.perWeek)), rate: w.bank ? p.rate : 0, bank: !!w.bank });
  };
  for (const id of Object.keys(s.hotels ?? {})) add("hotels", id);
  for (const id of Object.keys(s.buildings ?? {})) add("property", id);
  for (const d of [...(s.ai?.datacenters ?? []), ...(s.ai?.extras ?? [])]) add("ai", d.id);
  return out.sort((a, b) => a.inWeeks - b.inWeeks);
}

/** Something you ordered and still pay every week, from your balance. */
export interface Bill { id: string; name: string; perWeek: Cents; left: Cents; weeks: number }
/** A payment for some weeks, from a week on. */
export interface Flow { perWeek: Cents; from: number; weeks: number }
export interface BillsAhead {
  list: Bill[]; perWeek: Cents; left: Cents; weeks: number;
  /** What your companies keep in a week, before these bills. */
  earn: Cents;
  /** What the balance does in a week with all of it. */
  keeps: Cents;
  /** Weeks until your balance is empty, when that is before the last bill. */
  empty: number | null;
  /** What the bank can take over of it. */
  bank: ReturnType<typeof bankTakesAll>;
}
/** The first week your balance would be empty, up to `weeks` from now. */
const emptyIn = (have: Cents, earn: Cents, flows: readonly Flow[], weeks: number): number | null => {
  for (let w = 0; w < weeks; w++) if ((have += earn - flows.reduce((a, f) => a + (w >= f.from && w < f.from + f.weeks ? f.perWeek : 0), 0)) < 0) return w;
  return null;
};
/** What still leaves your balance for what is going up: a big order takes a fifth at once, and the rest week by week. */
export function billsAhead(s: GameState): BillsAhead {
  const owing = new Map(Object.values(s.entities).flatMap((e) => e.loans.flatMap((l): [string, Loan][] => (l.site && l.builder ? [[l.site, l]] : []))));
  const list: Bill[] = buildSites(s).flatMap((x): Bill[] => {
    const w = x.status === "building" ? x.works : null, own = w ? w.toPay + (w.bank ? 0 : w.later ?? 0) : 0;
    if (w) return own > 0 && w.perWeek > 0 ? [{ id: x.id, name: x.name, perWeek: w.perWeek, left: own, weeks: Math.ceil(own / w.perWeek) }] : [];
    const l = owing.get(x.id);
    return l && l.balance > 0 ? [{ id: x.id, name: x.name, perWeek: l.weeklyPayment, left: l.balance, weeks: Math.ceil(l.balance / Math.max(1, l.weeklyPayment)) }] : [];
  });
  for (const p of s.mega?.projects ?? []) for (const q of inWork(p)) if (!q.paused && q.cost > q.paid) list.push({ id: `${p.kind}.${q.id}`, name: `${partName(p.kind, q.id)}, ${megaTitle(p)}`, perWeek: billOf(q), left: q.cost - q.paid, weeks: Math.max(1, q.weeks - q.done) });
  list.sort((a, b) => b.perWeek - a.perWeek);
  const sum = (f: (b: Bill) => number) => list.reduce((a, b) => a + f(b), 0), perWeek = sum((b) => b.perWeek), weeks = Math.max(0, ...list.map((b) => b.weeks));
  // Halls that get new chips earn nothing: then only the last week tells what comes in. Else a week with bad luck must not count too much.
  const still = s.ai?.datacenters.some((d) => d.swap && d.status === "building"), keeps = Math.min(weeklySurplus(s), weeklySurplus(s, still ? 1 : 4)), earn = keeps + perWeek;
  return { list, perWeek, left: sum((b) => b.left), weeks, earn, keeps, empty: emptyIn(groupMoney(s), earn, flowsOf(s, list), weeks), bank: bankTakesAll(s) };
}
/** The bills, and what the bank wants back once a site it paid for is ready. */
const flowsOf = (s: GameState, list: readonly Bill[]): Flow[] => [...list.map((b) => ({ perWeek: b.perWeek, from: 0, weeks: b.weeks })), ...debtsToCome(s).filter((d) => d.bank).map((d) => ({ perWeek: d.perWeek, from: d.inWeeks, weeks: d.weeks }))];
/** Weeks until your balance is empty if you order this as well, or null when you can carry it. */
export function emptyWith(s: GameState, first: Cents, more: readonly Flow[]): number | null {
  const b = billsAhead(s);
  return emptyIn(groupMoney(s) - first, b.earn, [...flowsOf(s, b.list), ...more], Math.min(260, Math.max(b.weeks, ...more.map((f) => f.from + f.weeks))));
}

/** What you owe in the coming years if you borrow nothing more, once every quarter, with what still becomes a debt. */
export function debtAhead(s: GameState, debts = allDebts(s), soon = debtsToCome(s)): [number, Cents][] {
  const loans = [...debts.map((d) => ({ from: 0, b: d.balance, pay: d.perWeek, r: d.rate, line: d.kind === "credit" })), ...soon.map((d) => ({ from: d.inWeeks, b: d.balance, pay: d.perWeek, r: d.rate, line: false }))];
  const end = Math.min(520, Math.max(0, ...debts.map((d) => d.weeksLeft), ...soon.map((d) => d.inWeeks + d.weeks))), out: [number, Cents][] = [];
  for (let w = 0; w <= end + 12; w++) {
    if (w % 13 === 0) out.push([s.week + w, Math.round(loans.reduce((t, l) => t + (l.from <= w ? l.b : 0), 0))]);
    for (const l of loans) if (l.from <= w && !l.line) l.b = Math.max(0, l.b * (1 + l.r / 52) - l.pay);
  }
  return out;
}

/** Who lends you the money, by name. */
export const lenderName = (s: GameState, d: Pick<Debt, "lender" | "siteId">): string => (d.lender === "builders" ? "the builders" : d.lender === "city" ? "the city" : (d.siteId && bankCo(s)?.name) || "City Bank");
