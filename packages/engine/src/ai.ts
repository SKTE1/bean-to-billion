import { ecoX, feel, powerX } from "./links";
import { hqCity } from "./office";
import { known } from "./people";
import { WORLD, personName } from "./data/names";
import { hard } from "./crisisdata";
import { keptCustomers } from "./politics";
import { CHIP_LOAN_YEARS, buildBankBlocked, buildPay, openSite, type SiteWorks } from "./buildPay";
import { START_NEED, groupMoney, groupCovers, mayManagersSpend, peopleLeave } from "./groupCash";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { APP_WORTH, appChips, runApp, type AiApp } from "./aiapp";
import { busyPeople, chipsOf, runWork, type WorkBuild, type WorkKind, type WorkPrice, wary } from "./aiwork";
import { moodFactor, runLabAsks, type AiAsk, type AiAskKind, type AiMood } from "./aiasks";
import { perkOf, type PerkId } from "./aiperks";
import { extraCost, extraFactor, payExtra, runRace, runRivals, type ExtraResearch, type LabRace, type LabStyle } from "./airace";
import { appShort, jobsNow, openJobs, type AiJobId } from "./aijobs";
import { chipBill, chipChoice, chipMark, chipsMoved, extraWear, gridFull, hallBill, hallCost, hallDeal, chipCount, nearbyFactor, runChipShop, sellChips, sparePay, workDone, workOf, type ChipShop, type LabWork, type OwnChip } from "./aichips";
import { trailing } from "./credit";
import { execLevel } from "./execs";
import { debtOf, valuation } from "./ownership";
import { cutRibbon, launchModel } from "./stage";
import { takeOwn, waitsFor } from "./ownwork";
import type { Account, CityId, Entity, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

// ───────────────────────── Types ─────────────────────────

export type AiFocus = "scale" | "reasoning" | "efficiency" | "safety";
export type RunSize = "small" | "medium" | "large" | "frontier" | "giant" | "record" | "colossal";

export interface Researcher { id: string; name: string; skill: number; salaryWeek: Cents; specialty: AiFocus; star?: boolean }
export interface AiModel { id: string; name: string; score: number; week: number; efficiency: number; safety: number; /** Since 0.54: your best model before this one, what was expected of it, and what went into it. */ was?: number; hoped?: number; size?: RunSize; ideas?: number }
export interface TrainingRun { size: RunSize; gpuWeeks: number; done: number; spent: Cents; started: number; focus: AiFocus; research: number }
export interface Datacenter { id: string; city: CityId; gpus: number; status: "building" | "online"; cost: Cents; depreciated: Cents; /** While it goes up; see `buildPay`. */ works?: SiteWorks;
  /** Since 0.56: the kind of chips in it (not set = the first kind), your own chip, and new chips in a hall that was there already; see aichips.ts. */ gen?: number; own?: string; swap?: boolean; /** Since 0.57: these chips move to a hall that is being built, and work here until it is ready. */ to?: string }
export interface RivalLab { id: string; name: string; score: number; icon: string; /** Since 0.60: the week of their next model, how many they made, and how much harder they pull at customers for a while; see airace.ts. */ next?: number; n?: number; pull?: { x: number; until: number } }
export interface EnterpriseDeal { id: string; client: string; perWeek: Cents; weeks: number; gpus: number; expires: number; status: "offer" | "bid" | "active" | "done"; weeksLeft: number;
  /** Since 0.51. The trade of the client and what they want. */ kind?: WorkKind; trade?: string; wish?: string; /** Work before it runs, what they pay when you sign, and when it is done. */ build?: WorkBuild; upfront?: Cents; reward?: Cents;
  /** Only with a safe model. */ safe?: boolean; /** A bid on a public order: your price and the week of the answer. */ price?: WorkPrice; verdict?: number; /** How often they stayed. */ again?: number;
  /** Since 0.53. Grows from one amount to another, with its chips; what it is paid by results for; weeks without pay; and how much better or worse the research goes. */ from?: Cents; to?: Cents; chips0?: number; base?: Cents; pause?: number; luck?: number }

export interface AiKpis { week: number; apiRevenue: Cents; dealRevenue: Cents; licenseRevenue: Cents; share: number; demandUsed: number; profit: Cents; gpus: number; servingGpus: number; trainingGpus: number;
  /** Since 0.50: idle chips other companies used and what they paid, and the costs of the week. */ sublet?: number; subletRevenue?: Cents; people?: Cents; power?: Cents; rent?: Cents; wear?: Cents; /** Paid once by clients: when you signed, or when it was ready. */ once?: Cents; /** The app for ordinary people, and what the shops and advertising took. */ appSales?: Cents; appCosts?: Cents; /** Part of the app sales that Pro brings, since 0.76. */ proSales?: Cents; /** Chips of your own you sold, and what making them cost. */ chipSales?: Cents; chipCosts?: Cents; /** Since 0.60: research outside the lab, and the scores of the other labs. */ extra?: Cents; rivals?: number[] }

/** What the chief last changed in the team. */
export interface TeamMove { week: number; came: { name: string; skill: number }; left?: { name: string; skill: number } }

export interface AiState {
  companyId: string;
  founded: number;
  gpusRented: number;
  trainShare: number; // share of GPUs on training while a run is going
  apiPrice: number; // 0.5..2, relative to the market price
  focus: AiFocus;
  license: boolean; // your own companies use the model
  researchers: Researcher[];
  candidates: Researcher[];
  candWeek: number;
  scientist?: Researcher | null; // Chief Scientist: runs the lab day to day
  chiefs?: Researcher[]; // people from outside for that chair; their pay is that of a chief
  chiefWeek?: number;
  chiefTeam?: boolean; // the chief hires and replaces researchers; not set = yes
  lastMove?: TeamMove;
  moves?: TeamMove[]; // the last ones, newest first
  chiefChips?: boolean; // the chief rents the chips and divides them; not set = yes
  lastChips?: { week: number; from: number; to: number };
  safeAsked?: number; // the last week a client wanted a safe model and there was none
  chiefSigns?: boolean; // the chief answers every contract: signs what costs no training, turns down the rest
  sublet?: boolean; // idle chips of your own go to other companies; not set = yes when the chief runs the chips
  researchPoints: number; // since the last model
  models: AiModel[];
  training?: TrainingRun | null;
  datacenters: Datacenter[];
  /** The chips in the shops, power parks and chip designs, and the chips you designed; see aichips.ts. */ shop?: ChipShop; extras?: LabWork[]; ownChips?: OwnChip[]; /** Chips that power plants of the group can carry, per city. */ grid?: Partial<Record<CityId, number>>;
  rivals: RivalLab[];
  deals: EnterpriseDeal[];
  app?: AiApp; // your own app for ordinary people
  history: AiKpis[];
  /** The week in which the first lab could do something new; see aijobs.ts. */ jobs?: Partial<Record<AiJobId, number>>;
  /** What comes up at the contracts (aiasks.ts), what people think of the lab, and researchers who work at a client. */
  ask?: AiAsk; nextAsk?: number; lastAsks?: AiAskKind[]; moods?: AiMood[]; lent?: { n: number; until: number }[];
  /** The race with the other labs (airace.ts): what one of them does to you now, and money for research outside the lab. */
  race?: LabRace; nextRace?: number; lastRace?: LabStyle; extra?: ExtraResearch; /** The last week in which there was no money for it. */ extraMissed?: number;
  /** What your AI does for the rest of the group (aiperks.ts): the levels, and the numbers of last week they work on. */ perks?: Partial<Record<PerkId, number>>; perkBase?: Partial<Record<PerkId, Cents>>;
}

export type AiPatch = Partial<Pick<AiState, "gpusRented" | "trainShare" | "apiPrice" | "focus" | "license" | "chiefTeam" | "chiefChips" | "sublet" | "chiefSigns">> & { extra?: ExtraResearch | "none" };

// ───────────────────────── Data ─────────────────────────

export const AI_MIN_VALUE: Cents = 150_000_000_00;
export const GPU_RENT_WEEK: Cents = 340_00; // a top GPU in the cloud, per week
/** More chips than this nobody rents out. */
export const MOST_RENTED = 100_000;
export const GPU_OWN_COST: Cents = 38_000_00; // per GPU in your own datacenter: chips, network, building
export const GPU_OWN_RUN: Cents = 55_00; // power, cooling and staff per GPU per week
const OWN_DEPRECIATION_WEEKS = 4 * 52;
export const DC_SIZES = [2000, 8000, 25000, 75000] as const;

export const RUNS: Record<RunSize, { label: string; gpuWeeks: number; text: string }> = {
  small: { label: "Small", gpuWeeks: 5_000, text: "A quick update: cheap, a modest model." },
  medium: { label: "Medium", gpuWeeks: 20_000, text: "A solid model for everyday tasks." },
  large: { label: "Large", gpuWeeks: 60_000, text: "Competes with the big labs' mid-range." },
  frontier: { label: "Frontier", gpuWeeks: 200_000, text: "A top model while the market is young. Months of a big fleet." },
  giant: { label: "Giant", gpuWeeks: 700_000, text: "For labs with tens of thousands of chips of their own." },
  record: { label: "Record", gpuWeeks: 2_000_000, text: "Keeps a very big fleet of chips busy for half a year." },
  colossal: { label: "Colossal", gpuWeeks: 6_000_000, text: "The biggest there is. Only for the largest labs in the world." },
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

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${Math.round(a).toLocaleString("en-US")}`;
  return d < 0 ? `−${t}` : t;
};

export const aiCo = (s: GameState): Entity | undefined => (s.ai ? s.entities[s.ai.companyId] : undefined);
export const bestModel = (s: GameState): AiModel | undefined => s.ai?.models.reduce<AiModel | undefined>((a, m) => (!a || m.score > a.score ? m : a), undefined);
/** Your own chips that run, counted in chips of the first kind: a faster one does the work of more. */
export const ownGpus = (a: AiState) => a.datacenters.reduce((x, d) => x + (d.status === "online" ? workOf(a, d) : 0), 0);
export const totalGpus = (a: AiState) => a.gpusRented + ownGpus(a);
/** Chips that are spoken for: contracts, and the people who use the app. */
export const dealGpus = (a: AiState) => a.deals.reduce((x, d) => x + (d.status === "active" ? chipsOf(d) : 0), appChips(a));

/**
 * API market across the world, per week: grows about 30% a year at first and slower as it gets big, to 12 times the start.
 * A game that already ran when the growth still went on forever keeps the market it had (`aiMarketFloor`) until this catches up.
 */
const AI_BOOM = 500, AI_START: Cents = 9_000_000_00;
export const aiMarket = (s: Pick<GameState, "week" | "aiMarketFloor">): Cents =>
  Math.max(s.aiMarketFloor ?? 0, Math.round(AI_START * Math.pow(1.005, AI_BOOM * (1 - Math.exp(-Math.max(0, s.week - 26) / AI_BOOM)))));
/** The market of an older game, when it still grew 0.5% every week. */
export const oldAiMarket = (week: number): Cents => Math.round(AI_START * Math.pow(1.005, Math.max(0, week - 26)));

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
  if (groupMoney(s) < START_NEED.ai) return `You need ${fmt(START_NEED.ai)} on your balance to start; you have ${fmt(groupMoney(s))}.`;
  if (co.ledger.cash < capital) return `You have ${fmt(co.ledger.cash)}.`;
  const id = "ailab";
  const e = makeEntity(id, name.trim() || `${co.name.replace(/[.\s]+$/, "")} AI`, s.mainCompanyId);
  s.entities[id] = e;
  post(co, [["investments", capital], ["cash", -capital]]);
  post(e, [["cash", capital], ["equity_capital", -capital]]);
  s.ai = {
    companyId: id, founded: s.week, gpusRented: 0, trainShare: 0.7, apiPrice: 1, focus: "scale", license: false,
    researchers: [], candidates: [], candWeek: -99, scientist: null, researchPoints: 0, models: [], training: null, datacenters: [],
    rivals: RIVALS.map((r) => ({ ...r, score: Math.round((r.score + Math.max(0, s.week - 26) * 0.05) * 10) / 10 })), deals: [], history: [],
  };
  fillChiefs(s);
  say(`🤖 ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", {
    headline: `${co.name} launches an AI lab`, body: `${e.name} looks for researchers and computers. The big labs have a head start.`, company: e.name,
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
    post(co, [["cash", back], ["investments", -atCost], ["retained_earnings", -(back - atCost)]]); // profit from your own company: already taxed there
  }
  return null;
}

export function setAi(s: GameState, p: AiPatch): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  if (p.gpusRented !== undefined) a.gpusRented = clamp(Math.round(p.gpusRented / 100) * 100, 0, MOST_RENTED);
  if (p.trainShare !== undefined) a.trainShare = clamp(Math.round(p.trainShare * 100) / 100, 0, 1);
  if (p.apiPrice !== undefined) a.apiPrice = clamp(Math.round(p.apiPrice * 20) / 20, 0.4, 2.5);
  if (p.focus && FOCI[p.focus]) a.focus = p.focus;
  if (p.license !== undefined) a.license = p.license;
  if (p.chiefTeam !== undefined) a.chiefTeam = p.chiefTeam;
  if (p.chiefSigns !== undefined) a.chiefSigns = p.chiefSigns;
  if (p.chiefChips !== undefined) a.chiefChips = p.chiefChips;
  if (p.sublet !== undefined) a.sublet = p.sublet;
  if (p.extra === "none") delete a.extra; else if (p.extra) a.extra = p.extra;
  return null;
}

// ───────────────────────── Researchers ─────────────────────────

/** So often there are new names. */
export const NEW_NAMES_WEEKS = 6;
/** A chief runs the lab, and asks half more than as one of the team. */
export const CHIEF_PAY = 2.5;
/** The ideas of a chief count for this many researchers. */
export const CHIEF_IDEAS = 2;
/** So much better the chief and the whole team get with every model they finish. */
export const LEARN = 0.02;
const LAB_FULL = 60;
/** What a researcher this good earns. */
export const usualPay = (skill: number, star?: boolean): Cents => 4_000_00 + 30_000_00 * skill * skill + (star ? 25_000_00 : 0);
const askingPay = (skill: number, star: boolean, rng: Rng): Cents => Math.round(usualPay(skill, star) * rng.range(0.9, 1.1));

const SMALL_LAB: Cents = 20_000_000_00, TOP_LAB: Cents = 1_000_000_000_00;
/**
 * How good the researchers are who want to work here, 0 to 1. A new lab has to take who it can get; the more the lab
 * is worth, the better they are, up to 80 at least and 90 usually once it is worth $1 billion.
 */
export function researchLevel(s: GameState): { least: number; usual: number } {
  const t = clamp(Math.log(Math.max(1, aiValue(s)) / SMALL_LAB) / Math.log(TOP_LAB / SMALL_LAB), 0, 1);
  return { least: Math.round((0.3 + 0.5 * t) * 100) / 100, usual: 0.55 + 0.35 * t };
}
function makeResearcher(s: GameState, id: string, rng: Rng, { least, usual }: ReturnType<typeof researchLevel>, not: Iterable<string> = []): Researcher {
  const star = rng.chance(0.1), skill = Math.round((star ? rng.range(Math.max(0.85, usual), 0.98) : clamp(rng.normal(usual, (usual - least) * 0.6), least, 0.97)) * 100) / 100;
  return { id, name: personName(rng, hqCity(s), known(s), { ...WORLD, apart: not }), skill, specialty: rng.pick(FOCUS_IDS), star: star || undefined, salaryWeek: askingPay(skill, star, rng) };
}

/** So many ideas a week fill a model of a small lab in half a year; the biggest fleets have work for more people. */
export const ENOUGH_IDEAS = 16;
const MOST_IDEAS = 40, SMALL_FLEET = 4_000, BIG_FLEET = 100_000;
/** From a small fleet (0) to the biggest (1). */
const fleet = (a: AiState): number => clamp(Math.log(Math.max(1, totalGpus(a)) / SMALL_FLEET) / Math.log(BIG_FLEET / SMALL_FLEET), 0, 1);
/** The ideas a week the chief wants for a lab with this many chips. */
export const ideasWanted = (a: AiState): number => Math.round(ENOUGH_IDEAS + (MOST_IDEAS - ENOUGH_IDEAS) * fleet(a));
/** Sales a week, over the last month. */
export const recentSales = (a: AiState): Cents => { const h = a.history.slice(-4); return h.reduce((x, k) => x + k.apiRevenue + k.dealRevenue + (k.appSales ?? 0), 0) / Math.max(1, h.length); };
/** The chief spends at most this a week on the team: a part of the sales, and to begin with a small part of the money the group can miss; more for a big fleet. */
export const teamBudget = (s: GameState, a: AiState): Cents => Math.round(Math.max(150_000_00, Math.min(300_000_00 + 1_200_000_00 * fleet(a), (groupMoney(s) - peopleLeave(s)) / 100), 0.1 * recentSales(a)));
export const chiefBuilds = (a: AiState): boolean => !!a.scientist && a.chiefTeam !== false;

const SWAP_ROOM = 0.1;
const teamPay = (a: AiState): Cents => a.researchers.reduce((x, r) => x + r.salaryWeek, 0);
/** What the chief looks at every week: the level of people who want to come, and who is well below it by now. */
function teamState(s: GameState, a: AiState) {
  const base = researchLevel(s), pull = ((a.scientist?.skill ?? 0.6) - 0.6) * 0.2, level = { least: base.least + pull, usual: base.usual + pull }; // good people like to work for a good chief
  const weakest = [...a.researchers].sort((x, y) => x.skill - y.skill)[0], bar = Math.min(0.93, Math.max(level.least, level.usual - 0.07));
  return { level, bar, out: weakest && weakest.skill < bar ? weakest : undefined, short: a.researchers.length < LAB_FULL ? Math.max(0, ideasWanted(a) - ownIdeas(a)) : 0, room: teamBudget(s, a) - teamPay(a) };
}

/** Every week at most one swap, of someone well below the level of the lab by now, and one new person while the lab has too few ideas. */
function buildTeam(s: GameState, a: AiState, say: Say): void {
  const sc = a.scientist;
  if (!sc || !chiefBuilds(a)) return;
  const rng = Rng.fromSeed(s.seed, `aiteam:${s.week}`);
  const move = (out: Researcher | undefined, tag: string) => {
    const { level, bar, room } = teamState(s, a), most = out ? Math.max(0, room + teamBudget(s, a) * SWAP_ROOM) : room, names = new Set([sc, ...a.researchers].map((x) => x.name));
    // A better chief talks to more people before choosing one. A swap may go a little over the limit, or cost no more than who leaves; someone extra has to fit in it, and be good enough.
    const found = Array.from({ length: 1 + Math.round(sc.skill * 2) }, (_, i) => makeResearcher(s, `${tag}${s.week}${i}`, rng, level))
      .filter((x) => !names.has(x.name) && x.salaryWeek - (out?.salaryWeek ?? 0) <= most && x.skill >= (out ? out.skill + 0.03 : bar)).sort((x, y) => y.skill - x.skill)[0];
    if (!found || !mayManagersSpend(s, found.salaryWeek * 12)) return;
    a.researchers = [...a.researchers.filter((x) => x !== out), found];
    a.lastMove = { week: s.week, came: { name: found.name, skill: found.skill }, left: out && { name: out.name, skill: out.skill } };
    a.moves = [a.lastMove, ...(a.moves ?? [])].slice(0, 8);
    say(`🧪 ${sc.name} hired ${found.name} (${pts(found.skill)})${out ? ` and let ${out.name} (${pts(out.skill)}) go` : ""}.`, "neutral");
  };
  const { out } = teamState(s, a);
  if (out) move(out, "team");
  if (teamState(s, a).short > 0.5) move(undefined, "more");
}

/** What the chief is doing about the team, or why nothing happens. */
export function labTeamPlan(s: GameState): { text: string; tone: "pos" | "warn" | "" } | null {
  const a = s.ai; if (!a?.scientist || !chiefBuilds(a)) return null;
  const { level, out, short, room } = teamState(s, a), more = Math.ceil(short / Math.min(0.97, level.usual)), pay = 20_000_00;
  if (!out && short <= 0.5) return { text: ideasWanted(a) >= MOST_IDEAS ? "The team is complete, and nobody better wants to come" : "The team is complete. With more chips there is work for more people", tone: "pos" };
  if (!mayManagersSpend(s, pay * 12)) return { text: `Hires again once there is ${fmt(peopleLeave(s) + pay * 12)} on your balance, to pay the bills of the group`, tone: "warn" };
  if (short > 0.5 && room >= pay) return { text: `Looks for ${more} more ${more === 1 ? "person" : "people"}${out ? ", and for someone better than " + out.name : ""}`, tone: "pos" };
  if (!out) return { text: `Wants ${more} more, but the team is at its pay limit. It goes up with your sales and your balance`, tone: "warn" };
  return { text: `Looks for someone better than ${out!.name} (${pts(out!.skill)})`, tone: "pos" };
}
const pts = (skill: number) => Math.round(skill * 100);

/** The headhunter always has three people for the chair of Chief Scientist, as good as the worth of the group brings. */
export function fillChiefs(s: GameState): void {
  const a = s.ai;
  if (!a?.researchers) return;
  if (s.week - (a.chiefWeek ?? -99) >= NEW_NAMES_WEEKS) { a.chiefWeek = s.week; a.chiefs = []; }
  const list = (a.chiefs ??= []), rng = Rng.fromSeed(s.seed, `aichief:${s.week}`), { least, usual } = execLevel(valuation(s).equity);
  const known = [...list, ...a.researchers, ...a.candidates, ...(a.scientist ? [a.scientist] : [])], names = new Set(known.map((x) => x.name)), ids = new Set(known.map((x) => x.id));
  for (let i = 0; list.length < 3 && i < 40; i++) {
    const id = `chief${s.week}_${i}`, name = personName(rng, hqCity(s), names, { ...WORLD, apart: list.map((x) => x.name) }), star = rng.chance(0.1), skill = Math.round(Math.min(0.99, Math.max(least, rng.normal(usual, (usual - least) * 0.6))) * 100) / 100, specialty = rng.pick(FOCUS_IDS), pay = askingPay(skill, star, rng);
    if (names.has(name) || ids.has(id)) continue;
    names.add(name);
    list.push({ id, name, skill, specialty, star: star || undefined, salaryWeek: Math.round(pay * CHIEF_PAY) });
  }
}

/** Researchers on the market (refreshed every 6 weeks). */
export function aiCandidates(s: GameState): Researcher[] {
  const a = s.ai;
  if (!a) return [];
  if (s.week - a.candWeek >= NEW_NAMES_WEEKS) {
    a.candWeek = s.week;
    const rng = Rng.fromSeed(s.seed, `airesearch:${s.week}`), level = researchLevel(s);
    a.candidates = [];
    for (let i = 0; i < 5; i++) a.candidates.push(makeResearcher(s, `res${s.week}${i}`, rng, level, a.candidates.map((x) => x.name)));
  }
  return a.candidates;
}

/** Hires someone from the market. As chief it can also be one of the headhunter's people, or someone of your own team. */
export function hireResearcher(s: GameState, candidateId: string, asScientist = false): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  if (asScientist) return nameChief(s, a, candidateId);
  const c = aiCandidates(s).find((x) => x.id === candidateId);
  if (!c) return "That researcher has taken another job.";
  if (a.researchers.length >= LAB_FULL) return "The lab is full: 60 researchers at most.";
  a.researchers.push(c);
  a.candidates = a.candidates.filter((x) => x !== c);
  return null;
}

/** Puts someone in the chair. Whoever sat there goes back to the team, for the pay of a researcher. */
function nameChief(s: GameState, a: AiState, id: string): string | null {
  const hunted = a.chiefs?.find((x) => x.id === id), c = hunted ?? a.researchers.find((x) => x.id === id) ?? aiCandidates(s).find((x) => x.id === id);
  if (!c) return "That researcher has taken another job.";
  const team = a.researchers.filter((x) => x !== c), old = a.scientist;
  if (old && team.length >= LAB_FULL) return "The lab is full: 60 researchers at most.";
  a.researchers = old ? [...team, { ...old, salaryWeek: Math.min(Math.round(old.salaryWeek / CHIEF_PAY), Math.round(usualPay(old.skill, old.star) * 1.1)) }] : team;
  a.scientist = { ...c, salaryWeek: hunted ? c.salaryWeek : Math.round(c.salaryWeek * CHIEF_PAY) };
  a.chiefs = a.chiefs?.filter((x) => x !== c);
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

/** What your own people think up in a week. */
export const ownIdeas = (a: AiState) =>
  a.researchers.reduce((x, r) => x + r.skill * (r.specialty === a.focus ? 1.3 : 1), 0) * (1 - busyPeople(a) / Math.max(1, a.researchers.length)) + (a.scientist ? a.scientist.skill * CHIEF_IDEAS : 0);
/** All ideas of a week, with those from outside. */
export const researchPerWeek = (a: AiState) => ownIdeas(a) * (extraFactor(a) + perkOf(a, "ideas"));
export const researchCost = (a: AiState): Cents => a.researchers.reduce((x, r) => x + r.salaryWeek, 0) + (a.scientist?.salaryWeek ?? 0);

// ───────────────────────── Compute ─────────────────────────

/** Paid like every new building: a part now, a part while it goes up, and the rest once it runs. The bank can pay that last part. */
export function buildDatacenter(s: GameState, city: CityId, gpus: number, say: Say, bank = false, mine = false): string | null {
  const a = s.ai;
  const e = aiCo(s);
  if (!a || !e) return "Found an AI lab first.";
  if (!(DC_SIZES as readonly number[]).includes(gpus)) return "Pick a datacenter size.";
  const kind = chipChoice(s, mine), full = gridFull(s, city, gpus, kind);
  if (full) return full;
  const own = hallDeal(s, city, gpus, kind), { cost, weeks } = own, { first, during, perWeek, later } = buildPay(s, city, cost, weeks, bank, CHIP_LOAN_YEARS), no = bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (e.ledger.cash < first) return `${e.name} needs ${fmt(first)} to start (a fifth of ${fmt(cost)}).`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  const id = `dc${s.nextId++}`; takeOwn(s, own, id, `The hall in ${CITIES[city].name}`);
  a.datacenters.push({ id, city, gpus, status: "building", cost, depreciated: 0, ...chipMark(s, mine), works: { weeksLeft: weeks, toPay: during, perWeek, later, ...(bank ? { bank } : {}) } });
  say(`🏗️ ${e.name} starts a datacenter with ${gpus.toLocaleString("en-US")} ${kind.name} chips in ${CITIES[city].name} (${fmt(cost)}).`, "good");
  return null;
}
export const datacenterCost = (city: CityId, gpus: number): Cents => Math.round(gpus * GPU_OWN_COST * (0.85 + 0.15 * CITIES[city].constructionIndex) * (gpus >= 75000 ? 0.87 : gpus >= 25000 ? 0.9 : gpus >= 8000 ? 0.95 : 1));
export const datacenterWeeks = (gpus: number) => (gpus >= 75000 ? 34 : gpus >= 25000 ? 28 : gpus >= 8000 ? 22 : 16);

// ───────────────────────── Training ─────────────────────────

/** What a run adds to your best model, next to the biggest one, and how many ideas belong to a whole step. */
const RUN_GAIN: Record<RunSize, number> = { small: 0.05, medium: 0.12, large: 0.25, frontier: 0.45, giant: 0.75, record: 1, colossal: 1.3 }, STEP = 3.2, STEP_IDEAS = 1200;
/** Every model builds on the best one you have: with enough chips and ideas there is always a next step. */
export const modelStep = (size: RunSize, focus: AiFocus, research: number): number => STEP * RUN_GAIN[size] * Math.sqrt(Math.max(0, research) / STEP_IDEAS) * (focus === "reasoning" ? 1.15 : 1);
/** A game from before: the newest model could turn out worse than the one it was built on. It gets the step it should have had. */
export function repairModel(s: GameState): void {
  const a = s.ai, m = a?.models?.at(-1), prev = a?.models?.at(-2);
  if (!a || !m || !prev) return;
  const was = Math.max(...a.models.slice(0, -1).map((x) => x.score)), chips = totalGpus(a), size: RunSize = chips >= 100_000 ? "record" : chips >= 40_000 ? "giant" : "frontier", ideas = Math.min(STEP_IDEAS * 1.5, researchPerWeek(a) * (m.week - prev.week));
  if (m.score > was) return;
  Object.assign(m, { was, size, ideas: Math.round(ideas), hoped: m.score = Math.round((was + modelStep(size, "scale", ideas)) * 10) / 10 });
}
/** The benchmark score a run would give (before luck): what it is good for by itself, or a step better than your best. */
export function expectedScore(a: AiState, size: RunSize, focus = a.focus, research = a.researchPoints): number {
  const gw = RUNS[size].gpuWeeks * (focus === "scale" ? 1.35 : 1);
  const base = 30 + 16 * Math.log10(gw / 500);
  // The first ideas count most; after that every four times as many still add three points.
  const x = Math.sqrt(research) * (focus === "reasoning" ? 1.0 : 0.7), res = x <= FULL_IDEAS ? x : FULL_IDEAS + 3 * Math.log2(x / FULL_IDEAS);
  // You learn from every model; later on only from one that beat all those before it, so small quick models teach nothing new.
  const gen = Math.min(9, a.models.length * 1.5) + Math.max(0, records(a) - 6) * RECORD_STEP;
  const best = Math.max(0, ...a.models.map((m) => m.score));
  return Math.round(Math.max(base + res + gen, best ? best + modelStep(size, focus, research) : 0) * 10) / 10;
}
/** Is a run worth months of the chips to the chief? For a small step it is better to save ideas, or to wait for more chips; but after a year a small step beats standing still. */
const worthIt = (a: AiState, size: RunSize, best: number, research = a.researchPoints): boolean => expectedScore(a, size, a.focus, research) >= best + ((a.history.at(-1)?.week ?? 0) - (a.models.at(-1)?.week ?? 0) > 52 ? SMALL_STEP : GOOD_STEP);
const GOOD_STEP = 2, SMALL_STEP = 0.8;
const FULL_IDEAS = 14, RECORD_STEP = 1;
/** How many of your models were the best you had. */
const records = (a: AiState): number => { let best = 0, k = 0; for (const m of a.models) if (m.score > best) { best = m.score; k++; } return k; };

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
  const others = a.rivals.reduce((t, r) => t + w(r.score) * (r.pull?.x ?? 1), 0), even = w(score) / (w(score) + others);
  // A low price brings a small lab customers. A big one pulls the rivals along: they lower theirs too, and it wins less and less.
  const pull = price < 1 ? 1.6 * (1 - clamp((even - 0.1) / 0.3, 0, 1)) : 1.6;
  const mine = w(score) / Math.pow(price, pull);
  return mine / (mine + others);
}

/** API revenue one serving GPU can carry in a week. */
export const revenuePerGpu = (a: AiState, model?: AiModel): Cents => cents(900 * a.apiPrice * (model?.efficiency ?? 1));

/** What one more rented chip for customers earns a week after its rent, while customers wait. */
const chipGain = (a: AiState, m?: AiModel): Cents => revenuePerGpu(a, m) - GPU_RENT_WEEK;
export interface ChipNeed { customers: number; contracts: number; training: number; have: number; advice: "train" | "more" | "less" | "enough"; chips: number; gain: Cents }
/**
 * How many chips the lab can use: customers who want to pay, contracts, and the training that goes on now.
 * `advice` says what to do with the rented ones, `chips` how many, and `gain` what that brings a week.
 */
export function chipNeed(s: GameState): ChipNeed {
  const a = s.ai!, m = bestModel(s), w = aiWeek(s), round = (x: number) => Math.ceil(x / 100) * 100, serving = servingGpus(a), training = trainingGpus(a);
  const customers = m ? round(w.demand / Math.max(1, revenuePerGpu(a, m))) : 0, base = { customers, contracts: dealGpus(a), training, have: totalGpus(a) };
  const none = { ...base, advice: "enough" as const, chips: 0, gain: 0 };
  if (!m) return a.training && serving >= 100 && a.trainShare < 1 ? { ...base, advice: "train", chips: serving, gain: 0 } : none;
  const short = customers - serving, spare = Math.min(a.gpusRented, Math.floor(-short / 100) * 100);
  if (short >= 100 && short > serving * 0.05 && chipGain(a, m) > 0) return { ...base, advice: "more", chips: short, gain: Math.round(w.demand - w.apiRevenue - short * GPU_RENT_WEEK) };
  if (spare >= 100 && spare > serving * 0.15 && !a.training) return { ...base, advice: "less", chips: spare, gain: spare * GPU_RENT_WEEK };
  return none;
}

export interface AiWeek { apiRevenue: Cents; share: number; /** All that customers want from you, and the part of it for talking and writing. */ demand: Cents; basic: Cents; capacity: Cents }
export function aiWeek(s: GameState): AiWeek {
  const a = s.ai!;
  const m = bestModel(s);
  if (!m) return { apiRevenue: 0, share: 0, demand: 0, basic: 0, capacity: 0 };
  const share = apiShare(s);
  const mood = moodFactor(s) * wary(a) * nearbyFactor(a) * keptCustomers(s) * hard(s, "ai") * ecoX(s, 0.05), basic = Math.round(aiMarket(s) * share * mood), demand = basic + Math.round(jobsNow(s).reduce((x, j) => x + j.demand, 0) * mood);
  const capacity = servingGpus(a) * revenuePerGpu(a, m);
  return { apiRevenue: Math.min(demand, capacity), share, demand, basic, capacity };
}

/** Weekly costs before revenue: researchers, rented and own GPUs, loans and the builders. */
export function aiWeeklyCosts(s: GameState): Cents {
  const a = s.ai;
  const e = aiCo(s);
  if (!a || !e) return 0;
  return researchCost(a) + extraCost(a) + a.gpusRented * GPU_RENT_WEEK + chipBill(a) + e.loans.reduce((x, l) => x + l.weeklyPayment, 0) + [...a.datacenters, ...(a.extras ?? [])].reduce((x, d) => x + (d.works?.perWeek ?? 0), 0);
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

export const chiefRents = (a: AiState): boolean => !!a.scientist && a.chiefChips !== false;
/** A run takes at least this long; more chips than that would only stand in line. */
const FASTEST_RUN = 10;
/**
 * What the chief may spend a week on rented chips: a part of the sales, and to begin with a small part of the money the group can miss.
 * This brings a lab to a strong model; for the very top the player has to build datacenters.
 */
export const CHIP_PART = 0.4;
export const chipBudget = (s: GameState, a: AiState): Cents => Math.round(Math.max(170_000_00, Math.min(500_000_00, (groupMoney(s) - peopleLeave(s)) / 100), CHIP_PART * recentSales(a)));
/** The chief rents what customers and the next model need, as far as the budget goes, and gives the rest back. */
function runChips(s: GameState, a: AiState, say: Say): void {
  const sc = a.scientist, m = bestModel(s);
  if (!sc || !chiefRents(a)) return;
  const up = (x: number) => Math.ceil(x / 100) * 100, own = Math.max(0, ownGpus(a) - dealGpus(a)), deals = Math.max(0, dealGpus(a) - ownGpus(a));
  const most = own + Math.max(0, Math.floor(chipBudget(s, a) / GPU_RENT_WEEK / 100) * 100 - deals);
  const customers = up(chipNeed(s).customers * (1.02 + 0.4 * (1 - sc.skill))); // a weaker chief rents too many
  // Chips for training: only for a run that goes on, or for one that would beat the best model.
  const early = !!m && m.score < Math.max(...a.rivals.map((r) => r.score)) - 20; // far behind, the next model matters more than the customers of today
  const room = Math.max((m ? (early ? 0.6 : 0.35) : 1) * most, most - customers), free = Math.max(0, own - customers), run = a.training ? RUNS[a.training.size] : biggestRun(a, room, m?.score ?? 0, free);
  // A very big run goes on your own chips if they manage it in a year: renting tens of thousands to be a bit sooner costs more than it brings.
  const alone = !!run && run.gpuWeeks > RUNS.frontier.gpuWeeks && free * OWN_RUN_WEEKS >= run.gpuWeeks;
  const training = run ? Math.min(Math.floor((alone ? free : room) / 100) * 100, up(run.gpuWeeks / FASTEST_RUN)) : 0, serving = Math.min(customers, most - training);
  const from = a.gpusRented, to = clamp(up(Math.max(0, training + serving - own) + deals), 0, MOST_RENTED);
  if (to > from && !mayManagersSpend(s, (to - from) * GPU_RENT_WEEK * 12)) return;
  if (training) a.trainShare = Math.min(1, Math.ceil((training / Math.max(1, to + ownGpus(a) - dealGpus(a))) * 100) / 100);
  if (to === from) return;
  a.gpusRented = to;
  a.lastChips = { week: s.week, from, to };
  if (Math.abs(to - from) >= Math.max(500, from / 4)) say(`🖥️ ${sc.name} rents ${to.toLocaleString("en-US")} chips now (it was ${from.toLocaleString("en-US")}).`, "neutral");
}
/** A run may take half a year, and a very big one a year on chips of your own. */
const RUN_WEEKS = 26, OWN_RUN_WEEKS = 52;
/** The biggest run only pays when it takes hardly longer than a record one: a lab that keeps its chips busy for half a year with one model falls behind. */
const COLOSSAL_WEEKS = 12;
const fits = (r: RunSize, gpus: number, mine: number) => gpus > 0 && (r === "colossal" ? RUNS[r].gpuWeeks <= mine * COLOSSAL_WEEKS : RUNS[r].gpuWeeks <= gpus * RUN_WEEKS || (RUNS[r].gpuWeeks > RUNS.frontier.gpuWeeks && RUNS[r].gpuWeeks <= mine * OWN_RUN_WEEKS));
/** The biggest run these chips finish in time that would beat the best model. */
const biggestRun = (a: AiState, gpus: number, best: number, mine = 0) => { const id = [...RUN_IDS].reverse().find((r) => fits(r, gpus, mine) && worthIt(a, r, best)); return id && { ...RUNS[id], id }; };

/** What a run ties the lab to: the rent of its chips for a while. Chips and people of your own cost the same with or without a run. */
const runCosts = (a: AiState): Cents => a.gpusRented * GPU_RENT_WEEK * 6;

export interface NextModel {
  /** The biggest model the chips can train now, what it would score, and what it has to beat. */
  size: RunSize; score: number; beat: number;
  /** Why it does not start yet: nothing (it starts next week), not enough money, or it would not be better. */
  waits: "no" | "money" | "ideas";
  /** What has to be on the balance before it starts. */
  need?: Cents;
  /** Weeks until the team has ideas enough, if that is within three years. */
  weeks?: number;
  /** The first bigger model that would be better, and the chips of your own it takes. */
  bigger?: { size: RunSize; chips: number; score: number };
}
/** What stands between the lab and its next model, while nothing trains. */
export function nextModel(s: GameState): NextModel | null {
  const a = s.ai, m = a && bestModel(s);
  if (!a || !m || a.training) return null;
  const all = totalGpus(a) - dealGpus(a), mine = Math.max(0, ownGpus(a) - dealGpus(a) - chipNeed(s).customers), gpus = Math.max(mine, Math.floor(all * a.trainShare));
  const size = [...RUN_IDS].reverse().find((r) => fits(r, gpus, mine)) ?? "small", score = expectedScore(a, size), beat = m.score, good = (r: RunSize, ideas = a.researchPoints) => worthIt(a, r, beat, ideas);
  if (RUN_IDS.some((r) => fits(r, gpus, mine) && good(r))) return mayManagersSpend(s, runCosts(a)) ? { size, score, beat, waits: "no" } : { size, score, beat, waits: "money", need: peopleLeave(s) + runCosts(a) };
  const perWeek = researchPerWeek(a), weeks = Array.from({ length: 156 }, (_, i) => i + 1).find((w) => good(size, a.researchPoints + w * perWeek)), next = RUN_IDS.slice(RUN_IDS.indexOf(size) + 1).find((r) => good(r));
  return { size, score, beat, waits: "ideas", weeks, bigger: next && { size: next, chips: chipsFor(next), score: expectedScore(a, next) } };
}
/** Chips that finish a run in half a year. */
export const chipsFor = (r: RunSize): number => Math.ceil(RUNS[r].gpuWeeks / (r === "colossal" ? COLOSSAL_WEEKS : RUN_WEEKS) / 100) * 100;
/** Chips that have nothing to do: no customer asks for them, and nothing trains. */
export function idleChips(s: GameState): number {
  const a = s.ai;
  if (!a || !bestModel(s)) return 0;
  const idle = servingGpus(a) - chipNeed(s).customers;
  return idle >= Math.max(200, totalGpus(a) * 0.05) ? idle : 0;
}

/** What another company pays a week for a chip you can take back any day: about a fifth of the usual price. It covers the power and hardly any wear, so nobody should build for it. */
export const SUBLET_WEEK: Cents = 65_00;
export const sublets = (a: AiState): boolean => a.sublet ?? chiefRents(a);
/** Chips of your own that other companies use now, because nothing here needs them. */
export function subletChips(s: GameState): number {
  const a = s.ai;
  return a && sublets(a) ? Math.max(0, Math.floor(Math.min(idleChips(s) - a.gpusRented, ownGpus(a) - dealGpus(a)) / 100) * 100) : 0;
}

/** What chips of your own wear a week, for the four years they last. */
export const chipWear = (city: CityId, gpus: number): Cents => Math.round(datacenterCost(city, gpus) / OWN_DEPRECIATION_WEEKS);
/** The lab's last week: what came in, what it cost, and what is only wear on paper. */
export interface LabBooks { /** Sales of your own chip, less what making them costs. */ chips: Cents; customers: Cents; contracts: Cents; companies: Cents; projects: Cents; app: Cents; appCosts: Cents; sublet: Cents; people: Cents; /** Research outside the lab. */ outside: Cents; power: Cents; rent: Cents; cash: Cents; wear: Cents; profit: Cents; loans: Cents }
export function labBooks(s: GameState): LabBooks | null {
  const a = s.ai, k = a?.history.at(-1), e = aiCo(s);
  if (!a || !k || !e) return null;
  const people = k.people ?? researchCost(a), power = k.power ?? chipBill(a), rent = k.rent ?? a.gpusRented * GPU_RENT_WEEK, sublet = k.subletRevenue ?? 0, outside = k.extra ?? 0;
  const cash = k.apiRevenue + k.dealRevenue + (k.once ?? 0) + (k.appSales ?? 0) - (k.appCosts ?? 0) + (k.chipSales ?? 0) - (k.chipCosts ?? 0) + k.licenseRevenue + sublet - people - outside - power - rent;
  return { chips: (k.chipSales ?? 0) - (k.chipCosts ?? 0), customers: k.apiRevenue, contracts: k.dealRevenue, companies: k.licenseRevenue, projects: k.once ?? 0, app: k.appSales ?? 0, appCosts: k.appCosts ?? 0, sublet, people, outside, power, rent, cash, wear: k.wear ?? Math.max(0, cash - k.profit), profit: k.profit, loans: e.loans.reduce((x, l) => x + l.weeklyPayment, 0) };
}

/** What a new datacenter would do for you, next to the chips you have and those that are on their way. */
export interface DatacenterUse {
  /** What the new chips do, counted in chips of the first kind like everything below. */
  work: number;
  /** Chips of your own, also those being built, and what customers and contracts use. */
  mine: number; wanted: number;
  /** Of the new chips: so many have nothing to do when no model trains. */
  idle: number;
  /** The chips you have already train the biggest model there is in half a year. */
  never: boolean;
  /** Chips you rented on average in the last half year: new ones of your own take their place. `saves` is what that is worth a week, less what the new ones cost. */
  rented: number; saves: Cents;
  /** Of `wanted`: what your app could use on top of what you gave it. */
  app: number;
  /** What they cost a week in power and wear, and what other companies pay for the idle ones. */
  costs: Cents; sublet: Cents;
  /** Weeks the biggest model within reach takes now and with them. */
  run: { size: RunSize; now: number; then: number };
}
export function datacenterUse(s: GameState, city: CityId, chips: number, own = false): DatacenterUse {
  const a = s.ai!, kind = chipChoice(s, own), gpus = Math.round((chips * kind.speed) / 100) * 100, mine = a.datacenters.reduce((x, d) => x + (d.to ? 0 : workOf(a, d)), 0), app = appShort(s), wanted = (bestModel(s) ? chipNeed(s).customers : 0) + dealGpus(a) + app, idle = clamp(mine + gpus - wanted, 0, gpus);
  const free = Math.max(0, mine - wanted), then = Math.max(0, mine + gpus - wanted), size = a.training?.size ?? [...RUN_IDS].reverse().find((r) => chipsFor(r) <= Math.max(then, 1000)) ?? "small", weeks = (x: number) => (x ? Math.max(FASTEST_RUN, Math.ceil(RUNS[size].gpuWeeks / x)) : Infinity);
  const past = a.history.slice(-26), rented = Math.round(past.reduce((x, k) => x + (k.rent ?? 0), 0) / Math.max(1, past.length) / GPU_RENT_WEEK / 100) * 100, soon = a.datacenters.reduce((x, d) => x + (d.works ? workOf(a, d) : 0), 0), saves = Math.min(gpus, Math.max(0, rented - soon)) * GPU_RENT_WEEK - hallBill(a, { city, gpus: chips }, kind) - Math.round(hallCost(city, chips, kind) / OWN_DEPRECIATION_WEEKS);
  return { work: gpus, mine, wanted, app, idle, rented, saves, never: !!bestModel(s) && saves <= 0 && RUN_IDS.every((r) => chipsFor(r) <= free || (r === "colossal" && chipsFor(r) > then)), costs: hallBill(a, { city, gpus: chips }, kind) + Math.round(hallCost(city, chips, kind) / OWN_DEPRECIATION_WEEKS), sublet: sublets(a) ? sparePay(idle, SUBLET_WEEK) : 0, run: { size, now: weeks(free), then: weeks(then) } };
}

function runScientist(s: GameState, a: AiState, e: Entity, say: Say): void {
  const sc = a.scientist;
  if (!sc) return;
  // Focus: what the next model needs most.
  const best = bestModel(s)?.score ?? 0;
  const top = Math.max(...a.rivals.map((r) => r.score));
  a.focus = best && best < top - 6 ? "reasoning" : best > top - 4 && (a.deals.length < 2 || ((bestModel(s)?.safety ?? 0) < 1 && s.week - (a.safeAsked ?? -99) < 60)) ? "safety" : aiWeek(s).capacity < aiWeek(s).demand ? "efficiency" : "scale";
  // Price: chase revenue when capacity is short, share when it is spare.
  const w = aiWeek(s);
  if (w.demand > w.capacity * 1.15) a.apiPrice = clamp(Math.round((a.apiPrice + 0.05 * (0.5 + sc.skill)) * 20) / 20, 0.5, 2.2);
  else if (w.demand < w.capacity * 0.7) a.apiPrice = clamp(Math.round((a.apiPrice - 0.05 * (0.5 + sc.skill)) * 20) / 20, 0.5, 2.2);
  // Training: the biggest run the fleet can finish in about half a year, if cash allows.
  if (!a.training) {
    const gpus = Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare);
    const size = biggestRun(a, gpus, best, Math.min(gpus, ownGpus(a) - dealGpus(a)))?.id;
    if (size && mayManagersSpend(s, runCosts(a))) {
      startTraining(s, size, () => {});
      say(`🧪 ${sc.name} (Chief Scientist) started a ${RUNS[size].label.toLowerCase()} training run.`, "neutral");
    }
  }
}

const luckOf = (was: number | undefined, hoped: number) => { const step = was === undefined ? Infinity : Math.max(0, hoped - was); return { luck: clamp(step * 0.35, 0.1, 2), least: was === undefined ? 0 : was + step * 0.3 }; };
/** Between what scores a run most likely ends. */
export function scoreRange(a: AiState, size: RunSize, focus?: AiFocus, research?: number): [number, number] {
  const was = a.models.length ? Math.max(...a.models.map((m) => m.score)) : undefined, hoped = expectedScore(a, size, focus, research), { luck, least } = luckOf(was, hoped), r = (x: number) => Math.round(x * 10) / 10;
  return [r(Math.max(least, hoped - 1.3 * luck)), r(hoped + 1.3 * luck)];
}
function releaseModel(s: GameState, a: AiState, e: Entity, rng: Rng, say: Say): void {
  const t = a.training!;
  // Luck is as big as the step, and a new model is never worse than the one it builds on.
  const was = bestModel(s)?.score, hoped = expectedScore(a, t.size, t.focus, t.research), { luck, least } = luckOf(was, hoped);
  const score = Math.round(Math.max(hoped + rng.normal(0, 1) * luck, least) * 10) / 10;
  const n = a.models.length + 1;
  const name = `${e.name.replace(/\s*AI$/, "").split(/\s+/)[0]}-${n}`;
  const model: AiModel = { id: `m${s.nextId++}`, name, score, week: s.week, efficiency: 1 + (t.focus === "efficiency" ? 0.35 : 0) + Math.min(0.3, a.models.length * 0.04), safety: t.focus === "safety" ? 1 : 0.5, ...(was === undefined ? {} : { was }), hoped, size: t.size, ideas: Math.round(t.research) };
  a.models = [...a.models, model];
  launchModel(s, a, model, e.name);
  a.training = null;
  a.researchPoints = Math.max(0, a.researchPoints - t.research); // ideas from during the run are for the next model
  // Everyone learns from a finished model.
  const learn = <T extends Researcher>(r: T): T => ({ ...r, skill: Math.max(r.skill, Math.min(0.97, Math.round((r.skill + LEARN) * 100) / 100)) });
  a.researchers = a.researchers.map(learn);
  if (a.scientist) a.scientist = learn(a.scientist);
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
  // The other labs keep improving, and those behind you hurry: staying ahead takes new models.
  runRivals(s, a, say);
  openJobs(s, a, e.name, say);
  runChipShop(s, a, e, say);
  runChips(s, a, say);
  runScientist(s, a, e, say);
  buildTeam(s, a, say);
  fillChiefs(s);
  // Datacenters under construction.
  for (const d of [...a.datacenters, ...(a.extras ?? [])]) {
    const w = d.works;
    if (d.status !== "building" || !w || waitsFor(s, d.id)) continue;
    const pay = Math.min(w.toPay, w.weeksLeft <= 1 ? w.toPay : w.perWeek);
    if (pay > 0) {
      if (!groupCovers(s, e, pay)) { if (!w.paused) say(`⛔ Works ${"gpus" in d ? `at the datacenter in ${CITIES[d.city].name}` : `on ${d.name}`} have stopped: your companies can't pay the builders.`, "bad"); w.paused = true; continue; }
      post(e, [["fixed_assets", pay], ["cash", -pay]]);
      w.toPay -= pay;
    }
    delete w.paused;
    w.weeksLeft -= 1;
    if (w.weeksLeft > 0) continue;
    d.status = "online";
    delete d.works;
    const debt = openSite(s, e, d.id, w, CHIP_LOAN_YEARS);
    if ("gpus" in d && a.datacenters.some((x) => x.to === d.id)) chipsMoved(s, a, e, d, debt, say);
    else if ("gpus" in d) { cutRibbon(s, { what: "hall", id: d.id, name: `${e.name} ${CITIES[d.city].name}`, city: d.city, size: workOf(a, d), line: `${d.gpus.toLocaleString("en-US")} chips`, cost: d.cost, best: Math.max(0, ...a.datacenters.map((x) => (x.id === d.id || x.status !== "online" ? 0 : workOf(a, x)))), companyId: e.id }); say(`🖥️ ${d.swap ? "New chips" : "Datacenter"} in ${CITIES[d.city].name} ${d.swap ? "are" : "is"} online: ${d.gpus.toLocaleString("en-US")} chips.${debt}`, "good"); delete d.swap; }
    else workDone(s, a, e, d, (t, tone, story) => say(`${t}${debt}`, tone, story));
  }
  // Costs.
  const people = researchCost(a), power = chipBill(a, powerX(s)), rent = a.gpusRented * GPU_RENT_WEEK; let wear = 0;
  feel(s, "oil", "ai", chipBill(a) - power);
  expense(e, "wages", people, pnl);
  if (rent) expense(e, "rent", rent, pnl);
  if (power) expense(e, "utilities", power, pnl);
  for (const d of [...a.datacenters, ...(a.extras ?? [])].filter((x) => x.status === "online")) {
    const dep = Math.min(d.cost - d.depreciated, "gpus" in d ? Math.round(d.cost / OWN_DEPRECIATION_WEEKS) : extraWear(d));
    if (dep > 0) { post(e, [["depreciation", dep], ["accum_depreciation", -dep]], pnl); d.depreciated += dep; wear += dep; }
  }
  // Research.
  a.researchPoints += ownIdeas(a) * (1 + perkOf(a, "ideas"));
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
  // Chips nobody here needs go to other companies, for as long as that lasts.
  const sublet = subletChips(s), subletRevenue = sparePay(sublet, SUBLET_WEEK);
  if (subletRevenue > 0) {
    post(e, [["cash", subletRevenue], ["revenue", -subletRevenue]], pnl);
    if (!a.history.at(-1)?.sublet) say(`🖥️ ${e.name} rents out ${chipCount(a, sublet).toLocaleString("en-US")} chips that have nothing to do, until you need them.`, "good");
  }
  const { weekly: dealRev, once } = runWork(s, a, e, pnl, say), app = runApp(s, a, e, pnl, say), own = sellChips(s, e, pnl);
  // Research outside the lab is paid from the sales of this week. Paid before them, it stopped whenever you had just spent your money.
  const outside = payExtra(s, a, e, pnl, say);
  if (outside) a.researchPoints += ownIdeas(a) * (extraFactor(a) - 1);
  runLabAsks(s, a, e, (t, tone, story) => say(t, tone ?? "neutral", story), pnl);
  runRace(s, a, e, (t, tone, story) => say(t, tone ?? "neutral", story), pnl);
  const profit = -Object.values(pnl).reduce((x, v) => x + (v ?? 0), 0);
  a.history = [...a.history, { week: s.week, apiRevenue: w.apiRevenue, dealRevenue: dealRev, licenseRevenue: 0, share: Math.round(w.share * 1000) / 1000, demandUsed: w.demand ? Math.min(1, w.capacity / w.demand) : 0, profit, gpus: totalGpus(a), servingGpus: servingGpus(a), trainingGpus: tg, sublet, subletRevenue, people, power, rent, wear, rivals: a.rivals.map((r) => r.score), ...(outside ? { extra: outside } : {}), ...(once ? { once } : {}), ...(app.sales || app.costs ? { appSales: app.sales, appCosts: app.costs, ...(app.pro ? { proSales: app.pro } : {}) } : {}), ...(own.sales ? { chipSales: own.sales, chipCosts: own.costs } : {}) }].slice(-104);
  return pnl;
}

/** A chip you sell is old in a few years: a buyer pays four times the profit of a year for it. */
const CHIPS_WORTH = 4;
/**
 * What the lab is worth: a year of sales × a multiple that grows with your model's rank, at least its assets.
 * Sales bought with too many chips count for less: never more than 20 years of profit after tax, or twice the sales.
 * Your own chips have to be replaced one day, so what they lose in worth counts as a cost too.
 */
export function aiValue(s: GameState): Cents {
  const e = aiCo(s);
  const a = s.ai;
  if (!e || !a) return 0;
  const t = trailing(e);
  const l = e.ledger;
  const assets = l.fixed_assets + l.accum_depreciation;
  const m = bestModel(s);
  const top = Math.max(...a.rivals.map((r) => r.score));
  const mult = m ? clamp(3.5 + (m.score - top + 10) * 0.35, 2, 8) : 3;
  const wear = a.datacenters.reduce((x, d) => x + (d.status === "online" ? d.cost / OWN_DEPRECIATION_WEEKS : 0), 0) + (a.extras ?? []).reduce((x, d) => x + (d.status === "online" ? extraWear(d) : 0), 0);
  const last = a.history.slice(-8), year = (f: (k: AiKpis) => Cents) => (last.reduce((x, k) => x + f(k), 0) / Math.max(1, last.length)) * 52, run = year((k) => k.apiRevenue + k.dealRevenue), app = year((k) => k.appSales ?? 0) * APP_WORTH + year((k) => (k.chipSales ?? 0) - (k.chipCosts ?? 0)) * CHIPS_WORTH;
  // Rent for a training that just ended still counts for a while: a buyer looks at half a year.
  const rents = a.history.slice(-26).map((k) => k.rent ?? 0), rent = Math.max(a.gpusRented * GPU_RENT_WEEK, rents.reduce((x, y) => x + y, 0) / Math.max(1, rents.length));
  const profit = (run - (researchCost(a) + extraCost(a) + rent + chipBill(a) + wear) * 52) * 0.75;
  const ev = Math.max(assets, t.weeks >= 4 ? Math.min(run * mult, Math.max(run * 2, profit * 20)) + app : 0);
  return Math.max(0, ev - debtOf(e) + Math.max(0, l.cash));
}

/** Quarter end: profit above the reserve goes up as a dividend. */
export function aiUpstream(s: GameState): Cents {
  const d = aiCo(s);
  if (!d || d.bankrupt) return 0;
  const profit = Math.max(0, -d.ledger.retained_earnings);
  const x = Math.floor(Math.min(profit, d.ledger.cash - aiReserve(s)) / 1000_00) * 1000_00;
  if (x <= 0) return 0;
  const co = s.entities[s.mainCompanyId]!;
  post(d, [["retained_earnings", x], ["cash", -x]]);
  post(co, [["cash", x], ["retained_earnings", -x]]); // intra-group dividend: already taxed in the subsidiary
  return x;
}
