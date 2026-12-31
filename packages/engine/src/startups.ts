import { NEUTRAL_RATE } from "./economy";
import { oilLately } from "./energydata";
import { worldGap } from "./links";
import { hqCity } from "./office";
import { nameFor, nameFrom } from "./data/names";
import { noteMoney } from "./moneyNotes";
import { cents, type Cents } from "./money";
import { noteSale, repListing, repSells, repVotes } from "./rep";
import { fundBust, fundExit, fundJoinRound, fundSharesIn, fundTakesPackage } from "./funds";
import { Rng } from "./rng";
import { post } from "./ledger";
import { payTaxNow, taxOnGain } from "./finance";
import { floatStartup } from "./marketNews";
import type { BoardDecision, BoardFact, BoardOption, CompanyBoard, Director, Leaning, Tag } from "./boards";
import type { GameState, NewsItem, Story } from "./types";
import { bigExit, ringBell } from "./shows";
import { partOpen } from "./unlockdata";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Types ─────────────────────────

export type StartupSector = "food" | "fintech" | "health" | "climate" | "ai" | "logistics" | "consumer" | "proptech";
export type MeterId = "team" | "product" | "market" | "traction" | "runway";
export type Meters = Record<MeterId, number>;

export interface Round {
  stage: number;
  preMoney: Cents;
  raise: Cents;
  /** Shares outstanding before the round. */
  sharesBefore: number;
  closesWeek: number;
  /** What you bought in this round (cents) and which packages. */
  youPaid: Cents;
  /** What your fund put in: it takes its part as soon as the round opens, before you can buy. */
  fundPaid?: Cents;
  /** The package it took: that one is no longer for sale. */
  fundPackage?: number;
  packages: number[];
  /** The part of the company each of those packages really was: the last one can be smaller, when the round is almost full. */
  parts?: number[];
  proRata: number;
  /** Your shares when the round opened (what "keep my share" protects). */
  youBefore?: number;
  /** The two packages this round offers (from 5, 10 and 15%). */
  offered?: number[];
}

export interface Startup {
  id: string;
  name: string;
  sector: StartupSector;
  pitch: string;
  founder: string;
  risk: "steady" | "moonshot";
  foundedWeek: number;
  status: "active" | "sold" | "listed" | "bust";
  /** Rounds closed (0 = raising seed). */
  stage: number;
  team: number; product: number; market: number; traction: number;
  /** Hidden: how good it really is (0..100); the meters drift toward it. */
  potential: number;
  /** Meters at the last quarterly check. */
  lastQuarter: Meters;
  cash: Cents;
  /** Gross costs per week. */
  burn: Cents;
  priceMult: number;
  /** After a round it is worth what investors just paid, and grows into its next stage: how much of the way is done (0..1), and where it began. */
  rise?: { from: number; done: number };
  /** From before v0.53, when later stages were worth far more: it keeps what it was worth and what it sells. */
  was?: { value: number; sales: number };
  /** Raised to make buyers come looking (asked the bankers). */
  shopping: number;
  /** After a failed round, investors won't look again before this week. */
  retryWeek?: number;
  shareholders: Record<string, number>;
  sharesOutstanding: number;
  lastRoundPost: Cents;
  raised: Cents;
  roundsClosed: { stage: number; post: Cents; raise: Cents; week: number }[];
  round: Round | null;
  directors: Director[];
  board: CompanyBoard;
  /** What you paid in total, and whether you got in on the first round. */
  yourCost: Cents;
  early: boolean;
  history: { week: number; value: Cents }[];
  /** Its day on the exchange and the price of the whole company; `sell` is the share of your part you want to sell. */
  listing?: { week: number; value: Cents; sell?: number };
  /** `kept`: the part of the company you kept, now shares on the exchange. */
  exit?: { week: number; kind: "sold" | "listed" | "bust"; value: Cents; yours: Cents; kept?: number; listedId?: string };
}

export interface Hub {
  nextDemoWeek: number;
  heat: Record<StartupSector, number>;
  invested: Cents;
  returned: Cents;
  /** Startup boards decide without you, also at startups you buy later. */
  autoVote?: boolean;
  /** What you do each time a startup goes to the exchange: the share of your part you sell. Not set: you are asked. */
  onListing?: number;
  /** What the board representative bought for you, newest first. */
  repBuys?: import("./rep").RepBuy[];
  /** What the representative sold for you, newest first. */ repSales?: import("./rep").RepSale[];
}

export const STAGES = ["Seed", "Series A", "Series B", "Series C", "Series D", "Growth"];
export const SECTORS: Record<StartupSector, { label: string; icon: string; mult: number }> = {
  food: { label: "Food tech", icon: "🥗", mult: 0.8 },
  fintech: { label: "Fintech", icon: "💳", mult: 1.1 },
  health: { label: "Health", icon: "🩺", mult: 1.0 },
  climate: { label: "Climate", icon: "🌱", mult: 0.95 },
  ai: { label: "AI", icon: "🤖", mult: 1.35 },
  logistics: { label: "Logistics", icon: "📦", mult: 0.85 },
  consumer: { label: "Consumer", icon: "🛍️", mult: 0.9 },
  proptech: { label: "Proptech", icon: "🏠", mult: 0.9 },
};
const SECTOR_IDS = Object.keys(SECTORS) as StartupSector[];
export const METERS: { id: MeterId; label: string }[] = [
  { id: "team", label: "Team" }, { id: "product", label: "Product" }, { id: "market", label: "Market" }, { id: "traction", label: "Traction" }, { id: "runway", label: "Runway" },
];

/** Value of the startup at a score of 60, per stage (dollars). */
const STAGE_BASE = [2_200_000, 3_800_000, 6_000_000, 8_800_000, 12_000_000, 15_500_000];
const BASE_BURN = STAGE_BASE.map((x, i) => x * [0.0056, 0.0078, 0.008, 0.008, 0.0078, 0.0075][i]!);
const BASE_REV = STAGE_BASE.map((x, i) => x * [0.0003, 0.0008, 0.00125, 0.00175, 0.0022, 0.0024][i]!);
export const DEMO_EVERY = 4;
/** Weeks a startup needs to grow into its next stage. */
const RISE_WEEKS = 104;
export const ROUND_WEEKS = 4;
export const PACKAGES = [0.05, 0.1, 0.15];
/** Package sizes on offer in every round. */
export function packageOptions(st: Startup): number[] {
  return st.round?.offered ?? [0.05, 0.1];
}
const PAIRS = [[0.05, 0.1], [0.05, 0.15], [0.1, 0.15]];
/** Startups of an older game keep the value they had. */
export function keepOldValue(st: Startup): void {
  const i = Math.min(st.stage, 5), value = [1.6e6, 3.6e6, 8e6, 17e6, 36e6, 75e6][i]! / STAGE_BASE[i]!, sales = [500, 3_000, 10_000, 30_000, 80_000, 180_000][i]! / BASE_REV[i]!;
  st.was ??= { value, sales };
}
const LOGO_COLORS = ["#e9a23b", "#d16ba5", "#8e6cd1", "#22b8cf", "#4cc38a", "#f06d4f", "#c99a3c", "#5b8def", "#b5c94a", "#e05d8c"];
export function logoOf(st: Pick<Startup, "id" | "sector">): { icon: string; color: string } {
  let h = 0;
  for (const ch of st.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { icon: SECTORS[st.sector].icon, color: LOGO_COLORS[h % LOGO_COLORS.length]! };
}
const pctTxt = (x: number) => `${Math.round(x * 1000) / 10}%`;
function storyOf(s: GameState, st: Startup, x: Omit<Story, "company" | "logo" | "tag" | "section" | "startupId"> & { section?: Story["section"] }): Story {
  return { company: st.name, logo: logoOf(st), tag: SECTORS[st.sector].label, badge: (st.shareholders[s.holdingId] ?? 0) > 0 ? "hold" : undefined, section: "startups", startupId: st.id, kind: "other", ...x };
}
export const SEAT_FROM = 0.1;

// ───────────────────────── Readings ─────────────────────────

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
export const stakeIn = (st: Startup, holder: string) => (st.shareholders[holder] ?? 0) / st.sharesOutstanding;
export const revenueWeek = (st: Startup): Cents => cents(BASE_REV[Math.min(st.stage, 5)]! * Math.pow(st.traction / 50, 2) * st.priceMult * (st.was?.sales ?? 1));
export const netBurn = (st: Startup): Cents => st.burn - revenueWeek(st);
export function runwayWeeks(st: Startup): number {
  const nb = netBurn(st);
  return nb <= 0 ? 104 : Math.max(0, Math.min(104, Math.floor(st.cash / nb)));
}
export function meters(st: Startup): Meters {
  return { team: Math.round(st.team), product: Math.round(st.product), market: Math.round(st.market), traction: Math.round(st.traction), runway: Math.round(clamp((runwayWeeks(st) / 52) * 100)) };
}
export function score(st: Startup): number {
  const m = meters(st);
  return 0.22 * m.team + 0.22 * m.product + 0.2 * m.market + 0.24 * m.traction + 0.12 * m.runway;
}
/** What the startup is worth now: the stage, the meters and the sector. */
export function startupValue(st: Startup): Cents {
  const base = STAGE_BASE[Math.min(st.stage, 5)]! * SECTORS[st.sector].mult * (st.was?.value ?? 1);
  const byMeters = base * Math.pow(Math.max(5, score(st)) / 60, 3);
  const byRevenue = (revenueWeek(st) / 100) * 52 * 3, r = st.rise;
  return cents(Math.max(byMeters, byRevenue) * (r ? r.from + (1 - r.from) * r.done : 1));
}
export const grade = (v: number) => (v >= 75 ? "strong" : v >= 50 ? "fair" : v >= 30 ? "weak" : "poor");
export const meterReading = (st: Startup, id: MeterId) => {
  if (id === "runway") { const w = runwayWeeks(st); return `Cash: ${w >= 104 ? "2+ years" : `${w} weeks`} (${w >= 39 ? "good" : w >= 20 ? "fair" : "low"}).`; }
  const v = meters(st)[id];
  return `${METERS.find((m) => m.id === id)!.label}: ${v} of 100 (${grade(v)}).`;
};

/** Your seats on its board of 5: your fund's shares count along with yours. Where only the fund is in, it leaves the voting to management. */
export function startupSeats(s: GameState, st: Startup): number {
  if (!st.shareholders[s.holdingId]) return 0;
  const k = ((st.shareholders[s.holdingId] ?? 0) + fundSharesIn(s, st.shareholders)) / st.sharesOutstanding;
  return k < SEAT_FROM - 0.0005 ? 0 : Math.max(1, Math.min(5, Math.round(k * 5)));
}

export function exitBonus(s: GameState, st: Startup): number {
  const k = stakeIn(st, s.holdingId);
  return (st.early ? 0.05 : 0) + (k >= 0.1995 ? 0.05 : k >= 0.0995 ? 0.025 : 0);
}

// ───────────────────────── Creation ─────────────────────────

const PRE = ["Nova", "Brew", "Kind", "Loop", "Fern", "Quill", "Atlas", "Pixel", "Tidal", "Orbit", "Mosaic", "Sprout", "Lumen", "Harbor", "Cinder", "Vela", "Juno", "Ember", "Slate", "Marlo"];
const POST: Record<StartupSector, string[]> = {
  food: ["Kitchen", "Harvest", "Plate", "Larder"], fintech: ["Pay", "Ledger", "Vault", "Coin"], health: ["Care", "Pulse", "Clinic", "Vita"],
  climate: ["Grid", "Carbon", "Solar", "Tide"], ai: ["Mind", "Labs", "Logic", "Neural"], logistics: ["Freight", "Route", "Dock", "Fleet"],
  consumer: ["Goods", "Club", "Wear", "Box"], proptech: ["Keys", "Nest", "Spaces", "Estate"],
};
const PITCHES: Record<StartupSector, string[]> = {
  food: ["Meal kits from surplus produce.", "Ghost kitchens run by software.", "Plant-based cheese that melts.", "Lunch from yesterday's bread.", "A fridge that orders for you.", "Honey from city roofs."],
  fintech: ["Payroll for café chains.", "Instant invoices for freelancers.", "A bank account for teenagers.", "Loans for people who fix things.", "A piggy bank that talks back.", "Splitting the bill, without a fight."],
  health: ["Physio at home by video.", "Blood tests without the waiting room.", "Sleep coaching on your phone.", "Glasses that follow your eyes.", "A nurse who answers at night.", "Shoes that notice a fall."],
  climate: ["Batteries for small shops.", "Heat pumps on a subscription.", "Carbon tracking for supply chains.", "Wind power for one house.", "Bricks made of old bricks.", "Paint that cools a roof."],
  ai: ["An assistant that does the bookkeeping.", "Shelf cameras that count stock.", "Translation for hotel staff.", "A machine that reads small print.", "Homework help that says no.", "A voice for old radios."],
  logistics: ["Same-day delivery by cargo bike.", "Spare truck space sold by the hour.", "Lockers for every apartment block.", "Boxes that fold themselves.", "Ferries without a captain.", "A map of every loading dock."],
  consumer: ["Refill shops for household goods.", "Running shoes made to measure.", "Rental for kids' clothes.", "One soap for everything.", "Toys that travel by post.", "Umbrellas you give back."],
  proptech: ["Rent paid in instalments.", "Short leases for empty shops.", "Smart locks for landlords.", "Houses out of a printer.", "Neighbours who share a drill.", "Lifts that know where you live."],
};
const DIRECTOR_POOL: [leaning: Leaning, note: string][] = [
  ["growth", "Partner at a venture fund."], ["growth", "Serial founder."], ["growth", "Sold a games studio."], ["growth", "Backed forty startups, and lost thirty."],
  ["cash", "Former finance chief."], ["cash", "Ran a listed company."], ["cash", "Once saw a company die with a full order book."], ["cash", "Turned a shipyard around."],
  ["people", "Built three teams from scratch."], ["people", "Ran a school for forty years."], ["people", "Hired the first thousand people of a bank."],
  ["numbers", "Angel investor."], ["numbers", "Professor of statistics."], ["numbers", "Reads every page twice."], ["numbers", "Former auditor."],
  ["payout", "Family office."], ["payout", "For a pension fund."], ["payout", "Inherited a paper mill, and sold it well."],
];

export function newHub(week: number): Hub {
  return { nextDemoWeek: week + 1, heat: Object.fromEntries(SECTOR_IDS.map((k) => [k, 0.5])) as Record<StartupSector, number>, invested: 0, returned: 0 };
}

function makeStartup(s: GameState, rng: Rng): Startup {
  const sector = rng.pick(SECTOR_IDS);
  const risk: Startup["risk"] = rng.chance(0.35) ? "moonshot" : "steady";
  const id = `su${s.nextId++}`;
  const founder = nameFrom(rng.next(), hqCity(s), Object.values(s.startups ?? {}).map((x) => x.founder), { away: 0.7 });
  const m = (lo: number, hi: number) => Math.round(rng.range(lo, hi));
  const st: Startup = {
    id, name: `${rng.pick(PRE)}${rng.pick(POST[sector])}`, sector, pitch: rng.pick(PITCHES[sector]), founder, risk, foundedWeek: s.week, status: "active", stage: 0,
    potential: clamp(risk === "moonshot" ? rng.normal(50, 22) : rng.normal(54, 12), 5, 98),
    team: m(35, 80), product: m(25, 70), market: clamp(m(30, 75) + (s.hub.heat[sector] - 0.5) * 30), traction: m(10, 45),
    lastQuarter: { team: 0, product: 0, market: 0, traction: 0, runway: 0 },
    cash: cents(rng.range(40_000, 120_000)), burn: cents(BASE_BURN[0]! * rng.range(0.8, 1.2)), priceMult: 1, shopping: 0,
    shareholders: { founder: 8_000_000, angels: 2_000_000 }, sharesOutstanding: 10_000_000,
    lastRoundPost: 0, raised: 0, roundsClosed: [], round: null,
    directors: [], board: { companyId: id, nextMeetingWeek: s.week + 13, meeting: null, requested: null, autoVote: !!s.hub?.autoVote, votes: 0, passed: 0, log: [] },
    yourCost: 0, early: false, history: [],
  };
  st.directors = [
    { id: `${id}:f`, name: founder, leaning: "loyal", note: "Founder and CEO." },
  ];
  for (let i = 0, at = 0; i < 4; i++) {
    // Four different people with four different stories.
    for (at = rng.int(0, DIRECTOR_POOL.length - 1); st.directors.some((d) => d.note === DIRECTOR_POOL[at]![1]); at = (at + 1) % DIRECTOR_POOL.length);
    const [leaning, note] = DIRECTOR_POOL[at]!;
    st.directors.push({ id: `${id}:d${i}`, name: nameFor(`${s.seed}:${id}:${i}`, hqCity(s), [], { away: 0.8, apart: st.directors.map((d) => d.name) }), leaning, note });
  }
  // The founder backs management, not you.
  st.directors[0]!.leaning = "numbers";
  st.lastQuarter = meters(st);
  st.lastQuarter = meters(st);
  openRound(s, st);
  return st;
}

/** Start raising: 18–28% of the company at its value now. */
export function openRound(s: GameState, st: Startup): void {
  const rng = Rng.fromSeed(s.seed, `round:${st.id}:${s.week}`);
  const preMoney = startupValue(st);
  const share = rng.range(0.18, 0.28);
  const raise = cents(Math.round(((preMoney / 100) * share) / (1 - share) / 1000) * 1000);
  st.round = { stage: st.stage, preMoney, raise, sharesBefore: st.sharesOutstanding, closesWeek: s.week + ROUND_WEEKS, youPaid: 0, packages: [], proRata: 0, youBefore: st.shareholders[s.holdingId] ?? 0, offered: rng.pick(PAIRS).slice() };
}

/** Meter score investors want to see to fill a round: tougher every stage. */
export const roundBar = (stage: number) => 48 + stage * 5;
export const postMoney = (r: Round) => r.preMoney + r.raise;
/** Price of a package of `pct` of the company after the round. */
export const packagePrice = (r: Round, pct: number): Cents => Math.round(postMoney(r) * pct);
/** What is still for sale in this round. */
export const roundLeft = (r: Round): Cents => Math.max(0, r.raise - r.youPaid - (r.fundPaid ?? 0));
/** What you pay for a package now: when less than that is left, you buy the rest of the round. */
export const packageNow = (r: Round, pct: number): Cents => Math.min(packagePrice(r, pct), roundLeft(r));
/** The packages of the open round that you have not taken yet; none when the round is full. */
export const packagesLeft = (st: Startup): number[] =>
  st.status === "active" && st.round && roundLeft(st.round) > 0 ? packageOptions(st).filter((p) => !st.round!.packages.includes(p) && st.round!.fundPackage !== p) : [];
/** The startups the hub calls you for: shares still for sale, whether you have the money now or not. */
export const startupsForSale = (s: GameState): Startup[] => Object.values(s.startups ?? {}).filter((st) => packagesLeft(st).length > 0);
/** Cost to keep your current stake through this round (×2 if you lead). */
export function proRataPrice(s: GameState, st: Startup, mult = 1): Cents {
  const r = st.round;
  if (!r) return 0;
  const before = (r.youBefore ?? 0) / r.sharesBefore;
  return Math.round(before * r.raise * mult);
}
export const canLead = (s: GameState, st: Startup) => stakeIn(st, s.holdingId) >= SEAT_FROM - 0.0005;

// ───────────────────────── Investing ─────────────────────────

export type InvestKind = { kind: "package"; pct: number } | { kind: "proRata"; mult: 1 | 2 };

export function investInStartup(s: GameState, startupId: string, how: InvestKind, say: Say): string | null {
  const st = s.startups?.[startupId];
  if (!st || st.status !== "active") return "That startup isn't raising.";
  const r = st.round;
  if (!r) return "No round is open.";
  // Your company pays, and gets the money back at an exit.
  const holding = s.entities[s.mainCompanyId]!;
  let price: Cents;
  if (how.kind === "package") {
    if (!packageOptions(st).includes(how.pct)) return `Pick a ${packageOptions(st).map(pctTxt).join(", ")} package.`;
    if (r.packages.includes(how.pct)) return "You already took that package.";
    if (r.fundPackage === how.pct) return "Your fund took that package.";
    price = packageNow(r, how.pct);
  } else {
    if (r.proRata) return "You already kept your share in this round.";
    if (how.mult === 2 && !canLead(s, st)) return "Only a lead investor (10%+) can take double.";
    price = proRataPrice(s, st, how.mult);
    if (price <= 0) return "You have no stake to keep yet.";
    price = Math.min(price, roundLeft(r));
  }
  if (price <= 0) return "This round is full: you bought all of it.";
  if (holding.ledger.cash < price) return `Your company needs ${fmt(price)} in cash; it has ${fmt(holding.ledger.cash)}.`;
  // New shares at the round price.
  const pricePerShare = r.preMoney / r.sharesBefore;
  const shares = Math.round(price / pricePerShare);
  st.shareholders[s.holdingId] = (st.shareholders[s.holdingId] ?? 0) + shares;
  st.sharesOutstanding += shares;
  st.cash += price;
  r.youPaid += price;
  if (how.kind === "package") { r.parts = [...(r.parts ?? r.packages), price / postMoney(r)]; r.packages.push(how.pct); } else r.proRata = how.mult;
  if (r.stage === 0) st.early = true;
  st.yourCost += price;
  s.hub.invested += price;
  post(holding, [["investments", price], ["cash", -price]]);
  say(`🚀 You invested ${fmt(price)} in ${st.name} (${STAGES[r.stage]}). You now own ${(stakeIn(st, s.holdingId) * 100).toFixed(1)}%.`, "good",
    storyOf(s, st, { headline: `You buy into ${st.name}`, body: `${fmt(price)} in its ${STAGES[r.stage]}. You now own ${(stakeIn(st, s.holdingId) * 100).toFixed(1)}%.`, badge: "you", importance: 40, chip: { label: "Invest", amount: price } }));
  return null;
}

function closeRound(s: GameState, st: Startup, say: Say): void {
  const r = st.round!;
  st.round = null;
  const sc = score(st);
  const need = roundBar(r.stage);
  const fill = sc >= need ? 1 : sc >= need - 10 ? (sc - need + 10) / 10 : 0;
  const pricePerShare = r.preMoney / r.sharesBefore;
  const open = Math.max(0, Math.round(roundLeft(r) * fill));
  const fundIn = fill >= 0.5 && !r.fundPaid ? fundJoinRound(s, st, open, pricePerShare, say) : 0;
  const rest = open - fundIn;
  const others = `round${r.stage}`;
  if (rest > 0) {
    const sh = Math.round(rest / pricePerShare);
    st.shareholders[others] = (st.shareholders[others] ?? 0) + sh;
    st.sharesOutstanding += sh;
    st.cash += rest;
  }
  const raised = r.youPaid + (r.fundPaid ?? 0) + rest + fundIn;
  const mine = st.shareholders[s.holdingId] ?? 0;
  // Money in the bank does not make it better by itself: it is worth what investors paid, and still has to build it.
  const settle = (paid: Cents) => { delete st.rise; const full = startupValue(st); if (full > paid) st.rise = { from: paid / full, done: 0 }; };
  if (fill < 0.5) {
    if (raised) settle(r.preMoney + raised);
    st.raised += raised;
    st.retryWeek = s.week + 13;
    if (mine) say(`📉 ${st.name} failed to raise its ${STAGES[r.stage]}: investors want a meter score of ${roundBar(r.stage)}, it has ${Math.round(sc)}.${raised ? ` Only ${fmt(raised)} came in.` : ""}`, "bad",
      storyOf(s, st, { headline: `${st.name} fails to raise its ${STAGES[r.stage]}`, body: `Investors wanted a score of ${roundBar(r.stage)}; it has ${Math.round(sc)}.${raised ? ` Only ${fmt(raised)} came in.` : ""} Next try in a quarter.`, importance: 72 }));
    return;
  }
  st.stage = r.stage + 1;
  st.raised += raised;
  st.lastRoundPost = r.preMoney + raised;
  st.roundsClosed.push({ stage: r.stage, post: st.lastRoundPost, raise: raised, week: s.week });
  // A bigger company costs more to run.
  st.burn = Math.round(st.burn * (BASE_BURN[Math.min(st.stage, 5)]! / BASE_BURN[Math.min(st.stage - 1, 5)]!) * 0.7);
  settle(st.lastRoundPost);
  if (mine) say(`🚀 ${st.name} closed its ${STAGES[r.stage]}: ${fmt(raised)} at ${fmt(st.lastRoundPost)}${fill < 1 ? " (not fully filled)" : ""}. Your stake: ${(stakeIn(st, s.holdingId) * 100).toFixed(1)}%.`, fill < 1 ? "neutral" : "good",
    storyOf(s, st, { headline: `${st.name} closes its ${STAGES[r.stage]}`, body: `Investors put ${fmt(raised)} into ${st.name}. Value: ${fmt(st.lastRoundPost)}. You hold ${(stakeIn(st, s.holdingId) * 100).toFixed(2)}%.`, importance: 52 }));
}

// ───────────────────────── Exits ─────────────────────────

/** Weeks between "it goes to the exchange" and the first day: time to choose. */
export const LISTING_WEEKS = 2;
/** What you can do with your part when a startup goes to the exchange: the share of it you sell. */
export const LISTING_SELLS = [1, 0.5, 0] as const;
/** The share of your part that is sold on the day: what you said for this one, else what you always do, else all of it. */
export const listingSells = (s: GameState, st: Startup): number => st.listing?.sell ?? s.hub?.onListing ?? (repSells(s) ? repListing(s, st) : 1);
/** A startup of yours goes to the exchange, and you have not said what you do. */
export const listingWaits = (s: GameState, st: Startup): boolean => st.status === "active" && !!st.listing && held(s, st) && st.listing.sell === undefined && s.hub?.onListing === undefined && !repSells(s);
/** What each choice brings: money after tax, and what you keep. */
export function listingChoices(s: GameState, st: Startup): { sell: number; cash: Cents; part: number; worth: Cents; bonus: number }[] {
  const k = stakeIn(st, s.holdingId), value = st.listing?.value ?? 0, bonus = exitBonus(s, st);
  return LISTING_SELLS.map((sell) => {
    const gross = Math.round(value * k * sell * (1 + bonus)), part = k * (1 - sell);
    return { sell, cash: gross - taxOnGain(s.entities[s.mainCompanyId]!, gross - Math.round(st.yourCost * sell)), part, worth: Math.round(value * part), bonus: sell ? bonus : 0 };
  });
}
export function setListing(s: GameState, startupId: string, sell: number, always?: boolean): string | null {
  const st = s.startups?.[startupId];
  if (!st?.listing || st.status !== "active") return "It does not go to the exchange now.";
  if (!held(s, st)) return "You have no part of it.";
  if (!(LISTING_SELLS as readonly number[]).includes(sell)) return "Sell all, half or nothing.";
  st.listing.sell = sell;
  if (always) s.hub.onListing = sell;
  else if (always === false) delete s.hub.onListing;
  return null;
}
/** The price is set and the date is known. No new rounds, buyers or meetings until then. */
function announceListing(s: GameState, st: Startup, value: Cents, say: Say): void {
  st.listing = { week: s.week + LISTING_WEEKS, value };
  st.round = null;
  st.board.meeting = null;
  st.board.nextMeetingWeek = Math.max(st.board.nextMeetingWeek, st.listing.week + 1);
  const k = stakeIn(st, s.holdingId), rule = s.hub.onListing, rep = rule === undefined && repSells(s) ? s.executives.rep!.name : null, x = listingSells(s, st), part = `Your ${(k * 100).toFixed(1)}% is worth ${fmt(Math.round(value * k))}`;
  const next = rep ? `${rep} ${x === 1 ? "sells all of it" : x ? "sells half of it" : "keeps all of it"}, unless you choose something else in the hub.` : rule === undefined ? "Sell it or keep some: choose in the hub." : rule === 1 ? "You sell all of it, as always." : rule ? "You sell half of it, as always." : "You keep all of it, as always.";
  say(`🔔 ${st.name} goes to the exchange in ${LISTING_WEEKS} weeks at ${fmt(value)}. ${part}. ${next}`, "good",
    storyOf(s, st, { kind: "sale", headline: `${st.name} goes to the exchange`, body: `The price is set at ${fmt(value)}. ${part}. ${next}`, chip: { label: "Listing", amount: value }, importance: 90 }));
}

export const exitText = (name: string, kind: string, sold = 1): string => `${name} ${kind === "sold" ? "was bought" : "went to the exchange"}: ${sold === 1 ? "your shares were sold" : "you sold half your shares"}`;
export function exitStartup(s: GameState, st: Startup, kind: "sold" | "listed", value: Cents, say: Say): void {
  const holding = s.entities[s.mainCompanyId]!;
  const k = stakeIn(st, s.holdingId);
  const bonus = exitBonus(s, st);
  const sell = kind === "listed" && s.exchange && k > 0 ? listingSells(s, st) : 1;
  const chosen = st.listing?.sell !== undefined, yours = Math.round(value * k * sell * (1 + bonus)), cost = Math.round(st.yourCost * sell), keptCost = st.yourCost - cost;
  // Did the representative decide? You did, when you chose yourself, always do the same, or sit in the board.
  const byRep = repSells(s) && k * sell > 0 && (kind === "listed" ? st.listing?.sell === undefined && s.hub.onListing === undefined : !st.board.self);
  fundExit(s, st, value, say);
  st.status = kind;
  st.round = null;
  st.board.meeting = null;
  delete st.listing;
  st.exit = { week: s.week, kind, value, yours };
  st.yourCost = cost;
  const kept = sell < 1 ? { part: k * (1 - sell), text: ` You keep ${(k * (1 - sell) * 100).toFixed(1)}%, worth ${fmt(Math.round(value * k * (1 - sell)))}.` } : null;
  if (yours > 0 || cost > 0) {
    post(holding, [["cash", yours], ["investments", -cost], ["other_income", cost - yours]]);
    const tax = payTaxNow(holding);
    s.hub.returned += yours;
    noteMoney(s, exitText(st.name, kind, sell), yours - tax);
    if (byRep) noteSale(s, { week: s.week, kind: kind === "sold" ? "buyer" : "listing", id: st.id, name: st.name, part: k * sell, got: yours - tax, cost, why: kind === "sold" ? `A buyer paid ${fmt(value)} for all of it` : sell < 1 ? "Went to the exchange: half is still yours" : "Went to the exchange: best price on the first day" });
    const mult = cost > 0 ? yours / cost : 0;
    if (kind === "sold") bigExit(s, st, yours - tax, cost, value, k);
    say(`🎉 ${st.name} ${kind === "sold" ? "was bought" : "listed on the exchange"} at ${fmt(value)}. ${fmt(yours)} goes to your company${bonus ? ` (incl. +${Math.round(bonus * 1000) / 10}% exit bonus)` : ""}: ${mult.toFixed(1)}× your money.${tax ? ` Tax on the profit: ${fmt(tax)}.` : ""}${kept?.text ?? ""}`, mult >= 1 ? "good" : "bad",
      storyOf(s, st, { headline: kind === "sold" ? `${st.name} is sold for ${fmt(value)}` : `${st.name} lists on the exchange at ${fmt(value)}`, body: `Your company gets ${fmt(yours)} for ${(k * sell * 100).toFixed(1)}%${bonus ? `, including a backer bonus of +${Math.round(bonus * 100)}%` : ""}: ${mult.toFixed(1)}× your money.${kept?.text ?? ""}`, badge: "hold", kind: "sale", chip: { label: kind === "sold" ? "Sale" : "Listing", amount: value }, importance: 95 }));
  } else if (kept) {
    say(`🎉 ${st.name} listed on the exchange at ${fmt(value)}.${kept.text}`, "good",
      storyOf(s, st, { headline: `${st.name} lists on the exchange at ${fmt(value)}`, body: `Your company sells nothing.${kept.text} From now on the price changes every week.`, badge: "hold", kind: "sale", chip: { label: "Listing", amount: value }, importance: 95 }));
  } else {
    say(`🤝 ${st.name} ${kind === "sold" ? "was bought" : "listed"} at ${fmt(value)}.`, "neutral",
      storyOf(s, st, { headline: kind === "sold" ? `${st.name} is sold for ${fmt(value)}` : `${st.name} lists on the exchange at ${fmt(value)}`, body: `${st.pitch}`, kind: "sale", chip: { label: kind === "sold" ? "Sale" : "Listing", amount: value }, importance: 24 }));
  }
  if (kept) { const c = floatStartup(s, st, say, { part: kept.part, cost: keptCost, chosen }); if (c) Object.assign(st.exit, { kept: kept.part, listedId: c.id }); }
}

function bust(s: GameState, st: Startup, say: Say): void {
  fundBust(s, st);
  st.status = "bust";
  st.round = null;
  st.board.meeting = null;
  st.exit = { week: s.week, kind: "bust", value: 0, yours: 0 };
  if (st.yourCost > 0) {
    post(s.entities[s.mainCompanyId]!, [["other_income", st.yourCost], ["investments", -st.yourCost]]);
    say(`💥 ${st.name} ran out of money and shut down. You lose the ${fmt(st.yourCost)} you put in.`, "bad",
      storyOf(s, st, { headline: `${st.name} shuts down`, body: `It ran out of money. Your ${fmt(st.yourCost)} is gone.`, badge: "hold", importance: 90 }));
  }
}

// ───────────────────────── Weekly ─────────────────────────

const held = (s: GameState, st: Startup) => (st.shareholders[s.holdingId] ?? 0) > 0;
/** Yours or your fund's: such a startup lives on when its round is over. */
const kept = (s: GameState, st: Startup) => held(s, st) || fundSharesIn(s, st.shareholders) > 0;

/** Where the interest in a sector goes: money is loose in good times and when loans are cheap, clean energy is wanted when oil is dear, and nobody wants AI after a bubble. */
export function heatGoal(s: GameState, k: StartupSector): number {
  const loans = s.economy ? s.economy.rates.USD - NEUTRAL_RATE.USD : 0, c = s.crises?.now?.kind;
  return clamp(0.48 + 0.1 * worldGap(s) - 3 * loans + (k === "climate" ? 0.14 * (oilLately(s) - 1) : k === "logistics" ? -0.08 * (oilLately(s) - 1) : 0) + (c === "ai" && k === "ai" ? -0.3 : c === "home" && k === "health" ? 0.22 : c === "banks" && k === "fintech" ? -0.2 : 0), 0.15, 0.85);
}
export function runStartups(s: GameState, say: Say): void {
  if (!s.hub) return;
  const hr = Rng.fromSeed(s.seed, `hub:${s.week}`);
  for (const k of SECTOR_IDS) s.hub.heat[k] = clamp(s.hub.heat[k] + hr.normal(0, 0.03) + (heatGoal(s, k) - s.hub.heat[k]) * 0.02, 0.1, 0.9);

  for (const st of Object.values(s.startups)) {
    if (st.status !== "active") continue;
    const rng = Rng.fromSeed(s.seed, `st:${st.id}:${s.week}`);
    const vol = st.risk === "moonshot" ? 1.6 : 1;
    const low = runwayWeeks(st) < 12;
    const pot = st.potential ?? 55;
    st.team = clamp(st.team + (pot + 5 - st.team) * 0.02 + rng.normal(0, 1) - (low ? 1.2 : 0));
    st.product = clamp(st.product + (Math.min(st.team, pot + 10) - st.product) * 0.015 + rng.normal(0, 0.9 * vol));
    st.market = clamp(st.market + (s.hub.heat[st.sector] * 100 - st.market) / 40 + rng.normal(0, 0.7));
    st.traction = clamp(st.traction + ((st.product + st.market) / 2 - 10 + (pot - 50) * 0.5 - st.traction) * 0.012 + rng.normal(0, 1.1 * vol));
    st.shopping = Math.max(0, st.shopping - 1 / 26);
    if (st.rise && (st.rise.done += 1 / RISE_WEEKS) >= 1) delete st.rise;
    st.cash -= netBurn(st);

    // On its way to the exchange: nothing else happens until that day.
    if (st.listing) { if (s.week >= st.listing.week && !ringBell(s, st)) exitStartup(s, st, "listed", st.listing.value, say); continue; }
    if (st.round && s.week >= st.round.closesWeek) closeRound(s, st, say);
    if (st.status !== "active") continue;
    if (!kept(s, st) && !st.round) { delete s.startups[st.id]; continue; }
    if (st.cash <= 0) { bust(s, st, say); continue; }
    if (!st.round && st.stage < STAGES.length - 1 && runwayWeeks(st) < 20 && s.week >= (st.retryWeek ?? 0)) {
      openRound(s, st);
      if (held(s, st)) say(`🚀 ${st.name} opens its ${STAGES[st.stage]}: ${fmt(st.round!.raise)} at ${fmt(st.round!.preMoney)} before the money. Keep your share in the hub.`, "neutral",
        storyOf(s, st, { headline: `${st.name} opens a ${STAGES[st.stage]}`, body: `It wants ${fmt(st.round!.raise)} at ${fmt(st.round!.preMoney)} before the money. Keep your share in the hub within ${ROUND_WEEKS} weeks.`, importance: 58 }));
    }
    // Quarterly: snapshot meters and maybe an exit.
    if ((s.week - st.foundedWeek) % 13 === 12) {
      st.history = [...st.history, { week: s.week, value: startupValue(st) }].slice(-20);
      st.lastQuarter = meters(st);
      const sc = score(st);
      if (st.stage >= 4 && sc >= 70 && st.traction >= 68 && rng.chance(0.2)) { const value = Math.round(startupValue(st) * 1.1); if (held(s, st)) announceListing(s, st, value, say); else exitStartup(s, st, "listed", value, say); continue; }
      if (st.stage >= 2 && !st.board.meeting && rng.chance((0.01 + Math.max(0, sc - 50) / 400) * (1 + st.shopping * 2))) buyoutMeeting(s, st, rng, say);
    }
  }

  if (s.week >= s.hub.nextDemoWeek) {
    s.hub.nextDemoWeek = s.week + DEMO_EVERY;
    const open = Object.values(s.startups).filter((x) => x.status === "active" && x.round && !kept(s, x)).length;
    const n = Math.max(0, Math.min(hr.int(2, 3), 8 - open));
    const fresh = Array.from({ length: n }, () => makeStartup(s, hr));
    for (const st of fresh) s.startups[st.id] = st;
    if (partOpen(s, "hub")) for (const x of fresh) say(`🎤 Demo day: ${x.name} pitches at the startup hub.`, "neutral",
      storyOf(s, x, { headline: `${x.name} pitches at demo day`, body: `${x.pitch} Raising ${fmt(x.round!.raise)} at ${fmt(x.round!.preMoney)}.`, importance: 22 }));
  }
  // Your fund goes first, at your own startups before the others: the package it wants is gone before you see the round. Later in a round it still may, when a score has risen.
  for (const st of Object.values(s.startups).sort((a, b) => +held(s, b) - +held(s, a))) if (st.status === "active") fundTakesPackage(s, st, say);
  // Filler for the paper: what moves among startups you don't hold.
  if (s.week % 2 === 0) {
    const hot = SECTOR_IDS.slice().sort((a, b) => s.hub.heat[b] - s.hub.heat[a])[0]!;
    if (s.hub.heat[hot] > 0.62 && partOpen(s, "hub")) say(`🔥 ${SECTORS[hot].label} startups are in demand.`, "neutral",
      { headline: `Investors chase ${SECTORS[hot].label.toLowerCase()} startups`, body: `Markets for ${SECTORS[hot].label.toLowerCase()} companies are hot: their market meter climbs, and so do prices at demo day.`, tag: SECTORS[hot].label, section: "startups", importance: 18 });
  }
}

// ───────────────────────── Board decisions ─────────────────────────

const fmt = (c: Cents) => {
  const d = Math.abs(c / 100);
  const t = d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1e3)}K` : `$${Math.round(d).toLocaleString("en-US")}`;
  return c < 0 ? `−${t}` : t;
};
const opt = (label: string, hint: string, ...tags: Tag[]): BoardOption => ({ label, hint, tags });
const fact = (st: Startup, id: MeterId): BoardFact => {
  if (id === "runway") { const w = runwayWeeks(st); return { label: "Cash lasts", value: w >= 104 ? "2+ years" : `${w} weeks`, tone: w >= 39 ? "good" : w >= 20 ? "warn" : "bad" }; }
  const v = meters(st)[id];
  return { label: METERS.find((m) => m.id === id)!.label, value: `${v} of 100`, tone: v >= 75 ? "good" : v < 35 ? "bad" : undefined };
};
export type Bump = Partial<Record<"team" | "product" | "market" | "traction", number>> & { burn?: number; cashWeeks?: number; price?: number; dilute?: number };
export function bump(st: Startup, b: Bump): void {
  for (const k of ["team", "product", "market", "traction"] as const) if (b[k]) st[k] = clamp(st[k] + b[k]!);
  if (b.burn) st.burn = Math.round(st.burn * (1 + b.burn));
  if (b.cashWeeks) st.cash += Math.round(st.burn * b.cashWeeks);
  if (b.price) st.priceMult = Math.max(0.5, Math.min(2, st.priceMult * (1 + b.price)));
  if (b.dilute) { const n = Math.round((st.sharesOutstanding * b.dilute) / (1 - b.dilute)); st.shareholders.team = (st.shareholders.team ?? 0) + n; st.sharesOutstanding += n; }
}

export interface StartupDef {
  title: string;
  meter: MeterId;
  blocked(s: GameState, st: Startup): string | null;
  weight(s: GameState, st: Startup): number;
  question(st: Startup): string;
  facts: MeterId[];
  options: [string, string, Tag[], Bump][];
  pick(st: Startup): number;
  /** Extra effect after the bumps (e.g. open a round). */
  after?(s: GameState, st: Startup, option: number, say: Say, d: BoardDecision): void;
}

export const STARTUP_DECISIONS: Record<string, StartupDef> = {
  pivot: {
    title: "Pivot", meter: "traction", facts: ["traction", "market"],
    blocked: () => null, weight: (_s, st) => (st.traction < 35 || st.market < 35 ? 2 : 0.3),
    question: (st) => `Should ${st.name} change direction?`,
    options: [["A new direction", "Market up a lot; traction starts over.", ["growth"], { market: 18, product: -15, traction: -22 }], ["A small turn", "A bit more market, a little lost traction.", ["growth", "cash"], { market: 7, traction: -6, product: -4 }], ["Stay the course", "Nothing changes.", ["cash"], {}]],
    pick: (st) => (st.market < 30 ? 0 : st.traction < 35 ? 1 : 2),
  },
  star_cto: {
    title: "A star Chief Technology Officer", meter: "team", facts: ["team", "product", "runway"],
    blocked: () => null, weight: (_s, st) => (st.product < 50 ? 1.2 : 0.5),
    question: (st) => `Should ${st.name} hire a star Chief Technology Officer?`,
    options: [["Hire the star", "Team and product up; 1% in shares and a bigger burn.", ["growth", "people"], { team: 10, product: 8, burn: 0.12, dilute: 0.01 }], ["Promote from inside", "A smaller lift, the team likes it.", ["people", "cash"], { team: 5, product: 3 }], ["No hire", "Saves money.", ["cash"], { team: -2 }]],
    pick: (st) => (runwayWeeks(st) > 40 ? 0 : 1),
  },
  team_shares: {
    title: "Shares for the team", meter: "team", facts: ["team", "runway"],
    blocked: () => null, weight: (_s, st) => (st.team < 50 ? 1.2 : 0.3),
    question: (st) => `Should ${st.name} set aside shares for its people?`,
    options: [["A 5% pool", "Team up for good; every owner is diluted.", ["people"], { team: 12, dilute: 0.05 }], ["A 2% pool", "A smaller lift.", ["people", "cash"], { team: 5, dilute: 0.02 }], ["None", "No dilution.", ["payout"], { team: -3 }]],
    pick: (st) => (st.team < 45 ? 0 : 2),
  },
  new_city: {
    title: "A new city", meter: "traction", facts: ["traction", "market", "runway"],
    blocked: (_s, st) => (st.traction < 40 ? "Traction must reach 40." : null), weight: (_s, st) => (st.traction > 65 ? 1.5 : 0.5),
    question: (st) => `Should ${st.name} launch in a new city?`,
    options: [["Launch now", "More market and traction; burn up a quarter.", ["growth"], { market: 8, traction: 7, burn: 0.25 }], ["Test one neighbourhood", "Small step.", ["growth", "cash"], { market: 3, traction: 3, burn: 0.08 }], ["Wait", "Saves cash.", ["cash"], {}]],
    pick: (st) => (runwayWeeks(st) > 40 ? 0 : 1),
  },
  partnership: {
    title: "A partnership", meter: "product", facts: ["product", "traction"],
    blocked: () => null, weight: () => 0.7,
    question: (st) => `Should ${st.name} sign with a big partner?`,
    options: [["Sign the big partner", "Traction up; the product team gets distracted.", ["growth"], { traction: 10, product: -4 }], ["A small pilot", "A careful test.", ["growth", "cash"], { traction: 4 }], ["No", "Stay independent.", ["cash"], {}]],
    pick: (st) => (st.traction < 50 ? 1 : 2),
  },
  copycat: {
    title: "A big one copies you", meter: "market", facts: ["market", "product", "traction"],
    blocked: (_s, st) => (st.product < 40 ? "Product must reach 40." : null), weight: () => 0.7,
    question: (st) => `A very large company now makes the same as ${st.name}, for free. What now?`,
    options: [["Be better, faster", "Product up a lot; it costs money.", ["growth"], { product: 11, burn: 0.14, market: -4 }], ["Look for people they forget", "A small market, but it is yours.", ["growth", "cash"], { market: -8, traction: 9 }], ["Say thank you for the attention", "Some customers go and look.", ["cash"], { traction: -7 }]],
    pick: (st) => (runwayWeeks(st) > 35 ? 0 : 1),
  },
  loud_film: {
    title: "A film everybody sees", meter: "traction", facts: ["traction", "runway"],
    blocked: () => null, weight: (_s, st) => (st.traction < 45 ? 1 : 0.4),
    question: (st) => `Somebody wants to film the founder of ${st.name} with a llama. Yes?`,
    options: [["With the llama", "Everybody sees it; not everybody knows what it is about.", ["growth"], { traction: 11, product: -3, burn: 0.05 }], ["Without the llama", "A nice film.", ["growth", "cash"], { traction: 3 }], ["No film", "The llama is free on Friday anyway.", ["cash"], {}]],
    pick: () => 1,
  },
  garage: {
    title: "Out of the garage", meter: "team", facts: ["team", "runway"],
    blocked: () => null, weight: (_s, st) => (st.team < 55 ? 0.9 : 0.3),
    question: (st) => `Eleven people share four chairs at ${st.name}. A real office?`,
    options: [["With a view", "Better people come; the rent comes too.", ["people"], { team: 10, burn: 0.13 }], ["Above a bakery", "Small, warm, and it smells good.", ["people", "cash"], { team: 5, burn: 0.04 }], ["Buy seven chairs", "It is a start.", ["cash"], { team: 1 }]],
    pick: () => 1,
  },
  free: {
    title: "Give it away", meter: "traction", facts: ["traction", "product", "runway"],
    blocked: (_s, st) => (st.traction < 20 ? "Traction must reach 20." : null), weight: () => 0.6,
    question: (st) => `Should ${st.name} be free for people who only use it a little?`,
    options: [["Free for everybody small", "A lot more people, and less money for a while.", ["growth"], { traction: 14, price: -0.12, market: 3 }], ["Free for a month", "Then most of them stay.", ["growth", "cash"], { traction: 5 }], ["Nothing is free", "Nothing changes.", ["cash", "payout"], {}]],
    pick: (st) => (runwayWeeks(st) > 45 ? 0 : 1),
  },
  slow_down: {
    title: "Everything breaks", meter: "product", facts: ["product", "team", "traction"],
    blocked: (_s, st) => (st.traction < 35 ? "Not enough customers to break it." : null), weight: (_s, st) => (st.product < 55 ? 1 : 0.4),
    question: (st) => `${st.name} grew so fast that it falls over twice a day. What now?`,
    options: [["Stop for a quarter, and repair", "Product up a lot; nothing new for a while.", ["people"], { product: 14, traction: -5 }], ["Repair at night", "A better product, and tired people.", ["growth"], { product: 7, team: -6 }], ["Switch it off and on again", "It works, until Tuesday.", ["cash"], { product: -5 }]],
    pick: (st) => (st.product < 45 ? 0 : 1),
  },
  rich_uncle: {
    title: "Money with a string on it", meter: "runway", facts: ["runway", "team"],
    blocked: (_s, st) => (runwayWeeks(st) > 60 ? "Not needed: cash lasts." : null), weight: (_s, st) => (runwayWeeks(st) < 25 ? 1.3 : 0.4),
    question: (st) => `A rich uncle wants to put money in ${st.name}, and a desk for himself. Yes?`,
    options: [["The money and the desk", "26 weeks of cash for 4%; he has ideas, every day.", ["cash"], { cashWeeks: 26, dilute: 0.04, team: -7 }], ["The money, no desk", "12 weeks of cash for 3%.", ["cash", "people"], { cashWeeks: 12, dilute: 0.03 }], ["Lunch", "He pays.", ["people"], {}]],
    pick: (st) => (runwayWeeks(st) < 15 ? 0 : runwayWeeks(st) < 35 ? 1 : 2),
  },
  price: {
    title: "Price", meter: "product", facts: ["product", "traction", "runway"],
    blocked: (_s, st) => (st.traction < 15 ? "No paying customers yet." : null), weight: (_s, st) => (runwayWeeks(st) < 25 ? 1.3 : 0.5),
    question: (st) => `What should ${st.name} charge?`,
    options: [["Raise prices 20%", "More revenue per customer; some leave.", ["cash", "payout"], { price: 0.2, traction: -6 }], ["Cut prices 20%", "More customers, less per customer.", ["growth"], { price: -0.2, traction: 8 }], ["Keep prices", "Nothing changes.", [], {}]],
    pick: (st) => (runwayWeeks(st) < 20 ? 0 : 2),
  },
  founder_leaves: {
    title: "The founder wants to leave", meter: "team", facts: ["team", "product"],
    blocked: () => null, weight: (_s, st) => (st.team < 45 ? 1 : 0.15),
    question: (st) => `${st.founder} wants to leave ${st.name}. What now?`,
    options: [["A bigger package to stay", "1% in shares; team steady.", ["people"], { team: 3, dilute: 0.01 }], ["Let them go, promote inside", "Team and product dip.", ["cash"], { team: -10, product: -4 }], ["Hire an outside CEO", "Costs more; a fresh start.", ["growth"], { team: -3, burn: 0.1, product: 3 }]],
    pick: () => 0,
  },
  next_million: {
    title: "The next million", meter: "product", facts: ["product", "traction", "runway"],
    blocked: (_s, st) => (st.product < 45 ? "Product must reach 45." : null), weight: (_s, st) => (st.product > 60 ? 1.2 : 0.4),
    question: (st) => `A big customer wants a custom version from ${st.name}. Go for it?`,
    options: [["Go for it", "Big traction jump; costs about 8 weeks of cash.", ["growth"], { traction: 12, cashWeeks: -8 }], ["A careful pilot", "Smaller jump, 2 weeks of cash.", ["growth", "cash"], { traction: 5, cashWeeks: -2 }], ["No", "Stay focused.", ["cash"], {}]],
    pick: (st) => (runwayWeeks(st) > 30 ? 0 : 1),
  },
  bridge: {
    title: "A bridge", meter: "runway", facts: ["runway", "traction"],
    blocked: (_s, st) => (runwayWeeks(st) > 40 ? "Not needed: cash lasts." : null), weight: (_s, st) => (runwayWeeks(st) < 16 ? 2.5 : 0.4),
    question: (st) => `Should ${st.name} take a bridge loan that turns into shares?`,
    options: [["Take 12 weeks of cash", "Runway up; 4% to the lender.", ["growth"], { cashWeeks: 12, dilute: 0.04 }], ["Take 6 weeks", "Smaller; 2% to the lender.", ["growth", "cash"], { cashWeeks: 6, dilute: 0.02 }], ["None", "No dilution.", ["payout"], {}]],
    pick: (st) => (runwayWeeks(st) < 12 ? 0 : 2),
  },
  cut_burn: {
    title: "Cut the burn", meter: "runway", facts: ["runway", "team"],
    blocked: () => null, weight: (_s, st) => (runwayWeeks(st) < 20 ? 2 : 0.3),
    question: (st) => `Should ${st.name} cut costs?`,
    options: [["Deep cuts", "Burn −30%; team and product suffer.", ["cash"], { burn: -0.3, team: -12, product: -4 }], ["Trim", "Burn −12%.", ["cash", "people"], { burn: -0.12, team: -4 }], ["Hold on", "Keep building.", ["growth"], {}]],
    pick: (st) => (runwayWeeks(st) < 10 ? 0 : runwayWeeks(st) < 20 ? 1 : 2),
  },
  buy_rival: {
    title: "Buy a rival", meter: "runway", facts: ["runway", "market"],
    blocked: (_s, st) => (runwayWeeks(st) < 40 ? "Needs 40 weeks of cash." : null), weight: (_s, st) => (runwayWeeks(st) > 60 ? 0.8 : 0.1),
    question: (st) => `Should ${st.name} buy a smaller rival?`,
    options: [["Buy it", "Market and traction up; 20 weeks of cash.", ["growth"], { market: 10, traction: 8, team: -3, cashWeeks: -20 }], ["Take a small stake", "5 weeks of cash.", ["growth", "cash"], { market: 3, cashWeeks: -5 }], ["No", "Keep the cash.", ["cash"], {}]],
    pick: () => 2,
  },
  early_round: {
    title: "Call the next round early", meter: "runway", facts: ["runway", "traction"],
    blocked: (_s, st) => (st.round ? "A round is already open." : st.stage >= STAGES.length - 1 ? "No more rounds." : null), weight: (_s, st) => (score(st) > 65 ? 0.8 : 0.2),
    question: (st) => `Should ${st.name} raise its next round now?`,
    options: [["Raise now", "A round opens this week at today's value.", ["growth"], {}], ["In a quarter", "Let the meters grow first.", ["cash"], {}], ["Wait until needed", "No dilution for now.", ["payout"], {}]],
    pick: (st) => (score(st) > 65 ? 0 : 2),
    after: (s, st, o, say) => { if (o === 0 && !st.round) { openRound(s, st); say(`🚀 ${st.name} opens its ${STAGES[st.stage]} early.`, "neutral"); } },
  },
  bankers: {
    title: "Ask the bankers for offers", meter: "traction", facts: ["traction", "market"],
    blocked: (_s, st) => (st.stage < 2 ? "Too early: needs a Series A first." : null), weight: (_s, st) => (score(st) > 70 ? 0.6 : 0.1),
    question: (st) => `Should ${st.name} look for a buyer?`,
    options: [["Sound out buyers", "Offers much likelier this year; the team gets restless.", ["payout"], { team: -3 }], ["Quietly", "Offers a bit likelier.", ["payout", "cash"], {}], ["No", "Keep building.", ["growth"], {}]],
    pick: () => 2,
    after: (_s, st, o) => { if (o < 2) st.shopping = o === 0 ? 1 : 0.5; },
  },
  sales_team: {
    title: "A sales team", meter: "traction", facts: ["traction", "runway"],
    blocked: (_s, st) => (st.product < 40 ? "Product must reach 40." : null), weight: (_s, st) => (st.traction < 50 ? 1 : 0.4),
    question: (st) => `Should ${st.name} hire salespeople?`,
    options: [["Hire 10", "Traction up; burn +30%.", ["growth"], { traction: 10, burn: 0.3 }], ["Hire 3", "Traction a bit up; burn +10%.", ["growth", "cash"], { traction: 4, burn: 0.1 }], ["None", "Saves cash.", ["cash"], {}]],
    pick: (st) => (runwayWeeks(st) > 35 ? 1 : 2),
  },
  free_tier: {
    title: "A free version", meter: "traction", facts: ["traction", "runway"],
    blocked: () => null, weight: (_s, st) => (st.traction < 30 ? 1 : 0.3),
    question: (st) => `Should ${st.name} offer a free version?`,
    options: [["Free for everyone", "Traction jumps; revenue per user drops.", ["growth"], { traction: 12, price: -0.12 }], ["A limited free tier", "Smaller jump.", ["growth", "cash"], { traction: 5, price: -0.04 }], ["No", "Nothing changes.", ["cash"], {}]],
    pick: (st) => (st.traction < 25 ? 1 : 2),
  },
  grant: {
    title: "A government grant", meter: "runway", facts: ["runway", "product"],
    blocked: (_s, st) => (["climate", "health", "ai"].includes(st.sector) ? null : "Only climate, health and AI qualify."), weight: () => 0.6,
    question: (st) => `Should ${st.name} apply for a grant?`,
    options: [["A big grant", "12 weeks of cash; paperwork slows the product.", ["cash"], { cashWeeks: 12, product: -5 }], ["A small grant", "4 weeks of cash.", ["cash", "people"], { cashWeeks: 4 }], ["No", "Keep the focus.", ["growth"], {}]],
    pick: () => 1,
  },
};

/** The special item: a buyer offers to take the whole company. */
const BUYOUT: StartupDef = {
  title: "A takeover offer", meter: "traction", facts: ["traction", "runway"],
  blocked: () => "Only when a buyer calls.", weight: () => 0,
  question: (st) => `A buyer offers to take over ${st.name}. Sell?`,
  options: [["Sell", "Everyone gets paid now.", ["payout", "cash"], {}], ["Ask for 25% more", "About half of buyers agree; some walk away.", ["payout"], {}], ["Not yet", "Keep building; the offer lapses.", ["growth"], {}]],
  pick: () => 0,
  after: (s, st, o, say, d) => {
    const offer = Number(d.data.offer ?? startupValue(st));
    if (o === 0) exitStartup(s, st, "sold", offer, say);
    if (o === 1) {
      if (Rng.fromSeed(s.seed, `haggle:${st.id}:${s.week}`).chance(0.5)) exitStartup(s, st, "sold", Math.round(offer * 1.25), say);
      else if (held(s, st)) say(`🙅 The buyer walks away from ${st.name}.`, "neutral");
    }
  },
};
export const startupDef = (kind: string): StartupDef => (kind === "buyout" ? BUYOUT : STARTUP_DECISIONS[kind]!);

export function buildStartupDecision(s: GameState, st: Startup, kind: string, yours = false): BoardDecision {
  const d = startupDef(kind);
  return {
    id: `bd${s.nextId++}`, kind, question: d.question(st), facts: d.facts.map((m) => fact(st, m)),
    options: d.options.map(([label, hint, tags]) => opt(label, hint, ...tags)), pick: d.pick(st), data: {}, ...(yours ? { yours } : {}),
  };
}

/**
 * Run the decision's immediate part (e.g. open a round, sell) and return its effect on the meters,
 * scaled by how well it fits the moment. The caller applies that effect later (it shows up in next week's paper).
 */
/** What an option does to the marks and the money of a startup; `fit` is how well it suits the moment. */
export function startupEffect(kind: string, option: number, fit: number): Bump | null {
  const effect = startupDef(kind).options[option]?.[3];
  let out: Bump | null = null;
  if (effect) {
    // The same choice works better or worse depending on the moment.
    const b: Bump = { ...effect };
    let any = false;
    for (const k of ["team", "product", "market", "traction"] as const) {
      const v = b[k];
      if (!v) continue;
      any = true;
      b[k] = Math.round(v > 0 ? v * (1 + fit * 0.7) : v * (1 - fit * 0.4));
    }
    if (!any && kind !== "buyout") b.traction = Math.round(fit * 4);
    out = b;
  }
  return out;
}
export function applyStartupDecision(s: GameState, st: Startup, d: BoardDecision, option: number, say: Say, fit = 0): Bump | null {
  const out = startupEffect(d.kind, option, fit);
  startupDef(d.kind).after?.(s, st, option, say, d);
  return out;
}

export function startupAgenda(s: GameState, st: Startup) {
  return Object.entries(STARTUP_DECISIONS).map(([kind, d]) => {
    const blocked = d.blocked(s, st);
    return { kind, title: d.title, reading: blocked ? `Not now: ${blocked}` : meterReading(st, d.meter), blocked };
  }).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked));
}

export function startupMeetingKinds(s: GameState, st: Startup, rng: Rng): string[] {
  const pool = Object.keys(STARTUP_DECISIONS).filter((k) => !STARTUP_DECISIONS[k]!.blocked(s, st) && k !== st.board.requested);
  const out: string[] = [];
  const n = rng.int(1, 2);
  for (let i = 0; i < n && pool.length; i++) {
    const w = pool.map((k) => STARTUP_DECISIONS[k]!.weight(s, st));
    let r = rng.range(0, w.reduce((a, b) => a + b, 0)), idx = 0;
    while (r > w[idx]! && idx < pool.length - 1) { r -= w[idx]!; idx++; }
    out.push(pool.splice(idx, 1)[0]!);
  }
  return out;
}

function buyoutMeeting(s: GameState, st: Startup, rng: Rng, say: Say): void {
  const offer = Math.round(startupValue(st) * rng.range(1, 1.2));
  const d = buildStartupDecision(s, st, "buyout");
  d.data = { offer };
  d.question = `A buyer offers ${fmt(offer)} for ${st.name}. Sell?`;
  d.facts = [{ label: "The offer", value: fmt(offer), tone: "good" }, { label: "Last round", value: fmt(st.lastRoundPost) }, ...d.facts];
  d.pick = offer >= st.lastRoundPost * 1.5 ? 0 : 1;
  st.board.meeting = { id: `mt${s.nextId++}`, special: true, title: "Special meeting", quarter: 0, decisions: [d], weeksLeft: 2, openedWeek: s.week };
  const next = !startupSeats(s, st) ? "The board will decide." : repVotes(s, st.board) ? `${s.executives.rep!.name} answers for you.` : "You have two weeks to vote.";
  if (held(s, st)) say(`📞 A buyer offers ${fmt(offer)} for ${st.name}. ${next}`, "good",
    storyOf(s, st, { kind: "sale", headline: `A buyer wants ${st.name}`, body: `The offer: ${fmt(offer)}, against ${fmt(st.lastRoundPost)} at its last round. ${next}`, chip: { label: "Offer", amount: offer }, importance: 85 }));
}

/** Value of every active startup stake you hold. */
export function startupStakes(s: GameState) {
  return Object.values(s.startups ?? {}).filter((st) => held(s, st) || st.exit?.yours || st.exit?.kept || (st.yourCost > 0)).map((st) => {
    const k = stakeIn(st, s.holdingId);
    const value = st.status === "active" ? Math.round(startupValue(st) * k) : 0;
    return { st, stake: k, cost: st.yourCost, value, gain: st.status === "active" ? value - st.yourCost : (st.exit?.yours ?? 0) - st.yourCost };
  });
}
export const newStartups = (): Record<string, Startup> => ({});
export const fmtMoney = fmt;
export const SECTOR_LIST = SECTOR_IDS;
export type { CompanyBoard };
