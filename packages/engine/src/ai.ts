import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { trailing } from "./credit";
import { debtOf } from "./ownership";
import { cashBuffer } from "./execDuties";
import type { Account, CityId, Entity, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

// ───────────────────────── Types ─────────────────────────

export type AiFocus = "scale" | "reasoning" | "efficiency" | "safety";
export type RunSize = "small" | "medium" | "large" | "frontier";

export interface Researcher { id: string; name: string; skill: number; salaryWeek: Cents; specialty: AiFocus; star?: boolean }
export interface AiModel { id: string; name: string; score: number; week: number; efficiency: number; safety: number }
export interface TrainingRun { size: RunSize; gpuWeeks: number; done: number; spent: Cents; started: number; focus: AiFocus; research: number }
export interface Datacenter { id: string; city: CityId; gpus: number; status: "building" | "online"; weeksLeft: number; cost: Cents; depreciated: Cents; toPay?: Cents }
export interface RivalLab { id: string; name: string; score: number; icon: string }
export interface EnterpriseDeal { id: string; client: string; perWeek: Cents; weeks: number; gpus: number; expires: number; status: "offer" | "active" | "done"; weeksLeft: number }
export interface TakeoverOffer { buyer: string; price: Cents; expires: number }

export interface AiKpis { week: number; apiRevenue: Cents; dealRevenue: Cents; licenseRevenue: Cents; share: number; demandUsed: number; profit: Cents; gpus: number; servingGpus: number; trainingGpus: number }

export interface AiState {
  companyId: string;
  founded: number;
  upstream?: boolean;
  gpusRented: number;
  trainShare: number; // share of GPUs on training while a run is going
  apiPrice: number; // 0.5..2, relative to the market price
  focus: AiFocus;
  license: boolean; // your own companies use the model
  researchers: Researcher[];
  candidates: Researcher[];
  candWeek: number;
  scientist?: Researcher | null; // Chief Scientist: runs the lab day to day
  researchPoints: number; // since the last model
  models: AiModel[];
  training?: TrainingRun | null;
  datacenters: Datacenter[];
  rivals: RivalLab[];
  deals: EnterpriseDeal[];
  takeover?: TakeoverOffer | null;
  history: AiKpis[];
}

export type AiPatch = Partial<Pick<AiState, "gpusRented" | "trainShare" | "apiPrice" | "focus" | "license">>;

// ───────────────────────── Data ─────────────────────────

export const AI_MIN_VALUE: Cents = 250_000_000_00;
export const GPU_RENT_WEEK: Cents = 340_00; // a top GPU in the cloud, per week
export const GPU_OWN_COST: Cents = 38_000_00; // per GPU in your own datacenter: chips, network, building
export const GPU_OWN_RUN: Cents = 55_00; // power, cooling and staff per GPU per week
const OWN_DEPRECIATION_WEEKS = 4 * 52;
export const DC_SIZES = [2000, 8000, 25000] as const;

export const RUNS: Record<RunSize, { label: string; gpuWeeks: number; text: string }> = {
  small: { label: "Small", gpuWeeks: 5_000, text: "A quick update: cheap, a modest model." },
  medium: { label: "Medium", gpuWeeks: 20_000, text: "A solid model for everyday tasks." },
  large: { label: "Large", gpuWeeks: 60_000, text: "Competes with the big labs' mid-range." },
  frontier: { label: "Frontier", gpuWeeks: 200_000, text: "Aims for the top of the leaderboard. Months of your whole fleet." },
};
export const RUN_IDS = Object.keys(RUNS) as RunSize[];

export const FOCI: Record<AiFocus, { label: string; icon: string; text: string }> = {
  scale: { label: "Scale", icon: "📈", text: "Gets more out of every GPU-week of training." },
  reasoning: { label: "Reasoning", icon: "🧠", text: "Smarter models: more benchmark points from research." },
  efficiency: { label: "Efficiency", icon: "⚡", text: "Cheaper to run: each serving GPU handles more customers." },
  safety: { label: "Safety", icon: "🛡️", text: "Reliable models: companies trust you with big contracts." },
};
export const FOCUS_IDS = Object.keys(FOCI) as AiFocus[];

const RIVALS: RivalLab[] = [
  { id: "halcyon", name: "Halcyon Labs", score: 74, icon: "🌅" },
  { id: "meridian", name: "Meridian AI", score: 68, icon: "🧭" },
  { id: "kestrel", name: "Kestrel Intelligence", score: 62, icon: "🦅" },
  { id: "vantage", name: "Vantage Minds", score: 55, icon: "🔭" },
];
const CLIENTS = ["Northwind Freight", "Aurora Insurance", "Bluestone Bank", "Copperline Telecom", "Harbor Health", "Lumen Retail", "Polaris Airlines", "Summit Legal", "Tidewater Energy", "Verdant Foods", "Atlas Logistics", "Quill Publishing"];
const FIRST = ["Ada", "Bram", "Chen", "Dalia", "Emre", "Freya", "Goran", "Hana", "Ivo", "Jun", "Kira", "Leif", "Mira", "Nikhil", "Ona", "Priya", "Rune", "Sana", "Tobias", "Wen"];
const LAST = ["Abara", "Bergström", "Chandra", "Duarte", "Erikson", "Fang", "Grünwald", "Hosseini", "Ivanova", "Kowalski", "Lindqvist", "Mbeki", "Novak", "Okonkwo", "Park", "Quist", "Rahman", "Sorensen", "Tanaka", "Varga"];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${Math.round(a).toLocaleString("en-US")}`;
  return d < 0 ? `−${t}` : t;
};

export const aiCo = (s: GameState): Entity | undefined => (s.ai ? s.entities[s.ai.companyId] : undefined);
export const bestModel = (s: GameState): AiModel | undefined => s.ai?.models.reduce<AiModel | undefined>((a, m) => (!a || m.score > a.score ? m : a), undefined);
export const ownGpus = (a: AiState) => a.datacenters.filter((d) => d.status === "online").reduce((x, d) => x + d.gpus, 0);
export const totalGpus = (a: AiState) => a.gpusRented + ownGpus(a);
export const dealGpus = (a: AiState) => a.deals.filter((d) => d.status === "active").reduce((x, d) => x + d.gpus, 0);

/** API market across the world, per week: grows about 30% a year. */
export const aiMarket = (s: GameState): Cents => cents(25_000_000 * Math.pow(1.005, Math.max(0, s.week - 26)));

// ───────────────────────── Company ─────────────────────────

export function aiBlocked(s: GameState, coValue: Cents): string | null {
  if (s.ai) return "You already run an AI lab.";
  if (coValue < AI_MIN_VALUE) return `Your company needs to be worth ${fmt(AI_MIN_VALUE)} (now ${fmt(coValue)}).`;
  return null;
}

export function foundAi(s: GameState, name: string, capital: Cents, coValue: Cents, makeEntity: (id: string, name: string, owner: string) => Entity, say: Say): string | null {
  const why = aiBlocked(s, coValue);
  if (why) return why;
  const co = s.entities[s.mainCompanyId]!;
  if (capital < 20_000_000_00) return "Put in at least $20M: GPUs and researchers are expensive.";
  if (co.ledger.cash < capital) return `Your company has ${fmt(co.ledger.cash)} in cash.`;
  const id = "ailab";
  const e = makeEntity(id, name.trim() || `${co.name.replace(/[.\s]+$/, "")} AI`, s.mainCompanyId);
  s.entities[id] = e;
  post(co, [["investments", capital], ["cash", -capital]]);
  post(e, [["cash", capital], ["equity_capital", -capital]]);
  s.ai = {
    companyId: id, founded: s.week, gpusRented: 0, trainShare: 0.7, apiPrice: 1, focus: "scale", license: false,
    researchers: [], candidates: [], candWeek: -99, scientist: null, researchPoints: 0, models: [], training: null, datacenters: [],
    rivals: RIVALS.map((r) => ({ ...r, score: Math.round((r.score + Math.max(0, s.week - 26) * 0.05) * 10) / 10 })), deals: [], takeover: null, history: [],
  };
  say(`🤖 ${e.name} is founded with ${fmt(capital)} from ${co.name.replace(/\.$/, "")}.`, "good", {
    headline: `${co.name} launches an AI lab`, body: `${e.name} gets ${fmt(capital)} for GPUs and researchers. The big labs have a head start.`, company: e.name,
    logo: { icon: "🤖", color: "#5b3fb0" }, tag: "AI", badge: "you", section: "coffee", importance: 92, kind: "other",
  });
  return null;
}

export function fundAi(s: GameState, amount: Cents): string | null {
  const d = aiCo(s);
  if (!d) return "Found an AI lab first.";
  const co = s.entities[s.mainCompanyId]!;
  if (amount > 0) {
    if (co.ledger.cash < amount) return `Your coffee company has ${fmt(co.ledger.cash)} in cash.`;
    post(co, [["investments", amount], ["cash", -amount]]);
    post(d, [["cash", amount], ["equity_capital", -amount]]);
  } else if (amount < 0) {
    const back = -amount;
    if (d.ledger.cash < back) return `${d.name} has ${fmt(d.ledger.cash)} in cash.`;
    const capital = Math.max(0, -d.ledger.equity_capital);
    const fromCapital = Math.min(back, capital);
    post(d, [["equity_capital", fromCapital], ["retained_earnings", back - fromCapital], ["cash", -back]]);
    const atCost = Math.min(fromCapital, Math.max(0, co.ledger.investments));
    post(co, [["cash", back], ["investments", -atCost], ["other_income", -(back - atCost)]]);
  }
  return null;
}

export function setAi(s: GameState, p: AiPatch): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  if (p.gpusRented !== undefined) a.gpusRented = clamp(Math.round(p.gpusRented / 100) * 100, 0, 100_000);
  if (p.trainShare !== undefined) a.trainShare = clamp(Math.round(p.trainShare * 20) / 20, 0, 1);
  if (p.apiPrice !== undefined) a.apiPrice = clamp(Math.round(p.apiPrice * 20) / 20, 0.4, 2.5);
  if (p.focus && FOCI[p.focus]) a.focus = p.focus;
  if (p.license !== undefined) a.license = p.license;
  return null;
}

// ───────────────────────── Researchers ─────────────────────────

/** Researchers on the market (refreshed every 6 weeks). */
export function aiCandidates(s: GameState): Researcher[] {
  const a = s.ai;
  if (!a) return [];
  if (s.week - a.candWeek >= 6) {
    a.candWeek = s.week;
    const rng = Rng.fromSeed(s.seed, `airesearch:${s.week}`);
    a.candidates = Array.from({ length: 5 }, (_, i) => {
      const star = rng.chance(0.1);
      const skill = Math.round((star ? rng.range(0.85, 0.98) : clamp(rng.normal(0.55, 0.15), 0.25, 0.88)) * 100) / 100;
      return { id: `res${s.week}${i}`, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, skill, specialty: rng.pick(FOCUS_IDS), star: star || undefined,
        salaryWeek: Math.round((4_000_00 + 30_000_00 * skill * skill + (star ? 25_000_00 : 0)) * rng.range(0.9, 1.1)) };
    });
  }
  return a.candidates;
}

export function hireResearcher(s: GameState, candidateId: string, asScientist = false): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  const c = aiCandidates(s).find((x) => x.id === candidateId);
  if (!c) return "That researcher has taken another job.";
  if (asScientist) a.scientist = { ...c, salaryWeek: Math.round(c.salaryWeek * 1.5) };
  else { if (a.researchers.length >= 60) return "The lab is full: 60 researchers at most."; a.researchers.push(c); }
  a.candidates = a.candidates.filter((x) => x !== c);
  return null;
}

export function fireResearcher(s: GameState, id: string | "scientist"): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  if (id === "scientist") a.scientist = null;
  else a.researchers = a.researchers.filter((r) => r.id !== id);
  return null;
}

export const researchPerWeek = (a: AiState) =>
  a.researchers.reduce((x, r) => x + r.skill * (r.specialty === a.focus ? 1.3 : 1), 0) + (a.scientist ? a.scientist.skill * 2 : 0);
export const researchCost = (a: AiState): Cents => a.researchers.reduce((x, r) => x + r.salaryWeek, 0) + (a.scientist?.salaryWeek ?? 0);

// ───────────────────────── Compute ─────────────────────────

export function buildDatacenter(s: GameState, city: CityId, gpus: number, say: Say): string | null {
  const a = s.ai;
  const e = aiCo(s);
  if (!a || !e) return "Found an AI lab first.";
  if (!(DC_SIZES as readonly number[]).includes(gpus)) return "Pick a datacenter size.";
  const cost = datacenterCost(city, gpus);
  const first = Math.round(cost * 0.25);
  if (e.ledger.cash < first) return `${e.name} needs ${fmt(first)} to start (a quarter of ${fmt(cost)}).`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  a.datacenters.push({ id: `dc${s.nextId++}`, city, gpus, status: "building", weeksLeft: datacenterWeeks(gpus), cost, depreciated: 0, toPay: cost - first });
  say(`🏗️ ${e.name} starts a ${gpus.toLocaleString("en-US")}-GPU datacenter in ${CITIES[city].name} (${fmt(cost)}).`, "good");
  return null;
}
export const datacenterCost = (city: CityId, gpus: number): Cents => Math.round(gpus * GPU_OWN_COST * (0.85 + 0.15 * CITIES[city].constructionIndex) * (gpus >= 25000 ? 0.9 : gpus >= 8000 ? 0.95 : 1));
export const datacenterWeeks = (gpus: number) => (gpus >= 25000 ? 52 : gpus >= 8000 ? 40 : 30);

// ───────────────────────── Training ─────────────────────────

/** The benchmark score a run would give (before luck). */
export function expectedScore(a: AiState, size: RunSize, focus = a.focus, research = a.researchPoints): number {
  const gw = RUNS[size].gpuWeeks * (focus === "scale" ? 1.35 : 1);
  const base = 30 + 16 * Math.log10(gw / 500);
  const res = Math.min(14, Math.sqrt(research) * (focus === "reasoning" ? 1.0 : 0.7));
  const gen = Math.min(9, a.models.length * 1.5);
  return Math.round((base + res + gen) * 10) / 10;
}

export function startTraining(s: GameState, size: RunSize, say: Say): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  if (a.training) return "A training run is already going.";
  if (!RUNS[size]) return "Pick a run size.";
  if (totalGpus(a) - dealGpus(a) < 200) return "You need at least a few hundred GPUs: rent some or build a datacenter.";
  a.training = { size, gpuWeeks: RUNS[size].gpuWeeks, done: 0, spent: 0, started: s.week, focus: a.focus, research: a.researchPoints };
  say(`🧪 ${RUNS[size].label} training run started (${RUNS[size].gpuWeeks.toLocaleString("en-US")} GPU-weeks).`, "neutral");
  return null;
}

export function cancelTraining(s: GameState): string | null {
  if (!s.ai?.training) return "No run to stop.";
  s.ai.training = null;
  return null;
}

export const trainingGpus = (a: AiState) => (a.training ? Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare) : 0);
export const servingGpus = (a: AiState) => Math.max(0, totalGpus(a) - dealGpus(a) - trainingGpus(a));
export const weeksToFinish = (a: AiState) => {
  const g = trainingGpus(a);
  return a.training && g > 0 ? Math.ceil((a.training.gpuWeeks - a.training.done) / g) : Infinity;
};

// ───────────────────────── Market ─────────────────────────

/** Your share of the API market: model quality against the rivals, and price. */
export function apiShare(s: GameState, score = bestModel(s)?.score ?? 0, price = s.ai?.apiPrice ?? 1): number {
  const a = s.ai;
  if (!a || score <= 0) return 0;
  const w = (x: number) => Math.exp(x / 7);
  const mine = w(score) / Math.pow(price, 1.6);
  const total = mine + a.rivals.reduce((t, r) => t + w(r.score), 0);
  return mine / total;
}

/** API revenue one serving GPU can carry in a week. */
export const revenuePerGpu = (a: AiState, model?: AiModel): Cents => cents(900 * a.apiPrice * (model?.efficiency ?? 1));

export interface AiWeek { apiRevenue: Cents; share: number; demand: Cents; capacity: Cents }
export function aiWeek(s: GameState): AiWeek {
  const a = s.ai!;
  const m = bestModel(s);
  if (!m) return { apiRevenue: 0, share: 0, demand: 0, capacity: 0 };
  const share = apiShare(s);
  const demand = Math.round(aiMarket(s) * share);
  const capacity = servingGpus(a) * revenuePerGpu(a, m);
  return { apiRevenue: Math.min(demand, capacity), share, demand, capacity };
}

/** Weekly running costs before revenue: researchers, rented and own GPUs. */
export function aiWeeklyCosts(s: GameState): Cents {
  const a = s.ai;
  const e = aiCo(s);
  if (!a || !e) return 0;
  return researchCost(a) + a.gpusRented * GPU_RENT_WEEK + ownGpus(a) * GPU_OWN_RUN + e.loans.reduce((x, l) => x + l.weeklyPayment, 0);
}
export const aiReserve = (s: GameState): Cents => Math.max(2_000_000_00, aiWeeklyCosts(s) * 8);

// ───────────────────────── Group boost ─────────────────────────

/** How much your own companies gain from your model (0..1). */
export const boostStrength = (s: GameState) => (s.ai?.license ? clamp(((bestModel(s)?.score ?? 0) - 45) / 35, 0, 1) : 0);
export const BOOST_WAGES = 0.08; // staff time saved at full strength
export const BOOST_SALES = 0.025; // smarter prices and forecasts at full strength
export const LICENSE_CUT = 0.3; // the lab charges a share of the gain

/** Your companies use the model: fewer staff hours, a little more sales; the lab charges a licence fee. */
export function applyAiBoost(s: GameState, targets: { e: Entity; pnl: Pnl }[], labPnl: Pnl): Cents {
  const lab = aiCo(s);
  const k = boostStrength(s);
  if (!lab || k <= 0) return 0;
  let fees = 0;
  for (const { e, pnl } of targets) {
    if (e.id === lab.id) continue;
    const wages = Math.max(0, pnl.wages ?? 0);
    const sales = Math.max(0, -(pnl.revenue ?? 0));
    const saved = Math.round(wages * BOOST_WAGES * k);
    const extra = Math.round(sales * BOOST_SALES * k);
    if (saved > 0) post(e, [["cash", saved], ["wages", -saved]], pnl);
    if (extra > 0) post(e, [["cash", extra], ["revenue", -extra]], pnl);
    const fee = Math.round((saved + extra) * LICENSE_CUT);
    if (fee > 0) { expense(e, "fees", fee, pnl); post(lab, [["cash", fee], ["revenue", -fee]], labPnl); fees += fee; }
  }
  return fees;
}

// ───────────────────────── The week ─────────────────────────

function runScientist(s: GameState, a: AiState, e: Entity, say: Say): void {
  const sc = a.scientist;
  if (!sc) return;
  // Focus: what the next model needs most.
  const best = bestModel(s)?.score ?? 0;
  const top = Math.max(...a.rivals.map((r) => r.score));
  a.focus = best && best < top - 6 ? "reasoning" : a.deals.length < 2 && best > top - 4 ? "safety" : aiWeek(s).capacity < aiWeek(s).demand ? "efficiency" : "scale";
  // Price: chase revenue when capacity is short, share when it is spare.
  const w = aiWeek(s);
  if (w.demand > w.capacity * 1.15) a.apiPrice = clamp(Math.round((a.apiPrice + 0.05 * (0.5 + sc.skill)) * 20) / 20, 0.5, 2.2);
  else if (w.demand < w.capacity * 0.7) a.apiPrice = clamp(Math.round((a.apiPrice - 0.05 * (0.5 + sc.skill)) * 20) / 20, 0.5, 2.2);
  // Training: the biggest run the fleet can finish in about half a year, if cash allows.
  if (!a.training) {
    const gpus = Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare);
    const size = [...RUN_IDS].reverse().find((r) => gpus > 0 && RUNS[r].gpuWeeks / gpus <= 26 && expectedScore(a, r) > best + 1);
    if (size && e.ledger.cash > aiWeeklyCosts(s) * 10) {
      startTraining(s, size, () => {});
      say(`🧪 ${sc.name} (Chief Scientist) started a ${RUNS[size].label.toLowerCase()} training run.`, "neutral");
    }
  }
}

function releaseModel(s: GameState, a: AiState, e: Entity, rng: Rng, say: Say): void {
  const t = a.training!;
  const score = Math.round((expectedScore(a, t.size, t.focus, t.research) + rng.normal(0, 2)) * 10) / 10;
  const n = a.models.length + 1;
  const name = `${e.name.replace(/\s*AI$/, "").split(/\s+/)[0]}-${n}`;
  const model: AiModel = { id: `m${s.nextId++}`, name, score, week: s.week, efficiency: 1 + (t.focus === "efficiency" ? 0.35 : 0) + Math.min(0.3, a.models.length * 0.04), safety: t.focus === "safety" ? 1 : 0.5 };
  a.models = [...a.models, model];
  a.training = null;
  a.researchPoints = 0;
  const rank = 1 + a.rivals.filter((r) => r.score > score).length;
  say(`🤖 ${e.name} releases ${name}: benchmark ${score.toFixed(1)}, #${rank} of ${a.rivals.length + 1}.`, rank === 1 ? "good" : "neutral", {
    headline: `${name} ${rank === 1 ? "tops the AI leaderboard" : `enters the leaderboard at #${rank}`}`, body: `${e.name}'s new model scores ${score.toFixed(1)}. ${rank === 1 ? "The big labs are behind for now." : `${a.rivals.filter((r) => r.score > score).map((r) => r.name).join(", ")} still lead.`}`,
    company: e.name, logo: { icon: "🤖", color: "#5b3fb0" }, tag: "AI", badge: "you", section: "coffee", importance: rank === 1 ? 95 : 80, kind: "other",
  });
}

export function runAiLab(s: GameState, rng: Rng, say: Say): Pnl {
  const a = s.ai;
  const e = aiCo(s);
  const pnl: Pnl = {};
  if (!a || !e) return pnl;
  // Rivals keep improving, with the odd big release.
  for (const r of a.rivals) {
    r.score = Math.round((r.score + 0.025 + (rng.chance(0.012) ? rng.range(1.5, 3.5) : 0)) * 10) / 10;
  }
  runScientist(s, a, e, say);
  // CFO keeps the lab paid.
  const cfo = s.executives?.cfo;
  if (cfo && e.ledger.cash < aiWeeklyCosts(s) * 4) {
    const co = s.entities[s.mainCompanyId]!;
    const need = Math.ceil((aiWeeklyCosts(s) * 8 - e.ledger.cash) / 100_000_00) * 100_000_00;
    if (need > 0 && co.ledger.cash > need + cashBuffer(s) && !fundAi(s, need)) say(`💼 ${cfo.name} (CFO) moved ${fmt(need)} into ${e.name}.`, "neutral");
  }
  // Datacenters under construction.
  for (const d of a.datacenters) {
    if (d.status !== "building") continue;
    const x = d;
    const pay = Math.min(x.toPay ?? 0, Math.ceil((x.toPay ?? 0) / Math.max(1, d.weeksLeft)));
    if (pay > 0) { if (e.ledger.cash < pay) continue; post(e, [["fixed_assets", pay], ["cash", -pay]]); x.toPay = (x.toPay ?? 0) - pay; }
    d.weeksLeft -= 1;
    if (d.weeksLeft <= 0) { d.status = "online"; delete x.toPay; say(`🖥️ Datacenter in ${CITIES[d.city].name} is online: ${d.gpus.toLocaleString("en-US")} GPUs.`, "good"); }
  }
  // Costs.
  expense(e, "wages", researchCost(a), pnl);
  if (a.gpusRented) expense(e, "rent", a.gpusRented * GPU_RENT_WEEK, pnl);
  if (ownGpus(a)) expense(e, "utilities", ownGpus(a) * GPU_OWN_RUN, pnl);
  for (const d of a.datacenters.filter((x) => x.status === "online")) {
    const dep = Math.min(d.cost - d.depreciated, Math.round(d.cost / OWN_DEPRECIATION_WEEKS));
    if (dep > 0) { post(e, [["depreciation", dep], ["accum_depreciation", -dep]], pnl); d.depreciated += dep; }
  }
  // Research.
  a.researchPoints += researchPerWeek(a);
  // Training.
  const tg = trainingGpus(a);
  if (a.training && tg > 0) {
    a.training.done += tg;
    a.training.spent += tg * GPU_RENT_WEEK;
    if (a.training.done >= a.training.gpuWeeks) releaseModel(s, a, e, rng, say);
  }
  // Revenue: API, enterprise deals.
  const w = aiWeek(s);
  if (w.apiRevenue > 0) post(e, [["cash", w.apiRevenue], ["revenue", -w.apiRevenue]], pnl);
  let dealRev = 0;
  for (const d of a.deals) {
    if (d.status === "offer" && s.week > d.expires) d.status = "done";
    if (d.status !== "active") continue;
    dealRev += d.perWeek;
    d.weeksLeft -= 1;
    if (d.weeksLeft <= 0) { d.status = "done"; say(`📄 The contract with ${d.client} has ended.`, "neutral"); }
  }
  if (dealRev > 0) post(e, [["cash", dealRev], ["revenue", -dealRev]], pnl);
  a.deals = a.deals.filter((d) => d.status !== "done").concat(a.deals.filter((d) => d.status === "done").slice(-4));
  // New enterprise offers when your model is close to the top.
  const m = bestModel(s);
  const top = Math.max(...a.rivals.map((r) => r.score));
  if (m && m.score > top - 10 && a.deals.filter((d) => d.status === "offer").length < 1 && a.deals.filter((d) => d.status === "active").length < 4 && rng.chance(0.03 + 0.04 * m.safety)) {
    const size = rng.range(0.4, 1.6) * (1 + (m.score - top + 10) / 15);
    a.deals.push({ id: `deal${s.nextId++}`, client: rng.pick(CLIENTS), perWeek: Math.round(cents(600_000 * size) / 1000_00) * 1000_00, weeks: rng.pick([26, 52, 104]), gpus: Math.round(size * 600 / 100) * 100, expires: s.week + 3, status: "offer", weeksLeft: 0 });
    say(`📨 ${a.deals.at(-1)!.client} wants an enterprise contract with ${e.name}.`, "good");
  }
  // A takeover offer when your lab is near the top.
  if (a.takeover && s.week > a.takeover.expires) a.takeover = null;
  if (!a.takeover && m && s.week - a.founded >= 52 && m.score >= top - 3 && rng.chance(0.025)) {
    const buyer = rng.pick(a.rivals.filter((r) => r.score >= top - 6)).name;
    a.takeover = { buyer, price: Math.round((aiValue(s) * rng.range(1.3, 1.8)) / 1_000_000_00) * 1_000_000_00, expires: s.week + 4 };
    say(`💰 ${buyer} offers ${fmt(a.takeover.price)} to buy ${e.name}.`, "good", {
      headline: `${buyer} bids for ${e.name}`, body: `An offer of ${fmt(a.takeover.price)} for the whole lab. Four weeks to answer.`, company: e.name,
      logo: { icon: "💰", color: "#5b3fb0" }, tag: "AI", badge: "you", section: "coffee", importance: 93, kind: "sale",
    });
  }
  const profit = -Object.values(pnl).reduce((x, v) => x + (v ?? 0), 0);
  a.history = [...a.history, { week: s.week, apiRevenue: w.apiRevenue, dealRevenue: dealRev, licenseRevenue: 0, share: Math.round(w.share * 1000) / 1000, demandUsed: w.demand ? Math.min(1, w.capacity / w.demand) : 0, profit, gpus: totalGpus(a), servingGpus: servingGpus(a), trainingGpus: tg }].slice(-104);
  return pnl;
}

export function answerDeal(s: GameState, dealId: string, accept: boolean, say: Say): string | null {
  const a = s.ai;
  const d = a?.deals.find((x) => x.id === dealId && x.status === "offer");
  if (!a || !d) return "That offer is gone.";
  if (!accept) { d.status = "done"; return null; }
  if (totalGpus(a) - dealGpus(a) < d.gpus) return `You need ${d.gpus.toLocaleString("en-US")} free GPUs for this contract.`;
  d.status = "active"; d.weeksLeft = d.weeks;
  say(`🤝 ${aiCo(s)?.name} signs ${d.client}: ${fmt(d.perWeek)} a week for ${d.weeks} weeks.`, "good");
  return null;
}

/** Sell the whole lab to the bidder: the price goes to your coffee company. */
export function answerTakeover(s: GameState, accept: boolean, say: Say): string | null {
  const a = s.ai;
  const e = aiCo(s);
  if (!a || !e || !a.takeover) return "There's no offer.";
  if (!accept) { a.takeover = null; return null; }
  const { buyer, price } = a.takeover;
  const co = s.entities[s.mainCompanyId]!;
  const book = Math.max(0, co.ledger.investments);
  const inv = Math.min(book, Math.max(0, -e.ledger.equity_capital));
  post(co, [["cash", price], ["investments", -inv], ["other_income", -(price - inv)]]);
  delete s.entities[e.id];
  s.aiSold = { buyer, price, week: s.week, name: e.name };
  s.ai = undefined;
  say(`💰 ${e.name} is sold to ${buyer} for ${fmt(price)}.`, "good", {
    headline: `${buyer} buys ${e.name}`, body: `${co.name} receives ${fmt(price)} for the lab.`, company: co.name,
    logo: { icon: "💰", color: "#5b3fb0" }, tag: "AI", badge: "you", section: "coffee", importance: 96, kind: "sale",
  });
  return null;
}

/** What the lab is worth: revenue run-rate × a multiple that grows with your model's rank, at least its assets. */
export function aiValue(s: GameState): Cents {
  const e = aiCo(s);
  const a = s.ai;
  if (!e || !a) return 0;
  const t = trailing(e);
  const l = e.ledger;
  const assets = l.fixed_assets + l.accum_depreciation;
  const m = bestModel(s);
  const top = Math.max(...a.rivals.map((r) => r.score));
  const mult = m ? clamp(5 + (m.score - top + 10) * 0.5, 3, 12) : 3;
  const run = (a.history.slice(-8).reduce((x, k) => x + k.apiRevenue + k.dealRevenue, 0) / Math.max(1, Math.min(8, a.history.length))) * 52;
  const ev = Math.max(assets, t.weeks >= 4 ? run * mult : 0);
  return Math.max(0, ev - debtOf(e) + Math.max(0, l.cash));
}

/** Quarter end: profit above the reserve goes up as a dividend. */
export function aiUpstream(s: GameState, say: Say): Cents {
  const d = aiCo(s);
  if (!d || s.ai!.upstream === false || d.bankrupt) return 0;
  const profit = Math.max(0, -d.ledger.retained_earnings);
  const x = Math.floor(Math.min(profit, d.ledger.cash - aiReserve(s)) / 1000_00) * 1000_00;
  if (x <= 0) return 0;
  const co = s.entities[s.mainCompanyId]!;
  post(d, [["retained_earnings", x], ["cash", -x]]);
  post(co, [["cash", x], ["other_income", -x]]);
  say(`🤖 ${d.name} sent ${fmt(x)} of profit to ${co.name.replace(/\.$/, "")}.`, "good");
  return x;
}
