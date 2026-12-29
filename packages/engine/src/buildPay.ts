import { PRODUCTS } from "./industrydata";
import { bankOpen } from "./crisisdata";
import type { Cents } from "./money";
import { CITIES } from "./data/cities";
import { annuityWeeklyPayment, loanRate } from "./finance";
import { areaOf, bankCo, bankStake, ownBankCut } from "./banking";
import { loanPayment, ratingOf } from "./credit";
import { post } from "./ledger";
import { valuation } from "./ownership";
import { hqCity } from "./office";
import type { CityId, Entity, GameState, Loan } from "./types";

/** A new building: a fifth at the start, then the builders every week. They work twice as fast as you pay, so half of it comes after the opening. */
export const BUILD_FIRST = 0.2;
/** Owners of a part of the bank pay this much while the building goes up; the bank pays the rest on the day it opens. */
export const BUILD_DURING = 0.2;
export const BUILD_LOAN_YEARS = 10;
/** Chips grow old faster than walls, so the bank wants the money of a datacenter back sooner. */
export const CHIP_LOAN_YEARS = 5;
/** How much of the bank you need. A small part of a big bank: out of reach for a young company, a real choice for a rich one. */
export const BUILD_STAKE = 0.01;
/** The bank lends at most this part of what your group is worth, for all your buildings together. */
export const BUILD_BANK_MOST = 0.5;
/** Extra yearly rate while you own too little of the bank. */
export const BUILD_SOLD_RATE = 0.02;

export interface BuildPay {
  bank: boolean;
  first: Cents; perWeek: Cents;
  /** All the weeks of building together, and what is left on the day it opens. */
  during: Cents; later: Cents;
  /** What you pay a week from the opening, and for how long. */
  backPerWeek: Cents; backWeeks: number; rate: number;
}
/** What a building site still has to pay itself, and what is left for after the opening. */
export interface SiteWorks { weeksLeft: number; toPay: Cents; perWeek: Cents; later?: Cents; bank?: boolean; paused?: boolean }
export type Site = { id: string; city: CityId; name: string; status: string; buildCost: Cents; works?: SiteWorks | null; /** How long the bank lends for it. */ years: number };

/** Ten years on one building is a bigger risk than a usual loan, so it costs a little more. The bank in the city lends it, at the rate of that country. */
export const buildRate = (s: GameState, city: CityId): number => loanRate(s, s.entities[s.mainCompanyId]!, 10, areaOf(city)) + 0.01;

export function buildPay(s: GameState, city: CityId, total: Cents, weeks: number, bank = false, years = BUILD_LOAN_YEARS): BuildPay {
  const first = Math.round(total * BUILD_FIRST), rest = total - first;
  if (bank) {
    const during = Math.round(total * BUILD_DURING), later = rest - during, rate = buildRate(s, city), backWeeks = years * 52;
    return { bank, first, during, perWeek: Math.ceil(during / weeks), later, rate, backWeeks, backPerWeek: annuityWeeklyPayment(later, rate, backWeeks) };
  }
  const perWeek = Math.ceil(rest / (2 * weeks)), during = Math.min(rest, perWeek * weeks), later = rest - during;
  return { bank, first, during, perWeek, later, rate: 0, backWeeks: Math.ceil(later / perWeek), backPerWeek: perWeek };
}

export const buildSites = (s: GameState): Site[] => [
  ...[...Object.values(s.buildings ?? {}), ...Object.values(s.hotels ?? {})].map((x) => ({ id: x.id, city: x.city, name: x.name, status: x.status, buildCost: x.buildCost, works: x.works, years: BUILD_LOAN_YEARS })),
  ...(s.ai?.datacenters ?? []).map((x) => ({ id: x.id, city: x.city, name: `${x.swap ? "New chips" : "Datacenter"} in ${CITIES[x.city].name}`, status: x.status, buildCost: x.cost, works: x.works, years: CHIP_LOAN_YEARS })),
  ...(s.industry?.factories ?? []).flatMap((f) => f.costs.map((buildCost, i) => ({ id: `${f.id}.${i + 1}`, city: f.city, name: `${PRODUCTS[f.product].one} in ${CITIES[f.city].name}`, status: f.works?.to === i + 1 ? "building" : "open", buildCost, works: f.works?.to === i + 1 ? f.works : undefined, years: BUILD_LOAN_YEARS }))),
  ...(s.ai?.extras ?? []).map((x) => ({ id: x.id, city: x.city ?? hqCity(s), name: x.name, status: x.status, buildCost: x.cost, works: x.works, years: CHIP_LOAN_YEARS })),
];
/** What the builders of all sites get in a week now. */
export const worksPerWeek = (s: GameState): Cents => buildSites(s).reduce((a, x) => a + (rising(x)?.perWeek ?? 0), 0);
export const siteOf = (s: GameState, id: string): Site | undefined => buildSites(s).find((x) => x.id === id);
const rising = (x: Site) => (x.status === "building" ? x.works ?? null : null);
const siteLoans = (s: GameState): Loan[] => Object.values(s.entities).flatMap((e) => (e.kind === "company" ? e.loans.filter((l) => l.site) : []));

/** Do you own enough of the bank? */
export const bankBuilds = (s: GameState): boolean => bankStake(s) + 1e-9 >= BUILD_STAKE;
/** What the shares you still need would cost today. */
export function bankBuildsPrice(s: GameState): Cents {
  const c = bankCo(s);
  return c ? Math.max(0, Math.ceil((BUILD_STAKE - bankStake(s)) * c.shares)) * c.price : 0;
}
/** What the bank still lends for buildings, less what it lent and promised already. */
export function buildBankRoom(s: GameState): Cents {
  const promised = buildSites(s).reduce((a, x) => a + (rising(x)?.bank ? x.works!.later ?? 0 : 0), 0);
  return Math.max(0, Math.round(valuation(s).equity * BUILD_BANK_MOST * bankOpen(s)) - promised - siteLoans(s).reduce((a, l) => a + (l.builder ? 0 : l.balance), 0));
}
export function buildBankBlocked(s: GameState, amount: Cents): string | null {
  const me = s.entities[s.mainCompanyId]!, c = bankCo(s);
  if (!c || !bankBuilds(s)) return `You need ${BUILD_STAKE * 100}% of ${c?.name ?? "the bank"} for this.`;
  if (ratingOf(me) === "D" || me.credit?.covenant.status === "breach") return "The bank won't lend to you now.";
  if (amount > buildBankRoom(s)) return `Too much for the bank: for buildings it lends you ${usd(buildBankRoom(s))} more now.`;
  return null;
}

/** What the bank would pay of a building that is going up, or that still owes its builders, and what you would pay then. */
type Takes = { perWeek: Cents; later: Cents; backPerWeek: Cents; rate: number } | null;
export const bankTakes = (s: GameState, siteId: string): Takes => { const x = siteOf(s, siteId); return x ? takesOf(s, x) : null; };
function takesOf(s: GameState, x: Site): Takes {
  const w = rising(x); if (!w && x.status === "building") return null;
  const rate = buildRate(s, x.city), back = (c: Cents) => annuityWeeklyPayment(c, rate, x.years * 52);
  if (w) {
    if (w.bank) return null;
    const left = w.toPay + (w.later ?? 0), paid = x.buildCost - left, own = Math.min(left, Math.max(0, Math.round(x.buildCost * (BUILD_FIRST + BUILD_DURING)) - paid));
    return left - own > 0 ? { perWeek: Math.ceil(own / Math.max(1, w.weeksLeft)), later: left - own, backPerWeek: back(left - own), rate } : null;
  }
  const l = siteDebts(s, x.id).find((y) => y.l.builder)?.l;
  return l ? { perWeek: 0, later: l.balance, backPerWeek: back(l.balance), rate } : null;
}

/** The bank takes over what is left to pay. Only when you ask: nothing is ever borrowed by itself. */
export function bankSite(s: GameState, siteId: string, say: (t: string, tone?: "good") => void): string | null {
  const offer = bankTakes(s, siteId), x = siteOf(s, siteId);
  if (!offer || !x) return "There is nothing left to pay here.";
  const no = buildBankBlocked(s, offer.later);
  if (no) return no;
  const w = rising(x);
  if (w) { w.toPay = w.toPay + (w.later ?? 0) - offer.later; w.later = offer.later; w.perWeek = offer.perWeek; w.bank = true; }
  else {
    const { l } = siteDebts(s, siteId).find((y) => y.l.builder)!, cut = ownBankCut(s);
    delete l.builder;
    Object.assign(l, { annualRate: offer.rate, weeksLeft: x.years * 52, weeklyPayment: offer.backPerWeek, ...(cut ? { bankCut: cut } : {}) });
  }
  say(`🏦 ${bankCo(s)!.name} pays the last ${usd(offer.later)} of ${x.name}. You pay it back in ${x.years} years${w ? ", from the opening" : ""}.`, "good");
  return null;
}

/** Everything the bank would take over now, the biggest first, as long as it has room for it. */
export function bankTakesAll(s: GameState): { ids: string[]; later: Cents; perWeek: Cents; backPerWeek: Cents } {
  const out = { ids: [] as string[], later: 0, perWeek: 0, backPerWeek: 0 };
  if (buildBankBlocked(s, 0)) return out;
  const room = buildBankRoom(s);
  const owing = new Set(siteLoans(s).flatMap((l) => (l.builder ? l.site! : [])));
  const offers = buildSites(s).flatMap((x) => { const o = rising(x) || owing.has(x.id) ? takesOf(s, x) : null; return o ? [{ id: x.id, ...o }] : []; }).sort((a, b) => b.later - a.later);
  for (const o of offers) if (out.later + o.later <= room) { out.ids.push(o.id); out.later += o.later; out.perWeek += o.perWeek; out.backPerWeek += o.backPerWeek; }
  return out;
}

/** The opening: what is left becomes a debt, to the bank or without interest to the builders. Returns a sentence for the news. */
export function openSite(s: GameState, e: Entity, siteId: string, w: SiteWorks, years = BUILD_LOAN_YEARS): string {
  const later = w.later ?? 0;
  if (later <= 0) return "";
  const rate = w.bank ? buildRate(s, siteOf(s, siteId)?.city ?? hqCity(s)) : 0, weeks = w.bank ? years * 52 : Math.max(1, Math.ceil(later / Math.max(1, w.perWeek))), cut = w.bank ? ownBankCut(s) : 0;
  const loan: Loan = {
    id: `loan${s.nextId++}`, principal: later, balance: later, annualRate: rate, weeklyPayment: w.bank ? annuityWeeklyPayment(later, rate, weeks) : w.perWeek, weeksLeft: weeks,
    secured: true, site: siteId, fresh: true, ...(w.bank ? {} : { builder: true }), ...(cut ? { bankCut: cut } : {}),
  };
  e.loans.push(loan);
  post(e, [["fixed_assets", later], ["loans", -later]]);
  return w.bank ? ` The bank pays the last ${usd(later)}. You pay back ${usd(loan.weeklyPayment)} a week, for ${years} years.` : ` You still pay the builders ${usd(loan.weeklyPayment)} a week, for ${weeks} weeks.`;
}

/** Everything still owed on a site. More than one debt when new chips went into a hall that was not paid off. */
export const siteDebts = (s: GameState, siteId: string): { e: Entity; l: Loan }[] => Object.values(s.entities).flatMap((e) => (e.loans ?? []).filter((l) => l.site === siteId).map((l) => ({ e, l })));
export const siteLoan = (s: GameState, siteId: string, loanId?: string): { e: Entity; l: Loan } | null => siteDebts(s, siteId).find((x) => !loanId || x.l.id === loanId) ?? null;
/** Pay it back sooner, without a fine. */
export function repaySiteLoan(s: GameState, siteId: string, amount: Cents, loanId?: string): string | null {
  const x = siteLoan(s, siteId, loanId);
  if (!x) return "There is no debt on this building.";
  const { e, l } = x, pay = Math.min(Math.round(amount), l.balance);
  if (pay <= 0) return "Pick an amount.";
  if (pay > e.ledger.cash) return "Not enough cash.";
  post(e, [["loans", pay], ["cash", -pay]]);
  l.balance -= pay;
  if (l.balance > 0) l.weeklyPayment = loanPayment(l);
  else e.loans = e.loans.filter((y) => y !== l);
  return null;
}

/** Every week: the low rate is for owners. Sell your part of the bank and it goes up, buy it back and it comes down. */
export function watchSiteLoans(s: GameState, say: (t: string, tone: "good" | "bad") => void): void {
  const extra = bankBuilds(s) ? 0 : BUILD_SOLD_RATE, turned = siteLoans(s).filter((l) => !l.builder && (l.penalty ?? 0) !== extra);
  if (!turned.length) return;
  for (const l of turned) { if (extra) l.penalty = extra; else delete l.penalty; if (l.weeksLeft > 0) l.weeklyPayment = loanPayment(l); }
  const name = bankCo(s)?.name ?? "the bank";
  say(extra ? `🏦 You own less than ${BUILD_STAKE * 100}% of ${name}: the loans on your buildings cost ${BUILD_SOLD_RATE * 100}% more a year.` : `🏦 You own ${BUILD_STAKE * 100}% of ${name} again: the loans on your buildings are back at the low rate.`, extra ? "bad" : "good");
}

/** What was already going up when builders became twice as fast: half the weeks left, the same amount a week. */
export function speedUpWorks(s: GameState): void {
  for (const x of buildSites(s)) {
    const w = rising(x);
    if (!w || w.later !== undefined) continue;
    w.weeksLeft = Math.max(1, Math.ceil(w.weeksLeft / 2));
    const during = Math.min(w.toPay, w.perWeek * w.weeksLeft);
    w.later = w.toPay - during;
    w.toPay = during;
  }
}

const usd = (c: Cents) => { const d = c / 100; return d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1e3)}K` : `$${Math.round(d).toLocaleString("en-US")}`; };
