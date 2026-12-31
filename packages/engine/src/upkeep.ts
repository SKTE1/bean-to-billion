import { CITIES } from "./data/cities";
import { trailing } from "./credit";
import { groupMoney, managersPay } from "./groupCash";
import { FACILITIES, FACILITY_IDS, addFacility, facilityCost, hotelCo, hotelQuality, hotelWeek, hotels, recommendedHotelStaff, type FacilityId, type Hotel } from "./hotel";
import { expense } from "./ledger";
import type { Cents } from "./money";
import { KINDS, MODULES, TIERS, buildings, potentialRentWeek, propertyCo, renovate, renovationCost, targetOccupancy, yearlyCosts, type Building, type BuildingTier, type ModuleId } from "./property";
import { Rng } from "./rng";
import { FIND_WEEKS, bossChoices, clamp, fmtM, type Boss } from "./sisters";
import type { Account, Entity, GameState, NewsItem } from "./types";

/**
 * The head of upgrades: one for your hotels and one for your buildings. Every month they go round all of them and have the
 * upgrades done that pay for themselves within a few years, best first, from a part of what the company earns. Nothing is ever borrowed for it.
 */
type Say = (t: string, tone: NewsItem["tone"]) => void;
type Pnl = Partial<Record<Account, Cents>>;

export type CareOf = "hotels" | "property";
export interface CareJob { week: number; id: string; name: string; what: string; cost: Cents; /** What it brings a week, once it runs. */ gain: Cents }
export interface Care { boss: Boss | null; /** Part of the profit of a year that may go into upgrades. */ share: number; jobs: CareJob[] }
export type CareDecision = { type: "hireCare"; of: CareOf; bossId: string } | { type: "fireCare"; of: CareOf } | { type: "setCare"; of: CareOf; share: number };

/** Only what is earned back in this many years gets done. */
export const CARE_YEARS = 5;
const EVERY = 4;
export const CARE_SHARES = [0.1, 0.25, 0.5] as const;

/** Something that would make a hotel or a building better, and what it does. */
export interface Upgrade { id: string; name: string; what: string; key: string; module?: ModuleId; tier?: BuildingTier; facility?: FacilityId; cost: Cents; /** To pay on the day the work starts. */ first: Cents; /** Rent you miss while the builders are in. */ missed: Cents; gain: Cents; /** Until it is earned back. */ years: number }

const holder = (s: GameState, of: CareOf): { care?: Care } | undefined => (of === "hotels" ? s.hotelGroup : s.property);
const companyOf = (s: GameState, of: CareOf): Entity | undefined => (of === "hotels" ? hotelCo(s) : propertyCo(s));
export const careOf = (s: GameState, of: CareOf): Care => holder(s, of)?.care ?? { boss: null, share: CARE_SHARES[1], jobs: [] };
const back = (cost: Cents, gain: Cents) => (gain > 0 ? cost / (gain * 52) : Infinity);

// ───────────────────────── What an upgrade brings ─────────────────────────

/** Rent less costs in a week, once the tenants have settled. */
const rentLess = (s: GameState, b: Building): number => {
  const potential = potentialRentWeek(s, b), rent = potential * targetOccupancy(s, b);
  return rent * (b.agent ? 0.97 : 1) - yearlyCosts(b, potential * 52) / 52;
};
/** Rent you miss: while the builders are in, tenants leave, and afterwards the space has to fill again. */
function missedRent(s: GameState, b: Building, weeks: number): Cents {
  const goal = targetOccupancy(s, b), step = b.agent ? 0.06 : 0.035, rent = potentialRentWeek(s, b);
  let occ = goal, lost = 0;
  for (let w = 0; w < weeks + 12; w++) { const to = w < weeks ? goal * 0.7 : goal; occ += clamp(to - occ, -step / 2, step); lost += (goal - occ) * rent; }
  return Math.round(lost);
}
function forBuilding(s: GameState, b: Building): Upgrade[] {
  if (b.status !== "let" || b.kind === "retail" || b.works || b.forSale) return [];
  const now = rentLess(s, b), options: { module?: ModuleId; tier?: BuildingTier }[] = [...KINDS[b.kind].modules.filter((m) => !b.modules.includes(m)).map((module) => ({ module })), ...([2, 3, 4] as const).filter((t) => t > b.tier).map((tier) => ({ tier }))];
  return options.map((o) => {
    const { cost, weeks } = renovationCost(s, b, o), missed = missedRent(s, b, weeks), gain = Math.round(rentLess(s, { ...b, modules: o.module ? [...b.modules, o.module] : b.modules, tier: o.tier ?? b.tier, buildCost: b.buildCost + cost }) - now);
    return { id: b.id, name: b.name, what: o.module ? MODULES[o.module].label : `${TIERS[o.tier!].label} finish`, key: o.module ?? `tier${o.tier}`, ...o, cost, first: Math.round(cost * 0.2), missed, gain, years: back(cost + missed, gain) };
  });
}

/** What a hotel leaves in a week over a whole year, once the guests know it as it is. */
function hotelLeaves(s: GameState, h: Hotel): number {
  const x: Hotel = { ...h, awareness: Math.max(0.6, h.awareness), reviewCount: Math.max(50, h.reviewCount) }, tax = 1 + CITIES[h.city].salesTaxFoodService, usual = h.history.at(-1)?.occupancy ?? 0.7;
  x.staff = recommendedHotelStaff(x, usual); x.rating = clamp(1 + 4.3 * Math.pow(hotelQuality(s, x, usual), 0.8), 1, 5);
  let sum = 0;
  for (let i = 0; i < 13; i++) { const w = hotelWeek(s, x, s.week + i * 4, x.awareness); sum += (w.roomRevenue + w.extraRevenue) / tax - w.costs - w.staffCost; }
  return sum / 13;
}
function forHotel(s: GameState, h: Hotel): Upgrade[] {
  if (h.status !== "open" || h.works) return [];
  const now = hotelLeaves(s, h);
  return FACILITY_IDS.filter((f) => !h.facilities.includes(f) && FACILITIES[f].minStars <= h.stars).map((facility) => {
    const cost = facilityCost(h, facility), gain = Math.round(hotelLeaves(s, { ...h, facilities: [...h.facilities, facility], buildCost: h.buildCost + cost }) - now);
    return { id: h.id, name: h.name, what: FACILITIES[facility].label, key: facility, facility, cost, first: cost, missed: 0, gain, years: back(cost, gain) };
  });
}

/** Everything that could be made better, what pays back fastest first. */
export const upgradesFor = (s: GameState, of: CareOf): Upgrade[] =>
  (of === "hotels" ? hotels(s).flatMap((h) => forHotel(s, h)) : buildings(s).flatMap((b) => forBuilding(s, b))).sort((a, b) => a.years - b.years);
/** What is worth doing: one job at a time in every hotel or building. */
export function worthDoing(s: GameState, of: CareOf, all = upgradesFor(s, of)): Upgrade[] {
  const seen = new Set<string>();
  return all.filter((u) => u.years <= CARE_YEARS && !seen.has(u.id) && !!seen.add(u.id));
}

// ───────────────────────── The money ─────────────────────────

/** What may go into upgrades: a year's worth, what of it is gone, and what is left now. */
export function careBudget(s: GameState, of: CareOf, share = careOf(s, of).share): { year: Cents; spent: Cents; left: Cents } {
  const e = companyOf(s, of), t = e ? trailing(e) : undefined, year = t && t.weeks >= 8 ? Math.max(0, Math.round(t.ebitda * share)) : 0;
  const spent = careOf(s, of).jobs.reduce((a, j) => a + (j.week > s.week - 52 ? j.cost : 0), 0);
  return { year, spent, left: Math.max(0, year - spent) };
}
/** How many jobs somebody can look after at the same time. With many places they have a team: about one more for every ten. */
export const careHands = (skill: number, places = 0) => 1 + Math.floor(skill * 5) + Math.floor((skill * places) / 9);

const sites = (s: GameState, of: CareOf) => (of === "hotels" ? hotels(s).filter((h) => h.status === "open").length : buildings(s).filter((b) => b.status === "let" && b.kind !== "retail").length);
/** Jobs the head of upgrades can have going at once here. */
export const careTeam = (s: GameState, of: CareOf): number => careHands(careOf(s, of).boss?.skill ?? 0, sites(s, of));
export const carePay = (s: GameState, of: CareOf) => (skill: number) => (3_000 + 8_500 * skill * skill) * (1 + 0.03 * Math.min(40, sites(s, of)));
export const careChoices = (s: GameState, of: CareOf): Boss[] => { const b = careOf(s, of).boss; return bossChoices(s, `care:${of}`, carePay(s, of), b ? [b.id] : []); };

export function applyCare(s: GameState, d: CareDecision, say: Say): string | null {
  const H = holder(s, d.of), e = companyOf(s, d.of);
  if (!H || !e) return "Company not found.";
  const c = (H.care ??= careOf(s, d.of));
  if (d.type === "setCare") { c.share = clamp(d.share, 0, 0.5); return null; }
  if (d.type === "fireCare") {
    if (!c.boss) return "Nobody to let go.";
    expense(e, "wages", c.boss.salaryWeek * 8); say(`👋 ${c.boss.name} no longer looks after the upgrades of ${e.name}.`, "neutral"); c.boss = null;
    return null;
  }
  const b = careChoices(s, d.of).find((x) => x.id === d.bossId);
  if (!b) return "That person has taken another job.";
  if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
  if (c.boss) expense(e, "wages", c.boss.salaryWeek * 8);
  expense(e, "fees", b.salaryWeek * FIND_WEEKS);
  c.boss = { ...b, since: s.week }; say(`🤝 ${b.name} looks after the upgrades of ${e.name} from now on.`, "good");
  return null;
}

/** Every week the wage; once a month a round past everything you own. */
export function runCare(s: GameState, of: CareOf, pnl: Pnl, say: Say): void {
  const H = holder(s, of), c = H?.care, e = companyOf(s, of);
  if (!c?.boss || !e || e.bankrupt) return;
  expense(e, "wages", c.boss.salaryWeek, pnl);
  c.jobs = c.jobs.filter((j) => j.week > s.week - 104);
  if (s.week % EVERY !== 0) return;
  const { skill, name } = c.boss, busy = new Set([...hotels(s).filter((h) => h.works && h.status === "open"), ...buildings(s).filter((b) => b.works && b.status === "let")].map((x) => x.id));
  let hands = careTeam(s, of) - c.jobs.filter((j) => j.week > s.week - 40 && busy.has(j.id)).length, left = careBudget(s, of).left;
  if (hands <= 0 || left <= 0) return;
  // Somebody who is less good at it judges less well what an upgrade will bring.
  const guess = (u: Upgrade) => { const x = Rng.fromSeed(s.seed, `care:${u.id}:${u.key}:${Math.floor(s.week / 26)}`).range(-1, 1) * (1 - skill) * 0.7; return u.gain > 0 ? u.years / (1 + x) : Infinity; };
  const list = upgradesFor(s, of).map((u) => ({ ...u, years: guess(u) })).sort((a, b) => a.years - b.years), begun: Upgrade[] = [];
  for (const u of worthDoing(s, of, list)) {
    if (hands <= 0) break;
    // Never more than a tenth of what the whole group has on the balance.
    if (u.cost > left || u.cost > groupMoney(s) * 0.1 || !managersPay(s, e, u.first)) continue;
    const no = of === "hotels" ? addFacility(s, u.id, u.facility!, () => {}) : renovate(s, u.id, { module: u.module, tier: u.tier }, () => {});
    if (no) continue;
    c.jobs.push({ week: s.week, id: u.id, name: u.name, what: u.what, cost: u.cost, gain: u.gain }); begun.push(u); left -= u.cost; hands--;
  }
  if (begun.length) say(`🔨 ${name} starts ${begun.length === 1 ? `an upgrade for ${fmtM(begun[0]!.cost)}` : `${begun.length} upgrades for ${fmtM(begun.reduce((a, u) => a + u.cost, 0))}`}: ${begun.slice(0, 3).map((u) => `${u.what.toLowerCase()} at ${u.name}`).join(", ")}${begun.length > 3 ? " and more" : ""}.`, "neutral");
}
