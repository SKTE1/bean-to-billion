import { fmtM } from "./sisters";
import { storeMoment } from "./chainlife";
import { labMoment } from "./aiasks";
import { askText, labels } from "./labels";
import type { Cents } from "./money";
import { isBuilding } from "./aiwork";
import { SPORTS, leagueOf, myClubs, seasonLeft, type Club } from "./clubs";
import { CUP_ROUNDS, EURO_ROUNDS, leagueWeeks, nextCup, seasonWeek, seat, topOf, type CupRun } from "./clubGames";
import { sideOf, winnerOf } from "./playoffs";
import { CONTINENT, LEAGUES } from "./data/clubs";
import { PLANES, type PlaneId } from "./airdata";
import { airMoment } from "./airasks";
import { energyMoment } from "./energyasks";
import { industryMoment } from "./industryasks";
import { factoryName } from "./industry";
import { PRODUCTS } from "./industrydata";
import { megaMoment } from "./megaasks";
import { BLOCS } from "./politics";
import { crisisMoment } from "./crisisasks";
import { probeMoment, theirName } from "./probe";
import { stateMoment } from "./politicsasks";
import { MEGA } from "./megadata";
import { cargoOf, inWork, partName, projectOf, weeksLeft } from "./mega";
import { PLANTS } from "./energydata";
import { blockName } from "./oil";
import { airportName, type Airport } from "./airports";
import { starsOf } from "./squad";
import { myChains } from "./stores";
import { allStores, regionOf } from "./regions";
import { CITIES } from "./data/cities";
import { SEGMENT_IDS } from "./data/segments";
import { ownPrivate, waitsForYou, yourSeats } from "./boards";
import { repVotes } from "./rep";
import { liveCases, myCases } from "./cases";
import { ratingOf } from "./credit";
import { staffGap } from "./duties";
import { CENTRAL_BANK, RATE_AREA, countryOf } from "./economy";
import { covenantAtRisk } from "./bankView";
import { SAFE_WEEKS, groupMoney, groupWeeklyCosts } from "./groupCash";
import { EXEC_INFO, EXEC_ROLES } from "./execs";
import { comingUp } from "./marketNews";
import { LISTED_SECTORS, yourShares, type ListedCo } from "./exchange";
import { INSOLVENCY_WEEKS } from "./finance";
import { MAX_OPEN_PROPOSALS, growthWeeklyCost, paceOf } from "./growth";
import { KINDS } from "./property";
import { managerWeeklyCost } from "./managers";
import { MONUMENTS, type LandmarkId } from "./monuments";
import { RESEARCH } from "./research";
import { seasonFactor } from "./shop";
import { listingSells, listingWaits } from "./startups";
import type { CityId, Entity, ExecRole, GameState, ReportLine, Shop, WeekReport } from "./types";

/** The richer part of the week report: what moved, what is coming, and how your people and places did. */
export interface WeekDigest {
  week: number;
  result: DigestResult;
  /** Null as long as there is no exchange. */
  market: DigestMarket | null;
  agenda: AgendaItem[];
  people: PersonWeek[];
  places: PlaceWeek[];
  /** Finals your clubs played this week, and seasons that ended. */
  finals?: BigDay[];
}
/** A big day for one of your clubs. */
export interface BigDay {
  clubId: string; name: string; color: string;
  finals: { cup: string; vs: string; us: number; them: number; pens?: boolean; won: boolean; /** Matches won, not points. */ series?: boolean }[];
  /** The season is over: where it ended, and what comes next. */ end?: { league: string; place: number; champion: string; reach?: string; next?: string; move?: "up" | "down" };
}

/** Which page of the game shows more. */
export type DigestLink =
  | { kind: "shop"; shopId: string } | { kind: "restaurant"; restaurantId: string } | { kind: "hotel"; hotelId: string } | { kind: "building"; buildingId: string } | { kind: "chain"; chainId: string } | { kind: "label"; labelId: string } | { kind: "club"; clubId: string }
  | { kind: "listed"; listedId: string } | { kind: "startup"; startupId: string } | { kind: "monument"; id: LandmarkId }
  | { kind: "bank" | "law" | "ai" | "funds" | "exchange" | "property" | "dining" | "hotels" | "stores" | "sports" | "air" | "energy" | "industry" | "crown" }
  | { kind: "mega"; project?: import("./megadata").MegaKind } | { kind: "politics" } | { kind: "world" }
  | { kind: "block"; id: string } | { kind: "plants"; city: CityId }
  | { kind: "airport"; city: CityId }
  | { kind: "office"; dept: "growth" | "csuite" | "rnd" | "owners" | "desk" };

export type Mood = "great" | "good" | "steady" | "down" | "loss";
export interface Reason { text: string; /** What it did to the result. */ amount: Cents; /** The company it is about, and what did it there. */ icon?: string; sub?: string }
export interface DigestResult {
  profit: Cents;
  /** Result of the week before, when it is known. */
  before: Cents | null;
  revenue: Cents;
  mood: Mood;
  /** The most profitable week of all time (after at least two months). */
  best: boolean;
  /** What moved the result most against last week. */
  reasons: Reason[];
  /** Big sums that came in or went out without being profit or loss: debt, buildings, shares. */
  cash?: Reason[];
  /** The last weeks, oldest first. */
  trend: { week: number; profit: Cents }[];
}

export interface Mover { id: string; name: string; ticker: string; logo: { icon: string; color: string }; price: Cents; /** 0.05 = up 5%. */ change: number; why: string }
export interface OwnShares extends Mover { value: Cents; gain: Cents; stake: number; dividend: Cents }
export interface DigestMarket { change: number; up: Mover[]; down: Mover[]; own: OwnShares[]; /** Your own company, once listed. */ you?: { price: Cents; change: number } }

export interface AgendaItem {
  week: number;
  icon: string;
  title: string;
  text: string;
  /** Money that comes in (+) or goes out (−). */
  amount?: Cents;
  /** Something you have to do or decide before that week is over. */
  needsYou?: boolean;
  link?: DigestLink;
}

export type Mark = 1 | 2 | 3 | 4 | 5;
export interface PersonWeek {
  id: string;
  name: string;
  /** For the portrait: "manager", "chef", "cfo"… */
  role: string;
  title: string;
  /** The place they run. */
  where?: string;
  city?: CityId;
  cost: Cents;
  /** What the week brought, next to what they cost; null when money can't tell. */
  brought: Cents | null;
  broughtLabel?: string;
  mark: Mark;
  /** Mark of the week before. */
  before: Mark | null;
  line: string;
  link: DigestLink;
}

export interface PlaceWeek {
  kind: "cafe" | "restaurant" | "hotel" | "building" | "monument" | "chain" | "club";
  id: string;
  name: string;
  /** Street or district, to tell places with the same name apart. */
  where: string;
  city: CityId;
  revenue: Cents;
  profit: Cents;
  before: Cents | null;
  /** Best week ever, after at least two months. */
  record: boolean;
  /** One line that explains the number. */
  why: string;
  facts: { label: string; value: string }[];
  link: DigestLink;
}

/** Kept in the save: last week's result per line, to say what changed. */
export interface DigestMemo { week: number; lines: ReportLine[]; /** The same per company, by its icon. */ parts?: { icon: string; net: Cents; lines: ReportLine[] }[] }

const AHEAD = 13;
const usd = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const pct = (x: number) => `${Math.abs(x * 100).toFixed(Math.abs(x) < 0.1 ? 1 : 0)}%`;
const n = (k: number, one: string, many = `${one}s`) => `${k === 1 ? "one" : k} ${k === 1 ? one : many}`;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const sum = <T,>(xs: readonly T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
const street = (a: string) => a.replace(/^\d+\s+/, "");
const toMark = (x: number): Mark => Math.max(1, Math.min(5, Math.round(x))) as Mark;
const short = (s: GameState, name: string) => name.replace(`${s.companyName} · `, "");

export const digestLines = (r: Pick<WeekReport, "pnl" | "group">): ReportLine[] => r.group?.pnl ?? r.pnl;

/** `prev` = before the week, `state` = after it (week already counted up). Pure. */
export function weekDigest(prev: GameState, state: GameState, report: Omit<WeekReport, "digest">): WeekDigest {
  const week = state.week - 1, places = placesOf(state, week);
  const finals = myClubs(state).flatMap((c) => bigDay(c, week) ?? []);
  return { week, result: resultOf(prev, state, report, week), market: marketOf(prev, state, report, week), agenda: agendaOf(state), people: peopleOf(prev, state, report, week), places, ...(finals.length ? { finals } : {}) };
}

function bigDay(c: Club, week: number): BigDay | null {
  const past = c.past?.week === week ? c.past : undefined, x = past ?? c.season;
  if (!x) return null;
  const L = LEAGUES[past?.league ?? c.league]!, top = topOf({ league: L.id }), out: BigDay["finals"] = [];
  // A final you lost before your own eyes is not told twice; a cup you won is lifted here.
  const told = (comp: "cup" | "euro" | "playoffs", won: boolean) => !won && !!x.watched?.includes(comp);
  const cup = (name: string, run: CupRun | undefined, at: number, comp: "cup" | "euro") => { const m = run?.games[at]; if (m?.week === week && !told(comp, m.pens ?? m.us > m.them)) out.push({ cup: name, vs: m.vs, us: m.us, them: m.them, won: m.pens ?? m.us > m.them, ...(m.pens !== undefined ? { pens: m.pens } : {}) }); };
  cup(top.cup ?? "", x.cup, CUP_ROUNDS.length - 1, "cup");
  // Six matches in the group come before the rounds.
  if (x.euro) cup(CONTINENT[top.region!][x.euro.tier - 1]!, x.euro, 6 + EURO_ROUNDS.length - 1, "euro");
  const R = L.playOffs?.rounds, t = past && R && x.playOffs?.rounds[R.length - 1]?.[0], me = t ? sideOf(t, c.name) : -1;
  if (t && me >= 0 && !told("playoffs", winnerOf(t, R!.at(-1)!.best) === c.name)) { const series = R!.at(-1)!.best > 1, g = t.games?.at(-1) ?? t.won, a = series ? t.won : g; out.push({ cup: L.name, vs: me ? t.a : t.b, us: a[me as 0 | 1], them: a[1 - me]!, won: winnerOf(t, R!.at(-1)!.best) === c.name, ...(series ? { series } : {}) }); }
  if (!out.length && !past) return null;
  const now = leagueOf(c), move = past && past.league !== c.league ? ((now.div ?? 1) < (L.div ?? 1) ? "up" as const : "down" as const) : undefined;
  return { clubId: c.id, name: c.name, color: c.color, finals: out, ...(past ? { end: { league: L.name, place: past.place, champion: past.champion, ...(past.reach ? { reach: past.reach } : {}), ...(move ? { move, next: now.name } : c.euro && top.region ? { next: CONTINENT[top.region][c.euro - 1]! } : {}) } } : {}) };
}

// ───────────────────────── The result ─────────────────────────

const LINE_TEXT: Record<string, [more: string, less: string]> = {
  "Other income": ["More other income", "Less other income"],
  Ingredients: ["Ingredients cost more", "Ingredients cost less"],
  Spoilage: ["More food thrown away", "Less food thrown away"],
  "Wages & payroll tax": ["Higher wages", "Lower wages"],
  Rent: ["More rent to pay", "Less rent to pay"],
  "Utilities & insurance": ["Dearer utilities and insurance", "Cheaper utilities and insurance"],
  Maintenance: ["More repairs", "Fewer repairs"],
  Marketing: ["More marketing", "Less marketing"],
  Interest: ["More interest", "Less interest"],
  Fees: ["One-off fees", "Fewer one-off fees"],
};

function resultOf(prev: GameState, s: GameState, r: Omit<WeekReport, "digest">, week: number): DigestResult {
  const profit = r.group?.netProfit ?? r.netProfit, revenue = r.group?.revenue ?? r.revenue ?? 0;
  const old = (s.stats ?? []).filter((p) => p.week < week), last = old.at(-1), before = last?.week === week - 1 ? last.profit : null;
  const swing = before === null ? 0 : profit - before, room = Math.max(Math.abs(before ?? 0) * 0.08, revenue * 0.01, 5_000);
  const best = old.length >= 8 && profit > 0 && old.every((p) => p.profit < profit);
  return {
    profit, before, revenue, best,
    mood: profit < 0 ? "loss" : best ? "great" : swing > room ? "good" : swing < -room ? "down" : "steady",
    reasons: before === null ? [] : reasonsOf(prev, s, r, week, room * 0.12),
    cash: cashOf(s, r),
    trend: [...old.slice(-11).map((p) => ({ week: p.week, profit: p.profit })), { week, profit }],
  };
}

const CASH_TEXT: Record<string, [came: string, went: string]> = {
  "Buildings you build or buy": ["Buildings sold", "Spent on buildings"],
  "Machines, fit-outs, deposits": ["Machines and deposits", "Spent on new places and machines"],
  "Shares and startups": ["Money back from shares and startups", "Put into shares and startups"],
  "Your own shares": ["Money for new shares of your company", "Own shares bought back"],
  "Loans and credit line": ["Borrowed from the bank", "Debt paid back to the bank"],
};
/** Without this, cash can drop by millions in a week with a profit, and nobody says why. */
function cashOf(s: GameState, r: Omit<WeekReport, "digest">): Reason[] {
  const g = r.group ?? r, big = Math.max(5_000_00, Math.abs(g.cashStart) * 0.15), cfo = s.executives?.cfo;
  // What was sold gets its own line, by name; the rest of that line is what was built.
  const named = g === r.group ? (s.money?.came ?? []).filter((x) => x.line && x.amount) : [], rest = (l: ReportLine) => l.amount - named.reduce((t, x) => t + (x.line === l.label ? x.amount - (x.gain ?? 0) : 0), 0);
  const paid = !!cfo && r.news.some((k) => k.text.includes(`${cfo.name} (CFO)`) && /repaid|paid .* off/.test(k.text));
  return [
    ...(g.cashFlow ?? []).filter((l) => CASH_TEXT[l.label]).map((l) => { const amount = rest(l); return { amount, text: paid && amount < 0 && l.label === "Loans and credit line" ? "Your CFO paid back debt" : CASH_TEXT[l.label]![amount > 0 ? 0 : 1] }; }),
    ...named.map((x) => ({ amount: x.amount, text: x.text })),
  ].filter((x) => Math.abs(x.amount) >= big).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
}

const BESIDES = ["Other income", "Prizes and transfers", "Shares, funds and deals"];
/** "Higher sales", "More prizes and transfers", "Lower costs: rent". */
function becauseOf(m: { label: string; d: number; income: boolean }): string {
  const what = m.label.charAt(0).toLowerCase() + m.label.slice(1);
  return !m.income ? `${m.d < 0 ? "Higher" : "Lower"} costs: ${what}` : BESIDES.includes(m.label) ? `${m.d > 0 ? "More" : "Less"} from ${what}` : `${m.d > 0 ? "Higher" : "Lower"} sales`;
}

/** What moved the result: sales per city and new cafés, and the cost lines. Largest first, at most four. */
function reasonsOf(prev: GameState, s: GameState, r: Omit<WeekReport, "digest">, week: number, floor: Cents): Reason[] {
  const out: Reason[] = [], memo = prev.digestMemo, now = digestLines(r);
  // With several companies: which of them earned more or less, and why.
  if (r.group && memo?.parts && memo.week === week - 1) {
    for (const p of r.group.parts) {
      const was = memo.parts.find((x) => x.icon === p.icon), d = p.netProfit - (was?.net ?? 0);
      const moves = (p.pnl ?? []).map((l) => ({ label: l.label, d: l.amount - (was?.lines.find((x) => x.label === l.label)?.amount ?? 0), income: l.amount > 0 })).concat((was?.lines ?? []).filter((l) => !p.pnl?.some((x) => x.label === l.label)).map((l) => ({ label: l.label, d: -l.amount, income: l.amount > 0 })));
      const top = moves.filter((m) => m.label !== "Corporate tax" && Math.sign(m.d) === Math.sign(d)).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
      out.push({ text: p.name, icon: p.icon, amount: d, ...(!was ? { sub: "New in the group" } : top ? { sub: becauseOf(top) } : {}) });
    }
    return out.filter((x) => Math.abs(x.amount) >= Math.max(floor, 1_000)).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 4);
  }
  const sales = (l: ReportLine) => l.label.startsWith("Sales");
  const fresh: Shop[] = [], city = new Map<CityId, number>();
  let explained = 0;
  for (const x of Object.values(s.shops)) {
    const h = x.history.at(-1);
    if (h?.week !== week) continue;
    const b = x.history.at(-2);
    if (b?.week === week - 1) { const d = h.revenueNet - b.revenueNet; city.set(x.city, (city.get(x.city) ?? 0) + d); explained += d; } else { fresh.push(x); explained += h.revenueNet; }
  }
  if (fresh.length) out.push({ text: fresh.length === 1 ? `${short(s, fresh[0]!.name)} opened and sold for the first time` : `${cap(n(fresh.length, "new café"))} sold for the first time`, amount: sum(fresh, (x) => x.history.at(-1)!.revenueNet) });
  for (const [c, d] of city) {
    // Something in the city that week that points the same way (a strike, a festival, the weather).
    const m = prev.modifiers.find((k) => k.city === c && !k.shopId && k.kind.startsWith("demand") && (d > 0 ? k.value > 1.02 : k.value < 0.98));
    out.push({ text: `${d > 0 ? "More" : "Fewer"} sales in ${CITIES[c].name}${m ? ` (${m.label.charAt(0).toLowerCase()}${m.label.slice(1)})` : ""}`, amount: Math.round(d) });
  }
  if (memo?.week === week - 1) {
    const was = (label: string) => memo.lines.find((l) => l.label === label)?.amount ?? 0;
    const rest = sum(now.filter(sales), (l) => l.amount) - sum(memo.lines.filter(sales), (l) => l.amount) - explained;
    out.push({ text: `${rest > 0 ? "More" : "Less"} income outside the cafés`, amount: Math.round(rest) });
    for (const label of Object.keys(LINE_TEXT)) {
      const d = (now.find((l) => l.label === label)?.amount ?? 0) - was(label), income = label === "Other income";
      out.push({ text: LINE_TEXT[label]![(income ? d > 0 : d < 0) ? 0 : 1], amount: d });
    }
  }
  return out.filter((x) => Math.abs(x.amount) >= Math.max(floor, 1_000)).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 4);
}

// ───────────────────────── The exchange ─────────────────────────

function marketOf(prev: GameState, s: GameState, r: Omit<WeekReport, "digest">, week: number): DigestMarket | null {
  const ex = s.exchange;
  if (!ex) return null;
  const all = Object.values(ex.companies), was = (c: ListedCo) => prev.exchange?.companies[c.id];
  // Yesterday's price in today's shares, for a company that split them.
  const old = (c: ListedCo) => (was(c)?.price ?? c.history.at(-2) ?? c.price) / (c.split?.week === week && was(c) ? c.split.k : 1);
  const move = (c: ListedCo) => { const p = old(c); return p ? c.price / p - 1 : 0; };
  const bySector = new Map<string, number[]>();
  for (const c of all) bySector.set(c.sector, [...(bySector.get(c.sector) ?? []), move(c)]);
  const idx = ex.index.length > 1 ? ex.index.at(-1)! / ex.index.at(-2)! - 1 : 0;
  const why = (c: ListedCo, d: number): string => {
    // The headline says it best, if it points the same way as the price.
    const news = c.news.find((x) => x.week === week && (Math.abs(x.move) < 0.01 || Math.sign(x.move) === Math.sign(d) || x === c.news[0]));
    if (news) return news.text;
    if (c.story?.kind === "bid") return `Waits for the bid of ${c.story.data.buyer}`;
    const res = c.results.at(-1);
    if (res?.week === week) {
      const x = res.expected > 0 ? res.eps / res.expected - 1 : 0;
      return Math.abs(x) <= 0.02 ? "Quarterly profit as expected" : `${Math.sign(x) === Math.sign(d) ? "Quarterly" : `${d > 0 ? "Rose" : "Fell"} in spite of a`} profit ${pct(x)} ${x > 0 ? "above" : "below"} the forecast`;
    }
    const peers = bySector.get(c.sector)!, others = (sum(peers, (x) => x) - d) / Math.max(1, peers.length - 1), name = LISTED_SECTORS[c.sector].label;
    if (peers.length > 1 && Math.sign(others) === Math.sign(d) && Math.abs(others) > 0.015) return `${name} shares ${d > 0 ? "rose" : "fell"} together`;
    if (Math.sign(idx) === Math.sign(d) && Math.abs(idx) > 0.012) return `The whole market ${d > 0 ? "rose" : "fell"}`;
    return "No news, just trading";
  };
  const row = (c: ListedCo): Mover => { const d = move(c); return { id: c.id, name: c.name, ticker: c.ticker, logo: c.logo, price: c.price, change: d, why: why(c, d) }; };
  const sorted = [...all].sort((a, b) => move(b) - move(a));
  const own = all.filter((c) => yourShares(s, c) > 0).map((c): OwnShares => {
    const k = yourShares(s, c), p = was(c) ? old(c) : c.price;
    return { ...row(c), value: Math.round(k * c.price), gain: Math.round(k * (c.price - p)), stake: k / c.shares, dividend: c.yourDividends - (was(c)?.yourDividends ?? 0) };
  }).sort((a, b) => b.value - a.value);
  const L = s.ownListing, p0 = prev.ownListing?.price;
  return {
    change: idx, own,
    up: sorted.slice(0, 3).filter((c) => move(c) > 0.001).map(row),
    down: sorted.slice(-3).reverse().filter((c) => move(c) < -0.001).map(row),
    ...(L ? { you: { price: L.price, change: p0 ? L.price / p0 - 1 : 0 } } : {}),
  };
}

// ───────────────────────── What is coming ─────────────────────────

/** Everything the game already knows about the next quarter, soonest first. */
export function agendaOf(s: GameState): AgendaItem[] {
  const w = s.week, out: AgendaItem[] = [], co = s.entities[s.mainCompanyId]!;
  const add = (week: number, icon: string, title: string, text: string, x: Partial<AgendaItem> = {}) => { if (week >= w && week <= w + AHEAD) out.push({ week, icon, title, text, ...x }); };
  /** Works count down at the end of each week: 1 left = done this coming week. */
  const done = (left: number) => w + Math.max(1, left) - 1;
  const inQuarter = (at: number) => w + ((at - (w % 13)) + 13) % 13;
  const companies = Object.values(s.entities).filter((e) => e.kind === "company" && !e.bankrupt);

  // Openings and works.
  for (const x of Object.values(s.shops)) if (x.status === "fitting_out") add(w + Math.max(0, x.weeksUntilOpen), "cup", `${short(s, x.name)} opens`, `A new café in ${CITIES[x.city].name}, on ${street(x.address)}.`, { link: { kind: "shop", shopId: x.id } });
  for (const x of Object.values(s.restaurants ?? {})) if (x.status === "fitting_out") add(w + Math.max(0, x.weeksUntilOpen), "dining", `${x.name} opens`, `A new restaurant in ${CITIES[x.city].name}.${x.chef ? "" : " It has no head chef yet."}`, { needsYou: !x.chef && !x.gm && !s.executives?.chro, link: { kind: "restaurant", restaurantId: x.id } });
  for (const x of myClubs(s)) {
    const link = { link: { kind: "club" as const, clubId: x.id } }, S = SPORTS[x.sport], left = seasonWeek(x, w) === null ? (((S.start - w) % 52) + 52) % 52 : null;
    if (x.works) add(done(x.works.weeksLeft), "crane", x.works.what === "seats" ? `The bigger stadium of ${x.name} opens` : `The academy of ${x.name} opens`, `In ${CITIES[x.city].name}`, link);
    if (left !== null) add(w + left, "trophy", `The season of ${x.name} starts`, leagueOf(x).name, link);
    else if (x.season) { const L = leagueOf(x), on = L.playOffs && leagueWeeks(x) - (seasonWeek(x, w) ?? 0); if (on && on > 0) add(w + on, "trophy", `The play-offs of the ${L.name} start`, `For the best of ${L.halves ? "the East and the West" : "the table"}`, link); add(w + Math.max(0, seasonLeft(x, w) - 1), "trophy", L.playOffs ? `The final of the ${L.name}` : `Last match of ${x.name}`, `The ${L.name} ends`, link); for (const n of nextCup(s, x)) if (n.weeks >= 0) add(w + n.weeks, "trophy", `${x.name} plays in the ${n.cup}`, n.round, link); }
  }
  const E = s.energy, en = energyMoment(s);
  if (E) {
    for (const b of E.blocks) {
      const link = { link: { kind: "block" as const, id: b.id } };
      if (b.state === "drilling") add(b.until, "drill", `The drill reaches its depth at ${blockName(b)}`, "Oil, or nothing", link);
      if (b.state === "study") add(b.until, "search", `The study of ${blockName(b)} is ready`, "Then you know the chance better", link);
      if (b.state === "look") add(b.until, "drill", `${blockName(b)}: deeper, or stop?`, "Last week to decide", { needsYou: true, ...link });
      if (b.state === "building") add(b.until, "oil", `First oil from ${blockName(b)}`, "The platform is ready", link);
      if (b.state === "empty") add(b.until, "oil", `${blockName(b)} is cleaned up`, "Unless you leave it there", link);
    }
    for (const p of E.plants) if (p.ready > w) add(p.ready, p.kind === "atom" ? "atom" : p.kind, `The ${PLANTS[p.kind].name.toLowerCase()} in ${CITIES[p.city].name} opens`, p.late ? `${p.late} weeks later than planned` : "First power for the city", { link: { kind: "plants", city: p.city } });
    for (const [city, v] of Object.entries(E.votes) as [CityId, { until: number; yes?: true; again?: number }][]) if (v.until > w && !v.yes) add(v.until, "vote", `${CITIES[city].name} votes about a nuclear plant`, "Yes or no", { link: { kind: "plants", city } });
    if (E.fixed) add(E.fixed.until, "oil", "Your agreed oil price ends", "From then on you get the price of the day.", { link: { kind: "energy" } });
  }
  const cq = crisisMoment(s);
  if (cq) add(cq.until, cq.icon, cq.title, "Last week to decide", { needsYou: true, link: { kind: "world" } });
  const G = s.politics, gov = { kind: "politics" as const };
  if (G) {
    const P = G.probe, x = probeMoment(s), q = stateMoment(s), where = P && BLOCS[P.bloc].label;
    if (x) add(x.until, "gavel", x.title, "Last week to decide", { needsYou: true, link: gov });
    if (P?.step?.kind === "hearing") add(P.step.until, "gavel", "Your hearing", "The last week you can come", { needsYou: true, link: gov });
    if (P) add(Math.max(P.vote, w), "vote", `${where} votes about you`, theirName(s, P.sector), { link: gov });
    if (q) add(q.until, "monument", q.title, "Last week to decide", { needsYou: true, link: gov });
    if (G.order) add(G.order.until, "tag", "A part of your company has to go", "After this they choose", { needsYou: true, link: gov });
    for (const f of G.fines) if (f.appeal !== undefined) add(f.appeal, "gavel", "The judge about your fine", fmtM(f.total), { link: gov });
    for (const r of G.rules) add(r.until, "receipt", r.why === "tax" ? `The tax for giants in ${BLOCS[r.bloc].label} ends` : `Your promise to ${BLOCS[r.bloc].label} ends`, "From then on you pay nothing extra.", { link: gov });
    if (G.deal) add(G.deal.until, "receipt", `Your tax deal with ${BLOCS[G.deal.bloc].label} ends`, "From then on you pay the normal tax.", { link: gov });
    if (G.contract) add(G.contract.until, "ai", `The contract with ${BLOCS[G.contract.bloc].label} ends`, `${fmtM(G.contract.perWeek)} a week`, { link: gov });
  }
  const mm = megaMoment(s), fly = projectOf(s, "space")?.space?.launch;
  for (const p of s.mega?.projects ?? []) for (const q of inWork(p)) if (!q.paused && !q.dry) add(w + weeksLeft(q), MEGA[p.kind].icon, `${partName(p.kind, q.id)} is ready`, q.told ? "The date is fixed now" : "If nothing goes wrong", { link: { kind: "mega", project: p.kind } });
  if (fly) add(Math.max(w, fly.week), "rocket", `Launch: ${cargoOf(fly).name.toLowerCase()}`, "Go or no-go?", { needsYou: true, link: { kind: "mega", project: "space" } });
  if (mm) add(mm.until, MEGA[s.mega!.ask!.on].icon, mm.title, "Last week to decide", { needsYou: true, link: { kind: "mega", project: s.mega!.ask!.on } });
  const I = s.industry, iq = industryMoment(s), fac = { link: { kind: "industry" as const } };
  if (I) {
    for (const f of I.factories) {
      if (f.works) add(w + f.works.weeksLeft, "factory", `${f.level ? "Bigger: the" : "The"} ${factoryName(f).replace(/^./, (x) => x.toLowerCase())}`, f.works.to === 1 ? "The first week of work" : PRODUCTS[f.product].sizes[f.works.to - 1]!.name, fac);
      if (f.halt && f.halt.until > w) add(f.halt.until, "factory", `The ${factoryName(f).replace(/^./, (x) => x.toLowerCase())} works again`, "If nothing else happens", fac);
    }
    for (const o of I.orders) add(o.due, "truck", `Last day of the order from ${o.who}`, `${fmtM(o.left)} of ${fmtM(o.value)} to go`, fac);
  }
  if (iq) add(iq.until, iq.icon, iq.title, "Last week to decide", { needsYou: true, ...fac });
  if (en) add(en.until, "bolt", en.title, "Last week to decide", { needsYou: true, link: { kind: "energy" } });
  const A = s.air, aq = airMoment(s);
  if (A) {
    const link = { link: { kind: "air" as const } }, first = new Map<string, { week: number; n: number; type: PlaneId }>();
    for (const p of A.planes) if (p.since > w) { const x = first.get(p.type); if (!x || p.since < x.week) first.set(p.type, { week: p.since, n: 1, type: p.type }); else if (p.since === x.week) x.n++; }
    for (const x of first.values()) add(x.week, "plane", x.n === 1 ? `A new ${PLANES[x.type].name} arrives` : `${x.n} new ${PLANES[x.type].name}s arrive`, "Straight from the factory", link);
    if (A.auction) add(A.auction.opens > w ? A.auction.opens : A.auction.until - 1, "gavel", A.auction.opens > w ? `The bidding for ${airportName(A.auction.city)} starts` : `Last week to bid for ${airportName(A.auction.city)}`, "Who bids the most gets it", { needsYou: A.auction.opens <= w, link: { kind: "airport", city: A.auction.city } });
    if (A.fixed) add(A.fixed.until, "fire", "Your fixed fuel price ends", "From then on you pay the price of the day.", link);
    for (const [city, p] of Object.entries(A.airports) as [CityId, Airport][]) if (p.works) add(done(p.works.weeksLeft), "crane", `${{ hall: "New hall", runway: "New runway", tower: "New tower", shops: "Your cafés", train: "The train" }[p.works.what]} at ${airportName(city)} ready`, "At your own airport", { link: { kind: "airport", city } });
  }
  if (aq) add(aq.until, "plane", aq.title, "Last week to decide", { needsYou: true, link: { kind: "air" } });
  const CR = s.crown;
  if (CR?.foe && CR.phase === "on") add(CR.due, "crown", `Round ${CR.round + 1} against ${CR.foe.name}`, CR.set ? "Your teams are in place" : "Place your teams", { ...(CR.set ? {} : { needsYou: true }), link: { kind: "crown" } });
  if (CR?.foe && CR.phase === "lost" && CR.from >= w) add(CR.from, "crown", `You can challenge ${CR.foe.name} again`, "Five new rounds", { link: { kind: "crown" } });
  if (CR?.foe && CR.phase === "vote") add(Math.max(w, CR.due), "crown", "The shareholders vote", `You against ${CR.foe.name}`, { link: { kind: "crown" } });
  const sq = storeMoment(s), lq = labMoment(s);
  if (sq) add(sq.until, "cart", sq.title, "Last week to decide", { needsYou: true, link: { kind: "stores" } });
  if (lq) add(lq.until, "ai", lq.title, "Last week to decide", { needsYou: true, link: { kind: "ai" } });
  for (const l of labels(s)) if (l.ask) add(l.ask.until, "cart", `${l.name}: ${askText(s, l, l.ask).title.toLowerCase()}`, "Last week to decide", { needsYou: true, link: { kind: "label", labelId: l.id } });
  for (const x of myChains(s)) {
    if (x.refit) add(done(x.refit.weeksLeft), "brush", `${x.name} looks new`, `${allStores(x)} stores in and around ${CITIES[x.city].name}`, { link: { kind: "chain", chainId: x.id } });
    if (x.opening) add(done(x.opening.weeksLeft), "cart", `${x.name} opens ${x.opening.stores === 1 ? "a store" : `${x.opening.stores} stores`}`, `In ${CITIES[x.city].name}`, { link: { kind: "chain", chainId: x.id } });
    for (const y of x.outNew ?? []) add(done(y.weeksLeft), "cart", `${x.name} opens ${y.stores === 1 ? "a store" : `${y.stores} stores`}`, `In ${regionOf(y.region)?.name ?? "the country"}`, { link: { kind: "chain", chainId: x.id } });
  }
  for (const [id, x] of Object.entries(s.storeGroup?.regions ?? {})) if (x.weeksLeft) add(done(x.weeksLeft), "truck", `The depot in ${regionOf(id)?.name ?? "a region"} is ready`, "Your stores can go there", { link: { kind: "stores" } });
  for (const x of Object.values(s.hotels ?? {})) if (x.works) add(done(x.works.weeksLeft), "hotel", x.status === "building" ? `${x.name} opens` : `${x.name}: ${x.works.what.toLowerCase()} ready`, `Building work in ${CITIES[x.city].name} is finished.`, { ...(x.works.toPay > 0 ? { amount: -x.works.toPay } : {}), link: { kind: "hotel", hotelId: x.id } });
  for (const x of Object.values(s.buildings ?? {})) {
    if (x.works) add(done(x.works.weeksLeft), "building", x.works.kind === "build" ? `${x.name} is ready` : `${x.name} is renovated`, x.works.kind === "build" ? `The new ${x.kind === "retail" ? "building" : KINDS[x.kind].label.toLowerCase()} in ${CITIES[x.city].name} can take tenants.` : `The renovation in ${CITIES[x.city].name} is finished.`, { ...(x.works.toPay > 0 ? { amount: -x.works.toPay } : {}), link: { kind: "building", buildingId: x.id } });
    if (x.forSale) add(done(x.forSale.weeksLeft), "tag", `A buyer for ${x.name}`, "The sale should be signed around this week.", { link: { kind: "building", buildingId: x.id } });
  }
  for (const [id, x] of Object.entries(s.monuments?.owned ?? {}) as [LandmarkId, { works?: number; until: number }][]) {
    if (x.works) add(done(x.works), "monument", `${MONUMENTS[id].name} restored`, "The scaffolding goes, and more people come to see it.", { link: { kind: "monument", id } });
    add(x.until - 1, "monument", `${MONUMENTS[id].name} goes back to the city`, "Unless you take more years before that.", { link: { kind: "monument", id } });
  }
  for (const x of s.ai?.datacenters ?? []) if (x.works) add(done(x.works.weeksLeft), "chip", `${x.swap ? "New chips" : "Datacenter"} in ${CITIES[x.city].name} online`, `${x.gpus.toLocaleString("en-US")} chips of your own.`, { ...(x.works.toPay > 0 ? { amount: -x.works.toPay } : {}), link: { kind: "ai" } });
  for (const x of s.ai?.extras ?? []) if (x.works) add(done(x.works.weeksLeft), x.kind === "power" ? "bolt" : "chip", x.kind === "power" ? `${x.name} runs` : `Your own chip, ${x.name}, is ready`, x.kind === "power" ? "Cheaper power, and place for more chips." : "Then you see how good it is.", { ...(x.works.toPay > 0 ? { amount: -x.works.toPay } : {}), link: { kind: "ai" } });
  const res = s.research?.current;
  if (res) add(done(res.weeksLeft), "flask", `${RESEARCH[res.id].label} is ready`, "Your research project is finished.", { amount: -Math.max(0, RESEARCH[res.id].cost - res.spent), link: { kind: "office", dept: "rnd" } });

  // Money.
  for (const e of companies) {
    if (e.weeksInsolvent > 0) add(w + Math.max(0, INSOLVENCY_WEEKS - e.weeksInsolvent - 1), "warning", `Last week for ${e.name} to clear its debt`, "Get the account above zero, or the bank closes it.", { amount: e.ledger.cash, needsYou: true, link: { kind: "bank" } });
    const pay = sum(e.loans, (l) => Math.min(l.weeklyPayment, l.balance));
    if (pay > 0) add(w, "bank", companies.length > 1 ? `Loan payment, ${e.name}` : "Loan payment", `${e.loans.length === 1 ? "One loan" : `${e.loans.length} loans`}, paid every week.`, { amount: -pay, link: { kind: "bank" } });
    for (const l of e.loans) add(done(l.weeksLeft), "party", `${e.name} pays off a loan`, `That saves ${usd(l.weeklyPayment)} a week from then on.`, { link: { kind: "bank" } });
  }
  const debt = companies.some((e) => e.loans.length > 0 || (e.creditLine?.drawn ?? 0) > 0);
  if (co.credit?.covenant.firstBorrowWeek != null && co.loans.length) add(inQuarter(12), "clipboard", "The bank checks your debt", covenantAtRisk(s) ? "You are close to the limit. Pay some of it back in time." : "The quarterly test. You are well inside the limit.", { needsYou: covenantAtRisk(s), link: { kind: "bank" } });
  if (debt || Object.keys(s.shops).length > 2) {
    const areas = [...new Set(s.cities.map((c) => RATE_AREA[countryOf(c)]!))], next = w + ((5 - (w % 6)) + 6) % 6;
    if (areas.length === 1) add(next, "bank", `${CENTRAL_BANK[areas[0]!]} meets`, `The rate is ${(s.economy.rates[areas[0]!] * 100).toFixed(2)}%. It decides what new loans cost.`, { link: { kind: "bank" } });
    else add(next, "bank", "Central banks meet", areas.map((a) => `${a} ${(s.economy.rates[a] * 100).toFixed(2)}%`).join(" · "), { link: { kind: "bank" } });
  }

  // Boards, results and investors.
  const boards = [...Object.values(s.boards ?? {}), ...Object.values(s.startups ?? {}).filter((x) => x.status === "active").map((x) => x.board), ...Object.values(s.exchange?.companies ?? {}).map((x) => x.board)];
  for (const b of boards) {
    const st = s.startups?.[b.companyId], lc = s.exchange?.companies[b.companyId], e = s.entities[b.companyId];
    if (st?.listing || ((st || lc) && yourSeats(s, b.companyId) === 0)) continue;
    const name = st?.name ?? lc?.name ?? e?.name;
    if (!name) continue;
    const link: DigestLink = st ? { kind: "startup", startupId: st.id } : lc ? { kind: "listed", listedId: lc.id } : { kind: "office", dept: "owners" };
    if (b.meeting) add(done(b.meeting.weeksLeft), "vote", `Vote for ${name}`, `${cap(n(b.meeting.decisions.length, "decision"))} on the table. After this week it goes without you.`, { needsYou: waitsForYou(s, b), link });
    else if (!ownPrivate(s, b.companyId)) add(b.nextMeetingWeek, "vote", `Board meeting of ${name}`, repVotes(s, b) ? `${s.executives.rep!.name} votes for you.` : b.autoVote ? "Management votes for you." : "Your vote counts.", { link });
  }
  // Your shares: their results, and stories that end soon.
  for (const x of comingUp(s)) if (x.yours) add(x.week, x.icon, x.title, x.text, { link: { kind: "listed", listedId: x.listedId! } });
  if (s.ownListing) add(inQuarter(s.ownListing.reportsAt), "chart", "You report your quarter", `The market expects a profit of ${usd(s.ownListing.expectedQ)}.`, { link: { kind: "office", dept: "owners" } });
  for (const x of Object.values(s.startups ?? {})) if (x.status === "active" && x.round && (x.shareholders[s.mainCompanyId] ?? x.shareholders[s.holdingId] ?? 0) > 0) add(x.round.closesWeek, "bulb", `${x.name} closes its round`, `Last chance to put in more at a value of ${usd(x.round.preMoney)}.`, { link: { kind: "startup", startupId: x.id } });
  for (const x of Object.values(s.startups ?? {})) if (x.status === "active" && x.listing && (x.shareholders[s.holdingId] ?? 0) > 0) {
    const sell = listingSells(s, x), asks = listingWaits(s, x);
    add(x.listing.week, "bell", `${x.name} goes to the exchange`, asks ? "Sell your shares or keep some? Without a choice all of them are sold." : sell === 1 ? "You sell all your shares." : sell ? "You sell half your shares." : "You keep all your shares.", { needsYou: asks, link: { kind: "startup", startupId: x.id } });
  }
  for (const f of Object.values(s.funds ?? {})) {
    if (f.phase === "investing") add(f.investUntil, "fund", `${f.name} stops buying`, "From then on it sells its stakes and pays its investors.", { link: { kind: "funds" } });
    if (f.phase !== "closed") add(f.closeBy, "fund", `${f.name} closes`, "Everything left is sold and paid out.", { link: { kind: "funds" } });
  }
  for (const o of s.ownership?.offers ?? []) add(done(o.weeksLeft), "handshake", `Offer of ${o.name} runs out`, `For ${pct(o.stake)} of ${co.name}.`, { amount: o.amount, needsYou: true, link: { kind: "office", dept: "owners" } });
  for (const b of s.bids ?? []) add(b.expires, "tag", `Bid of ${b.buyer} runs out`, `For your ${{ dining: "restaurants", property: "property company", hotels: "hotels", ai: "AI lab", stores: "stores", sports: "sports clubs", air: "airline", energy: "energy company", mega: "megaprojects", industry: "factories" }[b.kind as string] ?? "company"}.`, { amount: b.price, needsYou: true, link: { kind: b.kind } });

  // People, law and contracts.
  for (const o of s.poachOffers ?? []) add(done(o.weeksLeft), "mail", `${o.chainName} wants ${o.managerName}`, s.executives?.chro ? "Your people officer answers this." : `Match ${Math.round(o.raise * 100)}% more pay, or they leave.`, { needsYou: !s.executives?.chro, link: { kind: "shop", shopId: o.shopId } });
  for (const x of s.legal?.suits ?? []) {
    if (x.status === "open") add(x.answerBy, "law", `Answer due: ${x.title}`, s.executives?.gc ? "Your lawyer answers this." : `${x.plaintiff} wants money. Settle or fight.`, { amount: -x.claim, needsYou: !s.executives?.gc, link: { kind: "law" } });
    if (x.status === "court" && x.verdictWeek !== undefined) add(Math.max(w, x.verdictWeek), "law", `Verdict: ${x.title}`, "The judge decides. This is what you could lose.", { amount: -x.claim, link: { kind: "law" } });
  }
  for (const x of liveCases(s)) {
    if (x.status === "new") add(x.answerBy, "law", `Sue or not: ${x.title}`, `${x.against} did you wrong. What do you do?`, { amount: x.award, needsYou: true, link: { kind: "law" } });
    if (x.status === "court" && x.dueWeek !== undefined) add(Math.max(w, x.dueWeek), "law", `Verdict: ${x.title}`, `Your case against ${x.against}. This is what you could win.`, { amount: x.award, needsYou: x.offer !== undefined, link: { kind: "law" } });
  }
  for (const x of s.ai?.deals ?? []) {
    if (x.status === "offer") add(x.expires, "handshake", `Contract offer of ${x.client}`, x.wish ? `An AI that ${x.wish}.` : `${n(x.weeks, "week")} of work for your AI lab, paid per week.`, { amount: x.perWeek || x.reward, needsYou: true, link: { kind: "ai" } });
    if (x.status === "bid") add(Math.max(w, x.verdict ?? w), "building", `${x.client} chooses an AI lab`, "Your bid against the other labs.", { amount: x.perWeek, link: { kind: "ai" } });
    if (isBuilding(x)) add(done(x.build!.left), x.kind === "research" ? "flask" : "hammer", x.kind === "research" ? `Research with ${x.client} ends` : `The AI of ${x.client} is ready`, x.kind === "research" ? "When it works, they pay the rest." : "They pay the rest, and then every week.", { amount: x.reward ?? 0, link: { kind: "ai" } });
    else if (x.status === "active") add(done(x.weeksLeft), "hourglass", `Contract with ${x.client} ends`, "This much a week falls away.", { amount: -x.perWeek, link: { kind: "ai" } });
  }
  return out.sort((a, b) => a.week - b.week || Number(!!b.needsYou) - Number(!!a.needsYou) || Math.abs(b.amount ?? 0) - Math.abs(a.amount ?? 0));
}

// ───────────────────────── People ─────────────────────────

/** One thing that made the week better (+) or worse (−), in marks. */
type Point = [weight: number, text: string];
/** Starts at 3 and adds the points; the heaviest one explains the mark. */
function judge(points: Point[], calm: string): { mark: Mark; line: string } {
  const mark = toMark(3 + sum(points, (p) => p[0])), way = mark > 3 ? 1 : mark < 3 ? -1 : 0;
  const top = points.filter((p) => way === 0 || Math.sign(p[0]) === way).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 2).filter((p, i) => i === 0 || Math.abs(p[0]) >= 0.5);
  return { mark, line: top.length ? cap(top.map((p) => p[1]).join(way === 0 && top.length === 2 && Math.sign(top[0]![0]) !== Math.sign(top[1]![0]) ? ", but " : ", ")) : calm };
}
type Week = { profit: Cents; revenueNet: Cents };
/** How a place made money: its margin, and against its own last month. */
function moneyPoints(h: readonly Week[], fresh: boolean): Point[] {
  const k = h.at(-1)!, old = h.slice(-5, -1), out: Point[] = [], m = k.revenueNet > 0 ? k.profit / k.revenueNet : -1;
  if (fresh) return k.profit < 0 ? [[-0.25, `still building up, ${usd(-k.profit)} short`]] : [[1, `already makes ${usd(k.profit)} while still new`]];
  if (m < 0) out.push([m < -0.12 ? -1.75 : -1, `lost ${usd(-k.profit)}`]);
  else out.push([m >= 0.32 ? 1 : m >= 0.22 ? 0.4 : m >= 0.12 ? 0 : -0.75, m >= 0.12 ? `kept ${Math.round(m * 100)} cents of every dollar sold` : "hardly anything left after costs"]);
  if (old.length >= 3) {
    const avg = sum(old, (x) => x.profit) / old.length, d = (k.profit - avg) / Math.max(Math.abs(avg), k.revenueNet * 0.08, 1);
    if (d > 0.12) out.push([0.5, `${usd(k.profit - avg)} better than the last month`]);
    if (d < -0.18) out.push([d < -0.5 ? -1 : -0.5, `${usd(avg - k.profit)} less than the last month`]);
  }
  return out;
}

function cafeJudge(x: Shop, upTo: number, week: number, gap: number) {
  const h = x.history.slice(Math.max(0, x.history.length - 6 - upTo), x.history.length - upTo), k = h.at(-1);
  if (!k) return null;
  const p = moneyPoints(h, x.openedWeek !== null && week - upTo - x.openedWeek < 10), lost = k.lostCustomers / Math.max(1, k.visits + k.lostCustomers);
  if (k.stockoutRate > 0.03) p.push([-1, `ran out of stock on ${Math.round(k.stockoutRate * 100)}% of the orders`]);
  if (lost > 0.03) p.push([lost > 0.1 ? -1 : -0.5, `${Math.round(k.lostCustomers / 7)} guests a day walked out of the queue`]);
  if (gap > 8) p.push([gap > 30 ? -1 : -0.5, `${gap} staff hours short`]);
  if (k.satisfaction >= 0.82) p.push([0.5, "very happy guests"]);
  if (k.satisfaction < 0.66) p.push([-0.5, "guests are not happy"]);
  return judge(p, "a normal week");
}

function peopleOf(prev: GameState, s: GameState, r: Omit<WeekReport, "digest">, week: number): PersonWeek[] {
  const out: PersonWeek[] = [];
  const cafes = Object.values(s.shops).filter((x) => x.status === "open" && x.history.at(-1)?.week === week && x.ownerId === s.mainCompanyId);
  for (const role of EXEC_ROLES) { const e = execWeek(prev, s, r, week, role, cafes); if (e) out.push(e); }

  const go = s.growthOfficer;
  if (go) {
    const fresh = (s.proposals ?? []).filter((p) => p.week === week), best = [...fresh].sort((a, b) => b.estWeeklyProfit - a.estWeeklyProfit)[0];
    const had = (prev.proposals ?? []).some((p) => p.week === week - 1), judgePlan = (pay: number | null | undefined): Mark => (pay == null ? 3 : pay <= 78 ? 5 : pay <= 156 ? 4 : 3);
    const full = (s.proposals ?? []).length >= MAX_OPEN_PROPOSALS;
    out.push({
      id: go.id, name: go.name, role: "growth", title: "Growth", cost: growthWeeklyCost(s, go.tier, paceOf(go)), brought: best && best.estWeeklyProfit > 0 ? best.estWeeklyProfit : null, broughtLabel: "plan, a week",
      mark: best ? judgePlan(best.estPaybackWeeks) : 3, before: go.hiredWeek < week ? (had ? judgePlan(prev.proposals.find((p) => p.week === week - 1)!.estPaybackWeeks) : 3) : null,
      line: best ? `New plan: ${best.title ?? "a new place"}${best.estPaybackWeeks ? `, earns itself back in ${best.estPaybackWeeks > 104 ? `${Math.round(best.estPaybackWeeks / 52)} years` : `${best.estPaybackWeeks} weeks`}` : ""}` : full ? "Waits for your answer on the plans" : go.tooBig ? "Found nothing that fits your money, keeps looking" : "Looked around, found nothing worth your money this week",
      link: { kind: "office", dept: "growth" },
    });
  }
  const sci = s.ai?.scientist;
  if (sci) {
    const k = s.ai!.history.at(-1), b = s.ai!.history.at(-2), made = s.ai!.models.filter((m) => m.week === week)[0];
    const j = (h: typeof k, model: boolean) => judge([...(model ? [[1.5, "finished a new model"] as Point] : []), ...(h ? [h.profit > 0 ? [0.75, `the lab made ${usd(h.profit)}`] as Point : [-0.5, `the lab cost ${usd(-h.profit)}`] as Point] : [])], "works on the next model");
    const a = j(k, !!made), t = (s.ai!.moves ?? []).filter((m) => m.week === week), gone = t.flatMap((m) => m.left?.name ?? []), c = s.ai!.lastChips?.week === week ? s.ai!.lastChips : undefined;
    const team = t.length ? `. Hired ${t.map((m) => m.came.name).join(" and ")}${gone.length ? `, let ${gone.join(" and ")} go` : ""}` : c ? `. Rents ${c.to.toLocaleString("en-US")} chips now` : "";
    out.push({ id: sci.id, name: sci.name, role: "scientist", title: "Chief Scientist", where: s.entities[s.ai!.companyId]?.name, cost: sci.salaryWeek, brought: k?.profit ?? null, broughtLabel: "lab result", mark: a.mark, before: b ? j(b, false).mark : null, line: `${a.line}${team}`, link: { kind: "ai" } });
  }

  for (const x of Object.values(s.restaurants ?? {})) {
    const k = x.history.at(-1), b = x.history.at(-2);
    if (x.status !== "open" || k?.week !== week) continue;
    const link: DigestLink = { kind: "restaurant", restaurantId: x.id }, fresh = x.openedWeek !== null && week - x.openedWeek < 10;
    const kitchen = (h: typeof k): Point[] => [...(h.quality >= 0.72 ? [[1, "the food is excellent"] as Point] : h.quality < 0.45 ? [[-1, "the food is below par"] as Point] : []), ...(h.stars >= 4.4 ? [[0.75, `guests give ${h.stars.toFixed(1)} stars`] as Point] : h.stars < 3.5 ? [[-0.75, `only ${h.stars.toFixed(1)} stars from guests`] as Point] : []), ...(h.foodCostPct > 0.38 ? [[-0.5, `${Math.round(h.foodCostPct * 100)}% of sales went into ingredients`] as Point] : [])];
    const floor = (h: typeof k, i: number): Point[] => [...moneyPoints(x.history.slice(0, x.history.length - i).slice(-6), fresh), ...(h.lostCovers > h.covers * 0.08 ? [[-0.5, `${Math.round(h.lostCovers)} guests found no table`] as Point] : []), ...(h.occupancy > 0.8 ? [[0.5, "nearly every table taken"] as Point] : [])];
    if (x.gm) { const a = judge(floor(k, 0), "a normal week"); out.push({ id: x.gm.id ?? `gm:${x.id}`, name: x.gm.name, role: "manager", title: "Restaurant Manager", where: x.name, city: x.city, cost: x.gm.salaryWeek, brought: k.profit, broughtLabel: "result", mark: a.mark, before: b && (x.gm.weeks ?? 9) > 1 ? judge(floor(b, 1), "").mark : null, line: a.line, link }); }
    if (x.chef?.name) { const a = judge(kitchen(k), "solid cooking, no surprises"); out.push({ id: x.chef.id, name: x.chef.name, role: "chef", title: "Head Chef", where: x.name, city: x.city, cost: x.chef.salaryWeek, brought: null, mark: a.mark, before: b ? judge(kitchen(b), "").mark : null, line: a.line, link }); }
  }
  for (const x of Object.values(s.hotels ?? {})) {
    const k = x.history.at(-1), b = x.history.at(-2);
    if (x.status !== "open" || k?.week !== week || !x.gm) continue;
    const pts = (h: typeof k, i: number): Point[] => [...moneyPoints(x.history.slice(0, x.history.length - i).slice(-6), x.openedWeek !== undefined && week - x.openedWeek < 16), ...(h.occupancy > 0.82 ? [[0.5, `${Math.round(h.occupancy * 100)}% of the rooms taken`] as Point] : h.occupancy < 0.5 ? [[-0.75, `only ${Math.round(h.occupancy * 100)}% of the rooms taken`] as Point] : [])];
    const a = judge(pts(k, 0), "a normal week");
    out.push({ id: x.gm.id ?? `hgm:${x.id}`, name: x.gm.name, role: "manager", title: "General Manager", where: x.name, city: x.city, cost: x.gm.salaryWeek, brought: k.profit, broughtLabel: "result", mark: a.mark, before: b && (x.gm.weeks ?? 9) > 1 ? judge(pts(b, 1), "").mark : null, line: a.line, link: { kind: "hotel", hotelId: x.id } });
  }
  const label = labeller(s);
  for (const x of cafes) {
    const m = x.manager;
    if (!m) continue;
    const a = cafeJudge(x, 0, week, staffGap(x))!, old = prev.shops[x.id];
    out.push({
      id: m.id, name: m.name, role: "manager", title: "Café Manager", where: label(x), city: x.city, cost: managerWeeklyCost(x), brought: x.history.at(-1)!.profit, broughtLabel: "result",
      mark: a.mark, before: m.weeksEmployed > 1 && old?.history.at(-1)?.week === week - 1 ? cafeJudge(old, 0, week - 1, staffGap(old))!.mark : null, line: a.line, link: { kind: "shop", shopId: x.id },
    });
  }
  return out;
}

const EXEC_TITLE: Record<ExecRole, string> = { cfo: "Finance", coo: "Operations", cmo: "Marketing", chro: "People", gc: "Legal", rep: "Boards" };
const crew = (xs: Shop[]) => xs.flatMap((x) => x.staff);
const lostSales = (xs: Shop[], back: number) => sum(xs, (x) => { const k = x.history.at(-1 - back); return k ? k.lostCustomers * k.avgTicket : 0; });

/** What an executive did this week. The same reading of the week before gives the earlier mark. */
function execWeek(prev: GameState, s: GameState, r: Omit<WeekReport, "digest">, week: number, role: ExecRole, cafes: Shop[]): PersonWeek | null {
  const e = s.executives?.[role];
  if (!e) return null;
  const info = EXEC_INFO[role], co = s.entities[s.mainCompanyId]!, was = prev.entities[s.mainCompanyId]!;
  const both = cafes.filter((x) => x.history.at(-2)?.week === week - 1), had = e.hiredWeek < week;
  /** What the news says they did. */
  const deeds = r.news.filter((k) => k.text.includes(`${e.name} (${info.short})`)).length;
  let brought: Cents | null = null, broughtLabel: string | undefined, now: { mark: Mark; line: string }, before: Mark | null = null;
  switch (role) {
    case "cfo": {
      // Interest a week that is gone since last week: loans paid early or made cheaper.
      const cost = (x: Entity) => sum(x.loans, (l) => (l.balance * l.annualRate) / 52) + ((x.creditLine?.drawn ?? 0) * (x.creditLine?.annualRate ?? 0)) / 52;
      const saved = Math.round(cost(was) - cost(co));
      brought = saved; broughtLabel = "less interest a week";
      const pts = (g: GameState, x: Entity): Point[] => {
        const money = groupMoney(g), weeks = money / Math.max(1, groupWeeklyCosts(g)), rating = ratingOf(x), bad = x.credit?.covenant.status;
        return [
          ...(money < 0 ? [[-2, "let the account go below zero"] as Point] : weeks < SAFE_WEEKS ? [[-0.75, `only ${Math.max(1, Math.round(weeks))} weeks of costs in cash`] as Point] : [[0.75, weeks > 52 ? "enough cash for more than a year of costs" : `cash for ${Math.round(weeks)} weeks of costs`] as Point]),
          ...(bad && bad !== "ok" ? [[-1.25, "broke the agreement with the bank"] as Point] : covenantAtRisk(g) ? [[-0.5, "debt is close to the limit"] as Point] : []),
          ...(/^A/.test(rating) ? [[0.5, `the bank rates you ${rating}`] as Point] : /^(CCC|D)$/.test(rating) ? [[-0.75, `the bank rates you only ${rating}`] as Point] : []),
        ];
      };
      const did: Point[] = saved > 500 ? [[1, `cut interest by ${usd(saved)} a week`]] : saved < -500 ? [[-0.25, `interest went up ${usd(-saved)} a week`]] : [];
      now = judge([...pts(s, co), ...did], "kept the books in order");
      before = judge(pts(prev, was), "").mark;
      break;
    }
    case "coo": {
      brought = Math.round(lostSales(both, 1) - lostSales(both, 0)); broughtLabel = brought < 0 ? "more sales lost to queues" : "sales won back";
      const pts = (i: number): Point[] => {
        const k = both.map((x) => x.history.at(-1 - i)!), full = k.filter((h) => h.lostCustomers > (h.visits + h.lostCustomers) * 0.03).length, out = k.filter((h) => h.stockoutRate > 0.03).length, red = k.filter((h) => h.profit < 0).length, N = Math.max(1, k.length);
        return [
          full ? [-Math.min(1.5, 0.25 + (full / N) * 3), `${n(full, "café")} ${full === 1 ? "has" : "have"} queues that are too long`] : [0.75, "no long queues anywhere"],
          out ? [-Math.min(1, 0.25 + (out / N) * 3), `${n(out, "café")} ran out of stock`] : [0.5, "every café had enough in stock"],
          ...(red ? [[-Math.min(1.25, (red / N) * 3), `${n(red, "café")} ${red === 1 ? "runs" : "run"} at a loss`] as Point] : [[0.5, "no café runs at a loss"] as Point]),
        ];
      };
      now = judge([...pts(0), ...(brought > 5_000 ? [[0.5, `won back ${usd(brought)} of lost sales`] as Point] : [])], "kept things running");
      before = judge(pts(1), "").mark;
      break;
    }
    case "cmo": {
      const rev = (i: number) => sum(both, (x) => x.history.at(-1 - i)?.revenueNet ?? 0), raw = rev(0) - rev(1);
      // What the time of year does by itself is not their work.
      const season = sum(both, (x) => { const c = CITIES[x.city], f = (w: number) => sum(SEGMENT_IDS, (g) => seasonFactor(c, w, g)) / SEGMENT_IDS.length; return x.history.at(-2)!.revenueNet * (f(week) / f(week - 1) - 1); });
      brought = Math.round(raw - season); broughtLabel = brought < 0 ? "fewer sales, season aside" : "more sales, season aside";
      const d = rev(1) > 0 ? brought / rev(1) : 0, brand = (g: GameState) => sum(g.cities, (c) => g.brand[c] ?? 0) / Math.max(1, g.cities.length), db = brand(s) - brand(prev);
      const spent = sum(both, (x) => x.marketingPerWeek);
      now = judge([
        d > 0.005 ? [Math.min(1.5, d * 40), `the same cafés sold ${pct(d)} more`] : d < -0.005 ? [Math.max(-1.5, d * 40), `the same cafés sold ${pct(d)} less`] : [0, `sales held steady on ${usd(spent)} of marketing`],
        ...(db > 0.002 ? [[0.75, "your name got better known"] as Point] : db < -0.002 ? [[-0.5, "your name is slipping"] as Point] : []),
        ...(deeds ? [[0.25, "changed menus or ran a campaign"] as Point] : []),
      ], "kept your name out there");
      const r1 = rev(1), r2 = sum(both, (x) => x.history.at(-3)?.revenueNet ?? x.history.at(-2)?.revenueNet ?? 0), d1 = r2 > 0 ? r1 / r2 - 1 : 0;
      before = toMark(3 + Math.max(-1.5, Math.min(1.5, Math.abs(d1) > 0.005 ? d1 * 40 : 0)));
      break;
    }
    case "chro": {
      const pts = (g: GameState): Point[] => {
        const open = Object.values(g.shops).filter((x) => x.status === "open"), gap = open.filter((x) => staffGap(x) > 8).length, none = open.filter((x) => !x.manager && x.founderHours <= 0).length, all = crew(open), mood = all.length ? sum(all, (b) => b.morale) / all.length : 0.7, N = Math.max(1, open.length);
        return [
          gap ? [-Math.min(1.5, 0.5 + (gap / N) * 3), `${n(gap, "café")} ${gap === 1 ? "is" : "are"} short of staff`] : [0.75, "every café has enough staff"],
          ...(none ? [[-0.5, `${n(none, "café")} ${none === 1 ? "has" : "have"} no manager`] as Point] : []),
          mood >= 0.72 ? [0.75, "the teams are in a good mood"] : mood < 0.55 ? [-1, "the mood in the teams is low"] : [0, "the mood is all right"],
        ];
      };
      const ids = new Set(Object.values(s.shops).flatMap((x) => x.staff.map((b) => b.id))), gone = crew(Object.values(prev.shops)).filter((b) => !ids.has(b.id)).length, size = Math.max(1, ids.size), quits = gone / size;
      now = judge([...pts(s), ...(gone ? [[quits > 0.03 ? -0.75 : -0.25, `${n(gone, "person", "people")} left`] as Point] : [])], "kept everyone at work");
      before = judge(pts(prev), "").mark;
      break;
    }
    case "gc": {
      const old = new Map((prev.legal?.suits ?? []).map((x) => [x.id, x])), over = (s.legal?.suits ?? []).filter((x) => ["settled", "won", "lost"].includes(x.status) && !["settled", "won", "lost"].includes(old.get(x.id)?.status ?? "open"));
      const live = (s.legal?.suits ?? []).filter((x) => x.status === "open" || x.status === "court").length + liveCases(s).filter((x) => x.status !== "new").length, saved = sum(over, (x) => x.claim - x.paid + x.insured), lost = over.filter((x) => x.status === "lost").length;
      const was = new Map(myCases(prev).map((x) => [x.id, x.status])), ended = myCases(s).filter((x) => ["won", "lost", "settled"].includes(x.status) && !["won", "lost", "settled"].includes(was.get(x.id) ?? "new"));
      const earned = sum(ended, (x) => x.got - x.paid), beaten = ended.filter((x) => x.status === "lost").length;
      brought = over.length || ended.length ? saved + earned : null; broughtLabel = over.length || !ended.length ? "kept off your bill" : "from people you sued";
      now = judge([
        ...(lost ? [[-1.25, `lost ${n(lost, "case")} in court`] as Point] : []),
        ...(beaten ? [[-0.5, `lost ${n(beaten, "case")} you started`] as Point] : []),
        ...(ended.length > beaten ? [[1.25, `got ${usd(sum(ended, (x) => x.got))} from people you sued`] as Point] : []),
        ...(over.length > lost ? [[saved > e.salaryWeek ? 1.5 : 0.5, `closed ${n(over.length - lost, "case")}, ${usd(saved)} under the claim`] as Point] : []),
        ...(Object.keys(s.insurance?.policies ?? {}).length ? [] : [[-0.5, "you are not insured"] as Point]),
      ], live ? `${cap(n(live, "case"))} still running` : "A quiet week, no cases");
      before = 3;
      break;
    }
    case "rep": {
      const mine = (r.meetings ?? []).filter((x) => x.rep), at = new Set(mine.map((x) => x.companyId)).size, good = mine.filter((x) => x.direction === "up").length, bad = mine.filter((x) => x.direction === "down").length;
      const gain = (e.record?.gain ?? 0) - (had ? prev.executives?.rep?.record?.gain ?? 0 : 0);
      brought = gain ? gain : null; broughtLabel = gain < 0 ? "off your shares after the votes" : "on your shares after the votes";
      now = judge([
        ...(at ? [[0.5, `voted for you at ${n(at, "meeting")}`] as Point] : []),
        ...(good > bad ? [[0.5, `${good === mine.length ? "every" : good} good call${good === 1 || good === mine.length ? "" : "s"}`] as Point] : bad > good ? [[-0.5, `${n(bad, "vote")} came at a bad moment`] as Point] : []),
        ...(gain > e.salaryWeek ? [[0.75, `your shares gained ${usd(gain)}`] as Point] : gain < -e.salaryWeek ? [[-0.75, `your shares lost ${usd(-gain)}`] as Point] : []),
      ], "No meetings this week");
      before = 3;
      break;
    }
  }
  return { id: e.id, name: e.name, role, title: EXEC_TITLE[role], cost: e.salaryWeek, brought, broughtLabel, mark: now.mark, before: had ? before : null, line: now.line, link: { kind: "office", dept: "csuite" } };
}

// ───────────────────────── Places ─────────────────────────

/** A name you can tell apart: many cafés have the same one, then the street helps, then the district, then the number. */
function labeller(s: GameState): (x: { name: string; address: string; districtId: string }) => string {
  const names = new Map<string, number>(), streets = new Map<string, number>(), up = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const x of Object.values(s.shops)) if (x.status !== "closed") { up(names, x.name); up(streets, street(x.address)); up(streets, `${street(x.address)}|${x.districtId}`); }
  return (x) => {
    const st = street(x.address), d = s.districts[x.districtId]?.name;
    return (names.get(x.name) ?? 0) <= 1 ? short(s, x.name) : (streets.get(`${st}|${x.districtId}`) ?? 0) > 1 ? x.address : (streets.get(st) ?? 0) > 1 && d ? `${st}, ${d}` : st;
  };
}

function placesOf(s: GameState, week: number): PlaceWeek[] {
  const out: PlaceWeek[] = [], label = labeller(s);
  /** Result, the week before, and whether it is a record. */
  const line = <T extends { week: number }>(h: readonly T[], f: (x: T) => Cents) => {
    const k = h.at(-1);
    if (k?.week !== week) return null;
    const b = h.at(-2), v = f(k);
    let top = -Infinity;
    for (let i = 0; i < h.length - 1; i++) top = Math.max(top, f(h[i]!));
    return { k, v, before: b?.week === week - 1 ? f(b) : null, record: h.length > 8 && v > 0 && v > top };
  };
  const district = (id: string, city: CityId) => s.districts[id]?.name ?? CITIES[city].name;
  for (const x of Object.values(s.shops)) {
    const l = line(x.history, (h) => h.profit);
    if (!l || x.status === "closed") continue;
    const k = l.k, lost = Math.round(k.lostCustomers / 7), guests = Math.round(k.visits / 7);
    const why = x.openedWeek !== null && week - x.openedWeek < 6 ? "Just open, people still have to find it"
      : k.stockoutRate > 0.03 ? "Ran out of stock" : k.lostCustomers > (k.visits + k.lostCustomers) * 0.03 ? `Busy: ${lost} guests a day gave up waiting`
      : k.profit < 0 ? (k.utilization < 0.5 ? `Too quiet: ${guests} guests a day` : "Costs are too high for its sales")
      : k.utilization > 0.8 ? `Nearly full all day, ${guests} guests` : `${guests} guests a day, ${k.stars.toFixed(1)} stars`;
    out.push({ kind: "cafe", id: x.id, name: label(x), where: district(x.districtId, x.city), city: x.city, revenue: k.revenueNet, profit: l.v, before: l.before, record: l.record, why, link: { kind: "shop", shopId: x.id },
      facts: [{ label: "sales", value: usd(k.revenueNet) }, { label: "guests a day", value: String(guests) }, { label: "stars", value: k.stars.toFixed(1) }, { label: "lost a day", value: String(lost) }] });
  }
  for (const x of Object.values(s.restaurants ?? {})) {
    const l = line(x.history, (h) => h.profit);
    if (!l || x.status !== "open") continue;
    const k = l.k;
    out.push({ kind: "restaurant", id: x.id, name: x.name, where: district(x.districtId, x.city), city: x.city, revenue: k.revenueNet, profit: l.v, before: l.before, record: l.record, link: { kind: "restaurant", restaurantId: x.id },
      why: k.lostCovers > k.covers * 0.08 ? `${Math.round(k.lostCovers)} guests found no table` : k.occupancy < 0.45 ? `Only ${Math.round(k.occupancy * 100)}% of the tables taken` : `${Math.round(k.occupancy * 100)}% of the tables taken, ${k.stars.toFixed(1)} stars`,
      facts: [{ label: "sales", value: usd(k.revenueNet) }, { label: "guests", value: String(k.covers) }, { label: "stars", value: k.stars.toFixed(1) }, { label: "tables taken", value: `${Math.round(k.occupancy * 100)}%` }] });
  }
  for (const x of Object.values(s.hotels ?? {})) {
    const l = line(x.history, (h) => h.profit);
    if (!l || x.status !== "open") continue;
    const k = l.k;
    out.push({ kind: "hotel", id: x.id, name: x.name, where: district(x.districtId, x.city), city: x.city, revenue: k.revenueNet, profit: l.v, before: l.before, record: l.record, link: { kind: "hotel", hotelId: x.id },
      why: `${Math.round(k.occupancy * 100)}% of the rooms taken at ${usd(k.adr)} a night`,
      facts: [{ label: "sales", value: usd(k.revenueNet) }, { label: "rooms taken", value: `${Math.round(k.occupancy * 100)}%` }, { label: "a night", value: usd(k.adr) }, { label: "stars", value: k.stars.toFixed(1) }] });
  }
  for (const x of myClubs(s)) {
    const l = line(x.history, (h) => h.profit), m = (x.season ?? x.past)?.last.at(-1);
    if (!l) continue;
    const k = l.k, now = m?.week === week ? m : undefined;
    out.push({ kind: "club", id: x.id, name: x.name, where: CITIES[x.city].name, city: x.city, revenue: k.sales, profit: l.v, before: l.before, record: false, link: { kind: "club", clubId: x.id },
      why: now ? `${now.us > now.them ? "Won" : now.us < now.them ? "Lost" : "Drew"} ${now.us}–${now.them} against ${now.vs}${now.comp === "playoffs" ? " in the play-offs" : now.comp ? " in the cup" : ""}` : "No matches now, so no tickets",
      facts: [{ label: "sales", value: usd(k.sales) }, { label: "place", value: String((x.season ? seat(x, x.season) : x).place) }, { label: "fans", value: `${Math.round(k.fans * 100)}%` }, { label: "stars", value: String(starsOf(x).length) }] });
  }
  for (const x of myChains(s)) {
    const l = line(x.history, (h) => h.profit);
    if (!l) continue;
    const k = l.k;
    out.push({ kind: "chain", id: x.id, name: x.name, where: CITIES[x.city].name, city: x.city, revenue: k.sales, profit: l.v, before: l.before, record: l.record, link: { kind: "chain", chainId: x.id },
      why: x.look < 0.45 ? "The stores look old" : x.liked < 0.42 ? "People go to other stores" : x.liked > 0.75 ? "People love these stores" : `${allStores(x)} stores, ${Math.round((k.profit / Math.max(1, k.sales)) * 100)}% of sales is profit`,
      facts: [{ label: "sales", value: usd(k.sales) }, { label: "stores", value: String(allStores(x)) }, { label: "of sales kept", value: `${((k.profit / Math.max(1, k.sales)) * 100).toFixed(1)}%` }, { label: "own brand", value: `${Math.round(x.ownBrand * 100)}%` }] });
  }
  for (const x of Object.values(s.buildings ?? {})) {
    const l = line(x.history, (h) => h.noi);
    if (!l || (x.status !== "let" && x.status !== "premises")) continue;
    const k = l.k;
    out.push({ kind: "building", id: x.id, name: x.name, where: district(x.districtId, x.city), city: x.city, revenue: k.rent, profit: l.v, before: l.before, record: false, link: { kind: "building", buildingId: x.id },
      why: x.status === "premises" ? "Home of your own business" : k.occupancy < 0.7 ? `Only ${Math.round(k.occupancy * 100)}% let` : `${Math.round(k.occupancy * 100)}% let`,
      facts: [{ label: "rent", value: usd(k.rent) }, { label: "let", value: `${Math.round(k.occupancy * 100)}%` }] });
  }
  for (const [id, x] of Object.entries(s.monuments?.owned ?? {}) as [LandmarkId, { history: { week: number; visitors: number; revenue: Cents; result: Cents }[] }][]) {
    const l = line(x.history, (h) => h.result), m = MONUMENTS[id];
    if (!l) continue;
    const visitors = Math.round(l.k.visitors / 7);
    out.push({ kind: "monument", id, name: m.name, where: CITIES[m.city].name, city: m.city, revenue: l.k.revenue, profit: l.v, before: l.before, record: l.record, link: { kind: "monument", id }, why: `${visitors.toLocaleString("en-US")} visitors a day`,
      facts: [{ label: "tickets", value: usd(l.k.revenue) }, { label: "visitors a day", value: visitors.toLocaleString("en-US") }] });
  }
  return out;
}
