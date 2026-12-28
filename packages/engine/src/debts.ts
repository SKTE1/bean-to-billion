import { bankCo } from "./banking";
import { GROUP_KINDS, groupCompanyId, type GroupKind } from "./bids";
import { buildPay, siteOf, type Site } from "./buildPay";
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
  const out: DebtToCome[] = [], add = (kind: DebtKind, id: string) => {
    const x: Site | undefined = siteOf(s, id), w = x?.status === "building" ? x.works : null, later = w?.later ?? 0;
    if (!x || !w || later <= 0) return;
    const p = buildPay(s, x.buildCost, w.weeksLeft, !!w.bank, x.years), perWeek = w.bank ? Math.round((p.backPerWeek * later) / Math.max(1, p.later)) : w.perWeek;
    out.push({ id, kind, name: x.name, balance: later, inWeeks: w.weeksLeft, perWeek, weeks: w.bank ? x.years * 52 : Math.ceil(later / Math.max(1, w.perWeek)), rate: w.bank ? p.rate : 0, bank: !!w.bank });
  };
  for (const id of Object.keys(s.hotels ?? {})) add("hotels", id);
  for (const id of Object.keys(s.buildings ?? {})) add("property", id);
  for (const d of [...(s.ai?.datacenters ?? []), ...(s.ai?.extras ?? [])]) add("ai", d.id);
  return out.sort((a, b) => a.inWeeks - b.inWeeks);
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
