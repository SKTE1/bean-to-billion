import { nameFromTwo, type Home } from "./data/names";
import { managersPay } from "./groupCash";
import { expense, post } from "./ledger";
import { cents, type Cents } from "./money";
import { valuation } from "./ownership";
import { Rng } from "./rng";
import type { FeatureCtx, Say } from "./features";
import type { GameState } from "./types";

/**
 * Franchise: others open cafés under your name, in cities where you have none yourself.
 * They pay to start, and a part of their sales every week. You choose who, what they pay and how much you help.
 */

// ───────────────────────── Cities ─────────────────────────

export const FRANCHISE_CITIES = {
  amsterdam: { name: "Amsterdam", flag: "🇳🇱", sales: 1.1, room: 12 }, athens: { name: "Athens", flag: "🇬🇷", sales: 0.8, room: 10 },
  bangkok: { name: "Bangkok", flag: "🇹🇭", sales: 0.7, room: 16 }, berlin: { name: "Berlin", flag: "🇩🇪", sales: 1, room: 18 },
  buenos_aires: { name: "Buenos Aires", flag: "🇦🇷", sales: 0.7, room: 14 }, cape_town: { name: "Cape Town", flag: "🇿🇦", sales: 0.75, room: 8 },
  chicago: { name: "Chicago", flag: "🇺🇸", sales: 1.25, room: 18 }, copenhagen: { name: "Copenhagen", flag: "🇩🇰", sales: 1.2, room: 8 },
  dublin: { name: "Dublin", flag: "🇮🇪", sales: 1.1, room: 8 }, istanbul: { name: "Istanbul", flag: "🇹🇷", sales: 0.75, room: 20 },
  melbourne: { name: "Melbourne", flag: "🇦🇺", sales: 1.2, room: 14 }, mexico_city: { name: "Mexico City", flag: "🇲🇽", sales: 0.75, room: 20 },
  miami: { name: "Miami", flag: "🇺🇸", sales: 1.2, room: 12 }, prague: { name: "Prague", flag: "🇨🇿", sales: 0.85, room: 8 },
  rome: { name: "Rome", flag: "🇮🇹", sales: 0.95, room: 14 }, sao_paulo: { name: "São Paulo", flag: "🇧🇷", sales: 0.75, room: 20 },
  seoul: { name: "Seoul", flag: "🇰🇷", sales: 1.05, room: 20 }, singapore: { name: "Singapore", flag: "🇸🇬", sales: 1.2, room: 12 },
  stockholm: { name: "Stockholm", flag: "🇸🇪", sales: 1.1, room: 8 }, tokyo: { name: "Tokyo", flag: "🇯🇵", sales: 1.1, room: 24 },
  toronto: { name: "Toronto", flag: "🇨🇦", sales: 1.1, room: 14 }, vienna: { name: "Vienna", flag: "🇦🇹", sales: 1.05, room: 10 },
  warsaw: { name: "Warsaw", flag: "🇵🇱", sales: 0.8, room: 12 }, zurich: { name: "Zurich", flag: "🇨🇭", sales: 1.35, room: 8 },
} as const satisfies Record<string, { name: string; flag: string; /** Sales of a café here against Berlin. */ sales: number; /** How many of your name fit. */ room: number }>;
export type FranchiseCityId = keyof typeof FRANCHISE_CITIES;
const CITY_IDS = Object.keys(FRANCHISE_CITIES) as FranchiseCityId[];
const NAMES_IN: Record<FranchiseCityId, Home> = {
  amsterdam: "dutch", athens: "greek", bangkok: "thai", berlin: "german", buenos_aires: "latin", cape_town: "african", chicago: "new_york", copenhagen: "nordic", dublin: "irish", istanbul: "turkish", melbourne: "sydney", mexico_city: "latin",
  miami: "los_angeles", prague: "czech", rome: "italian", sao_paulo: "lisbon", seoul: "korean", singapore: "singapore", stockholm: "nordic", tokyo: "osaka", toronto: "london", vienna: "german", warsaw: "polish", zurich: "german",
};

// ───────────────────────── State ─────────────────────────

/** How much you help your partners: more help costs more, and makes them better and happier. */
export const SUPPORT = [
  { label: "A phone line", text: "Someone answers when they call", perCafe: cents(60), happy: 0, learns: 0, trouble: 1.6 },
  { label: "Coaches", text: "A coach visits every month", perCafe: cents(170), happy: 0.08, learns: 0.0008, trouble: 1 },
  { label: "Academy", text: "Training, visits and secret guests", perCafe: cents(320), happy: 0.15, learns: 0.0018, trouble: 0.5 },
] as const;
export type SupportLevel = 0 | 1 | 2;

export const TROUBLES = {
  hygiene: "failed a kitchen inspection",
  wages: "pays the staff too late",
  looks: "sells a menu and a sign that are not yours",
  money: "can hardly pay the bills",
  beans: "buys cheaper beans from somebody else",
  family: "is getting divorced, and both want the cafés",
  fight: "is in a fight with the whole street about the terrace",
  hours: "opens when it suits, and it does not suit often",
  music: "plays the drums, in the café, every evening",
  copy: "opened a café of the same kind across the street, without your name",
} as const;
export type TroubleKind = keyof typeof TROUBLES;

export interface Partner {
  id: string; name: string; city: FranchiseCityId;
  /** How good they are at it, 0..1. */
  skill: number;
  /** Cafés that are open, and the ones the builders work on. */
  open: number; building: { n: number; weeks: number } | null;
  /** 0..1. Happy partners open more, unhappy ones leave. */
  happy: number;
  since: number;
  /** Sales of all their cafés last week. */
  sales: Cents;
  /** Something is wrong. Without an answer they lose your name, and your own name suffers. */
  trouble?: { kind: TroubleKind; until: number };
}
export interface FranchiseApplicant { id: string; name: string; city: FranchiseCityId; skill: number; /** Cafés they want to start with. */ wants: number; until: number }
export interface FranchiseState {
  since: number;
  /** Part of their sales they pay you. */
  fee: number;
  support: SupportLevel;
  /** Your COO picks the partners and solves their trouble. */
  auto: boolean;
  partners: Partner[];
  applicants: FranchiseApplicant[];
  /** Everything it brought you after costs. */
  earned: Cents;
  history: { week: number; open: number; fees: Cents; starts: Cents; help: Cents; net: Cents }[];
}

export type FranchiseDecision =
  | { type: "startFranchise" }
  | { type: "setFranchise"; fee?: number; support?: SupportLevel; auto?: boolean }
  | { type: "answerPartner"; applicantId: string; accept: boolean }
  | { type: "helpPartner"; partnerId: string }
  | { type: "endPartner"; partnerId: string };

// ───────────────────────── Numbers ─────────────────────────

export const FRANCHISE_START_COST: Cents = cents(150_000);
export const FRANCHISE_MIN_CAFES = 10, FRANCHISE_MIN_BRAND = 0.3, FRANCHISE_MIN_VALUE: Cents = cents(3_000_000);
export const FEE_RANGE = [0.03, 0.1] as const;
const BUILD_WEEKS = 10, ANSWER_WEEKS = 6, TROUBLE_WEEKS = 4;
/** What a café in Berlin sells in a week, run by someone average with a name people half know. */
const CAFE_SALES = 9_500;
/** Coffee a partner's café buys from your roastery, if it can roast that much. */
export const PARTNER_KG = 8;

const ownCafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId).length;
/** How well people know you, over all your cities. */
export const brandFame = (s: GameState): number => (s.cities.length ? s.cities.reduce((a, c) => a + (s.brand?.[c] ?? 0), 0) / s.cities.length : 0);
/** How well they know you in the rest of the world: a chain of ten cafés is still a local name. */
export const worldFame = (s: GameState): number => brandFame(s) * (0.35 + 0.65 * Math.min(1, ownCafes(s) / 50));
export const partnerCafes = (s: Partial<GameState>): number => (s.franchise?.partners ?? []).reduce((a, p) => a + p.open, 0);
/** What someone pays you to open one café. */
export const startFee = (city: FranchiseCityId): Cents => cents(20_000 * FRANCHISE_CITIES[city].sales);
export const helpCost = (p: Partner): Cents => cents(8_000 + 4_000 * p.open);

export function franchiseNeeds(s: GameState) {
  return { cafes: ownCafes(s), brand: brandFame(s), value: valuation(s).equity };
}
export function franchiseBlocked(s: GameState): string | null {
  const n = franchiseNeeds(s);
  if (n.cafes < FRANCHISE_MIN_CAFES) return `Show that it works first: run ${FRANCHISE_MIN_CAFES} cafés (now ${n.cafes}).`;
  if (n.brand < FRANCHISE_MIN_BRAND) return `Your name must be known: ${Math.round(FRANCHISE_MIN_BRAND * 100)} of 100 (now ${Math.round(n.brand * 100)}).`;
  if (n.value < FRANCHISE_MIN_VALUE) return "Your company must be worth $3M.";
  return null;
}

/** What one café of this partner sells in a normal week. */
export function partnerSales(s: GameState, p: Pick<Partner, "city" | "skill">): Cents {
  return cents(CAFE_SALES * FRANCHISE_CITIES[p.city].sales * (0.55 + 0.6 * p.skill) * (0.75 + 0.5 * worldFame(s)));
}
/** What a partner keeps of every dollar, after your part. */
export const partnerKeeps = (skill: number, fee: number, support: SupportLevel): number => 0.16 + 0.1 * (skill - 0.5) + support * 0.008 - fee;
/** Where their mood goes with this fee and this help, 0..1. */
export const partnerMood = (skill: number, fee: number, support: SupportLevel): number =>
  Math.max(0, Math.min(1, 0.5 + (partnerKeeps(skill, fee, support) - 0.098) * 14 + SUPPORT[support].happy));

/** Cafés with your name in a city, open or on the way. */
const inCity = (f: FranchiseState, c: FranchiseCityId) => f.partners.reduce((a, p) => a + (p.city === c ? p.open + (p.building?.n ?? 0) : 0), 0);
export const roomIn = (f: FranchiseState, c: FranchiseCityId): number => FRANCHISE_CITIES[c].room - inCity(f, c);

// ───────────────────────── Decisions ─────────────────────────

export function applyFranchise(s: GameState, d: FranchiseDecision, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!, f = s.franchise;
  if (d.type === "startFranchise") {
    if (f) return "You already lend out your name.";
    const why = franchiseBlocked(s);
    if (why) return why;
    if (co.ledger.cash < FRANCHISE_START_COST) return "Not enough cash.";
    expense(co, "fees", FRANCHISE_START_COST);
    s.franchise = { since: s.week, fee: 0.06, support: 1, auto: false, partners: [], applicants: [], earned: -FRANCHISE_START_COST, history: [] };
    // The first ones call at once: they read it in the paper.
    for (let i = 0; i < 2; i++) newApplicant(s, Rng.fromSeed(s.seed, `franchise:first:${i}:${s.week}`));
    say(`🤝 ${co.name} lets others open cafés under its name. The first two people have called.`, "good");
    return null;
  }
  if (!f) return "You don't lend out your name yet.";
  switch (d.type) {
    case "setFranchise":
      if (d.fee !== undefined) f.fee = Math.round(Math.max(FEE_RANGE[0], Math.min(FEE_RANGE[1], d.fee)) * 1000) / 1000;
      if (d.support !== undefined && SUPPORT[d.support]) f.support = d.support;
      if (d.auto !== undefined) {
        if (d.auto && !s.executives?.coo) return "You need a COO for that.";
        f.auto = d.auto;
      }
      return null;
    case "answerPartner": {
      const a = f.applicants.find((x) => x.id === d.applicantId);
      if (!a) return "They already found something else.";
      if (d.accept && roomIn(f, a.city) <= 0) return `${FRANCHISE_CITIES[a.city].name} is full.`;
      f.applicants = f.applicants.filter((x) => x !== a);
      if (d.accept) welcome(s, f, a, say);
      return null;
    }
    case "helpPartner": {
      const p = f.partners.find((x) => x.id === d.partnerId);
      if (!p?.trouble) return "Nothing is wrong there.";
      const cost = helpCost(p);
      if (co.ledger.cash < cost) return "Not enough cash.";
      help(s, p, say);
      return null;
    }
    case "endPartner": {
      const p = f.partners.find((x) => x.id === d.partnerId);
      if (!p) return "They already left.";
      f.partners = f.partners.filter((x) => x !== p);
      say(`🚪 ${p.name} gives your name back. ${cafes(p.open)} in ${FRANCHISE_CITIES[p.city].name} ${p.open === 1 ? "gets" : "get"} another sign.`, "neutral");
      return null;
    }
  }
}

const cafes = (n: number) => `${n} café${n === 1 ? "" : "s"}`;
type Pnl = Parameters<typeof expense>[3];
function welcome(s: GameState, f: FranchiseState, a: FranchiseApplicant, say: Say, pnl?: Pnl): void {
  const n = Math.min(a.wants, roomIn(f, a.city)), co = s.entities[s.mainCompanyId]!, paid = startFee(a.city) * n;
  post(co, [["cash", paid], ["revenue", -paid]], pnl);
  f.earned += paid;
  f.partners.push({ id: a.id, name: a.name, city: a.city, skill: a.skill, open: 0, building: { n, weeks: BUILD_WEEKS }, happy: 0.7, since: s.week, sales: 0 });
  say(`🤝 ${a.name} opens ${cafes(n)} under your name in ${FRANCHISE_CITIES[a.city].name} and pays ${fmt(paid)} to start.`, "good");
}
function help(s: GameState, p: Partner, say: Say, pnl?: Pnl): void {
  const cost = helpCost(p), kind = p.trouble!.kind;
  expense(s.entities[s.mainCompanyId]!, "fees", cost, pnl);
  s.franchise!.earned -= cost;
  delete p.trouble;
  p.happy = Math.min(1, p.happy + 0.15);
  p.skill = Math.min(0.97, p.skill + 0.05);
  say(`🧑‍🏫 Your people help ${p.name} in ${FRANCHISE_CITIES[p.city].name} (${kind === "money" ? "the books are in order again" : "it is solved"}). Cost ${fmt(cost)}.`, "good");
}

// ───────────────────────── Every week ─────────────────────────


function newApplicant(s: GameState, rng: Rng): void {
  const f = s.franchise!, open = CITY_IDS.filter((c) => roomIn(f, c) > 0 && !f.applicants.some((a) => a.city === c));
  if (!open.length) return;
  // A known name draws better people, and people with more money.
  const fame = worldFame(s);
  f.applicants.push({
    id: `fr${s.nextId++}`, ...(() => { const a = rng.next(), b = rng.next(), city = rng.pick(open); return { name: nameFromTwo(a, b, NAMES_IN[city], f.applicants.map((x) => x.name)), city }; })(),
    skill: Math.round(Math.max(0.2, Math.min(0.95, rng.normal(0.42 + 0.25 * fame, 0.15))) * 100) / 100,
    wants: 1 + (rng.chance(0.25 + 0.4 * fame) ? 1 : 0) + (rng.chance(0.35 * fame) ? 1 : 0), until: s.week + ANSWER_WEEKS,
  });
}

/** How many people call you in a week, on average. */
export const callsPerWeek = (s: GameState): number => (0.05 + 0.2 * worldFame(s)) * Math.max(0.2, 2.05 - (s.franchise?.fee ?? 0.06) * 17.5);

export function runFranchise(s: GameState, { pnlFor, say }: FeatureCtx): void {
  const f = s.franchise;
  if (!f) return;
  const co = s.entities[s.mainCompanyId]!, pnl = pnlFor(co), rng = Rng.fromSeed(s.seed, `franchise:${s.week}`), sup = SUPPORT[f.support], coo = f.auto ? s.executives?.coo : undefined;
  if (f.auto && !coo) f.auto = false;
  let fees = 0, starts = 0, open = 0;
  const gone: Partner[] = [];
  for (const p of f.partners) {
    if (p.building && --p.building.weeks <= 0) {
      say(`🎉 ${cafes(p.building.n)} of ${p.name} ${p.building.n === 1 ? "opens" : "open"} under your name in ${FRANCHISE_CITIES[p.city].name}.`, "good");
      p.open += p.building.n;
      p.building = null;
    }
    p.sales = Math.round(partnerSales(s, p) * p.open * rng.range(0.94, 1.06));
    fees += Math.round(p.sales * f.fee);
    open += p.open;
    p.happy = Math.round((p.happy + (partnerMood(p.skill, f.fee, f.support) - p.happy) * 0.08) * 1000) / 1000;
    p.skill = Math.min(0.95, Math.max(p.skill, p.skill + sup.learns));
    // Trouble: the answer is yours, or your COO's.
    if (p.trouble) {
      if (s.week >= p.trouble.until) {
        gone.push(p);
        for (const c of s.cities) s.brand[c] = Math.max(0, Math.round((s.brand[c] ?? 0) * 0.97 * 1000) / 1000);
        say(`📉 ${p.name} in ${FRANCHISE_CITIES[p.city].name} ${TROUBLES[p.trouble.kind]}, and nobody helped. The papers write about it: your name suffers, and ${cafes(p.open)} close.`, "bad");
      }
    } else if (p.open > 0 && rng.chance(0.005 * (1.3 - p.skill) * sup.trouble)) {
      p.trouble = { kind: rng.pick(Object.keys(TROUBLES) as TroubleKind[]), until: s.week + TROUBLE_WEEKS };
      if (!coo) say(`⚠️ ${p.name}, who runs ${cafes(p.open)} under your name in ${FRANCHISE_CITIES[p.city].name}, ${TROUBLES[p.trouble.kind]}. Help, or take your name back.`, "bad");
    }
    if (gone.includes(p)) continue;
    if (p.happy < 0.3 && rng.chance(0.05)) {
      gone.push(p);
      say(`🚪 ${p.name} earns too little with your name and leaves, with ${cafes(p.open)} in ${FRANCHISE_CITIES[p.city].name}.`, "bad");
    } else if (p.happy >= 0.6 && !p.building && !p.trouble && p.open > 0 && (s.week - p.since) % 26 === 0 && p.open < 2 + p.skill * 6 && roomIn(f, p.city) > 0) {
      p.building = { n: 1, weeks: BUILD_WEEKS };
      starts += startFee(p.city);
    }
  }
  f.partners = f.partners.filter((p) => !gone.includes(p));
  const cost = sup.perCafe * open;
  if (fees + starts > 0) post(co, [["cash", fees + starts], ["revenue", -(fees + starts)]], pnl);
  if (cost > 0) expense(co, "fees", cost, pnl);
  f.earned += fees + starts - cost;
  f.history = [...f.history, { week: s.week, open, fees, starts, help: cost, net: fees + starts - cost }].slice(-104);
  // Your COO says yes to the good ones and sends help, as long as there is money for it.
  if (coo) {
    for (const a of [...f.applicants]) if (a.skill >= 0.5 && roomIn(f, a.city) > 0) { f.applicants = f.applicants.filter((x) => x !== a); welcome(s, f, a, say, pnl); }
    f.applicants = f.applicants.filter((a) => a.skill >= 0.5);
    for (const p of f.partners) if (p.trouble && managersPay(s, co, helpCost(p), 2)) help(s, p, say, pnl);
  }
  f.applicants = f.applicants.filter((a) => a.until > s.week);
  if (f.applicants.length < 4 && rng.chance(callsPerWeek(s))) newApplicant(s, rng);
}

/** What it brings in a normal week now, after your help. */
export function franchiseWeek(s: GameState, fee = s.franchise?.fee ?? 0, support: SupportLevel = s.franchise?.support ?? 0): { fees: Cents; help: Cents; net: Cents } {
  const ps = s.franchise?.partners ?? [], fees = ps.reduce((a, p) => a + Math.round(partnerSales(s, p) * p.open * fee), 0), helps = SUPPORT[support].perCafe * partnerCafes(s);
  return { fees, help: helps, net: fees - helps };
}

const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
