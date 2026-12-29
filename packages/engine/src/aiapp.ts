import { hard } from "./crisisdata";
import { keptCustomers } from "./politics";
import { perkOf } from "./aiperks";
import { FREE_PART } from "./airace";
import { PRO_PLANS, applyPro, proLoad, proPart, proSales, runPro, type AppPro, type ProDecision } from "./aipro";
import { SUBLET_WEEK, aiCo, aiWeek, apiShare, bestModel, dealGpus, sublets, totalGpus, type AiModel, type AiState } from "./ai";
import { chipsOf } from "./aiwork";
import { groupMoney } from "./groupCash";
import { expense, post } from "./ledger";
import { cents, type Cents } from "./money";
import { fmtM } from "./sisters";
import type { Account, Entity, GameState, NewsItem, Story } from "./types";

/**
 * The lab's own app: an assistant for ordinary people. It starts with nobody and grows with advertising and word of mouth, as long as there are
 * chips to answer everybody. Most people use it for nothing, a few pay every month.
 */
type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;
export type AppPrice = "low" | "fair" | "high";
export type AppPush = "none" | "some" | "big" | "huge";
export interface AiApp { name: string; since: number; /** Weeks until it is in the shops. */ ready: number; users: number; price: AppPrice; push: AppPush; /** Chips it may use: more people than they can answer don't get in. */ chips: number; /** As many chips as it needs, instead of a number. */ all?: boolean; best?: number; /** Free for everybody until this week, because another lab gives its app away. */ free?: number; /** Since 0.76: a dearer plan for people who work with it all day. */ pro?: AppPro }

export const APP_PRICES: Record<AppPrice, { label: string; month: number; /** Part of the people that pays. */ pay: number; reach: number; grow: number }> = { low: { label: "Low", month: 9, pay: 0.055, reach: 1.1, grow: 1.4 }, fair: { label: "Normal", month: 19, pay: 0.036, reach: 1, grow: 1 }, high: { label: "High", month: 39, pay: 0.019, reach: 0.6, grow: 0.75 } };
export const APP_PUSH: Record<AppPush, { label: string; week: Cents; reach: number }> = { none: { label: "None", week: 0, reach: 0.35 }, some: { label: "Some", week: cents(1_000_000), reach: 0.6 }, big: { label: "Big", week: cents(3_000_000), reach: 0.82 }, huge: { label: "Everywhere", week: cents(8_000_000), reach: 1 } };
export const APP_COST: Cents = cents(20_000_000), APP_WEEKS = 8;
/** What the shops for apps keep of every sale. */
export const APP_FEE = 0.2;
/** A buyer of the lab pays this many years of the app's sales: its people can leave any day. */
export const APP_WORTH = 1.5;
const PER_CHIP = 1700, WORD_OF_MOUTH = 0.035, PER_PERSON = 3, WEEKS = 12 / 52;

/** People one chip can answer. */
export const peoplePerChip = (m?: AiModel): number => PER_CHIP * (m?.efficiency ?? 1);
/** Chips the app uses now: what its people need, and never more than you let it have. */
export function appChips(a: AiState): number {
  const p = a.app;
  if (!p || p.ready) return 0;
  const need = Math.ceil((p.users + proLoad(p)) / peoplePerChip(top(a)) / 100) * 100;
  return Math.min(need, p.all ? Math.max(0, totalGpus(a) - a.deals.reduce((x, d) => x + (d.status === "active" ? chipsOf(d) : 0), 0)) : p.chips);
}
const top = (a: AiState): AiModel | undefined => a.models.reduce<AiModel | undefined>((x, m) => (!x || m.score > x.score ? m : x), undefined);
/** People in the world who would use an app like this: more every year, two billion in the end. */
export const appWorld = (s: Pick<GameState, "week">): number => 2.2e9 * (1 - Math.exp(-(s.week + 150) / 700));
/** How many people it can win with this model, price and advertising, if there were chips enough. */
export const appReach = (s: GameState, price: AppPrice, push: AppPush): number => appWorld(s) * apiShare(s, bestModel(s)?.score ?? 0, 1) * APP_PRICES[price].reach * APP_PUSH[push].reach * (1 + perkOf(s.ai, "app")) * keptCustomers(s) * (0.5 + 0.5 * hard(s, "ai"));
/** What that many people bring in a week. */
export const appSales = (users: number, price: AppPrice): Cents => cents(users * APP_PRICES[price].pay * APP_PRICES[price].month * WEEKS);

/** Chips the app could have now: what contracts, customers and a training that goes on leave. */
export function appRoom(s: GameState): number {
  const a = s.ai!, m = bestModel(s);
  if (!m) return 0;
  const held = dealGpus(a) - appChips(a), api = Math.ceil(aiWeek(s).demand / Math.max(1, cents(900 * a.apiPrice * m.efficiency)));
  return Math.max(0, Math.floor((totalGpus(a) - held - api) / 100) * 100);
}
/** The most chips it may use now. */
export const appCap = (s: GameState): number => (s.ai?.app ? (s.ai.app.all ? appRoom(s) : s.ai.app.chips) : 0);
/** Where the app ends up with this many chips, this price and this advertising: people, sales and what is left a week after the shops, the advertising and the rent of idle chips you miss, and in how many weeks. */
export function appAhead(s: GameState, chips: number, price: AppPrice, push: AppPush): { users: number; sales: Cents; left: Cents; weeks: number; full: boolean } {
  const a = s.ai!, room = chips * peoplePerChip(bestModel(s)), reach = appReach(s, price, push), pro = a.app?.pro, takes = pro ? APP_PRICES[price].pay * proPart(s, pro.plan) : 0, each = 1 + takes * (pro ? PRO_PLANS[pro.plan].use - 1 : 0), goal = Math.min(room / each, reach);
  let u = a.app && !a.app.ready ? a.app.users : 0, w = a.app?.ready ?? APP_WEEKS;
  for (; w < 400 && Math.abs(goal - u) > goal * 0.05; w++) u = step(u, goal, reach, price, push);
  const sales = appSales(goal, price) + (pro ? proSales(goal * takes, pro.plan, { price }) : 0);
  return { users: goal, sales, left: Math.round(sales * (1 - APP_FEE)) - APP_PUSH[push].week - (sublets(a) ? Math.min(chips, Math.ceil((goal * each) / peoplePerChip(bestModel(s)))) * SUBLET_WEEK : 0), weeks: w, full: room / each < reach };
}
/** One week: friends tell friends, advertising brings the rest, and those who wait too long go away. */
function step(users: number, goal: number, reach: number, price: AppPrice, push: AppPush): number {
  if (users > goal) return Math.max(goal, users - Math.max((users - goal) * 0.06, users * 0.004));
  const more = (users * WORD_OF_MOUTH + APP_PUSH[push].week / 100 / PER_PERSON) * APP_PRICES[price].grow * Math.max(0.15, 1 - users / Math.max(1, reach));
  return Math.min(goal, users + more);
}

export type AppDecision = { type: "startApp"; price: AppPrice; push: AppPush; chips: number; all?: boolean } | { type: "setApp"; price?: AppPrice; push?: AppPush; chips?: number; all?: boolean } | { type: "stopApp" } | ProDecision;
export function applyApp(s: GameState, d: AppDecision, say: Say): string | null {
  const a = s.ai, e = aiCo(s);
  if (!a || !e) return "Found an AI lab first.";
  if (d.type === "setPro") return applyPro(s, d, say);
  const size = (x: number) => Math.max(100, Math.min(appRoom(s), Math.round(x / 100) * 100));
  if (d.type === "startApp") {
    if (a.app) return "You already have an app.";
    if (!bestModel(s)) return "Train a model first.";
    if (appRoom(s) < 500) return "There are no free chips for an app: 500 at least.";
    if (groupMoney(s) < APP_COST || e.ledger.cash < APP_COST) return `The lab needs ${fmtM(APP_COST)}.`;
    expense(e, "fees", APP_COST);
    a.app = { name: `Ask ${e.name.replace(/\s*AI$/, "").split(/\s+/)[0]}`, since: s.week, ready: APP_WEEKS, users: 0, price: APP_PRICES[d.price] ? d.price : "fair", push: APP_PUSH[d.push] ? d.push : "some", chips: size(d.chips), ...(d.all ? { all: true } : {}) };
    say(`📱 ${e.name} builds an app for everybody: ${a.app.name}.`, "good");
    return null;
  }
  if (!a.app) return "There is no app yet.";
  if (d.type === "stopApp") { say(`📱 ${a.app.name} closes.`, "neutral"); delete a.app; return null; }
  if (d.price && APP_PRICES[d.price]) a.app.price = d.price;
  if (d.push && APP_PUSH[d.push]) a.app.push = d.push;
  if (d.all) a.app.all = true;
  // Back to a number: start with what it uses, and a bit to grow.
  if (d.all === false && a.app.all) { const use = appChips(a); delete a.app.all; a.app.chips = size(Math.max(500, use * 1.1)); }
  if (d.chips !== undefined) a.app.chips = size(d.chips);
  return null;
}

const MARKS = [1e6, 1e7, 5e7, 1e8, 2.5e8, 5e8, 1e9];
/** A week of the app: people come and go, a few pay, and the advertising has to be paid. */
export function runApp(s: GameState, a: AiState, e: Entity, pnl: Pnl, say: Say): { sales: Cents; costs: Cents; pro?: Cents } {
  const p = a.app;
  if (!p) return { sales: 0, costs: 0 };
  if (p.ready) {
    if ((p.ready -= 1) > 0) return { sales: 0, costs: 0 };
    p.users = 200_000;
    say(`📱 ${p.name} is in the shops.`, "good", { headline: `Everybody can talk to ${p.name}`, body: `${e.name} opens its model to ordinary people. The first lines are long.`, company: e.name, logo: { icon: "📱", color: "#5b3fb0" }, tag: "AI", badge: "you", section: "coffee", importance: 88, kind: "other" });
    return { sales: 0, costs: 0 };
  }
  const reach = appReach(s, p.price, p.push), slots = Math.min(appCap(s), Math.max(0, totalGpus(a) - (dealGpus(a) - appChips(a)))) * peoplePerChip(bestModel(s)), room = Math.max(0, slots - proLoad(p)), pro = runPro(s, a, p, slots, say), sales = Math.round(appSales(p.users, p.price) * ((p.free ?? 0) > s.week ? FREE_PART : 1)) + pro, push = APP_PUSH[p.push].week;
  if (sales) post(e, [["cash", sales], ["revenue", -sales]], pnl);
  const fee = Math.round(sales * APP_FEE);
  if (fee) expense(e, "fees", fee, pnl);
  if (push) expense(e, "marketing", push, pnl);
  p.users = Math.round(step(p.users, Math.min(room, reach), reach, p.price, p.push));
  const mark = MARKS.filter((x) => p.users >= x && (p.best ?? 0) < x).at(-1);
  if (mark) say(`📱 ${mark >= 1e9 ? "A billion" : `${Math.round(mark / 1e6)} million`} people use ${p.name}.`, "good");
  p.best = Math.max(p.best ?? 0, p.users);
  return { sales, costs: push + fee, ...(pro ? { pro } : {}) };
}
