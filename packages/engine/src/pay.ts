import { CHIEF_PAY, usualPay } from "./ai";
import { airPay } from "./air";
import { chairPay, myClubs } from "./clubs";
import { energyPay } from "./energy";
import { industryPay } from "./industry";
import { ceoPay, labels } from "./labels";
import { megaPay } from "./mega";
import { cents, type Cents } from "./money";
import { grown, fmtM } from "./sisters";
import { lately } from "./scale";
import { storesPay } from "./stores";
import type { GameState } from "./types";
import { carePay } from "./upkeep";

/**
 * What the people who run a part of your group earn. Whoever runs a bigger company asks for more, as in the real world: ten times the
 * sales is about twice the pay. New people ask it at once; who works for you already gets a raise once a year, never more than half, all in the same week.
 */
export const MOST_RAISE = 1.5;
interface Paid { salaryWeek: Cents; skill: number; since?: number }

/** What the Chief Scientist of a lab this size is worth. */
const chiefWorth = (s: GameState, skill: number, star?: boolean): number => (usualPay(skill, star) / 100) * CHIEF_PAY * grown(lately(s.entities[s.ai!.companyId]).sales, 5e6);

export function reviewPay(s: GameState, say: (text: string, tone: "neutral") => void): void {
  if (!s.week || s.week % 52 !== 0) return;
  let n = 0, more = 0;
  const look = (b: Paid | null | undefined, worth: () => number) => {
    // Who came in the last half year asked for the pay of today.
    if (!b || s.week - (b.since ?? 0) < 26) return;
    const now = Math.min(Math.round(cents(worth()) / 100_00) * 100_00, Math.round(b.salaryWeek * MOST_RAISE));
    if (now < b.salaryWeek * 1.03) return;
    n++; more += now - b.salaryWeek; b.salaryWeek = now;
  };
  const S = s.storeGroup?.boss, A = s.air?.boss, E = s.energy?.boss, I = s.industry?.boss, M = s.mega?.boss, L = s.ai?.scientist;
  look(S, () => storesPay(s)(S!.skill)); look(A, () => airPay(s)(A!.skill)); look(E, () => energyPay(s)(E!.skill)); look(I, () => industryPay(s)(I!.skill)); look(M, () => megaPay(s)(M!.skill));
  for (const c of myClubs(s)) look(c.chair, () => chairPay(c)(c.chair!.skill));
  for (const l of labels(s)) look(l.ceo, () => ceoPay(s, l)(l.ceo!.skill));
  for (const of of ["hotels", "property"] as const) { const b = (of === "hotels" ? s.hotelGroup : s.property)?.care?.boss; look(b, () => carePay(s, of)(b!.skill)); }
  look(L, () => chiefWorth(s, L!.skill, L!.star));
  if (n) say(`💼 ${n === 1 ? "One of your directors gets" : `${n} of your directors get`} a raise, now that they run more: ${fmtM(more)} a week in all.`, "neutral");
}
