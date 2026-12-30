import { nameFrom } from "./data/names";
import { perkOf } from "./aiperks";
import { noteMoney } from "./moneyNotes";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { hqCity } from "./office";
import { valuation } from "./ownership";
import { groupSales, groupWeek } from "./scale";
import type { MyCase } from "./cases";
import { lastWord } from "./shows";
import type { CityId, GameState, NewsItem, Shop, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Insurance ─────────────────────────

export type PolicyId = "property" | "liability" | "interruption" | "directors";
export type Deductible = "low" | "high";

export interface InsuranceState {
  policies: Partial<Record<PolicyId, { since: number; deductible: Deductible }>>;
  claims: { week: number; policy: PolicyId; text: string; loss: Cents; paid: Cents }[];
  /** Claims make next year's premium dearer: +15% per claim in the last 52 weeks, at most +60%. */
  premiumsPaid: Cents;
  paidOut: Cents;
}

export const POLICIES: Record<PolicyId, { label: string; icon: string; text: string; perCafe: number; covers: string }> = {
  property: { label: "Property", icon: "🔥", perCafe: 22, text: "Machines, fit-out and stock.", covers: "Break-ins, leaks, broken machines and grinders." },
  liability: { label: "Liability", icon: "🧑‍⚖️", perCafe: 9, text: "Customers who get hurt or ill.", covers: "Slips, food poisoning and other customer claims, lawyers included." },
  interruption: { label: "Business interruption", icon: "⏸️", perCafe: 14, text: "Sales lost while a café can't serve.", covers: "Lost sales after a leak, a power cut or a machine breakdown." },
  directors: { label: "Directors (D&O)", icon: "🏛️", perCafe: 0, text: "Claims against you and the board.", covers: "Shareholder lawsuits once your company is listed." },
};
export const POLICY_IDS = Object.keys(POLICIES) as PolicyId[];
export const DEDUCTIBLE: Record<Deductible, { label: string; dollars: number; mult: number }> = {
  low: { label: "Low excess · $250", dollars: 250, mult: 1.3 },
  high: { label: "High excess · $2,000", dollars: 2_000, mult: 0.75 },
};

const PROPERTY_EVENTS = new Set(["machine_breakdown", "machine_breakdown_late", "grinder_jam", "plumbing_leak", "burglary"]);
const LIABILITY_EVENTS = new Set(["slip_claim", "slip_lost"]);
const INTERRUPTION_EVENTS = new Set(["machine_breakdown", "machine_breakdown_late", "plumbing_leak", "power_outage"]);

const level = (city: CityId) => CITIES[city].cappuccinoPrice / 3.5;
const openCafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId);
export const insurance = (s: GameState): InsuranceState => (s.insurance ??= { policies: {}, claims: [], premiumsPaid: 0, paidOut: 0 });
export const claimLoad = (s: GameState) => Math.min(0.6, 0.15 * (s.insurance?.claims.filter((c) => c.week > s.week - 52 && c.paid > 0).length ?? 0));
const companyValue = (s: GameState): Cents => (s.ownListing ? s.ownListing.price * s.entities[s.mainCompanyId]!.sharesOutstanding : valuation(s).equity);

export function policyBlocked(s: GameState, id: PolicyId): string | null {
  if (id === "directors" && !s.ownListing) return "Only needed once your company is listed.";
  if (id !== "directors" && !openCafes(s).length) return "Open a café first.";
  return null;
}

/** Weekly premium for a policy at a given excess. */
export function premium(s: GameState, id: PolicyId, ded: Deductible): Cents {
  const load = 1 + claimLoad(s);
  if (id === "directors") return Math.round((companyValue(s) * 0.0015 * load) / 52);
  const base = openCafes(s).reduce((a, sh) => a + POLICIES[id].perCafe * level(sh.city), 0);
  return cents(base * DEDUCTIBLE[ded].mult * load);
}
export const totalPremium = (s: GameState): Cents =>
  POLICY_IDS.reduce((a, id) => { const p = s.insurance?.policies[id]; return a + (p ? premium(s, id, p.deductible) : 0); }, 0);

export function setPolicy(s: GameState, id: PolicyId, on: boolean, ded: Deductible = "high"): string | null {
  const ins = insurance(s);
  if (!on) { delete ins.policies[id]; return null; }
  const why = policyBlocked(s, id);
  if (why) return why;
  const had = ins.policies[id];
  ins.policies[id] = { since: had?.since ?? s.week, deductible: ded };
  return null;
}

export function payPremiums(s: GameState, weekPnl: Partial<Record<string, Cents>>): void {
  const ins = s.insurance;
  if (!ins) return;
  if (ins.policies.directors && !s.ownListing) delete ins.policies.directors;
  const p = totalPremium(s);
  if (p <= 0) return;
  expense(s.entities[s.mainCompanyId]!, "utilities", p, weekPnl as never);
  ins.premiumsPaid += p;
}

function payClaim(s: GameState, policy: PolicyId, loss: Cents, text: string, city: CityId, say: (t: string, tone: NewsItem["tone"]) => void): Cents {
  const p = s.insurance?.policies[policy];
  if (!p || loss <= 0) return 0;
  const paid = Math.max(0, loss - cents(DEDUCTIBLE[p.deductible].dollars * (policy === "directors" ? 20 : level(city))));
  s.insurance!.claims = [...s.insurance!.claims, { week: s.week, policy, text, loss, paid }].slice(-60);
  if (paid > 0) {
    post(s.entities[s.mainCompanyId]!, [["cash", paid], ["other_income", -paid]]);
    s.insurance!.paidOut += paid;
    noteMoney(s, `Your insurance paid for: ${text}`, paid);
    say(`🛡️ ${POLICIES[policy].label} insurance pays ${fmt(paid)} for "${text}".`, "good");
  }
  return paid;
}

/** Called by events: a cost from a shop event. */
export function claimEventCost(s: GameState, defId: string | undefined, loss: Cents, city: CityId, label: string, say: (t: string, tone: NewsItem["tone"]) => void): void {
  if (!defId) return;
  if (PROPERTY_EVENTS.has(defId)) payClaim(s, "property", loss, label, city, say);
  else if (LIABILITY_EVENTS.has(defId)) payClaim(s, "liability", loss, label, city, say);
}

/** Called by events: a shop that can't serve (fully) for a while. */
export function claimInterruption(s: GameState, defId: string | undefined, shop: Shop | undefined, factor: number, weeks: number, label: string, say: (t: string, tone: NewsItem["tone"]) => void): void {
  if (!defId || !shop || !INTERRUPTION_EVENTS.has(defId) || factor >= 1) return;
  const weekly = shop.history.slice(-4).reduce((a, h) => a + h.revenueNet, 0) / Math.max(1, Math.min(4, shop.history.length));
  payClaim(s, "interruption", Math.round(weekly * (1 - factor) * weeks), label, shop.city, say);
}

// ───────────────────────── Lawsuits ─────────────────────────

export type LawKind = "injury" | "food" | "dismissal" | "supplier" | "trademark" | "regulator" | "shareholders" | BigKind;
/** Cases about the whole group: rare, and always big. */
export type BigKind = "market" | "privacy" | "neighbours" | "patent";
export type Counsel = "none" | "firm" | "top";

export interface Lawsuit {
  id: string;
  kind: LawKind;
  title: string;
  text: string;
  plaintiff: string;
  city: CityId;
  claim: Cents;
  /** Chance the other side wins in court without a lawyer on your side. */
  merit: number;
  filed: number;
  /** Answer by this week, or it is decided for you. */
  answerBy: number;
  status: "open" | "court" | "settled" | "won" | "lost";
  verdictWeek?: number;
  fees: Cents;
  paid: Cents;
  insured: Cents;
  /** The policy that answers for it, if you held it when it was filed. */
  policy: PolicyId | null;
  /** About a week of what the whole group earns. */ big?: true;
  /** The lawyers who took it to court. They finish it, also when you hire others. */ by?: Counsel;
  /** The last chance to settle was on the table in this week. */ asked?: number;
}

export interface LegalState {
  counsel: Counsel;
  suits: Lawsuit[];
  nextId: number;
  /** People you can sue, or are suing. */
  cases?: MyCase[];
  /** Week the last of those came up, and which scenarios you had lately. */
  lastCase?: number;
  seenCases?: string[];
  /** The week the next big case may come, for you or against you. */ nextBig?: number;
}

/**
 * What lawyers cost: a fixed amount a week (`perWeek` for a small company, `ofSales` of all your sales for a big one),
 * a bill for every week in court (`feeRate` of what it is about), and `part` of every sum they win for you.
 */
export const COUNSEL: Record<Counsel, { label: string; perWeek: number; ofSales: number; part: number; edge: number; settle: number; feeRate: number; text: string }> = {
  none: { label: "No lawyers", perWeek: 0, ofSales: 0, part: 0, edge: 0, settle: 1, feeRate: 0.025, text: "You hire someone by the hour when a case comes in. Dear in court, nobody answers for you, but all you win is yours." },
  firm: { label: "A law firm on retainer", perWeek: 900, ofSales: 0.0002, part: 0.2, edge: 0.12, settle: 0.85, feeRate: 0.01, text: "Better odds in court, cheaper settlements, and they answer a case if you don't. They keep 20% of what they win." },
  top: { label: "A top firm", perWeek: 3_500, ofSales: 0.0005, part: 0.3, edge: 0.25, settle: 0.7, feeRate: 0.01, text: "The best odds and settlements. They keep 30% of what they win: worth it when the cases are big." },
};
/** The fixed amount a week. It grows along with your sales. */
export const retainer = (s: GameState, c: Counsel): Cents => (c === "none" ? 0 : Math.max(cents(COUNSEL[c].perWeek * level(hqCity(s))), Math.round(groupSales(s) * COUNSEL[c].ofSales)));
/** Who does this case: the firm that took it to court, else the one you have now. */
export const lawyersOf = (s: GameState, x?: { by?: Counsel }): Counsel => x?.by ?? s.legal?.counsel ?? "none";
/** Firms you pay every week: yours, and an earlier one that still finishes a case. */
export const firmsPaid = (s: GameState): Counsel[] => {
  const L = s.legal;
  if (!L) return [];
  const busy = [...L.suits, ...(L.cases ?? [])].filter((x) => x.status === "court" && x.by).map((x) => x.by!);
  return [...new Set([L.counsel, ...busy])].filter((c) => c !== "none");
};

const KINDS: Record<LawKind, { title: string; text: string; policy: PolicyId | null; range: [number, number]; merit: [number, number]; plaintiffs: string[]; minCafes: number }> = {
  injury: { title: "A customer sues over an injury", text: "{p} says a loose chair at {city} broke their wrist and wants damages.", policy: "liability", range: [6_000, 60_000], merit: [0.3, 0.7], plaintiffs: ["Daniel Okafor", "Marta Kowalska", "Henri Dubois", "Grace Liu"], minCafes: 1 },
  food: { title: "Food poisoning claim", text: "{p} and two friends fell ill after a sandwich from your café in {city}.", policy: "liability", range: [12_000, 120_000], merit: [0.35, 0.75], plaintiffs: ["The Moreau family", "Priya Nair", "Lucas Ferreira", "Hannah Becker"], minCafes: 2 },
  dismissal: { title: "Former employee claims unfair dismissal", text: "{p}, a former barista in {city}, says they were let go without cause.", policy: null, range: [8_000, 50_000], merit: [0.3, 0.65], plaintiffs: ["Inês Duarte", "Tom Whitaker", "Sara Haddad", "Jonas Berg"], minCafes: 3 },
  supplier: { title: "Supplier sues over a contract", text: "{p} says you broke a supply contract in {city} and wants the lost business paid.", policy: null, range: [15_000, 200_000], merit: [0.25, 0.6], plaintiffs: ["Alba Dairy Co.", "Northgate Packaging", "Ruiz Bakeries", "Crestline Cups"], minCafes: 5 },
  trademark: { title: "A rival claims your branding copies theirs", text: "{p} says your cups and signs in {city} confuse its customers.", policy: null, range: [50_000, 500_000], merit: [0.2, 0.55], plaintiffs: ["Velvet Bean Group", "Copper Kettle Coffee", "Morning Ritual Ltd."], minCafes: 10 },
  regulator: { title: "Regulator opens a case", text: "The {city} consumer authority says your loyalty card terms broke the rules. {p} leads the case.", policy: null, range: [20_000, 300_000], merit: [0.4, 0.75], plaintiffs: ["Inspector Vidal", "Commissioner Okoye", "Director Lindholm"], minCafes: 20 },
  market: { title: "The market watchdog comes for you", text: "{p} says you are too big in {city}: \"Small owners can only watch.\" It wants a fine that hurts.", policy: null, range: [0, 0], merit: [0.45, 0.8], plaintiffs: ["The Fair Market Office", "Commissioner Adler", "The Office for Open Markets"], minCafes: 0 },
  privacy: { title: "Two million guests want money", text: "Your app kept a list of who sits where, and with whom. {p} speaks for everybody who is on it.", policy: null, range: [0, 0], merit: [0.45, 0.8], plaintiffs: ["Advocate Nerea Solana", "The Guests' Union", "Advocate Piet Verhulst"], minCafes: 0 },
  neighbours: { title: "Cracks in a whole street", text: "Your builders dug too deep in {city}. {p} brought photos of 212 kitchens.", policy: null, range: [0, 0], merit: [0.5, 0.85], plaintiffs: ["The people of Mill Lane", "The Old Quarter Committee", "The owners of Harbour Row"], minCafes: 0 },
  patent: { title: "Somebody says it was their idea", text: "{p} bought an old patent for \"a machine that answers\". Now they want a part of all your AI sales.", policy: null, range: [0, 0], merit: [0.4, 0.75], plaintiffs: ["Dustbin Patents", "Ferro & Sons Licensing", "Old Paper Holdings"], minCafes: 0 },
  shareholders: { title: "Shareholders sue the board", text: "{p} says the company misled investors about its growth before the share price fell.", policy: "directors", range: [0, 0], merit: [0.25, 0.6], plaintiffs: ["Harbourline Investors", "A group of small shareholders", "Pellucid Asset Management"], minCafes: 0 },
};
export const LAW_KINDS = KINDS;
/** One person against you, not a company. */
const PERSONAL: readonly LawKind[] = ["injury", "food", "dismissal"];

export const legal = (s: GameState): LegalState => (s.legal ??= { counsel: "none", suits: [], nextId: 1 });
export const openSuits = (s: GameState) => (s.legal?.suits ?? []).filter((x) => x.status === "open" || x.status === "court");
export const suitsToAnswer = (s: GameState) => (s.legal?.suits ?? []).filter((x) => x.status === "open");

/** What the other side accepts now; a good firm gets it lower. */
/** An in-house General Counsel: better settlements and odds, on top of any outside firm. */
const gcSkill = (s: GameState) => s.executives?.gc?.skill ?? 0;
const gcSettle = (s: GameState) => (s.executives?.gc ? 0.95 - 0.15 * gcSkill(s) : 1);
const gcEdge = (s: GameState) => (s.executives?.gc ? 0.04 + 0.08 * gcSkill(s) : 0);
export const settleOffer = (s: GameState, x: Lawsuit): Cents => Math.round(x.claim * (0.15 + x.merit * 0.6) * COUNSEL[lawyersOf(s, x)].settle * gcSettle(s));
export const loseChance = (s: GameState, x: Lawsuit) => Math.max(0.05, Math.min(0.95, x.merit - counselEdge(s, x)));
/** What your lawyers add to your chance in any case: the firm you pay and your own General Counsel. */
export const counselEdge = (s: GameState, x?: { by?: Counsel }) => COUNSEL[lawyersOf(s, x)].edge + gcEdge(s) + perkOf(s.ai, "court");

/** Settle when that's cheaper than the expected cost of a trial (what a lawyer would advise). */
const courtCost = (s: GameState, x: Lawsuit) => loseChance(s, x) * x.claim + courtFeesPerWeek(s, x) * 12;
export const adviseSettle = (s: GameState, x: Lawsuit) => settleOffer(s, x) <= courtCost(s, x);

/**
 * The General Counsel answers every new case at once and keeps the insurance in place,
 * so legal matters never wait on the CEO.
 */
function runGc(s: GameState, say: Say): void {
  const gc = s.executives?.gc;
  if (!gc) return;
  const ins = insurance(s);
  const add: PolicyId[] = [];
  for (const id of ["property", "liability", "directors"] as PolicyId[]) if (!ins.policies[id] && !policyBlocked(s, id)) { setPolicy(s, id, true, "high"); add.push(id); }
  if (add.length) say(`⚖️ ${gc.name} (General Counsel) took out ${add.map((id) => POLICIES[id].label.toLowerCase()).join(" and ")} insurance.`, "neutral");
  for (const x of s.legal?.suits ?? []) {
    // A big one waits for you, until the last week.
    if (x.status !== "open" || (x.big && s.week < x.answerBy)) continue;
    const settle = adviseSettle(s, x);
    say(`⚖️ ${gc.name} (General Counsel) ${settle ? `settled "${x.title}"` : `takes "${x.title}" to court`}.`, "neutral");
    answerSuit(s, x.id, settle ? "settle" : "fight", say);
  }
}
export const courtFeesPerWeek = (s: GameState, x: Lawsuit): Cents => Math.max(50_000, Math.round(x.claim * COUNSEL[lawyersOf(s, x)].feeRate));

export function setCounsel(s: GameState, c: Counsel): string | null {
  legal(s).counsel = c;
  return null;
}

function bill(s: GameState, x: Lawsuit, amount: Cents, say: (t: string, tone: NewsItem["tone"]) => void): void {
  if (amount <= 0) return;
  expense(s.entities[s.mainCompanyId]!, "fees", amount);
  x.paid += amount;
  noteMoney(s, `Court case: ${x.title}`, -amount);
  if (x.policy) x.insured += payClaim(s, x.policy, amount, x.title, x.city, say);
}

export function answerSuit(s: GameState, suitId: string, how: "settle" | "fight", say: Say): string | null {
  const x = s.legal?.suits.find((y) => y.id === suitId);
  if (!x || x.status !== "open") return "This case is no longer open.";
  if (how === "settle") {
    const offer = settleOffer(s, x);
    x.status = "settled";
    bill(s, x, offer, say);
    say(`⚖️ Settled with ${x.plaintiff} for ${fmt(offer)}${x.insured ? ` (insurance paid ${fmt(x.insured)})` : ""}.`, "neutral");
    return null;
  }
  x.status = "court"; x.by = legal(s).counsel;
  x.verdictWeek = s.week + Rng.fromSeed(s.seed, `court:${x.id}`).int(8, 16);
  say(`⚖️ You fight "${x.title}" in court. A verdict comes in about ${x.verdictWeek - s.week} weeks.`, "neutral");
  return null;
}

function scale(s: GameState): number {
  const n = openCafes(s).length;
  return Math.max(1, Math.sqrt(n / 3));
}

/** A claim is never more than this share of what the company is worth: one letter must not end a young chain. */
const MAX_CLAIM_SHARE = 0.15;
/** One person asks less than a company: this counts for whoever has only a few cafés, above that the usual amounts are lower. */
const MAX_PERSON_SHARE = 0.05;

export function claimSize(s: GameState, kind: LawKind, city: CityId, rng: Rng): Cents {
  if (kind === "shareholders") return Math.round(companyValue(s) * rng.range(0.005, 0.02));
  const [low, high] = KINDS[kind].range;
  const personal = kind === "injury" || kind === "food" || kind === "dismissal";
  const claim = cents(rng.range(low, high) * level(city) * (personal ? 1 : scale(s)));
  return Math.min(claim, Math.max(cents(low), Math.round(companyValue(s) * (personal ? MAX_PERSON_SHARE : MAX_CLAIM_SHARE))));
}

/** The judge has spoken. */
export function ruleSuit(s: GameState, x: Lawsuit, say: Say): { won: boolean; sum: Cents } {
  const co = s.entities[s.mainCompanyId]!, lost = Rng.fromSeed(s.seed, `verdict:${x.id}`).chance(loseChance(s, x));
  x.status = lost ? "lost" : "won";
  if (!lost) {
    say(`⚖️ You won "${x.title}". ${x.plaintiff} gets nothing; the case cost you ${fmt(x.fees)} in lawyers.`, "good", story(s, x, `${co.name} wins in court`, `The case by ${x.plaintiff} is thrown out.`));
    return { won: true, sum: 0 };
  }
  const award = Math.round(x.claim * Rng.fromSeed(s.seed, `award:${x.id}`).range(0.8, 1.2));
  bill(s, x, award, (t, tone) => say(t, tone));
  if (x.kind === "food" || x.kind === "regulator") for (const sh of openCafes(s)) if (sh.city === x.city) sh.rating = Math.max(1, sh.rating - 0.08);
  say(`⚖️ You lost "${x.title}": ${fmt(award)} to ${x.plaintiff}${x.insured ? `; insurance paid ${fmt(x.insured)} in all` : ""}.`, "bad", story(s, x, `${co.name} loses in court`, `${x.plaintiff} wins ${fmt(award)}.`));
  return { won: false, sum: award };
}
/** On the steps of the court they still want to talk: a bit more than what it costs you on average. */
export const lastDeal = (s: GameState, x: Lawsuit): Cents => Math.round(x.claim * Math.max(0.08, loseChance(s, x)) * Rng.fromSeed(s.seed, `steps:${x.id}`).range(0.9, 1.25));
export function settleLate(s: GameState, x: Lawsuit, say: Say): Cents {
  const sum = lastDeal(s, x);
  x.status = "settled";
  bill(s, x, sum, (t, tone) => say(t, tone));
  say(`⚖️ Just before the verdict you settle "${x.title}" for ${fmt(sum)}.`, "neutral");
  return sum;
}

/** A group from this size on also meets cases about the whole group. */
const BIG_FROM: Cents = 300_000_00;
/** Is it time for one? `null` when not; the first comes a while after the group is big enough. */
export function bigTurn(s: GameState): "you" | "them" | null {
  if (groupWeek(s) < BIG_FROM) return null;
  const L = legal(s), rng = Rng.fromSeed(s.seed, `big:${s.week}`);
  if (L.nextBig === undefined) { L.nextBig = s.week + rng.int(6, 24); return null; }
  if (s.week < L.nextBig || L.suits.some((x) => x.big && (x.status === "open" || x.status === "court")) || L.cases?.some((x) => x.big && ["new", "proof", "court"].includes(x.status))) return null;
  L.nextBig = s.week + rng.int(30, 52);
  return rng.chance(0.5) ? "you" : "them";
}
const BIG_WHEN: Record<BigKind, (s: GameState) => boolean> = {
  market: () => true, privacy: () => true,
  neighbours: (s) => [...Object.values(s.buildings ?? {}), ...Object.values(s.hotels ?? {})].length >= 4,
  patent: (s) => !!s.ai?.models.length,
};
/** Somebody comes for the whole group. */
export function bigSuit(s: GameState, say: Say, only?: BigKind): Lawsuit | null {
  if (!openCafes(s).length) return null;
  const L = legal(s), rng = Rng.fromSeed(s.seed, `bigsuit:${s.week}`), last = L.suits.filter((x) => x.big).at(-1)?.kind, can = (Object.keys(BIG_WHEN) as BigKind[]).filter((k) => BIG_WHEN[k](s) && k !== last), kind = only ?? rng.pick(can), def = KINDS[kind], city = hqCity(s), plaintiff = rng.pick(def.plaintiffs);
  const x: Lawsuit = {
    id: `law${L.nextId++}`, kind, title: def.title, text: def.text.replaceAll("{p}", plaintiff).replaceAll("{city}", CITIES[city].name), plaintiff, city, claim: Math.round(groupWeek(s) * rng.range(0.5, 1.4)),
    merit: rng.range(def.merit[0], def.merit[1]), filed: s.week, answerBy: s.week + 3, status: "open", fees: 0, paid: 0, insured: 0, policy: null, big: true,
  };
  L.suits.push(x);
  say(`⚖️ ${x.title}: ${plaintiff} wants ${fmt(x.claim)}. Answer within 3 weeks at Law & insurance.`, "bad", { ...story(s, x, `${plaintiff} wants ${fmt(x.claim)} from ${s.entities[s.mainCompanyId]!.name}`, x.text), importance: 94 });
  return x;
}

export function runLegal(s: GameState, weekPnl: Partial<Record<string, Cents>>, say: Say): void {
  const L = s.legal;
  const co = s.entities[s.mainCompanyId]!;
  for (const c of firmsPaid(s)) expense(co, "fees", retainer(s, c), weekPnl as never);
  const rng = Rng.fromSeed(s.seed, `legal:${s.week}`);
  const plain = (t: string, tone: NewsItem["tone"]) => say(t, tone);
  runGc(s, say);
  // Running cases.
  for (const x of L?.suits ?? []) {
    if (x.status === "court") {
      const fee = courtFeesPerWeek(s, x);
      x.fees += fee;
      bill(s, x, fee, plain);
      if (s.week >= (x.verdictWeek ?? s.week)) {
        // Before a big verdict you get one last word (`shows.ts`), but not when the insurance pays anyway.
        if (x.asked === undefined && !x.policy && lastWord(s, x.claim, x.big)) x.asked = s.week;
        else ruleSuit(s, x, say);
      }
    } else if (x.status === "open" && s.week >= x.answerBy) {
      if (L!.counsel !== "none") {
        // The firm answers: it settles when the trial would cost more on average.
        say(`⚖️ Your lawyers answered "${x.title}" for you.`, "neutral");
        answerSuit(s, x.id, adviseSettle(s, x) ? "settle" : "fight", say);
      } else {
        // Nobody answered: the court decides without you.
        x.status = "lost";
        bill(s, x, x.claim, plain);
        say(`⚖️ Nobody answered "${x.title}". The court ruled against you by default: ${fmt(x.claim)}.`, "bad");
      }
    }
  }
  if (L) L.suits = L.suits.filter((x) => x.status === "open" || x.status === "court" || x.filed > s.week - 104).slice(-40);

  // New cases.
  const n = openCafes(s).length;
  if (!n || openSuits(s).length >= 3 || s.week < 12) return;
  const p = 0.004 * Math.pow(n, 0.7) + (s.ownListing ? 0.006 : 0);
  if (!rng.chance(Math.min(0.12, p))) return;
  const kinds = (Object.keys(KINDS) as LawKind[]).filter((k) => !(k in BIG_WHEN) && (k === "shareholders" ? !!s.ownListing : n >= KINDS[k].minCafes) && !openSuits(s).some((x) => x.kind === k));
  if (!kinds.length) return;
  const kind = rng.pick(kinds);
  const def = KINDS[kind];
  const cafe = rng.pick(openCafes(s));
  const city = kind === "shareholders" ? hqCity(s) : cafe.city;
  const claim = claimSize(s, kind, city, rng);
  const u = rng.next(), plaintiff = PERSONAL.includes(kind) ? nameFrom(u, city) : def.plaintiffs[Math.floor(u * def.plaintiffs.length)]!;
  const L2 = legal(s);
  const ins = s.insurance?.policies;
  const x: Lawsuit = {
    id: `law${L2.nextId++}`, kind, title: def.title, text: def.text.replaceAll("{p}", plaintiff).replaceAll("{city}", CITIES[city].name), plaintiff, city, claim,
    merit: rng.range(def.merit[0], def.merit[1]), filed: s.week, answerBy: s.week + 3, status: "open", fees: 0, paid: 0, insured: 0,
    policy: def.policy && ins?.[def.policy] ? def.policy : null,
  };
  L2.suits.push(x);
  say(`⚖️ ${x.title}: ${plaintiff} wants ${fmt(claim)}. Answer within 3 weeks at Law & insurance.${x.policy ? " Your insurance covers it." : ""}`, "bad",
    story(s, x, `${co.name} sued for ${fmt(claim)}`, x.text));
}

function story(s: GameState, x: Lawsuit, headline: string, body: string): Story {
  return { headline, body, company: s.entities[s.mainCompanyId]!.name, logo: { icon: "⚖️", color: "#6b5b95" }, tag: "Legal", badge: "you", section: "coffee", importance: Math.min(90, 40 + Math.round(Math.log10(Math.max(10, x.claim / 100)) * 8)), kind: "other" };
}

const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${Math.round(a).toLocaleString("en-US")}`;
  return d < 0 ? `−${t}` : t;
};
