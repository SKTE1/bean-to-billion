import { aiCo, aiWeek, bestModel, dealGpus, idleChips, totalGpus, type AiState, type EnterpriseDeal } from "./ai";
import { chipCount } from "./aichips";
import { fmtM } from "./sisters";
import { post } from "./ledger";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import type { Account, Entity, GameState, NewsItem, Story } from "./types";

/**
 * What the lab does for other companies, next to the customers all over the world: helpers for their staff, an AI built for them alone,
 * a model behind their own door, research together, and big public orders where the other labs bid too.
 */
type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;
export type WorkKind = "assistant" | "custom" | "private" | "licence" | "research" | "tender" | "grow" | "results" | "rescue" | "exclusive" | "doubt" | "pilot";
export type WorkPrice = "low" | "fair" | "high";
/** Work before the money comes every week: your people and chips are busy until it is done. */
export interface WorkBuild { weeks: number; left: number; chips: number; people: number }

export const WORK: Record<WorkKind, { label: string; icon: string; tone: "blue" | "violet" | "teal" | "gold" | "rose" | "green"; text: string; /** Dollars a chip brings a week; 0 = no chips. */ chip: number; weight: number; weeks: readonly number[] }> = {
  assistant: { label: "Helper for the staff", icon: "person", tone: "blue", text: "Your model as it is, for everybody who works there.", chip: 470, weight: 3, weeks: [26, 52, 104] },
  custom: { label: "An AI of their own", icon: "hammer", tone: "violet", text: "Your people build it with their data. Then it runs on your chips.", chip: 640, weight: 3.4, weeks: [52, 104, 156] },
  private: { label: "Behind their own door", icon: "lock", tone: "teal", text: "Chips nobody else touches, and a model they can trust.", chip: 620, weight: 2, weeks: [104, 156, 208] },
  licence: { label: "On their own computers", icon: "key", tone: "green", text: "They pay for the model and use their own chips.", chip: 0, weight: 1.3, weeks: [52, 104] },
  research: { label: "Research together", icon: "flask", tone: "rose", text: "Paid in part now, and the rest only when it works.", chip: 0, weight: 1.6, weeks: [0] },
  tender: { label: "Public order", icon: "building", tone: "gold", text: "The other labs bid too. A low price wins more often.", chip: 440, weight: 1.4, weeks: [104, 156] },
  grow: { label: "In everything they make", icon: "car", tone: "blue", text: "Your model goes into all they sell: little money at first, more every week, and more chips.", chip: 600, weight: 2, weeks: [104, 156] },
  results: { label: "Paid by results", icon: "target", tone: "green", text: "Pays well while your model is ahead of the others, and less when it falls behind.", chip: 520, weight: 1.8, weeks: [52, 104] },
  rescue: { label: "In a hurry", icon: "siren", tone: "rose", text: "Another lab let them down. Good money, but they want an answer this week and it takes many people.", chip: 560, weight: 1.4, weeks: [26, 52] },
  exclusive: { label: "Only for them", icon: "crown", tone: "gold", text: "They pay far more. As long as it runs, you may not start with anybody new.", chip: 780, weight: 1.1, weeks: [52, 78] },
  doubt: { label: "Not everybody likes it", icon: "eye", tone: "violet", text: "Good money for work that people talk about: 3% fewer customers as long as it runs.", chip: 800, weight: 1.3, weeks: [52, 104] },
  pilot: { label: "First a try", icon: "microscope", tone: "teal", text: "Eight weeks for little money. If they are happy, a big contract follows.", chip: 300, weight: 1.7, weeks: [8] },
};
export const WORK_PRICES: Record<WorkPrice, { label: string; x: number; win: number }> = { low: { label: "Sharp", x: 0.8, win: 0.22 }, fair: { label: "Normal", x: 1, win: 0 }, high: { label: "High", x: 1.25, win: -0.24 } };

/** Who calls, what they do, and what an AI of their own would do for them. */
const CLIENTS: readonly (readonly [name: string, trade: string, wish: string])[] = [
  ["Northwind Freight", "Shipping", "plans every lorry and ship"], ["Aurora Insurance", "Insurance", "reads every claim"], ["Bluestone Bank", "Bank", "spots fraud in a second"], ["Copperline Telecom", "Telecom", "answers eight million calls"],
  ["Harbor Health", "Hospitals", "reads scans next to the doctor"], ["Lumen Retail", "Shops", "knows what to order before it runs out"], ["Polaris Airlines", "Airline", "plans crews and planes"], ["Summit Legal", "Lawyers", "reads a thousand contracts a night"],
  ["Tidewater Energy", "Power", "predicts wind and demand"], ["Verdant Foods", "Food", "tastes a recipe on paper"], ["Atlas Logistics", "Warehouses", "drives the robots in the warehouse"], ["Quill Publishing", "Books", "translates every book in a day"],
  ["Orchard Motors", "Cars", "talks with the driver"], ["Silver Birch Schools", "Schools", "is a tutor for every pupil"], ["Meadowlark Farms", "Farming", "watches the fields from the sky"], ["Paper Lantern Games", "Games", "makes characters talk back"],
  ["Longshot Pictures", "Film", "cuts a film into forty languages"], ["Heron Pharma", "Medicines", "looks for new medicines"], ["Ironbridge Rail", "Trains", "sees a broken rail before it breaks"], ["Keystone Builders", "Construction", "checks every drawing for mistakes"],
  ["Pebble & Pine", "Furniture", "designs a room from one photo"], ["Marlin Resorts", "Hotels", "plans a holiday in one chat"], ["Foxglove Beauty", "Beauty", "finds the right colour for every face"], ["Granite Security", "Security", "stops a break-in on the network"],
  ["Lighthouse Pensions", "Pensions", "explains a pension in plain words"], ["Cobalt Mining", "Mines", "tells where to dig"], ["Juniper Sports", "Sports", "coaches every runner"], ["Windmill Water", "Water", "finds every leak in town"],
];
/** Public orders come from towns and countries, not from companies. */
const PUBLIC: readonly (readonly [name: string, wish: string])[] = [
  ["The national tax office", "helps with every tax form"], ["The city council", "answers every letter of the town"], ["The public hospitals", "plans every operation"], ["The ministry of schools", "is a tutor in every classroom"], ["The national railways", "keeps every train on time"], ["The police", "finds missing people sooner"], ["The weather service", "warns for every storm"], ["The courts", "sorts the files of every case"],
];
/** Work that makes people frown. */
const DOUBTFUL: readonly (readonly [name: string, trade: string, wish: string])[] = [
  ["Ironwatch Systems", "Defence", "tells a drone where to look"], ["Clearview Credit", "Loans", "decides who gets a loan"], ["Glasshouse Offices", "Offices", "sees how hard everybody works"], ["Nightowl Casinos", "Games of chance", "knows when a player is about to stop"], ["Faceline Security", "Cameras", "knows every face in the street"], ["Loudhailer Media", "Advertising", "writes a thousand opinions an hour"],
];
/** These stay with you, also when the chief handles the contracts: they cost you other customers. */
const YOURS: WorkKind[] = ["exclusive", "doubt"];
/** Does this offer wait for you while the chief handles the rest? Work with a catch, and work that would slow down the next model. */
export const yoursToAnswer = (s: GameState, d: EnterpriseDeal): boolean => !s.ai?.scientist || !s.ai.chiefSigns || (!workBlocked(s, d) && (YOURS.includes(kindOf(d)) || !spare(s, d)));
/** Who has the lab for themselves now. */
export const exclusiveNow = (a: AiState): EnterpriseDeal | undefined => a.deals.find((d) => d.status === "active" && d.kind === "exclusive");
const WARY = 0.03;
/** What a contract paid by results brings now: a part more or less for every point your model is ahead or behind. */
export const resultPay = (s: GameState, d: EnterpriseDeal): Cents => { const m = bestModel(s); return Math.round(((d.base ?? d.perWeek) * (m ? clamp(1 + (m.score - topRival(s.ai!).score) * 0.05, 0.1, 1.6) : 0.1)) / 1_000_00) * 1_000_00; };
const EVERYDAY = ["writes the first version of every letter", "sums up every meeting", "answers questions of new people", "helps the help desk", "finds anything in their own files"];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const kindOf = (d: EnterpriseDeal): WorkKind => d.kind ?? "assistant";
/** Chips a contract holds now: those for the work before it, or those it runs on. */
export const chipsOf = (d: EnterpriseDeal): number => (d.build && d.build.left > 0 ? d.build.chips : d.gpus);
export const isBuilding = (d: EnterpriseDeal): boolean => d.status === "active" && !!d.build && d.build.left > 0;
/** Researchers who work for a client and not on the next model. */
export const busyPeople = (a: AiState): number => Math.min(a.researchers.length, a.deals.reduce((x, d) => x + (isBuilding(d) ? d.build!.people : 0), 0) + (a.lent ?? []).reduce((x, l) => x + l.n, 0));
/** At most this part of the team works for clients at the same time. */
export const MOST_BUSY = 0.4;
export const freePeople = (a: AiState): number => Math.max(0, Math.floor(a.researchers.length * MOST_BUSY) - busyPeople(a));

const topRival = (a: AiState) => a.rivals.reduce((x, r) => (r.score > x.score ? r : x));
/** How companies look at the lab: nothing far behind the top, 1 next to it. */
function standing(s: GameState): number { const a = s.ai!, m = bestModel(s); return m ? clamp((m.score - topRival(a).score + 20) / 20, 0, 1.2) : 0; }
/** What all this work together can bring a week: a part of what customers in the whole world want from you, more with a safe model. */
export function workRoom(s: GameState): Cents {
  const m = s.ai && bestModel(s);
  return m ? Math.round(Math.max(1_200_000_00, 0.25 * aiWeek(s).demand) * standing(s) ** 2 * (0.7 + 0.4 * m.safety)) : 0;
}
/** What a contract is worth a week, with the price of the work before it spread out. */
const perWeekOf = (d: EnterpriseDeal): Cents => (d.perWeek ? d.perWeek : d.build ? Math.round(((d.upfront ?? 0) + (d.reward ?? 0)) / d.build.weeks) : 0);
export const workNow = (a: AiState): Cents => a.deals.reduce((x, d) => x + (d.status === "done" ? 0 : perWeekOf(d)), 0);

const MOST_OFFERS = 4, MOST_WORK = 14;
/** Why you can't sign it now, or null. */
export function workBlocked(s: GameState, d: EnterpriseDeal): string | null {
  const a = s.ai!, chips = Math.max(d.build?.chips ?? 0, d.gpus), free = totalGpus(a) - dealGpus(a);
  const only = exclusiveNow(a);
  if (only && !d.again) return `You work only for ${only.client} now, ${only.weeksLeft} more weeks.`;
  if (d.safe && (bestModel(s)?.safety ?? 0) < 1) return a.scientist ? `They want a safe model. ${a.scientist.name.split(" ")[0]} makes the next one safe.` : "They want a safe model: train one with the focus on safety.";
  if (d.build && d.build.people > freePeople(a)) return `It takes ${d.build.people} researchers, and ${freePeople(a)} can be missed.`;
  if (chips > free) return `You need ${chipCount(a, chips).toLocaleString("en-US")} free chips, and have ${chipCount(a, Math.max(0, free)).toLocaleString("en-US")}.`;
  return null;
}
/** The chance to win a public order at this price: how good the model is, how safe, and what the others ask. */
export function bidChance(s: GameState, price: WorkPrice): number {
  const a = s.ai!, m = bestModel(s);
  return m ? clamp(0.42 + (m.score - topRival(a).score) * 0.018 + 0.14 * (m.safety - 0.5) + WORK_PRICES[price].win, 0.05, 0.92) : 0;
}

function newOffer(s: GameState, a: AiState, room: Cents, rng: Rng): EnterpriseDeal | null {
  const m = bestModel(s)!, team = a.researchers.length, last = a.deals.at(-1), near = standing(s), names = new Set(a.deals.map((d) => d.client));
  const kinds = (Object.keys(WORK) as WorkKind[]).map((k) => [k, WORK[k].weight * (last && kindOf(last) === k ? 0.3 : 1) * (k === "custom" ? (team >= 4 ? 1 : 0) : k === "research" ? (team >= 6 ? 1 : 0) : k === "private" ? (m.safety >= 1 ? 1 : 0.35) : k === "tender" ? (near > 0.7 ? 1 : 0) : k === "results" ? (near > 0.75 ? 1 : 0) : k === "rescue" ? (team >= 5 ? 1 : 0) : k === "doubt" ? (DOUBTFUL.some(([n]) => !names.has(n)) ? 1 : 0) : k === "exclusive" ? (near > 0.9 && !exclusiveNow(a) ? 1 : 0) : 1)] as const);
  let roll = rng.next() * kinds.reduce((x, [, w]) => x + w, 0), kind: WorkKind = "assistant";
  for (const [k, w] of kinds) { kind = k; if ((roll -= w) <= 0) break; }
  const W = WORK[kind], taken = names;
  const pool = CLIENTS.filter(([n]) => !taken.has(n)), pub = PUBLIC.filter(([n]) => !taken.has(n));
  if (!pool.length || !pub.length) return null;
  const [client, trade, wish] = kind === "tender" ? (([n, w]) => [n, "Public service", w] as const)(rng.pick([...pub])) : kind === "doubt" ? rng.pick(DOUBTFUL.filter(([n]) => !taken.has(n))) : rng.pick([...pool]);
  const size = Math.max(90_000_00, workRoom(s) * rng.range(0.06, 0.2) * (kind === "tender" ? 1.6 : kind === "licence" ? 0.6 : 1)), perWeek = Math.round(Math.min(size, Math.max(90_000_00, room)) / 10_000_00) * 10_000_00;
  const gpus = W.chip ? Math.max(100, Math.round(perWeek / 100 / (W.chip * rng.range(0.9, 1.1)) / 100) * 100) : 0, weeks = rng.pick([...W.weeks]), base = { id: `deal${s.nextId++}`, client, trade, kind, wish: kind === "assistant" || kind === "licence" ? rng.pick(EVERYDAY) : wish, expires: s.week + 4, status: "offer" as const, weeksLeft: 0 };
  const people = clamp(Math.round(2 + (team * 0.3 * perWeek) / Math.max(1, workRoom(s) * 0.2)), 2, Math.max(2, Math.floor(team * 0.25)));
  if (kind === "custom") {
    const w = rng.int(8, 18), all = Math.round((perWeek * w * rng.range(0.9, 1.2)) / 10_000_00) * 10_000_00, now = Math.round(all / 3 / 10_000_00) * 10_000_00;
    return { ...base, perWeek, weeks, gpus, build: { weeks: w, left: w, chips: gpus, people }, upfront: now, reward: all - now };
  }
  if (kind === "research") {
    const w = rng.int(12, 26), all = Math.round((perWeek * w * rng.range(1.3, 1.8)) / 10_000_00) * 10_000_00, now = Math.round((all * 0.4) / 10_000_00) * 10_000_00;
    return { ...base, perWeek: 0, weeks: 0, gpus: 0, build: { weeks: w, left: w, chips: Math.round(perWeek / 100 / 900 / 100) * 100, people }, upfront: now, reward: all - now };
  }
  const nice = (x: Cents) => Math.max(20_000_00, Math.round(x / 10_000_00) * 10_000_00), chips = (x: number) => Math.max(100, Math.round((gpus * x) / 100) * 100);
  if (kind === "grow") return { ...base, perWeek: nice(perWeek * 0.35), from: nice(perWeek * 0.35), to: nice(perWeek * 1.7), weeks, gpus: chips(0.35), chips0: chips(0.35) };
  if (kind === "results") { const d = { ...base, perWeek, base: perWeek, weeks, gpus }; return { ...d, perWeek: resultPay(s, d) }; }
  if (kind === "rescue") { const now = nice(perWeek * 10); return { ...base, perWeek: nice(perWeek * 1.25), weeks, gpus, expires: s.week + 1, build: { weeks: 4, left: 4, chips: gpus, people: Math.min(Math.max(3, Math.round(people * 1.6)), Math.max(3, Math.floor(team * MOST_BUSY))) }, upfront: now, reward: nice(now * 0.6) }; }
  if (kind === "exclusive") return { ...base, perWeek: nice(Math.max(perWeek, Math.min(room, workRoom(s) * 0.4))), weeks, gpus: Math.round((Math.max(perWeek, Math.min(room, workRoom(s) * 0.4)) / 100 / W.chip) / 100) * 100 };
  if (kind === "doubt") return { ...base, perWeek: nice(perWeek * 1.6), weeks, gpus };
  if (kind === "pilot") return { ...base, perWeek: nice(perWeek * 0.2), weeks, gpus: chips(0.2), to: nice(perWeek * 1.6) };
  return { ...base, perWeek, weeks, gpus, ...(kind === "private" ? { safe: true } : {}) };
}
/** Joint research works more often with better people. */
export const worksOut = (a: AiState): number => clamp(0.35 + 0.6 * (a.researchers.reduce((x, r) => x + r.skill, 0) / Math.max(1, a.researchers.length)), 0.3, 0.93);

/** Signed. What they pay now comes in with the money of the week. */
function sign(e: Entity, d: EnterpriseDeal, say: Say, by?: string): void {
  d.status = "active"; d.weeksLeft = d.weeks;
  const who = by ?? e.name;
  say(kindOf(d) === "research" ? `🤝 ${who} starts research with ${d.client}: ${fmtM(d.upfront ?? 0)} now, ${fmtM(d.reward ?? 0)} more when it works.` : d.build ? `🤝 ${who} will build an AI for ${d.client}: ready in ${d.build.weeks} weeks, then ${fmtM(d.perWeek)} a week.` : `🤝 ${who} signs ${d.client}: ${fmtM(d.perWeek)} a week for ${d.weeks} weeks.`, "good");
}

/** A week of all contracts: what they pay every week, and what was paid once. */
export function runWork(s: GameState, a: AiState, e: Entity, pnl: Pnl, say: Say): { weekly: Cents; once: Cents } {
  const rng = Rng.fromSeed(s.seed, `aiwork:${s.week}`), m = bestModel(s);
  let weekly = 0, once = 0;
  const earn = (x: Cents) => { if (x > 0) { post(e, [["cash", x], ["revenue", -x]], pnl); once += x; } };
  for (const d of [...a.deals]) {
    if (d.status === "offer" && s.week > d.expires) d.status = "done";
    if (d.status === "bid" && s.week >= (d.verdict ?? 0)) {
      if (rng.chance(bidChance(s, d.price ?? "fair"))) sign(e, d, say);
      else { d.status = "done"; say(`📄 ${d.client} chooses ${topRival(a).name}.`, "neutral"); }
      continue;
    }
    if (d.status !== "active") continue;
    if (d.build && d.build.left > 0) {
      if (d.build.left === d.build.weeks) earn(d.upfront ?? 0);
      if ((d.build.left -= 1) > 0) continue;
      const works = kindOf(d) !== "research" || rng.chance(clamp(worksOut(a) + (d.luck ?? 0), 0, 0.97));
      if (works) earn(d.reward ?? 0);
      if (kindOf(d) === "research") { d.status = "done"; say(works ? `🔬 The research with ${d.client} works: ${fmtM(d.reward ?? 0)}.` : `🔬 The research with ${d.client} led nowhere. You keep the ${fmtM(d.upfront ?? 0)}.`, works ? "good" : "neutral"); }
      else say(`🛠️ The AI of ${d.client} is ready: ${fmtM(d.reward ?? 0)} now, and ${fmtM(d.perWeek)} a week for ${d.weeks} weeks.`, "good");
      continue;
    }
    // They pay again when they are back on their feet.
    if (d.pause) { d.pause -= 1; continue; }
    if (d.kind === "grow" && d.to && d.from) { const part = 1 - d.weeksLeft / d.weeks, now = d.from + (d.to - d.from) * part; d.gpus = Math.round(((d.chips0 ?? d.gpus) * now) / d.from / 100) * 100; d.perWeek = Math.round(now / 1_000_00) * 1_000_00; }
    if (d.kind === "results") d.perWeek = resultPay(s, d);
    weekly += d.perWeek; d.weeksLeft -= 1;
    if (d.weeksLeft > 0) continue;
    d.status = "done";
    if (d.kind === "pilot") {
      if (m && rng.chance(clamp(0.3 + 0.35 * standing(s) + 0.2 * m.safety, 0.1, 0.9))) { const big = d.to ?? d.perWeek * 8; a.deals.push({ id: `deal${s.nextId++}`, client: d.client, trade: d.trade, wish: d.wish, kind: "assistant", perWeek: big, weeks: 104, gpus: Math.round(big / 100 / 500 / 100) * 100, expires: s.week + 5, status: "offer", weeksLeft: 0, again: 1 }); say(`🎉 The try at ${d.client} went well: now they want a real contract.`, "good"); }
      else say(`📄 The try at ${d.client} is over. They leave it at that.`, "neutral");
      continue;
    }
    // Happy with the model: they ask for more of the same. Otherwise the best of the others takes over.
    if (m && a.deals.filter((x) => x.status === "active").length < MOST_WORK && rng.chance(clamp(0.1 + 0.65 * standing(s), 0, 0.85))) {
      const { build: _b, upfront: _u, reward: _r, price: _p, verdict: _v, from: _f, to: _t, chips0: _c, luck: _l, ...rest } = d, same = rest.kind === "grow" ? { ...rest, kind: "assistant" as const } : rest;
      a.deals.push({ ...same, id: `deal${s.nextId++}`, perWeek: Math.round((d.perWeek * rng.range(0.98, 1.12)) / 1_000_00) * 1_000_00, expires: s.week + 4, status: "offer", weeksLeft: 0, again: (d.again ?? 0) + 1 });
      say(`📨 ${d.client} wants to stay with ${e.name}.`, "good");
    } else say(`📄 The contract with ${d.client} has ended.`, "neutral");
  }
  if (weekly > 0) post(e, [["cash", weekly], ["revenue", -weekly]], pnl);
  a.deals = a.deals.filter((d) => d.status !== "done").concat(a.deals.filter((d) => d.status === "done").slice(-4));
  const open = a.deals.filter((d) => d.status === "offer" || d.status === "bid").length, busy = a.deals.filter((d) => d.status === "active").length, room = workRoom(s) - workNow(a);
  if (m && !exclusiveNow(a) && standing(s) > 0.2 && open < MOST_OFFERS && busy < MOST_WORK && room > 60_000_00 && rng.chance(0.16 + 0.24 * Math.min(1, standing(s)))) {
    const d = newOffer(s, a, room, rng);
    if (d) { a.deals.push(d); if (d.safe && m.safety < 1) a.safeAsked = s.week; say(d.kind === "tender" ? `📨 ${d.client} looks for an AI lab. Make a bid?` : d.kind === "rescue" ? `🚨 ${d.client} needs a new AI lab now. Can you help?` : d.kind === "exclusive" ? `📨 ${d.client} wants ${e.name} for itself.` : d.kind === "custom" ? `📨 ${d.client} wants an AI of its own.` : `📨 ${d.client} wants to work with ${e.name}.`, "good"); }
  }
  // The chief handles what has no consequences for the rest: signs it, or says no when the lab can't do it at all.
  if (a.scientist && a.chiefSigns) for (const d of a.deals.filter((x) => x.status === "offer" && !yoursToAnswer(s, x))) {
    if (workBlocked(s, d)) { d.status = "done"; say(`✋ ${a.scientist.name} says no to ${d.client}: the lab can't do it now.`, "neutral"); }
    else if (d.kind === "tender" && !d.again) { d.status = "bid"; d.price = "fair"; d.verdict = s.week + 3; }
    else sign(e, d, say, a.scientist.name);
  }
  return { weekly, once };
}
/** Customers who stay away because of work people talk about. */
export const wary = (a: AiState): number => 1 - WARY * a.deals.filter((d) => d.status === "active" && d.kind === "doubt").length;
/** The chief only signs what costs no training: chips that stand idle, and a quarter of the team at most. */
function spare(s: GameState, d: EnterpriseDeal): boolean {
  const a = s.ai!, chips = Math.max(d.build?.chips ?? 0, d.gpus);
  return chips <= Math.max(0, idleChips(s)) && busyPeople(a) + (d.build?.people ?? 0) <= a.researchers.length * 0.25;
}

export function answerDeal(s: GameState, dealId: string, accept: boolean, say: Say, price?: WorkPrice): string | null {
  const a = s.ai, e = aiCo(s), d = a?.deals.find((x) => x.id === dealId && x.status === "offer");
  if (!a || !e || !d) return "That offer is gone.";
  if (!accept) { d.status = "done"; return null; }
  const why = workBlocked(s, d);
  if (why) return why;
  if (d.kind === "tender" && !d.again) {
    const p = price && WORK_PRICES[price] ? price : "fair";
    d.status = "bid"; d.price = p; d.verdict = s.week + 3; d.perWeek = Math.round(cents((d.perWeek / 100) * WORK_PRICES[p].x) / 1_000_00) * 1_000_00;
    say(`📨 ${e.name} bids ${fmtM(d.perWeek)} a week for ${d.client}. An answer comes in 3 weeks.`, "neutral");
    return null;
  }
  sign(e, d, say);
  return null;
}
