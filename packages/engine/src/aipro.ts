import { SUBLET_WEEK, aiCo, aiWeek, bestModel, revenuePerGpu, sublets, type AiState } from "./ai";
import { APP_FEE, APP_PRICES, appSales, peoplePerChip, type AiApp } from "./aiapp";
import { groupMoney } from "./groupCash";
import { expense } from "./ledger";
import { cents, type Cents } from "./money";
import { fmtM } from "./sisters";
import type { GameState, NewsItem, Story } from "./types";

/**
 * Pro: a dearer plan inside the app, for people who work with it all day. It is where a better model pays for the app itself.
 * What stands against it: they ask as much as dozens of others (chips your customers may need too), and they go to whoever has the best model.
 */
export type ProPlan = "pro" | "top";
export interface AppPro { plan: ProPlan; since: number; users: number; /** Week of the last news that they leave. */ told?: number }
export const PRO_NEED = 160, PRO_COST: Cents = cents(50_000_000);
export const PRO_PLANS: Record<ProPlan, { month: number; /** Part of the people that pay already, at the usual model. */ part: number; /** One of them asks as much as so many others. */ use: number; /** Points ahead of the best rival at which nobody pays this, and at which all of them do. */ lead: [number, number] }> = {
  pro: { month: 99, part: 0.06, use: 40, lead: [-7.5, 5] },
  top: { month: 199, part: 0.035, use: 100, lead: [-2, 8] },
};
export const PRO_IDS = Object.keys(PRO_PLANS) as ProPlan[];
const WEEKS = 12 / 52, clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** Points your best model is ahead of the best other lab. */
export const appLead = (s: GameState): number => (bestModel(s)?.score ?? 0) - Math.max(...s.ai!.rivals.map((r) => r.score));
/** Which part of the people that pay takes Pro: more with a better model, none when others are far ahead. */
export function proPart(s: GameState, plan: ProPlan): number {
  const P = PRO_PLANS[plan], score = bestModel(s)?.score ?? 0;
  return score < PRO_NEED ? 0 : P.part * clamp(0.4 + (score - PRO_NEED) / 100, 0.4, 2.5) * clamp((appLead(s) - P.lead[0]) / (P.lead[1] - P.lead[0]), 0, 1);
}
/** What they ask on top of an ordinary user, counted in ordinary people. */
export const proLoad = (p: Pick<AiApp, "pro">): number => (p.pro ? p.pro.users * (PRO_PLANS[p.pro.plan].use - 1) : 0);
/** What so many of them pay a week on top of the ordinary price. */
export const proSales = (users: number, plan: ProPlan, p: Pick<AiApp, "price">): Cents => cents(users * (PRO_PLANS[plan].month - APP_PRICES[p.price].month) * WEEKS);

export interface ProAhead { users: number; /** Sales on top of the app without Pro, before the shops. */ sales: Cents; chips: number; /** What customers and other people in the app no longer bring, because the chips are busy. */ lost: Cents; left: Cents }
/** Where Pro ends up with the people the app has now. */
export function proAhead(s: GameState, plan: ProPlan): ProAhead {
  const a = s.ai!, p = a.app!, m = bestModel(s), each = peoplePerChip(m), users = Math.round(p.users * APP_PRICES[p.price].pay * proPart(s, plan)), sales = proSales(users, plan, p), chips = Math.ceil((users * (PRO_PLANS[plan].use - 1)) / each);
  // Chips the app may not have push out ordinary people; the others come from customers, or from chips that would be rented out.
  const over = p.all ? 0 : Math.min(chips, Math.max(0, p.users / each + chips - p.chips)), rest = chips - over, w = aiWeek(s), per = revenuePerGpu(a, m), had = w.capacity + (proLoad(p) / each) * per;
  const api = Math.max(0, Math.min(w.demand, had) - Math.min(w.demand, had - rest * per)), lost = Math.round(api + appSales(over * each, p.price) * (1 - APP_FEE));
  return { users, sales, chips, lost, left: Math.round(sales * (1 - APP_FEE)) - lost - (sublets(a) ? Math.round(Math.max(0, rest - api / per)) * SUBLET_WEEK : 0) };
}

/** A week of Pro: they come slowly, and go fast when another model is better. `slots` is the people all chips of the app can answer. */
export function runPro(s: GameState, a: AiState, p: AiApp, slots: number, say: (t: string, tone: NewsItem["tone"], story?: Story) => void): Cents {
  const x = p.pro;
  if (!x) return 0;
  const sales = proSales(x.users, x.plan, p), P = PRO_PLANS[x.plan], goal = Math.min(p.users * APP_PRICES[p.price].pay * proPart(s, x.plan), (slots * 0.6) / P.use);
  if (goal < x.users * 0.75 && appLead(s) < P.lead[1] && s.week - (x.told ?? -99) > 26) {
    const r = a.rivals.reduce((b, y) => (y.score > b.score ? y : b));
    x.told = s.week;
    say(`📱 People with ${p.name} Pro look at ${r.name}: ${r.score > (bestModel(s)?.score ?? 0) ? "its model is better" : "its model is nearly as good"}.`, "bad");
  }
  x.users = Math.round(x.users + (goal - x.users) * (goal > x.users ? 0.08 : 0.15));
  return sales;
}

export type ProDecision = { type: "setPro"; plan: ProPlan | "none" };
export function applyPro(s: GameState, d: ProDecision, say: (t: string, tone: NewsItem["tone"], story?: Story) => void): string | null {
  const a = s.ai, e = aiCo(s), p = a?.app;
  if (!a || !e || !p || p.ready) return "There is no app yet.";
  if (d.plan === "none") { if (p.pro) { delete p.pro; say(`📱 ${p.name} Pro stops.`, "neutral"); } return null; }
  const P = PRO_PLANS[d.plan];
  if (!P) return "Choose a plan.";
  // Another price: who finds it too dear goes back to the ordinary plan at once.
  if (p.pro) { p.pro.users = Math.round(p.pro.users * Math.min(1, P.part / PRO_PLANS[p.pro.plan].part)); p.pro.plan = d.plan; return null; }
  if ((bestModel(s)?.score ?? 0) < PRO_NEED) return `Your model needs a score of ${PRO_NEED} for that.`;
  if (groupMoney(s) < PRO_COST || e.ledger.cash < PRO_COST) return `The lab needs ${fmtM(PRO_COST)}.`;
  expense(e, "fees", PRO_COST);
  p.pro = { plan: d.plan, since: s.week, users: 0 };
  say(`📱 ${p.name} Pro is there: $${P.month} a month.`, "good", { headline: `${p.name} Pro: $${P.month} a month`, body: `For people who work with it all day. They expect the best model there is.`, company: e.name, logo: { icon: "📱", color: "#5b3fb0" }, tag: "AI", badge: "you", section: "coffee", importance: 70, kind: "other" });
  return null;
}
