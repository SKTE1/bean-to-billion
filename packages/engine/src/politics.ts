import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupCovers, groupMoney } from "./groupCash";
import { valuation } from "./ownership";
import { groupCoValue, LABEL, type GroupKind } from "./bids";
import { labShares } from "./airace";
import { POWER, REGION, campus, campuses } from "./aichips";
import { AIRPORTS } from "./airdata";
import { CITIES } from "./data/cities";
import { counselEdge } from "./legal";
import { rivals } from "./moguls";
import { lately } from "./scale";
import { clamp, fmtM } from "./sisters";
import { railPairs } from "./megadata";
import { answerState, runStateAsks, type StateAsk } from "./politicsasks";
import { answerProbe, letGo, runProbe, sayAtHearing, settleFine, type PastProbe, type Probe, type SaleOrder, type Verdict } from "./probe";
import type { Pnl } from "./energy";
import type { FeatureCtx, Say } from "./features";
import type { CityId, Entity, GameState } from "./types";

/**
 * Governments. Whoever gets very big is looked at: every part of the world has a parliament of sixty seats, and every seat is for
 * you, against you, or does not know yet. Size, a market you have nearly to yourself, oil and broken promises cost seats; people of
 * yours who drink coffee there, jobs in their cities and favours win them. With too many against you they open an investigation
 * (`probe.ts`), which ends with a vote: nothing, a fine, a tax for giants, or a part you have to sell. Friends are worth something
 * too: you can ask for favours back, and that costs seats.
 */

export type BlocId = "europe" | "america" | "asia";
export const BLOC_IDS: readonly BlocId[] = ["europe", "america", "asia"];
/** `ai` is the part of the customers of the AI lab that lives there. */
export const BLOCS: Record<BlocId, { label: string; hall: string; flag: string; ai: number; cities: readonly CityId[] }> = {
  europe: { label: "Europe", hall: "Brussels", flag: "🏛️", ai: 0.3, cities: ["brussels", "lisbon", "madrid", "paris", "london"] },
  america: { label: "America", hall: "Washington", flag: "🦅", ai: 0.42, cities: ["new_york", "los_angeles"] },
  asia: { label: "Asia-Pacific", hall: "Osaka, Sydney and Dubai", flag: "🌏", ai: 0.28, cities: ["osaka", "sydney", "dubai"] },
};
export const blocOf = (city: CityId): BlocId => (REGION[city] === "Europe" ? "europe" : REGION[city] === "America" ? "america" : "asia");
export const VOTES = 60;
/** From this worth on a capital knows your name. */
export const POLITICS_FROM: Cents = 20_000_000_000_00;

export type LobbySize = 0 | 1 | 2 | 3;
/** People who know people: seats, and what they cost a week as a part of what you are worth. */
export const LOBBY: Record<LobbySize, { label: string; text: string; seats: number; of: number }> = {
  0: { label: "Nobody", text: "They only know you from the papers", seats: 0, of: 0 },
  1: { label: "Two people", text: "And one very good coffee machine", seats: 4, of: 6e-6 },
  2: { label: "An office", text: "With a view of the parliament", seats: 8, of: 1.6e-5 },
  3: { label: "A whole house", text: "Everybody who matters eats there", seats: 13, of: 3.6e-5 },
};

/** `forYou` and `against` are seats out of sixty; the rest does not know yet. `good` are seats you won with favours, `cross` those you lost by saying no or worse. */
export interface Bloc { forYou: number; against: number; good: number; cross: number; lobby: LobbySize; /** The week they started to talk about you. */ warned?: number; /** No new investigation before this week. */ quiet: number }
/** A part of the sales of one of your companies there goes to them, as a tax or because you promised something. */
export interface Rule { bloc: BlocId; sector: GroupKind; part: number; until: number; why: "tax" | "promise" }
export interface Fine { id: string; bloc: BlocId; sector: GroupKind; total: Cents; left: Cents; perWeek: Cents; /** The week a judge looks at it again; nothing is paid before that. */ appeal?: number; odds?: number }
export type FavourId = "rival" | "tax" | "contract" | "grid" | "airport" | "stop";
export interface PoliticsState {
  since: number;
  blocs: Record<BlocId, Bloc>;
  probe?: Probe; verdict?: Verdict; order?: SaleOrder; nextProbe: number; past: PastProbe[];
  rules: Rule[]; fines: Fine[];
  ask?: StateAsk; nextAsk: number; asked: string[];
  /** The week you asked for something the last time, per favour. */ favours: Partial<Record<FavourId, number>>;
  /** Less tax on profit for companies with their head office there. */ deal?: { bloc: BlocId; from: number; until: number };
  /** Your AI works for the state. */ contract?: { bloc: BlocId; perWeek: Cents; until: number };
  /** More room for chips on the grid of a city. */ grid?: Partial<Record<CityId, number>>;
  /** Customers of the AI lab you had to sell: the part of all customers, which comes back slowly. */ lost?: number;
}
export type PoliticsDecision = { type: "setLobby"; bloc: BlocId; size: LobbySize } | { type: "askFavour"; bloc: BlocId; favour: FavourId } | { type: "answerState"; pick: number } | { type: "answerProbe"; pick: number }
  | { type: "hearingSay"; pick: number } | { type: "settleFine"; how: "now" | "weeks" | "appeal" } | { type: "letGo"; pick: number };

// ───────────────────────── How big you are ─────────────────────────

const worthOf = (s: GameState): Cents => valuation(s).equity;
/** The measure for sums in politics: a fiftieth of a percent of what you are worth. */
export const unit = (s: GameState): Cents => { const x = Math.max(1_000_000_00, worthOf(s) * 0.0002), p = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
export const lobbyCost = (s: GameState, size: LobbySize): Cents => { const x = worthOf(s) * LOBBY[size].of; if (!x) return 0; const p = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };

/** Worth so much, a company has its market nearly to itself. */
const GIANT: Record<GroupKind, Cents> = { ai: 300e11, stores: 40e11, sports: 25e11, air: 50e11, energy: 50e11, mega: 120e11, industry: 90e11, property: 60e11, hotels: 60e11, dining: 30e11 };
const KINDS = Object.keys(GIANT) as GroupKind[];
const citiesOf = (s: GameState, k: GroupKind): CityId[] => {
  switch (k) {
    case "stores": return Object.values(s.chains ?? {}).filter((c) => c.since !== undefined).flatMap((c) => Array<CityId>(Math.max(1, Math.round(c.stores / 10))).fill(c.city));
    case "sports": return Object.values(s.sportGroup ? s.clubs ?? {} : {}).filter((c) => c.since !== undefined).map((c) => c.city);
    case "air": return s.air ? [...(Object.keys(s.air.airports) as CityId[]).flatMap((c) => [c, c, c, c]), ...s.air.routes.flatMap((r) => [r.a, r.b])] : [];
    case "energy": return s.energy?.plants.map((p) => p.city) ?? [];
    case "mega": return s.mega?.projects.map((p) => p.city) ?? [];
    case "industry": return s.industry?.factories.map((f) => f.city) ?? [];
    case "property": return Object.values(s.buildings ?? {}).map((x) => x.city);
    case "hotels": return Object.values(s.hotels ?? {}).map((x) => x.city);
    case "dining": return Object.values(s.restaurants ?? {}).map((x) => x.city);
    default: return [];
  }
};
/** Which part of a company is in one part of the world. */
export function partIn(s: GameState, k: GroupKind, b: BlocId): number {
  if (k === "ai") return BLOCS[b].ai;
  const all = citiesOf(s, k);
  return all.length ? all.filter((c) => blocOf(c) === b).length / all.length : 0;
}
export const aiPart = (s: GameState): number => !s.ai ? 0 : labShares(s).find((x) => x.id === null)?.share ?? 0;
/** How much of its market a company of yours has, 0 to 1: how a parliament sees it. */
export function reign(s: GameState, k: GroupKind, b: BlocId): number {
  const part = partIn(s, k, b);
  if (!part) return 0;
  const big = groupCoValue(s, k) / GIANT[k];
  // Who keeps things from others that only they can make is looked at twice.
  if (k === "industry") return clamp(big * Math.min(1, part * 2) * (1 - 0.6 * Math.min(0, s.industry?.fed.chips ?? 0)), 0, 1);
  return clamp(k === "ai" ? Math.max(big, (aiPart(s) - 0.25) / 0.35) : big * Math.min(1, part * 2), 0, 1);
}
export const topReigns = (s: GameState, b: BlocId): { kind: GroupKind; x: number }[] => KINDS.map((kind) => ({ kind, x: reign(s, kind, b) })).filter((x) => x.x > 0.02).sort((p, q) => q.x - p.x);
export const reignText = (s: GameState, k: GroupKind): string => (k === "ai" ? `${Math.round(aiPart(s) * 100)}% of everybody who pays for AI pays you` : { stores: "Your stores are on every corner", sports: "Too many clubs with one owner", air: "You decide who flies, and from where", energy: "Your power is in every socket", mega: "You build what countries build", industry: "Nobody can build without you", property: "Everybody rents from you", hotels: "Everybody sleeps in your beds", dining: "Everybody eats at your table" }[k]);

// ───────────────────────── Seats ─────────────────────────

export interface SeatReason { id: string; label: string; seats: number }
/** How your prices feel to the people there, -1 (cheap) to 1 (dear): the train every day, and the airport in the holidays. */
export function priceFeel(s: GameState, b: BlocId): number {
  const fees = Object.entries(s.air?.airports ?? {}).filter(([c]) => blocOf(c as CityId) === b).map(([, p]) => (p!.fee === "high" ? 1 : p!.fee === "low" ? -1 : 0) as number), air = fees.length ? fees.reduce((x, y) => x + y, 0) / fees.length : 0;
  const rail = s.mega?.projects.find((p) => p.kind === "rail"), there = rail && railPairs(rail.parts.filter((q) => q.opened !== undefined).map((q) => q.id)).some((q) => blocOf(q.a) === b || blocOf(q.b) === b);
  return clamp((there ? (rail.fare === "high" ? 0.6 : rail.fare === "low" ? -0.6 : 0) : 0) + 0.4 * air, -1, 1);
}
/** Why they look at you. */
export function pressure(s: GameState, b: BlocId): SeatReason[] {
  const top = topReigns(s, b), img = s.energy?.image ?? 0.55;
  return [
    { id: "size", label: "How rich you are", seats: 20 * clamp(Math.log10(Math.max(1, worthOf(s) / 1e12)) / 2, 0, 1.1) },
    ...(top[0] ? [{ id: "market", label: reignText(s, top[0].kind), seats: 18 * top[0].x }] : []),
    ...(top[1] ? [{ id: "second", label: `Your ${LABEL[top[1].kind]} too`, seats: 4 * top[1].x }] : []),
    { id: "oil", label: "Oil and leaks", seats: Math.max(0, 0.55 - img) * 14 },
    { id: "prices", label: "Dear trains and airports", seats: 4 * Math.max(0, priceFeel(s, b)) },
    { id: "cross", label: "What they did not forget", seats: s.politics?.blocs[b].cross ?? 0 },
  ].filter((x) => x.seats >= 0.5);
}
const jobs = (s: GameState, b: BlocId): number => Math.min(4, (Object.values(s.shops).filter((x) => x.status === "open" && blocOf(x.city) === b).length + KINDS.filter((k) => k !== "ai").reduce((a, k) => a + citiesOf(s, k).filter((c) => blocOf(c) === b).length, 0)) * 0.06);
/** Why some of them like you. */
export function friendly(s: GameState, b: BlocId): SeatReason[] {
  const B = s.politics?.blocs[b], img = s.energy?.image ?? 0.55;
  return [
    { id: "coffee", label: "People who like your coffee", seats: 3 },
    { id: "jobs", label: "Jobs in their cities", seats: jobs(s, b) },
    { id: "lobby", label: "Your people there", seats: LOBBY[B?.lobby ?? 0].seats },
    { id: "good", label: "Favours you did", seats: B?.good ?? 0 },
    { id: "prices", label: "Cheap trains and airports", seats: 4 * Math.max(0, -priceFeel(s, b)) },
    { id: "green", label: "Clean power", seats: Math.max(0, img - 0.6) * 8 },
  ].filter((x) => x.seats >= 0.5);
}
/** Where the seats go when nothing changes. A friend also talks to people who were against you. */
export function seatsAhead(s: GameState, b: BlocId): { forYou: number; against: number } {
  const forYou = clamp(friendly(s, b).reduce((a, x) => a + x.seats, 0), 2, 46), raw = 3 + pressure(s, b).reduce((a, x) => a + x.seats, 0);
  return { forYou, against: clamp(raw - forYou * 0.45, 2, VOTES - forYou) };
}
/** Whole seats, as they sit there. */
export const votesOf = (B: Bloc): { forYou: number; against: number; open: number } => { const forYou = Math.round(B.forYou), against = Math.min(VOTES - forYou, Math.round(B.against)); return { forYou, against, open: VOTES - forYou - against }; };
/** From this many seats more against you than for you, they talk about an investigation. */
export const LEAD = 12;
export const lead = (B: Bloc): number => B.against - B.forYou;
export type GovMood = "calm" | "clouds" | "storm" | "probe";
export const govMood = (s: GameState, b: BlocId): GovMood => { const P = s.politics; if (!P) return "calm"; const x = lead(P.blocs[b]); return P.probe?.bloc === b ? "probe" : x >= LEAD ? "storm" : x >= 2 ? "clouds" : "calm"; };
export const win = (B: Bloc, n: number): void => { B.good = Math.min(30, B.good + n); B.forYou = clamp(B.forYou + n * 0.6, 0, 50); };
export const lose = (B: Bloc, n: number): void => { B.cross = Math.min(22, B.cross + n); B.against = clamp(B.against + n * 0.6, 0, VOTES - B.forYou); };

export const politicsStory = (s: GameState, headline: string, body: string, importance: number) => ({ headline, body, company: s.entities[s.mainCompanyId]?.name ?? "", logo: { icon: "🏛️", color: "#5a6786" }, tag: "Politics", badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });
export const mainCo = (s: GameState): Entity => s.entities[s.mainCompanyId]!;
/** The company behind a kind of business. */
export const coOf = (s: GameState, k: GroupKind): Entity | undefined => Object.values(s.entities).find((e) => e.kind === "company" && e.sector === k && !e.bankrupt);
export const yearSales = (s: GameState, k: GroupKind): Cents => lately(coOf(s, k), 13).sales * 52;

// ───────────────────────── Favours you ask ─────────────────────────

export interface FavourOption { id: FavourId; icon: string; label: string; sub: string; seats: number; /** The chance that a newspaper finds out. */ leak: number; off?: string }
const AGAIN = 78;
const labRival = (s: GameState) => s.ai?.rivals.reduce((x, r) => (r.score > x.score ? r : x));
/** The city there where the grid leaves the least room. */
const tight = (s: GameState, b: BlocId) => campuses(s).filter((c) => blocOf(c.city) === b).sort((x, y) => x.free / x.room - y.free / y.room)[0];
const fieldFor = (s: GameState, b: BlocId): CityId | undefined => (s.air ? BLOCS[b].cities.filter((c) => AIRPORTS[c] && s.cities.includes(c) && !s.air!.airports[c]).sort((x, y) => AIRPORTS[y]!.pax - AIRPORTS[x]!.pax)[0] : undefined);
const quarterAfter = (week: number) => Math.ceil((week + 1) / 13) * 13;
export function favoursFor(s: GameState, b: BlocId): FavourOption[] {
  const P = s.politics; if (!P) return [];
  const B = P.blocs[b], here = BLOCS[b], base = clamp(0.2 - counselEdge(s) * 0.35, 0.06, 0.2), lab = labRival(s), mogul = [...rivals(s)].sort((x, y) => y.worth - x.worth)[0], grid = tight(s, b), field = fieldFor(s, b);
  const list: (FavourOption | null)[] = [
    P.probe?.bloc === b ? { id: "stop", icon: "shield", label: "Make the investigation go away", sub: "7 in 10 that it does", seats: 15, leak: base + 0.2 } : null,
    s.ai && lab ? { id: "rival", icon: "search", label: `Have a look at ${lab.name}, please`, sub: `A year of investigations. A quarter of their customers leaves`, seats: 8, leak: base } : mogul ? { id: "rival", icon: "search", label: `Have a look at ${mogul.name}, please`, sub: "Half of their war chest goes to lawyers", seats: 8, leak: base } : null,
    { id: "tax", icon: "receipt", label: "A tax deal", sub: "20% less tax on profit for two years, for companies with their head office there", seats: 11, leak: base + 0.05, ...(Object.values(s.entities).some((e) => e.kind === "company" && !e.bankrupt && blocOf(e.hqCity) === b) ? {} : { off: "You have no head office there" }) },
    s.ai && s.ai.models.length ? { id: "contract", icon: "ai", label: "Your AI for the whole state", sub: `${fmtM(contractPay(s, b))} a week, for two years`, seats: 7, leak: base * 0.6 } : null,
    grid ? { id: "grid", icon: "bolt", label: `A thicker cable to ${CITIES[grid.city].name}`, sub: `Room for ${Math.round(POWER[grid.city].room * 0.4).toLocaleString("en-US")} more chips, for good`, seats: 6, leak: base * 0.4 } : null,
    s.air ? { id: "airport", icon: "plane", label: field ? `Let ${CITIES[field].name} sell its airport` : "An airport for sale", sub: "The bidding starts in a few weeks. You still have to win it", seats: 9, leak: base * 0.6, ...(field ? s.air.auction ? { off: "Another airport is being sold right now" } : {} : { off: "There is none left there" }) } : null,
  ];
  return list.filter((x): x is FavourOption => !!x).map((x) => {
    const last = P.favours[x.id], wait = last === undefined || x.id === "stop" ? 0 : last + AGAIN - s.week;
    return x.off ? x : wait > 0 ? { ...x, off: `Not again within ${wait} weeks` } : B.good < x.seats ? { ...x, off: `You have done them too few favours for this (${Math.floor(B.good)} of ${x.seats} seats)` } : lead(B) > 24 ? { ...x, off: `Nobody in ${here.label} dares to be seen with you now` } : x;
  });
}
export const contractPay = (s: GameState, b: BlocId): Cents => { const x = Math.max(200_000_00, lately(coOf(s, "ai"), 8).sales * BLOCS[b].ai * 0.09), p = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };

function askFavour(s: GameState, P: PoliticsState, b: BlocId, id: FavourId, say: Say): string | null {
  const x = favoursFor(s, b).find((f) => f.id === id), B = P.blocs[b], where = BLOCS[b].label, rng = Rng.fromSeed(s.seed, `favour:${s.week}:${id}`);
  if (!x) return "They can't do that for you.";
  if (x.off) return x.off;
  B.good -= x.seats; B.forYou = Math.max(0, B.forYou - x.seats * 0.5); P.favours[id] = s.week;
  switch (id) {
    case "stop":
      if (rng.chance(0.7)) { delete P.probe; B.quiet = s.week + 78; say(`🗄️ The investigation in ${where} ends in a drawer.`, "good"); }
      else say(`🗄️ Your friends tried. The investigation in ${where} goes on.`, "neutral");
      break;
    case "rival": {
      const lab = labRival(s), m = [...rivals(s)].sort((p, q) => q.worth - p.worth)[0];
      if (s.ai && lab) { lab.pull = { x: 0.75, until: s.week + 52 }; say(`🔍 ${where} opens an investigation into ${lab.name}. What a coincidence.`, "good", politicsStory(s, `${where} looks into ${lab.name}`, "Forty people with boxes walked in on Monday morning. Customers are nervous.", 82)); }
      else if (m) { m.purse = Math.round(m.purse * 0.5); say(`🔍 ${where} opens an investigation into ${m.name}.`, "good"); }
      break;
    }
    case "tax": { const from = quarterAfter(s.week); P.deal = { bloc: b, from, until: from + 104 }; say(`🧾 ${where} understands you very well. From next quarter on you pay a fifth less tax on profit there.`, "good"); break; }
    case "contract": P.contract = { bloc: b, perWeek: contractPay(s, b), until: s.week + 104 }; say(`🤖 Every desk of the state gets your AI: ${fmtM(P.contract.perWeek)} a week.`, "good", politicsStory(s, `${where} runs on ${coOf(s, "ai")?.name ?? "your AI"}`, "Forms that took nine weeks now take nine seconds. Nobody knows what to do with the other time.", 84)); break;
    case "grid": { const c = tight(s, b)!; P.grid = { ...P.grid, [c.city]: (P.grid?.[c.city] ?? 0) + Math.round(POWER[c.city].room * 0.4) }; say(`⚡ ${CITIES[c.city].name} gets a thicker cable: room for ${Math.round(POWER[c.city].room * 0.4).toLocaleString("en-US")} more chips.`, "good"); break; }
    case "airport": { const c = fieldFor(s, b)!; s.air!.nextSale = s.week; s.air!.nextCity = c; say(`🏛️ ${CITIES[c].name} thinks about selling its airport. You will hear from them.`, "good"); break; }
  }
  if (rng.chance(x.leak)) { lose(B, 7); say(`📸 A newspaper knows what you asked for in ${where}. 7 seats turn against you.`, "bad", politicsStory(s, "Dinner for two, and a favour for one", `A waiter kept the bill, and wrote down what was said. ${where} is not amused.`, 92)); }
  return null;
}

// ───────────────────────── What it does in the rest of the game ─────────────────────────

/** Less tax on the profit of a company while your deal runs. */
export const taxCut = (s: GameState, e: Entity): number => { const d = s.politics?.deal; return d && s.week >= d.from && s.week < d.until && blocOf(e.hqCity) === d.bloc ? 0.8 : 1; };
/** Customers of the AI lab that are left after you had to sell a part of them. */
export const keptCustomers = (s: Pick<GameState, "politics">): number => 1 - (s.politics?.lost ?? 0);
/** Friends in a parliament talk to the people of a city before they vote about a nuclear plant. */
export const friendsHelp = (s: GameState, city: CityId): number => { const B = s.politics?.blocs[blocOf(city)]; return B ? clamp(-lead(B) / 200, -0.08, 0.15) : 0; };

// ───────────────────────── Every week ─────────────────────────

const fresh = (s: GameState): PoliticsState => {
  const P: PoliticsState = { since: s.week, blocs: Object.fromEntries(BLOC_IDS.map((b) => [b, { forYou: 3, against: 6, good: 0, cross: 0, lobby: 0, quiet: s.week + 26 }])) as unknown as Record<BlocId, Bloc>, nextProbe: s.week + 26, past: [], rules: [], fines: [], nextAsk: s.week + 5, asked: [], favours: {} };
  s.politics = P;
  for (const b of BLOC_IDS) { const x = seatsAhead(s, b); P.blocs[b].forYou = x.forYou; P.blocs[b].against = x.against * 0.6; }
  return P;
};
export function tickPolitics(s: GameState, { pnlFor, say, run = () => undefined }: FeatureCtx): void {
  if (!s.politics) {
    if (worthOf(s) < POLITICS_FROM) return;
    fresh(s);
    say("🏛️ Three parliaments have your name on a list. It is a list of people who are too big.", "neutral", politicsStory(s, "Too big to ignore", `${mainCo(s).name} is worth more than some countries earn. In Brussels, Washington and Osaka people start to ask who looks after it.`, 90));
    return;
  }
  const P = s.politics, main = mainCo(s), pnl = pnlFor(main);
  for (const b of BLOC_IDS) {
    const B = P.blocs[b], cost = lobbyCost(s, B.lobby);
    if (cost) { if (groupCovers(s, main, cost)) expense(main, "fees", cost, pnl); else { B.lobby = 0; say(`🏛️ Your people in ${BLOCS[b].label} went home: there was no money for them.`, "bad"); } }
    B.good *= 0.992; B.cross *= 0.988;
    const x = seatsAhead(s, b), rng = Rng.fromSeed(s.seed, `seats:${b}:${s.week}`);
    B.forYou = clamp(B.forYou + (x.forYou - B.forYou) * 0.06 + rng.normal(0, 0.15), 1, 48);
    B.against = clamp(B.against + (x.against - B.against) * 0.05 + rng.normal(0, 0.2), 1, VOTES - B.forYou);
    if (lead(B) >= LEAD && B.warned === undefined) { B.warned = s.week; say(`🏛️ ${BLOCS[b].label} counts votes: ${votesOf(B).against} of ${VOTES} seats are against you. That smells like an investigation.`, "bad"); }
    else if (lead(B) < LEAD - 6) delete B.warned;
  }
  if (P.lost) { P.lost *= 0.994; if (P.lost < 0.004) delete P.lost; }
  // What was agreed or ordered before.
  for (const r of P.rules) {
    const e = coOf(s, r.sector), sales = e ? -(pnlFor(e).revenue ?? 0) : 0, sum = Math.round(Math.max(0, sales) * partIn(s, r.sector, r.bloc) * r.part);
    if (e && sum > 0 && groupCovers(s, e, sum)) expense(e, "fees", sum, pnlFor(e));
    if (s.week + 1 >= r.until) say(r.why === "tax" ? `🏛️ The tax for giants in ${BLOCS[r.bloc].label} ends.` : `🏛️ You kept your promise to ${BLOCS[r.bloc].label} for two years. It ends now.`, "good");
  }
  P.rules = P.rules.filter((r) => s.week + 1 < r.until && coOf(s, r.sector));
  payFines(s, P, pnl, say);
  if (P.contract) { const e = coOf(s, "ai"); if (!e || s.week >= P.contract.until) { say(`🤖 The contract with ${BLOCS[P.contract.bloc].label} ends.`, "neutral"); delete P.contract; } else post(e, [["cash", P.contract.perWeek], ["revenue", -P.contract.perWeek]], pnlFor(e)); }
  if (P.deal && s.week >= P.deal.until) { say(`🧾 Your tax deal with ${BLOCS[P.deal.bloc].label} ends.`, "neutral"); delete P.deal; }
  runProbe(s, P, say, pnlFor, run);
  runStateAsks(s, P, say, pnl);
}
function payFines(s: GameState, P: PoliticsState, pnl: Pnl, say: Say): void {
  for (const f of P.fines) {
    if (f.appeal !== undefined) {
      if (s.week < f.appeal) continue;
      const x = Rng.fromSeed(s.seed, `appeal:${f.id}`).next(), odds = f.odds ?? 0.35, k = x < odds ? 0.4 : x > 0.85 ? 1.2 : 1;
      delete f.appeal; f.total = Math.round(f.total * k); f.left = f.total; f.perWeek = Math.ceil(f.total / 52);
      say(k < 1 ? `⚖️ The judge finds your fine too high: ${fmtM(f.total)} is left of it.` : k > 1 ? `⚖️ The judge finds your fine too low. It is ${fmtM(f.total)} now.` : `⚖️ The judge changes nothing about your fine of ${fmtM(f.total)}.`, k < 1 ? "good" : "bad", politicsStory(s, k < 1 ? "A judge is kinder than a parliament" : "The judge read all of it, twice", `The fine for ${mainCo(s).name} is ${fmtM(f.total)} now.`, 86));
      continue;
    }
    const main = mainCo(s), sum = Math.min(f.left, f.perWeek);
    // What you can't pay stays, and grows a little.
    if (groupMoney(s) >= sum && groupCovers(s, main, sum)) { expense(main, "fees", sum, pnl); f.left -= sum; if (f.left <= 0) say(`🏛️ The fine of ${BLOCS[f.bloc].label} is paid.`, "good"); } else f.left = Math.round(f.left * 1.004);
  }
  P.fines = P.fines.filter((f) => f.left > 0);
}
/** What governments cost in a normal week: your people, and fines you pay off. */
export const politicsBill = (s: GameState): Cents => { const P = s.politics; return !P ? 0 : BLOC_IDS.reduce((a, b) => a + lobbyCost(s, P.blocs[b].lobby), 0) + P.fines.reduce((a, f) => a + (f.appeal === undefined ? Math.min(f.left, f.perWeek) : 0), 0); };

export function applyPolitics(s: GameState, d: PoliticsDecision, say: Say, run: (d: import("./types").Decision) => void): string | null {
  const P = s.politics;
  if (!P) return "No parliament knows your name yet.";
  switch (d.type) {
    case "setLobby": { const B = P.blocs[d.bloc]; if (!B || !LOBBY[d.size]) return "How many people do you want there?"; if (groupMoney(s) < lobbyCost(s, d.size)) return `This costs ${fmtM(lobbyCost(s, d.size))} a week.`; B.lobby = d.size; return null; }
    case "askFavour": return P.blocs[d.bloc] ? askFavour(s, P, d.bloc, d.favour, say) : "Who do you want to ask?";
    case "answerState": return answerState(s, P, d.pick, say);
    case "answerProbe": return answerProbe(s, P, d.pick, say);
    case "hearingSay": return sayAtHearing(s, P, d.pick);
    case "settleFine": return settleFine(s, P, d.how, say);
    case "letGo": return letGo(s, P, d.pick, say, run);
  }
}
