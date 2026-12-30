import { ownDeal, takeOwn, type OwnDeal, type Uses } from "./ownwork";
import { hqCity } from "./office";
import { CHIP_LOAN_YEARS, buildBankBlocked, buildPay, siteDebts, siteLoan, type SiteWorks } from "./buildPay";
import { loanPayment } from "./credit";
import { GPU_OWN_COST, GPU_OWN_RUN, aiCo, bestModel, datacenterCost, datacenterWeeks, type AiState, type Datacenter } from "./ai";
import { perkOf } from "./aiperks";
import { OWN_POWER } from "./energydata";
import { CITIES } from "./data/cities";
import { expense, post } from "./ledger";
import { cents, type Cents } from "./money";
import { noteMoney } from "./moneyNotes";
import { Rng } from "./rng";
import type { Account, CityId, Entity, GameState, NewsItem, Story } from "./types";

/**
 * Which chips, where, and whose. A lab used to grow by 25,000 of the same chips at a time. Now there are four questions:
 * buy the chips of today or wait for the next kind, put new ones in the halls you have or build more, which city has power left, and do you make your own?
 * Everywhere else in the game a "chip" stays a chip of the first kind: a faster one counts for more of them (`workOf`).
 */
type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

export interface ChipKind { name: string; color: string; /** Next to the first kind. */ speed: number; /** What a chip costs, next to the first kind. */ price: number; /** Place and power it takes. */ slot: number }
export const CHIPS: readonly ChipKind[] = [
  { name: "Copper", color: "#b8693c", speed: 1, price: 1, slot: 1 },
  { name: "Jade", color: "#2f8f6b", speed: 1.6, price: 1.4, slot: 1 },
  { name: "Cobalt", color: "#3b6fc4", speed: 2.6, price: 1.9, slot: 1 },
  { name: "Amber", color: "#c98a12", speed: 4.1, price: 2.6, slot: 1 },
  { name: "Ruby", color: "#b83a56", speed: 6.5, price: 3.6, slot: 1 },
];
/** The kind in the shops, and when the next one comes. */
export interface ChipShop { gen: number; since: number; next: number; told?: boolean }

export type ChipAim = "fast" | "thrifty" | "popular";
export interface OwnChip extends ChipKind { id: string; aim: ChipAim; /** The kind it was better than, and the week it was ready. */ gen: number; week: number; quality: number }
export const CHIP_AIMS: Record<ChipAim, { label: string; icon: string; text: string; speed: number; price: number; slot: number; sell: number }> = {
  fast: { label: "Fast", icon: "bolt", text: "A third faster than what is in the shops", speed: 1.35, price: 0.75, slot: 1, sell: 1 },
  thrifty: { label: "Thrifty", icon: "leaf", text: "Takes half the place and half the power", speed: 1.1, price: 0.75, slot: 0.5, sell: 1 },
  popular: { label: "For everybody", icon: "world", text: "Cheap to make: other companies buy a lot of them", speed: 1.1, price: 0.6, slot: 1, sell: 1.7 },
};
/** Something big next to the halls: a power park in a city, or the design of a chip. Paid like a building. */
export interface LabWork { id: string; kind: "power" | "design"; city?: CityId; name: string; status: "building" | "online"; cost: Cents; depreciated: Cents; works?: SiteWorks; aim?: ChipAim; gen?: number }

/** What the grid of a city can carry in chips, what power costs there next to Lisbon, and what a park of your own would run on. */
export const POWER: Record<CityId, { room: number; price: number; own: "sun" | "wind" }> = {
  lisbon: { room: 100_000, price: 1, own: "sun" }, madrid: { room: 140_000, price: 0.9, own: "sun" }, brussels: { room: 60_000, price: 1.15, own: "wind" }, osaka: { room: 90_000, price: 1.2, own: "wind" },
  dubai: { room: 220_000, price: 0.6, own: "sun" }, paris: { room: 160_000, price: 0.75, own: "wind" }, sydney: { room: 120_000, price: 0.95, own: "sun" }, london: { room: 50_000, price: 1.4, own: "wind" },
  los_angeles: { room: 90_000, price: 1.25, own: "sun" }, new_york: { room: 80_000, price: 1.1, own: "wind" },
};
/** Of what a chip costs to run, this part is power; the rest is people and care. */
const POWER_PART = 40 / 55;
/** With a park of your own: this much more place, and this part of the power bill is left. */
export const PARK_ROOM = 0.5, PARK_BILL = 0.4;
const PARK_COST = cents(6_000), PARK_WEEKS = 40, PARK_WEAR = 15 * 52, DESIGN_WEAR = 4 * 52;
/** The part of the price of a hall that is chips; the rest is the building. */
const CHIP_PART_OF_HALL = 0.65;
export const DESIGN_IDEAS = 500, DESIGN_WEEKS = 40, DESIGN_FLEET = 40_000;
const NEW_KIND = [80, 110] as const, SOON = 26;
/** Up to so many chips other companies pay the usual price; after that they pay less and less. */
export const SPARE_MARKET = 100_000;

const r100 = (x: number) => Math.floor(x / 100 + 1e-6) * 100, clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const usd = (c: Cents) => { const d = Math.abs(c / 100); return d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e6 ? `$${(d / 1e6).toFixed(d >= 1e8 ? 0 : 1)}M` : `$${Math.round(d / 1000)}K`; };
const n = (x: number) => x.toLocaleString("en-US");

// ───────────────────────── Kinds ─────────────────────────

/** What is in the shops now. A lab that is older than a year has seen the second kind come. */
export const chipShop = (s: GameState): ChipShop => s.ai?.shop ?? { gen: s.ai && s.week - s.ai.founded > 52 ? 1 : 0, since: s.week, next: s.week + 95 };
export const newestChip = (s: GameState): ChipKind => CHIPS[chipShop(s).gen]!;
export const ownChip = (a: AiState, id?: string): OwnChip | undefined => (id ? a.ownChips?.find((c) => c.id === id) : a.ownChips?.at(-1));
/** What stands in a hall. */
export const chipIn = (a: AiState, d: Datacenter): ChipKind => (d.own ? ownChip(a, d.own) : undefined) ?? CHIPS[d.gen ?? 0]!;
/** A hall counted in chips of the first kind. */
export const workOf = (a: AiState, d: Datacenter): number => r100(d.gpus * chipIn(a, d).speed * (1 + perkOf(a, "chips")));
/** So many chips of your own do this much work. Everything inside the lab counts in chips of the first kind; what a player sees are the chips that really stand there. */
export function chipCount(a: AiState, work: number): number {
  const on = a.datacenters.filter((d) => d.status === "online"), halls = on.length ? on : a.datacenters, all = halls.reduce((x, d) => x + workOf(a, d), a.gpusRented), real = (work * (halls.reduce((x, d) => x + d.gpus, a.gpusRented) || 1)) / (all || 1);
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, Math.abs(real)))) - 2);
  return Math.round(real / step) * step;
}
/** Weeks until the next kind, or null after the last one; only a guess until it is announced. */
export const nextKind = (s: GameState): { kind: ChipKind; weeks: number; sure: boolean } | null => { const x = chipShop(s), kind = CHIPS[x.gen + 1]; return kind ? { kind, weeks: Math.max(1, x.next - s.week), sure: x.next - s.week <= SOON } : null; };
/** The chip you would buy: your own if you say so, and otherwise the newest in the shops. */
const pick = (s: GameState, own?: boolean): { kind: ChipKind; mark: Pick<Datacenter, "gen" | "own"> } => { const mine = own ? ownChip(s.ai!) : undefined; return mine ? { kind: mine, mark: { own: mine.id, gen: mine.gen } } : { kind: newestChip(s), mark: { gen: chipShop(s).gen } }; };
export const chipChoice = (s: GameState, own?: boolean): ChipKind => pick(s, own).kind;

// ───────────────────────── Places ─────────────────────────

export interface Campus {
  city: CityId; halls: Datacenter[];
  /** Chips that stand there or are on their way, the place they take, and what the grid carries. */
  chips: number; used: number; room: number; free: number;
  /** The work they do, counted in chips of the first kind, and the power and care they cost a week. */
  work: number; bill: Cents;
  park?: LabWork;
}
const parkIn = (a: AiState, city: CityId): LabWork | undefined => a.extras?.find((x) => x.kind === "power" && x.city === city);
const usedIn = (a: AiState, city: CityId): number => Math.round(a.datacenters.reduce((x, d) => x + (d.city === city ? d.gpus * chipIn(a, d).slot : 0), 0));
/** A park carries what the grid of the city does and a half more; what stands there on top of that takes its power from the grid. */
const parkFor = (city: CityId, used: number): number => Math.min(1, (POWER[city].room * (1 + PARK_ROOM)) / Math.max(1, used));
/** Which part of the halls runs on plants of your own energy company, and what that leaves of the power bill. */
export const ownPart = (a: AiState, city: CityId): number => Math.min(1, (a.grid?.[city] ?? 0) / Math.max(1, usedIn(a, city)));
/** `x`: what power costs now next to usual. Your own plants don't mind. */
const billPer = (a: AiState, city: CityId, x = 1): number => GPU_OWN_RUN * (1 - POWER_PART + POWER_PART * POWER[city].price * (x - (x - OWN_POWER) * ownPart(a, city)) * (parkIn(a, city)?.status === "online" ? 1 - (1 - PARK_BILL) * parkFor(city, usedIn(a, city)) : 1));
/** Power and care of a hall, a week. */
export const hallBill = (a: AiState, d: Pick<Datacenter, "city" | "gpus">, kind: ChipKind, x = 1): Cents => Math.round(d.gpus * kind.slot * billPer(a, d.city, x) * (1 - perkOf(a, "power")));
/** Power and care of everything that runs. */
export const chipBill = (a: AiState, px = 1): Cents => a.datacenters.reduce((x, d) => x + (d.status === "online" ? hallBill(a, d, chipIn(a, d), px) : 0), 0);
export function campus(s: GameState, city: CityId): Campus {
  const a = s.ai!, halls = a.datacenters.filter((d) => d.city === city), park = parkIn(a, city), used = usedIn(a, city), room = Math.round(POWER[city].room * (park?.status === "online" ? 1 + PARK_ROOM : 1)) + (a.grid?.[city] ?? 0) + (s.politics?.grid?.[city] ?? 0);
  return { city, halls, chips: halls.reduce((x, d) => x + d.gpus, 0), used, room, free: Math.max(0, room - used), work: halls.reduce((x, d) => x + workOf(a, d), 0), bill: halls.reduce((x, d) => x + hallBill(a, d, chipIn(a, d)), 0), ...(park ? { park } : {}) };
}
/** Every city with halls of yours, the biggest first. */
export const campuses = (s: GameState): Campus[] => { const a = s.ai; return !a ? [] : [...new Set([...a.datacenters.map((d) => d.city), ...(a.extras ?? []).flatMap((x) => (x.city ? [x.city] : []))])].map((c) => campus(s, c)).sort((x, y) => y.work - x.work || y.room - x.room); };
export const gridFull = (s: GameState, city: CityId, gpus: number, kind: ChipKind): string | null => { const c = campus(s, city); return gpus * kind.slot > c.free ? `The power grid of ${CITIES[city].name} carries ${c.free >= 100 ? `only ${n(r100(c.free / kind.slot))} more` : "no more"} chips.` : null; };

/** Parts of the world. Customers like an answer from nearby, so a lab with chips in more of them gets more of them. */
export type Region = "Europe" | "America" | "Asia and Australia" | "The Gulf";
export const REGION: Record<CityId, Region> = { lisbon: "Europe", madrid: "Europe", brussels: "Europe", paris: "Europe", london: "Europe", new_york: "America", los_angeles: "America", osaka: "Asia and Australia", sydney: "Asia and Australia", dubai: "The Gulf" };
export const REGIONS: readonly Region[] = ["Europe", "America", "Asia and Australia", "The Gulf"];
/** What every part of the world after the first one adds to your customers, and what has to stand there. */
export const NEARBY = 0.05, NEARBY_LEAST = 5_000, NEARBY_PART = 0.05;
/** The parts of the world where enough of your chips run; `soon` also counts what is being built. */
export function nearby(a: AiState, soon = false): Region[] {
  const run = a.datacenters.filter((d) => soon || d.status === "online"), all = run.reduce((x, d) => x + workOf(a, d), 0);
  return REGIONS.filter((r) => run.reduce((x, d) => x + (REGION[d.city] === r ? workOf(a, d) : 0), 0) >= Math.max(NEARBY_LEAST, all * NEARBY_PART));
}
export const nearbyFactor = (a: AiState): number => 1 + NEARBY * Math.max(0, nearby(a).length - 1);

// ───────────────────────── New chips in halls you have ─────────────────────────

export interface Swap { own: OwnDeal; halls: Datacenter[]; chips: number; kind: ChipKind; /** The new chips with the work in the halls, and what the old ones bring. */ cost: Cents; back: Cents; /** Of that, what goes straight to the debts on those halls, and what is left of them after it: you keep paying that. */ toDebt: Cents; debt: Cents; debtPerWeek: Cents; weeks: number; /** Work before and after, in chips of the first kind. */ from: number; to: number }
/** Halls whose chips are slower than the ones you would buy: the slowest first, then those without a debt, then the oldest. */
export function oldHalls(s: GameState, city: CityId, own?: boolean): Datacenter[] {
  const a = s.ai!, kind = chipChoice(s, own), value = (k: ChipKind) => k.speed / k.slot;
  return a.datacenters.filter((d) => d.city === city && d.status === "online" && !d.to && value(chipIn(a, d)) < value(kind) * 0.95).sort((x, y) => chipIn(a, x).speed - chipIn(a, y).speed || Number(!!siteLoan(s, x.id)) - Number(!!siteLoan(s, y.id)) || y.depreciated / Math.max(1, y.cost) - x.depreciated / Math.max(1, x.cost) || x.gpus - y.gpus);
}
const chipBook = (d: Datacenter): Cents => Math.round((d.cost - d.depreciated) * CHIP_PART_OF_HALL);
/** What somebody pays for the old chips of a hall: half of what they are still worth in the books, and a little for a very old one. */
const oldChips = (a: AiState, d: Datacenter): Cents => Math.max(Math.round(chipBook(d) / 2), Math.round(d.gpus * chipIn(a, d).speed * cents(1_200)));
/** The debts on halls that get new chips. Who lent the money gets what the old chips bring first; the rest of the debt stays, and moves along to the new hall. */
const debtsOf = (s: GameState, halls: Datacenter[]) => halls.flatMap((d) => { let money = oldChips(s.ai!, d); return siteDebts(s, d.id).map(({ e, l }) => { const pay = Math.min(money, l.balance); money -= pay; return { e, l, pay }; }); });
/** New chips in the slowest halls of a city, whole halls until there are this many chips. */
export function swapQuote(s: GameState, city: CityId, gpus: number, own?: boolean): Swap | null {
  const a = s.ai!, kind = chipChoice(s, own), halls: Datacenter[] = []; let chips = 0;
  for (const d of oldHalls(s, city, own)) { if (chips >= gpus) break; halls.push(d); chips += d.gpus; }
  if (!chips) return null;
  const bulk = chips >= 75_000 ? 0.87 : chips >= 25_000 ? 0.9 : chips >= 8_000 ? 0.95 : 1;
  const deal = ownDeal(s, Math.round(chips * GPU_OWN_COST * CHIP_PART_OF_HALL * kind.price * bulk), chips >= 75_000 ? 14 : chips >= 25_000 ? 10 : 7, { chips: 1 });
  const debts = debtsOf(s, halls), left = debts.map(({ l, pay }) => ({ ...l, balance: l.balance - pay })).filter((l) => l.balance > 0);
  return { halls, chips, kind, toDebt: debts.reduce((x, d) => x + d.pay, 0), debt: left.reduce((x, l) => x + l.balance, 0), debtPerWeek: left.reduce((x, l) => x + Math.min(l.balance, loanPayment(l)), 0), cost: deal.cost, own: deal, back: halls.reduce((x, d) => x + oldChips(a, d), 0), weeks: deal.weeks, from: halls.reduce((x, d) => x + workOf(a, d), 0), to: r100(chips * kind.speed) };
}
export function swapChips(s: GameState, city: CityId, gpus: number, own: boolean | undefined, bank: boolean, say: Say): string | null {
  const a = s.ai, e = aiCo(s);
  if (!a || !e) return "Found an AI lab first.";
  const q = swapQuote(s, city, gpus, own);
  if (!q) return "There are no older chips to replace here.";
  const { first, during, perWeek, later } = buildPay(s, city, q.cost, q.weeks, bank, CHIP_LOAN_YEARS), no = bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (e.ledger.cash < first) return `${e.name} needs ${usd(first)} to start.`;
  // The building stays in the books; the old chips go out, and what they bring less than their worth is a loss.
  const cost = q.halls.reduce((x, d) => x + d.cost, 0), worn = q.halls.reduce((x, d) => x + d.depreciated, 0), walls = cost - worn - q.halls.reduce((x, d) => x + chipBook(d), 0);
  post(e, [["cash", q.back], ["fixed_assets", walls - cost], ["accum_depreciation", worn], ["other_income", cost - walls - worn - q.back]]);
  post(e, [["fixed_assets", first], ["cash", -first]]);
  const id = `dc${s.nextId++}`;
  for (const x of debtsOf(s, q.halls)) {
    if (x.pay > 0) { post(x.e, [["loans", x.pay], ["cash", -x.pay]]); x.l.balance -= x.pay; }
    if (x.l.balance <= 0) x.e.loans = x.e.loans.filter((l) => l !== x.l);
    else { x.l.site = id; x.l.weeklyPayment = loanPayment(x.l); }
  }
  a.datacenters = a.datacenters.filter((d) => !q.halls.includes(d));
  takeOwn(s, q.own, id, `New chips in ${CITIES[city].name}`);
  a.datacenters.push({ id, city, gpus: q.chips, status: "building", cost: q.cost + walls, depreciated: 0, swap: true, ...pick(s, own).mark, works: { weeksLeft: q.weeks, toPay: during, perWeek, later, ...(bank ? { bank } : {}) } });
  say(`🏗️ ${n(q.chips)} ${q.kind.name} chips go into your halls in ${CITIES[city].name} (${usd(q.cost)}). The old ones bring ${usd(q.back)}${q.toDebt > 0 ? `, and ${q.toDebt < q.back ? `${usd(q.toDebt)} of that` : "that"} goes to the loan on those halls` : ""}.${q.debt > 0 ? ` You keep paying the last ${usd(q.debt)} of it.` : ""}`, "good");
  return null;
}

// ───────────────────────── Chips that have to go ─────────────────────────

/** Which chips stand in a hall, as a mark you can ask for. */
export const kindMark = (d: Pick<Datacenter, "gen" | "own">): string => d.own ?? String(d.gen ?? 0);
export interface Away { halls: Datacenter[]; chips: number; kind: ChipKind; /** What they do now, in chips of the first kind, and what power and care cost a week, here and there. */ work: number; bill: Cents; there: Cents; /** What you get: for the chips and the halls, or only the empty halls when you move. */ back: Cents; own?: OwnDeal; /** Moving them: new halls there, the trucks and the work. They run here until those are ready. */ cost: Cents; weeks: number }
/** Halls that can go: they run, have no debt and are not on the move. The oldest first. */
export function spareHalls(s: GameState, city: CityId, mark?: string): Datacenter[] {
  const a = s.ai!, old = (d: Datacenter) => (d.cost ? d.depreciated / d.cost : 1);
  return a.datacenters.filter((d) => d.city === city && d.status === "online" && !d.to && !siteLoan(s, d.id) && (mark === undefined || kindMark(d) === mark)).sort((x, y) => chipIn(a, x).speed - chipIn(a, y).speed || old(y) - old(x) || y.gpus - x.gpus);
}
/** An empty hall is worth a part of what it still stands in the books for, and never nothing. */
const oldWalls = (d: Datacenter): Cents => Math.round((1 - CHIP_PART_OF_HALL) * Math.max((d.cost - d.depreciated) * 0.6, d.cost * 0.05));
const MOVING = 0.04;
/** Whole halls with one kind of chips, up to so many chips; with a city to go to, only what fits there. */
export function awayQuote(s: GameState, city: CityId, gpus: number, mark: string, to?: CityId): Away | null {
  const a = s.ai!, all = spareHalls(s, city, mark), kind = all[0] && chipIn(a, all[0]), halls: Datacenter[] = []; let chips = 0;
  if (!kind || to === city) return null;
  const most = Math.min(gpus, to ? Math.floor(campus(s, to).free / kind.slot) : Infinity);
  for (const d of all) if (chips + d.gpus <= most) { halls.push(d); chips += d.gpus; }
  if (!chips) return null;
  const deal = to && ownDeal(s, Math.round(datacenterCost(to, chips) * (1 - CHIP_PART_OF_HALL) + chips * GPU_OWN_COST * MOVING), datacenterWeeks(chips), { stone: 0.35 });
  const sum = (f: (d: Datacenter) => number) => halls.reduce((x, d) => x + f(d), 0), at = (c: CityId) => hallBill(a, { city: c, gpus: chips }, kind);
  return { halls, chips, kind, work: sum((d) => workOf(a, d)), bill: at(city), there: to ? at(to) : 0, back: sum((d) => oldWalls(d) + (to ? 0 : oldChips(a, d))), cost: deal?.cost ?? 0, weeks: deal?.weeks ?? 0, ...(deal ? { own: deal } : {}) };
}
/** Takes halls out of the books; `kept` is what the chips are still worth when they go along. */
function empty(s: GameState, a: AiState, e: Entity, halls: Datacenter[], back: Cents, kept: Cents): void {
  const cost = halls.reduce((x, d) => x + d.cost, 0), worn = halls.reduce((x, d) => x + d.depreciated, 0);
  post(e, [["cash", back], ["fixed_assets", kept - cost], ["accum_depreciation", worn], ["other_income", cost - kept - worn - back]]);
  noteMoney(s, `The empty halls in ${CITIES[halls[0]!.city].name} are sold`, back, { worn, loss: cost - kept - worn - back, line: "Buildings you build or buy" });
  a.datacenters = a.datacenters.filter((d) => !halls.includes(d));
}
/** Sells halls with their chips, or builds halls in another city for them. */
export function clearChips(s: GameState, city: CityId, gpus: number, mark: string, to: CityId | undefined, bank: boolean, say: Say): string | null {
  const a = s.ai, e = aiCo(s);
  if (!a || !e) return "Found an AI lab first.";
  if (to && !s.cities.includes(to)) return `First open ${CITIES[to].name}.`;
  const q = awayQuote(s, city, gpus, mark, to);
  if (!q) return to && spareHalls(s, city, mark).length ? `The power grid of ${CITIES[to].name} has no room for these halls.` : "There are no halls here that can go.";
  const { first, during, perWeek, later } = buildPay(s, to ?? city, q.cost, q.weeks, bank, CHIP_LOAN_YEARS), no = to && bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (to && e.ledger.cash < first) return `${e.name} needs ${usd(first)} to start.`;
  if (!to) { empty(s, a, e, q.halls, q.back, 0); say(`🖥️ ${n(q.chips)} ${q.kind.name} chips in ${CITIES[city].name} are sold, halls and all, for ${usd(q.back)}.`, "good"); return null; }
  post(e, [["fixed_assets", first], ["cash", -first]]);
  const { gen, own } = q.halls[0]!, id = `dc${s.nextId++}`;
  for (const d of q.halls) d.to = id;
  if (q.own) takeOwn(s, q.own, id, `Halls in ${CITIES[to].name}`);
  a.datacenters.push({ id, city: to, gpus: q.chips, status: "building", cost: q.cost, depreciated: 0, ...(gen ? { gen } : {}), ...(own ? { own } : {}), works: { weeksLeft: q.weeks, toPay: during, perWeek, later, ...(bank ? { bank } : {}) } });
  say(`🚚 ${n(q.chips)} ${q.kind.name} chips move from ${CITIES[city].name} to ${CITIES[to].name} (${usd(q.cost)}). They work on until the new halls are ready.`, "good");
  return null;
}
/** The new halls are ready: the chips drive over in a weekend, and the old halls are sold. */
export function chipsMoved(s: GameState, a: AiState, e: Entity, d: Datacenter, debt: string, say: Say): void {
  const halls = a.datacenters.filter((x) => x.to === d.id), back = halls.reduce((x, h) => x + oldWalls(h), 0), kept = halls.reduce((x, h) => x + chipBook(h), 0), from = halls[0]!.city;
  empty(s, a, e, halls, back, kept);
  d.cost += kept;
  say(`🚚 ${n(d.gpus)} chips from ${CITIES[from].name} now work in ${CITIES[d.city].name}. The empty halls bring ${usd(back)}.${debt}`, "good");
}

// ───────────────────────── A power park ─────────────────────────

export const parkName = (city: CityId): string => (POWER[city].own === "sun" ? "Sun park" : "Wind park");
export interface ParkPlan { cost: Cents; weeks: number; /** More chips the city can carry, and what it saves a week on the halls there now and when the city is full. */ room: number; saves: Cents; most: Cents }
export function parkPlan(s: GameState, city: CityId): ParkPlan {
  const c = campus(s, city), room = Math.round(POWER[city].room * PARK_ROOM), per = GPU_OWN_RUN * POWER_PART * POWER[city].price * (1 - PARK_BILL);
  return { cost: Math.round(POWER[city].room * PARK_COST * (0.7 + 0.3 * CITIES[city].constructionIndex)), weeks: PARK_WEEKS, room, saves: Math.round(c.used * parkFor(city, c.used) * per), most: Math.round((POWER[city].room + room) * per) };
}
export function buildPark(s: GameState, city: CityId, bank: boolean, say: Say): string | null {
  const a = s.ai, e = aiCo(s);
  if (!a || !e) return "Found an AI lab first.";
  if (!a.datacenters.some((d) => d.city === city)) return "First build a datacenter there.";
  if (parkIn(a, city)) return "There is one already.";
  const p = parkPlan(s, city), err = startWork(s, a, e, { kind: "power", city, name: `${parkName(city)} in ${CITIES[city].name}` }, p.cost, p.weeks, bank);
  if (!err) say(`🏗️ ${e.name} builds a ${parkName(city).toLowerCase()} in ${CITIES[city].name} (${usd(p.cost)}).`, "good");
  return err;
}
function startWork(s: GameState, a: AiState, e: Entity, x: Pick<LabWork, "kind" | "name"> & Partial<LabWork>, cost: Cents, weeks: number, bank: boolean): string | null {
  const { first, during, perWeek, later } = buildPay(s, x.city ?? hqCity(s), cost, weeks, bank, CHIP_LOAN_YEARS), no = bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (e.ledger.cash < first) return `${e.name} needs ${usd(first)} to start.`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  (a.extras ??= []).push({ ...x, id: `lw${s.nextId++}`, status: "building", cost, depreciated: 0, works: { weeksLeft: weeks, toPay: during, perWeek, later, ...(bank ? { bank } : {}) } });
  return null;
}

// ───────────────────────── A chip of your own ─────────────────────────

export const chipDesignCost = (s: GameState): Cents => cents(300_000_000 * (1 + 0.35 * chipShop(s).gen));
export const designNow = (a: AiState): LabWork | undefined => a.extras?.find((x) => x.kind === "design" && x.status === "building");
/** Why you can't design a chip now. */
export function designBlocked(s: GameState): string | null {
  const a = s.ai;
  if (!a) return "Found an AI lab first.";
  if (designNow(a)) return "Your people are working on one.";
  if (!a.scientist) return "Somebody has to lead it: appoint a Chief Scientist.";
  if (!bestModel(s)) return "First train a model.";
  const fleet = a.datacenters.reduce((x, d) => x + (d.status === "online" ? workOf(a, d) : 0), 0), last = ownChip(a);
  if (fleet < DESIGN_FLEET) return `For labs with ${n(DESIGN_FLEET)} chips of their own. You have ${n(fleet)}.`;
  if (last && last.gen >= chipShop(s).gen && s.week - last.week < 104) return `${last.name} is still new. Wait for the next kind in the shops.`;
  if (a.researchPoints < DESIGN_IDEAS) return `It takes ${DESIGN_IDEAS} ideas of your team. They have ${Math.floor(a.researchPoints)}.`;
  return null;
}
/** What a chip would be good for with this chief: between which speeds, and what it may bring a week from other companies. */
export function designAhead(s: GameState, aim: ChipAim): { speed: [number, number]; price: number; sales: [Cents, Cents] } {
  const A = CHIP_AIMS[aim], now = newestChip(s), mid = quality(s, 0), lo = clamp(mid - 0.1, 0.8, 1.2), hi = clamp(mid + 0.1, 0.8, 1.2), at = (q: number) => soldAt(s, { speed: now.speed * A.speed * q, slot: A.slot, aim, quality: q, gen: chipShop(s).gen });
  return { speed: [A.speed * lo, A.speed * hi], price: A.price, sales: [Math.round(at(lo) * CHIP_MARGIN), Math.round(at(hi) * CHIP_MARGIN)] };
}
const quality = (s: GameState, luck: number): number => clamp(0.84 + 0.24 * (s.ai?.scientist?.skill ?? 0.5) + luck * 0.06, 0.8, 1.2);
export function designChip(s: GameState, name: string, aim: ChipAim, bank: boolean, say: Say): string | null {
  const no = designBlocked(s), a = s.ai, e = aiCo(s), label = name.trim().slice(0, 14);
  if (no || !a || !e) return no ?? "Found an AI lab first.";
  if (!CHIP_AIMS[aim]) return "Choose what the chip has to be good at.";
  if (!label) return "Give the chip a name.";
  const err = startWork(s, a, e, { kind: "design", name: label, aim, gen: chipShop(s).gen }, chipDesignCost(s), DESIGN_WEEKS, bank);
  if (err) return err;
  a.researchPoints -= DESIGN_IDEAS;
  say(`📐 ${e.name} starts to design a chip of its own: ${label}.`, "good");
  return null;
}
/** What is left of a dollar of chips you sell. */
export const CHIP_MARGIN = 0.4;
const CHIP_SALES = cents(12_000_000);
/** What the world buys of it a week once everybody knows it: it lives as long as it beats what is in the shops. */
const soldAt = (s: GameState, c: Pick<OwnChip, "speed" | "slot" | "aim" | "quality" | "gen">): Cents => Math.round(CHIP_SALES * (1 + 0.25 * c.gen) * CHIP_AIMS[c.aim].sell * clamp((c.speed / Math.pow(c.slot, 0.35) / newestChip(s).speed - 0.55) / 0.6, 0, 1.4) * c.quality);
export const chipSales = (s: GameState): Cents => { const c = s.ai && ownChip(s.ai); return c ? Math.round(soldAt(s, c) * Math.min(1, (s.week - c.week + 1) / 26)) : 0; };

// ───────────────────────── The week ─────────────────────────

/** New kinds come to the shops, whether you buy them or not. */
export function runChipShop(s: GameState, a: AiState, e: Entity, say: Say): void {
  const rng = (what: string) => Rng.fromSeed(s.seed, `chips:${what}`), color = (k: ChipKind) => ({ icon: "🖥️", color: k.color });
  if (!a.shop) { const x = chipShop(s); a.shop = { ...x, next: s.week + rng(`first:${x.gen}`).int(60, 95) }; if (x.gen) say(`🖥️ ${CHIPS[x.gen]!.name} chips are in the shops: ${CHIPS[x.gen]!.speed} times as fast as the ones you have.`, "good"); return; }
  const shop = a.shop, next = CHIPS[shop.gen + 1];
  if (!next) return;
  if (!shop.told && shop.next - s.week <= SOON) {
    shop.told = true;
    say(`🖥️ ${next.name} chips are coming, in about half a year.`, "neutral", { headline: `${next.name} is on its way`, body: `The next kind of chip is ${(next.speed / CHIPS[shop.gen]!.speed).toFixed(1)} times as fast, and dearer too. Labs ask themselves: buy now, or wait?`, company: e.name, logo: color(next), tag: "AI", section: "coffee", importance: 72, kind: "other" });
  }
  if (s.week < shop.next) return;
  a.shop = { gen: shop.gen + 1, since: s.week, next: s.week + rng(`next:${shop.gen}`).int(...NEW_KIND) };
  say(`🖥️ ${next.name} chips are in the shops: ${(next.speed / CHIPS[shop.gen]!.speed).toFixed(1)} times as fast as ${CHIPS[shop.gen]!.name}.`, "good", { headline: `${next.name} is here`, body: `One ${next.name} chip does the work of ${next.speed} of the first kind, for the same power.`, company: e.name, logo: color(next), tag: "AI", section: "coffee", importance: 84, kind: "other" });
}
const OWN_COLORS = ["#6a4fb5", "#a14a9e", "#4d7f8f"];
/** A park or a design that is ready. */
export function workDone(s: GameState, a: AiState, e: Entity, x: LabWork, say: Say): void {
  if (x.kind === "power") { say(`⚡ The ${x.name.toLowerCase().replace(/ in .*/, "")} in ${CITIES[x.city!].name} runs. Place for ${n(Math.round(POWER[x.city!].room * PARK_ROOM))} more chips there.`, "good"); return; }
  const A = CHIP_AIMS[x.aim!], base = CHIPS[x.gen ?? 0]!, q = Math.round(quality(s, Rng.fromSeed(s.seed, `chipdesign:${x.id}`).normal(0, 1)) * 100) / 100;
  const c: OwnChip = { id: x.id, name: x.name, color: OWN_COLORS[(a.ownChips?.length ?? 0) % OWN_COLORS.length]!, aim: x.aim!, gen: x.gen ?? 0, week: s.week, quality: q, speed: Math.round(base.speed * A.speed * q * 100) / 100, price: Math.round(base.price * A.price * 100) / 100, slot: A.slot };
  (a.ownChips ??= []).push(c);
  const good = q >= 1.04 ? "better than hoped" : q >= 0.96 ? "as good as hoped" : "less good than hoped";
  say(`🎉 ${c.name} is ready, and ${good}: the work of ${c.speed} chips of the first kind.`, q >= 0.96 ? "good" : "neutral", { headline: `${e.name} makes its own chip`, body: `${c.name} is ${good}. Other companies may buy it too.`, company: e.name, logo: { icon: "🖥️", color: c.color }, tag: "AI", badge: "you", section: "coffee", importance: 94, kind: "other" });
}
/** What you sell of your own chip, and what making it costs. */
export function sellChips(s: GameState, e: Entity, pnl: Pnl): { sales: Cents; costs: Cents } {
  const sales = chipSales(s);
  if (sales <= 0) return { sales: 0, costs: 0 };
  const costs = Math.round(sales * (1 - CHIP_MARGIN));
  post(e, [["cash", sales], ["revenue", -sales]], pnl);
  expense(e, "cogs", costs, pnl);
  return { sales, costs };
}
export const extraWear = (x: LabWork): Cents => Math.round(x.cost / (x.kind === "power" ? PARK_WEAR : DESIGN_WEAR));
/** What other companies pay a week for this many idle chips together. */
export const sparePay = (chips: number, each: Cents): Cents => Math.round(chips <= SPARE_MARKET ? chips * each : SPARE_MARKET * each * Math.sqrt(chips / SPARE_MARKET));
/** What a hall is made of, as parts of its price: chips, and steel and cement for the walls. The rest is wires, cooling and work. */
export const hallUses = (kind: ChipKind): Uses => { const c = CHIP_PART_OF_HALL * kind.price, all = 1 - CHIP_PART_OF_HALL + c; return { chips: c / all, stone: 0.14 / all }; };
/** The same hall, with what your own factories can do for it. */
export const hallDeal = (s: GameState, city: CityId, gpus: number, kind: ChipKind): OwnDeal => ownDeal(s, hallCost(city, gpus, kind), datacenterWeeks(gpus), hallUses(kind));
/** The price of a new hall with these chips. */
export const hallCost = (city: CityId, gpus: number, kind: ChipKind): Cents => Math.round(datacenterCost(city, gpus) * (1 - CHIP_PART_OF_HALL + CHIP_PART_OF_HALL * kind.price));
/** What 1,000 more of work (chips of the first kind) costs in the cheapest new hall you could build, or null when no city has room. */
export function newHallPrice(s: GameState, own?: boolean): Cents | null {
  const kind = chipChoice(s, own), size = 25_000, open = s.cities.filter((c) => !gridFull(s, c, size, kind));
  return open.length ? Math.round(Math.min(...open.map((c) => hallCost(c, size, kind))) / ((size * kind.speed) / 1000)) : null;
}
export const chipMark = (s: GameState, own?: boolean): Pick<Datacenter, "gen" | "own"> => pick(s, own).mark;
