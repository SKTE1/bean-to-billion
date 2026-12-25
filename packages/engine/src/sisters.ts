import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { post } from "./ledger";
import { trailing } from "./credit";
import { debtOf, valuation } from "./ownership";
import type { Entity, GameState } from "./types";

/**
 * Companies next to the coffee company that you fill by taking over what others built: chains of stores and sports clubs.
 * What they have in common stands here: starting one, moving money, what it is worth and who runs it.
 */
export type MakeEntity = (id: string, name: string, owner: string) => Entity;

export const fmtM = (c: Cents): string => {
  const a = Math.abs(c / 100), t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${Math.round(a).toLocaleString("en-US")}`;
  return c < 0 ? `−${t}` : t;
};
export const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

/** Starts the company. It pays from the balance of the whole group, so it needs no money of its own. */
export function foundSister(s: GameState, id: string, name: string, make: MakeEntity): Entity {
  const e = make(id, name.trim() || id, s.mainCompanyId);
  return (s.entities[id] = e);
}

/** Moves money from the coffee company into the sister (positive) or back (negative). */
export function fundSister(s: GameState, e: Entity | undefined, amount: Cents): string | null {
  const co = s.entities[s.mainCompanyId]!;
  if (!e) return "Company not found.";
  if (amount > 0) {
    if (co.ledger.cash < amount) return `Your coffee company has ${fmtM(co.ledger.cash)} in cash.`;
    post(co, [["investments", amount], ["cash", -amount]]);
    post(e, [["cash", amount], ["equity_capital", -amount]]);
  } else if (amount < 0) {
    const back = -amount;
    if (e.ledger.cash < back) return `${e.name} has ${fmtM(e.ledger.cash)} in cash.`;
    const fromCapital = Math.min(back, Math.max(0, -e.ledger.equity_capital)), atCost = Math.min(fromCapital, Math.max(0, co.ledger.investments));
    post(e, [["equity_capital", fromCapital], ["retained_earnings", back - fromCapital], ["cash", -back]]);
    post(co, [["cash", back], ["investments", -atCost], ["retained_earnings", -(back - atCost)]]);
  }
  return null;
}

/** Quarter end: profit above the reserve goes up to the coffee company as a dividend, already taxed. */
export function sisterUpstream(s: GameState, e: Entity | undefined, reserve: Cents): Cents {
  if (!e || e.bankrupt) return 0;
  const x = Math.floor(Math.min(Math.max(0, -e.ledger.retained_earnings), e.ledger.cash - reserve) / 1000_00) * 1000_00;
  if (x <= 0) return 0;
  post(e, [["retained_earnings", x], ["cash", -x]]);
  post(s.entities[s.mainCompanyId]!, [["cash", x], ["retained_earnings", -x]]);
  return x;
}

/** Years of profit, plus what you paid for things that have no full year yet; at least the books. Minus debt, plus cash. */
export function sisterValue(e: Entity | undefined, years: number, young: Cents, least = 0): Cents {
  if (!e) return 0;
  const l = e.ledger, assets = l.fixed_assets + l.accum_depreciation + l.deposits + l.inventory;
  return Math.max(0, Math.round(Math.max(least || assets, trailing(e).ebitda * years + young) - debtOf(e) + Math.max(0, l.cash)));
}
/** The part of a price that still counts, less every week until a year has passed. */
export const stillYoung = (s: GameState, paid: Cents, since: number): Cents => Math.round(paid * clamp(1 - (s.week - since) / 52, 0, 1));

// ───────────────────────── Who runs it ─────────────────────────

export interface Boss { id: string; name: string; skill: number; salaryWeek: Cents; since?: number }

const FIRST = ["Agnes", "Baptiste", "Carla", "Dirk", "Elena", "Femke", "Gustav", "Helena", "Ibrahim", "Joana", "Karim", "Livia", "Marcus", "Nadia", "Oscar", "Paula", "Quentin", "Renata", "Simon", "Tessa", "Ulrik", "Vera", "Wim", "Yasmin"];
const LAST = ["Aldana", "Beaumont", "Claes", "Dekker", "Estrada", "Fontaine", "Grimaldi", "Hayashi", "Ibsen", "Jacobs", "Keller", "Lombardi", "Moreau", "Nakata", "Oliveira", "Pettersson", "Quintero", "Rahman", "Sorensen", "Tavares", "Ueda", "Vermeer", "Winters", "Zieliński"];
const NEW_EVERY = 6;

/** Who would like the job right now. The more your company is worth, the better they are; others come by every few weeks. */
export function bossChoices(s: GameState, job: string, pay: (skill: number) => number, not: readonly string[] = []): Boss[] {
  const rng = Rng.fromSeed(s.seed, `boss:${job}:${Math.floor(s.week / NEW_EVERY)}`), worth = valuation(s).equity / 100, usual = clamp(0.55 + 0.13 * Math.log10(Math.max(1, worth / 25e6)), 0.5, 0.88);
  return [-0.09, 0, 0.06].map((x, i) => {
    const skill = Math.round(clamp(usual + x + rng.range(-0.03, 0.03), 0.35, 0.97) * 100) / 100;
    return { id: `${job}-${Math.floor(s.week / NEW_EVERY)}-${i}`, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, skill, salaryWeek: Math.round(cents(pay(skill)) / 100_00) * 100_00 };
  }).filter((b) => !not.includes(b.id));
}
