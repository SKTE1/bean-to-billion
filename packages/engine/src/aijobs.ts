import { aiMarket, aiWeek, apiShare, bestModel, chipNeed, servingGpus, type AiState } from "./ai";
import { appAhead, appCap, appReach, appRoom, appSales, peoplePerChip } from "./aiapp";
import { PRO_IDS, proAhead, proLoad } from "./aipro";
import { cents, type Cents } from "./money";
import type { GameState, NewsItem, Story } from "./types";

/**
 * What AI can do. Talking and writing is where every lab starts; that market stops growing one day. A better model can do more: every step opens a new
 * market, for the labs that can do it. Who gets there first has it almost alone for a while.
 */
type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
export type AiJobId = "code" | "office" | "film" | "science" | "robots" | "company" | "school" | "builder" | "traffic" | "food" | "energy" | "matter" | "space" | "beyond";
export interface AiJob { id: AiJobId; label: string; icon: string; tone: "blue" | "violet" | "teal" | "gold" | "rose" | "green"; /** The score a model needs. */ need: number; /** What the whole world pays for it a week, once everybody uses it. */ world: Cents; text: string }
export const AI_JOBS: readonly AiJob[] = [
  { id: "code", label: "Write software", icon: "laptop", tone: "blue", need: 104, world: cents(40_000_000), text: "Builds apps and websites by itself" },
  { id: "office", label: "Do office work", icon: "clipboard", tone: "gold", need: 116, world: cents(55_000_000), text: "Does the books, the mail and the planning" },
  { id: "film", label: "Make films and games", icon: "film", tone: "rose", need: 126, world: cents(70_000_000), text: "A whole film from one page of text" },
  { id: "science", label: "Find medicines", icon: "microscope", tone: "teal", need: 136, world: cents(90_000_000), text: "Does the work of a laboratory" },
  { id: "robots", label: "Drive robots", icon: "ai", tone: "violet", need: 147, world: cents(115_000_000), text: "Hands in every factory and kitchen" },
  { id: "company", label: "Run a company", icon: "building", tone: "green", need: 159, world: cents(140_000_000), text: "Leads a business from morning to night" },
  { id: "school", label: "Teach every child", icon: "school", tone: "gold", need: 171, world: cents(170_000_000), text: "A teacher of their own for everybody" },
  { id: "builder", label: "Build houses", icon: "crane", tone: "rose", need: 182, world: cents(200_000_000), text: "From the drawing to the front door" },
  { id: "traffic", label: "Run all traffic", icon: "plane", tone: "blue", need: 194, world: cents(235_000_000), text: "Every truck, train and plane on time" },
  { id: "food", label: "Feed the world", icon: "leaf", tone: "green", need: 206, world: cents(275_000_000), text: "Farms that look after themselves" },
  { id: "energy", label: "Make clean power", icon: "bolt", tone: "gold", need: 219, world: cents(320_000_000), text: "Power that costs next to nothing" },
  { id: "matter", label: "Invent materials", icon: "flask", tone: "teal", need: 233, world: cents(370_000_000), text: "Lighter than paper, stronger than steel" },
  { id: "space", label: "Explore space", icon: "satellite", tone: "violet", need: 248, world: cents(430_000_000), text: "Builds a town on the moon" },
  { id: "beyond", label: "Think beyond us", icon: "spark", tone: "rose", need: 264, world: cents(500_000_000), text: "Answers to questions nobody asked yet" },
];
/** Weeks in which two thirds of the world gets used to something new. */
const USED_TO = 75;
/** What the world pays a week for this now. */
export const jobWorld = (s: Pick<GameState, "week">, a: AiState, j: AiJob): Cents => { const o = a.jobs?.[j.id]; return o === undefined ? 0 : Math.round(j.world * (1 - Math.exp(-(s.week - o + 1) / USED_TO))); };
/** Your part of it: only labs whose model can do it take part, next to people who still do it the old way. */
export function jobShare(a: AiState, j: AiJob, score: number, price: number, /** Labs that are this close count too: they will be there soon. */ near = 0): number {
  if (score < j.need) return 0;
  const w = (x: number) => Math.exp(x / 7), others = w(j.need - 4) + a.rivals.reduce((t, r) => t + (r.score >= j.need - near ? w(Math.max(r.score, j.need)) * (r.pull?.x ?? 1) : 0), 0), even = w(score) / (w(score) + others);
  const pull = price < 1 ? 1.6 * (1 - Math.max(0, Math.min(1, (even - 0.1) / 0.3))) : 1.6, mine = w(score) / Math.pow(price, pull);
  return mine / (mine + others);
}
export interface JobNow { job: AiJob; /** Some lab in the world can do it. */ open: boolean; /** Your model can do it. */ can: boolean; world: Cents; share: number; demand: Cents }
/** Every step, what it brings you a week if there are chips enough, and how far off it is. */
export function jobsNow(s: GameState, score = bestModel(s)?.score ?? 0, price = s.ai?.apiPrice ?? 1): JobNow[] {
  const a = s.ai;
  if (!a) return [];
  return AI_JOBS.map((job) => { const world = jobWorld(s, a, job), share = jobShare(a, job, score, price); return { job, open: a.jobs?.[job.id] !== undefined, can: score >= job.need, world, share, demand: Math.round(world * share) }; });
}
/** The first step your model can't do yet. */
export const nextJob = (s: GameState): AiJob | undefined => { const m = bestModel(s); return m && AI_JOBS.find((j) => m.score < j.need); };

/** A step is taken as soon as one lab in the world can do it. */
export function openJobs(s: GameState, a: AiState, name: string, say: Say): void {
  const mine = bestModel(s)?.score ?? 0, first = [...a.rivals].sort((x, y) => y.score - x.score)[0], top = Math.max(mine, first?.score ?? 0), was = a.jobs;
  const now = AI_JOBS.filter((j) => top >= j.need && a.jobs?.[j.id] === undefined);
  if (!now.length) { a.jobs ??= {}; return; }
  a.jobs = { ...a.jobs, ...Object.fromEntries(now.map((j) => [j.id, s.week])) };
  // A lab that is new, or a game from before: what the world could do already is no news.
  if (!was) return;
  const j = now.at(-1)!, you = mine >= j.need, who = you ? name : first!.name, what = j.label.toLowerCase();
  say(`🚀 ${who} is the first with an AI that can ${what}.${you ? " Nobody else can sell that yet." : mine ? ` Your model needs ${j.need}.` : ""}`, you ? "good" : "neutral", {
    headline: `AI can now ${what}`, body: `${j.text}: ${who} shows it first. In a few years the world may pay $${Math.round(j.world / 1e8)}M a week for it.${you ? " For now you have it to yourself." : ""}`,
    company: name, logo: { icon: "🚀", color: "#5b3fb0" }, tag: "AI", section: "coffee", importance: you ? 96 : 70, kind: "other",
  });
}

/** Chips your app could use on top of what you gave it, when it is nearly full: 0 when it has enough. */
export function appShort(s: GameState): number {
  const p = s.ai?.app, m = s.ai && bestModel(s);
  if (!p || p.ready || !m) return 0;
  const each = peoplePerChip(m), cap = appCap(s), can = Math.max(0, cap * each - proLoad(p)), short = Math.ceil((appReach(s, p.price, p.push) - can) / each / 100) * 100;
  return short > cap * 0.1 && p.users > can * 0.8 ? short : 0;
}
export interface SellMore { id: "chips" | "app" | "appChips" | "pro" | "job" | "model"; /** What it could bring a week, on top of now. */ gain: Cents; job?: AiJob; /** Chips it takes. */ chips?: number }
/** What would bring the lab more sales now, the most first. */
export function waysToSell(s: GameState): SellMore[] {
  const a = s.ai, m = a && bestModel(s);
  if (!a || !m) return [];
  const w = aiWeek(s), out: SellMore[] = [], j = nextJob(s), room = appRoom(s), p = a.app;
  if (w.demand > w.capacity * 1.05) out.push({ id: "chips", gain: w.demand - w.apiRevenue, chips: Math.max(100, chipNeed(s).customers - servingGpus(a)) });
  if (!p && room >= 500) { const chips = Math.round((room * 0.6) / 100) * 100, x = appAhead(s, chips, "fair", "big"); if (x.left > 0) out.push({ id: "app", gain: x.sales, chips }); }
  const short = p ? appShort(s) : 0, chips = Math.min(short, 25_000);
  if (p && short) out.push({ id: "appChips", gain: appSales(chips * peoplePerChip(m), p.price), chips });
  if (p && !p.ready && !p.pro) out.push({ id: "pro", gain: Math.max(...PRO_IDS.map((x) => proAhead(s, x).left)) });
  if (j) out.push({ id: "job", job: j, gain: Math.round(j.world * jobShare(a, j, j.need + 1, a.apiPrice, 6)) });
  // Three points more: a bigger part of what your AI does already.
  const done = (score: number) => aiMarket(s) * apiShare(s, score) + jobsNow(s, score).reduce((x, y) => x + (y.job.need <= m.score ? y.demand : 0), 0);
  out.push({ id: "model", gain: Math.round(done(m.score + 3) - done(m.score)) });
  return out.filter((x) => x.gain >= 50_000_00).sort((x, y) => y.gain - x.gain).slice(0, 3);
}
