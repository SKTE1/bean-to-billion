import { hard } from "./crisisdata";
import { perkPays } from "./aiperks";
import { METERS_PER_UNIT, planFor, uv, type LandmarkId } from "@b2b/plan";
import type { FeatureCtx, Say } from "./features";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { chainDef } from "./rivals";
import { economyDemand } from "./economy";
import { annuityWeeklyPayment } from "./finance";
import { raiseAbout, raiseCash } from "./groupCash";
import { lotOf } from "./lots";
import { valuation } from "./ownership";
import { mortgageRate, propertyCo } from "./property";
import { seasonFactor } from "./shop";
import type { CityId, Entity, GameState, Loan, SegmentId } from "./types";

export type { LandmarkId } from "@b2b/plan";

/**
 * The sights of the ten cities. They draw tourists to the streets around them, landlords there ask more, and a
 * large group can buy a long concession: the city stays the owner, you run the place and keep what is left.
 */
export interface MonumentDef {
  id: LandmarkId; city: CityId; name: string;
  /** When it was built, as shown. */ built: string;
  about: string;
  /** 0..1: known in the neighbourhood … known all over the world. */ fame: number;
  /** People who come to see it in an average year. */ visitors: number;
  /** Normal ticket in dollars (going in, going up, a tour). */ ticket: number;
  /** Length of the concession. */ years: number;
}

type Row = [LandmarkId, string, string, number, number, number, number, string];
const def = (city: CityId, ...xs: Row[]) => xs.map(([id, name, built, fame, thousands, ticket, years, about]) => [id, { id, city, name, built, about, fame, visitors: thousands * 1000, ticket, years }] as const);
export const MONUMENTS = Object.fromEntries([
  ...def("lisbon",
    ["belem_tower", "Belém Tower", "1519", 0.7, 850, 9, 60, "A white fortress with its feet in the river. Ships once left from here for the other side of the world."],
    ["castle_hill", "São Jorge Castle", "11th century", 0.65, 1500, 14, 75, "Old walls on the highest hill, with peacocks and the best view over the roofs."],
    ["triumph_arch", "Rua Augusta Arch", "1875", 0.55, 1100, 6, 50, "The gate between the river square and the shopping streets. A lift takes you to the top."]),
  ...def("madrid",
    ["royal_palace", "Royal Palace", "1764", 0.7, 1700, 16, 75, "More than three thousand rooms, and still used for state visits. Few palaces in Europe are larger."],
    ["alcala_gate", "Puerta de Alcalá", "1778", 0.5, 750, 8, 50, "Five arches in the middle of the traffic. Everybody in town meets here."],
    ["crystal_palace", "Crystal Palace", "1887", 0.45, 900, 7, 50, "A house of glass and iron beside a pond in the park. It holds art and a lot of light."]),
  ...def("brussels",
    ["atomium", "Nine Spheres", "1958", 0.6, 800, 17, 60, "Nine shining balls joined by tubes, made for a world fair and too loved to take down."],
    ["town_hall", "Old Town Hall", "1455", 0.6, 1200, 9, 75, "A lace of stone on the main square, with a tower that is not quite in the middle."],
    ["jubilee_arch", "Jubilee Arch", "1905", 0.35, 500, 8, 40, "Three arches with four bronze horses on top, at the edge of a quiet park."]),
  ...def("osaka",
    ["osaka_castle", "Osaka Castle", "1583, rebuilt 1931", 0.75, 2500, 9, 75, "Green roofs and golden fish behind a wide moat. In spring the whole city comes for the blossom."],
    ["billiken_tower", "Lucky Tower", "1912, rebuilt 1956", 0.55, 1300, 9, 50, "Neon, fried snacks and a smiling god on the top floor. Rub his feet for luck."],
    ["harbor_wheel", "Harbour Wheel", "1997", 0.4, 800, 8, 40, "A big wheel by the bay. Its lights tell the weather for tomorrow."]),
  ...def("dubai",
    ["needle_tower", "The Needle", "2010", 0.95, 2600, 42, 99, "The tallest building in the world. From the top you see the desert and the sea at the same time."],
    ["sail_hotel", "Sail Hotel", "1999", 0.75, 900, 60, 80, "A white sail on an island of its own. Most people come for the photo, some for tea."],
    ["golden_frame", "Golden Frame", "2018", 0.45, 1000, 14, 40, "A golden picture frame of 150 metres: the old town on one side, the new one on the other."]),
  ...def("paris",
    ["iron_tower", "Eiffel Tower", "1889", 1, 5600, 29, 99, "Built for twenty years and never taken down. The most visited tower on earth."],
    ["star_arch", "Arc de Triomphe", "1836", 0.8, 1900, 17, 75, "Twelve avenues meet at its feet. 284 steps lead to the best view of them."],
    ["cathedral", "Notre-Dame", "1345", 0.9, 5000, 10, 99, "Eight centuries old, burnt and built up again. The heart of the city, on its island."]),
  ...def("sydney",
    ["opera_house", "Opera House", "1973", 0.95, 3000, 30, 99, "White sails of tile on the harbour. Forty shows a week, and a crowd on the steps every evening."],
    ["harbour_bridge", "Harbour Bridge", "1932", 0.8, 900, 65, 75, "The locals call it the coat hanger. The brave climb over the top."],
    ["sydney_tower", "Sky Tower", "1981", 0.4, 750, 20, 40, "A golden basket on a long stalk, high above the shops."]),
  ...def("london",
    ["clock_tower", "Big Ben", "1859", 0.95, 2600, 28, 99, "The clock the world sets its watch by. The name is really that of the bell."],
    ["tower_bridge", "Tower Bridge", "1894", 0.85, 1900, 17, 75, "Two towers, a road that opens for ships, and a glass floor high above the water."],
    ["river_wheel", "River Wheel", "2000", 0.65, 2400, 36, 50, "Half an hour for one turn, with the whole city below. It was meant to stay five years."]),
  ...def("los_angeles",
    ["observatory", "Hill Observatory", "1935", 0.6, 1500, 12, 60, "Domes on a hill, a big telescope for everyone, and the city lights below."],
    ["pier_wheel", "Pier Wheel", "1996", 0.6, 1700, 14, 40, "A wheel on a wooden pier, turning on sunshine. It has been in more films than most actors."],
    ["city_hall", "City Hall", "1928", 0.35, 500, 11, 50, "For forty years nothing in town was allowed to be taller. The view from the top is still a secret tip."]),
  ...def("new_york",
    ["liberty_statue", "Statue of Liberty", "1886", 1, 3900, 26, 99, "A gift that came in 350 pieces. She has welcomed every ship since."],
    ["empire_tower", "Empire Tower", "1931", 0.9, 2700, 46, 99, "Built in thirteen months, and for forty years the tallest in the world. Its top glows in a new colour every night."],
    ["brooklyn_bridge", "Brooklyn Bridge", "1883", 0.8, 1800, 24, 75, "Stone gates and steel strings. Walk over it at sunset, everyone does."]),
]) as Record<LandmarkId, MonumentDef>;

export const monumentsIn = (city: CityId): MonumentDef[] => Object.values(MONUMENTS).filter((m) => m.city === city);
export const fameWord = (m: MonumentDef) => (m.fame >= 0.9 ? "Known all over the world" : m.fame >= 0.7 ? "Famous far abroad" : m.fame >= 0.5 ? "Known across the country" : "A favourite of the city");

// ───────────────────────── State ─────────────────────────

export type TicketLevel = "low" | "normal" | "high";
/** What a ticket price does: to the price, to the share of visitors who go in, and to how many come at all. */
export const TICKETS: Record<TicketLevel, { label: string; price: number; inside: number; visitors: number; text: string }> = {
  low: { label: "Friendly", price: 0.7, inside: 1.25, visitors: 1.08, text: "You earn less, but more people come, also to the streets around." },
  normal: { label: "Normal", price: 1, inside: 1, visitors: 1, text: "What visitors expect to pay." },
  high: { label: "High", price: 1.35, inside: 0.82, visitors: 0.94, text: "You earn more, but some visitors stay away, also from the streets around." },
};

export interface MonumentWeek { week: number; visitors: number; revenue: Cents; result: Cents }
export interface Concession {
  since: number;
  /** What it cost, with a restoration and your café in it: written off over the years of the concession. */
  cost: Cents;
  writtenOff: Cents;
  /** Last week of the concession. */
  until: number;
  ticket: TicketLevel;
  /** Your own café on the ground floor. */
  cafe?: boolean;
  /** Weeks of restoration to go. */
  works?: number;
  restored?: boolean;
  /** Loan of the city, when you pay in parts. */
  loan?: string;
  history: MonumentWeek[];
}

/** Stored in the save. */
export interface MonumentState { owned: Partial<Record<LandmarkId, Concession>> }

export type MonumentDecision =
  | { type: "buyMonument"; id: LandmarkId; /** Pay a part now, the rest over the years. */ parts?: boolean }
  | { type: "setMonument"; id: LandmarkId; ticket: TicketLevel }
  | { type: "monumentCafe"; id: LandmarkId }
  | { type: "restoreMonument"; id: LandmarkId }
  | { type: "payMonument"; id: LandmarkId }
  | { type: "extendMonument"; id: LandmarkId; parts?: boolean }
  | { type: "leaveMonument"; id: LandmarkId };

export function ensureMonuments(s: GameState): void { s.monuments ??= { owned: {} }; }
export const concessionOf = (s: GameState, id: LandmarkId): Concession | undefined => s.monuments?.owned[id];
export const ownedIds = (s: GameState) => Object.keys(s.monuments?.owned ?? {}) as LandmarkId[];

// ───────────────────────── The streets around it ─────────────────────────

/** How far a sight is felt: 17 units on the map, about 270 m from its walls. */
const REACH = 17;
/** Several sights together never add more than this. */
export const SIGHTS_MAX = 0.4;
/** Extra passers-by right at the foot. */
export const pullOf = (m: MonumentDef) => 0.06 + 0.24 * m.fame;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** Units from a point to the walls of a sight, and the way there on the screen. */
function away(id: LandmarkId, at: { x: number; z: number }) {
  const l = planFor(MONUMENTS[id].city).landmarks.find((x) => x.id === id);
  if (!l) return null;
  const dx = at.x - l.x, dz = at.z - l.z, c = Math.cos(l.rot), n = Math.sin(l.rot);
  const d = Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - l.w / 2), Math.max(0, Math.abs(dx * n + dz * c) - l.d / 2));
  return { d, dx, dz };
}

/** Whether more or fewer people than usual come: ticket price, restoration. */
const drawOf = (o: Concession | undefined) => (o ? TICKETS[o.ticket].visitors * (o.works ? 0.7 : o.restored ? 1.15 : 1) : 1);

type Spot = { city: CityId; lot?: string };
export interface SightEffect { id: LandmarkId; name: string; pct: number; metres: number }

/** The sights that bring people to a spot, strongest first. */
export function sightsNear(s: GameState, p: Spot): SightEffect[] {
  const lot = lotOf(p);
  if (!lot) return [];
  const out: SightEffect[] = [];
  for (const m of monumentsIn(p.city)) {
    const a = away(m.id, lot);
    if (!a || a.d >= REACH) continue;
    const fall = 1 - (a.d / REACH) ** 2;
    out.push({ id: m.id, name: m.name, pct: pullOf(m) * fall * fall * drawOf(concessionOf(s, m.id)), metres: Math.max(10, Math.round((a.d * METERS_PER_UNIT) / 10) * 10) });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/** Factor on the people passing a spot thanks to the sights nearby (1 = none near). */
export const sightsFactor = (s: GameState, p: Spot): number => 1 + Math.min(SIGHTS_MAX, sightsNear(s, p).reduce((a, x) => a + x.pct, 0));
/** Factor on the rent landlords ask at a spot: they want a good half of the advantage. */
export const sightsRent = (s: GameState, p: Spot): number => 1 + (sightsFactor(s, p) - 1) * 0.6;

/** Why more people pass here, in words: "+18% from Belém Tower, 90 m". Null when no sight is near enough to notice. */
export function sightsWhy(s: GameState, p: Spot): { pct: number; text: string; sights: SightEffect[] } | null {
  const pct = sightsFactor(s, p) - 1, sights = sightsNear(s, p).filter((x) => x.pct >= 0.005);
  if (pct < 0.005 || !sights.length) return null;
  return { pct, sights, text: `+${Math.round(pct * 100)}% from ${sights.map((x) => `${x.name}, ${x.metres} m`).join(" and ")}` };
}

/** Who passes a spot: the people a sight brings are tourists above all. Shares add up to 1, like the mix they start from. */
export function crowdMix(s: GameState, p: Spot, mix: Record<SegmentId, number>): Record<SegmentId, number> {
  const f = sightsFactor(s, p);
  if (f === 1) return mix;
  return Object.fromEntries((Object.entries(mix) as [SegmentId, number][]).map(([k, v]) => [k, (v + (f - 1) * (0.4 * v + (k === "tourists" ? 0.6 : 0))) / f])) as Record<SegmentId, number>;
}

const WAYS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
export interface Neighbour { id: string; kind: "shop" | "restaurant" | "hotel" | "building" | "listing" | "plot" | "forSale" | "rival"; name: string; metres: number; /** Seen from the sight, up on the map is north. */ way: string; pct: number; /** Extra guests a day thanks to the sight (your open cafés). */ guests?: number; rent?: Cents; m2?: number }

/** What lies in the streets around a sight, nearest first. */
export function neighboursOf(s: GameState, id: LandmarkId): Neighbour[] {
  const city = MONUMENTS[id].city, out: Neighbour[] = [];
  const add = (p: Spot & { id: string }, x: Omit<Neighbour, "id" | "metres" | "way" | "pct">) => {
    const lot = p.city === city ? lotOf(p) : undefined, a = lot && away(id, lot);
    if (!a || a.d >= REACH) return;
    const pct = sightsNear(s, p).find((e) => e.id === id)?.pct ?? 0;
    if (pct < 0.005) return;
    const [u, v] = uv(a.dx, a.dz);
    out.push({ id: p.id, metres: Math.max(10, Math.round((a.d * METERS_PER_UNIT) / 10) * 10), way: WAYS[(Math.round(Math.atan2(v, u) / (Math.PI / 4)) + 8) % 8]!, pct, ...x });
  };
  for (const x of Object.values(s.shops)) if (x.status !== "closed") {
    const k = x.history.at(-1), all = sightsFactor(s, x), own = sightsNear(s, x).find((e) => e.id === id)?.pct ?? 0;
    add(x, { kind: "shop", name: x.name, guests: k ? Math.round((k.visits / 7) * (Math.min(own, all - 1) / all)) : undefined });
  }
  for (const x of Object.values(s.restaurants ?? {})) if (x.status !== "closed") add(x, { kind: "restaurant", name: x.name });
  for (const x of Object.values(s.hotels ?? {})) if (x.status !== "closed") add(x, { kind: "hotel", name: x.name });
  for (const x of Object.values(s.buildings ?? {})) if (x.status !== "sold" && !x.tenant) add(x, { kind: "building", name: x.name });
  for (const x of s.listings) add(x, { kind: "listing", name: x.address, rent: x.rentPerWeek, m2: x.sizeM2 });
  for (const x of s.landPlots) add(x, { kind: "plot", name: x.address, rent: x.price, m2: x.sizeM2 });
  for (const x of s.property?.listings ?? []) add(x, { kind: "forSale", name: x.address, rent: x.price, m2: x.m2 });
  for (const c of Object.values(s.rivalChains ?? {})) if (c.status === "active") for (const x of c.stores) add(x, { kind: "rival", name: chainDef(c.id)?.name ?? c.name });
  return out.sort((a, b) => a.metres - b.metres);
}

// ───────────────────────── Visitors and money ─────────────────────────

const INSIDE = 0.45; // share of the visitors who buy a ticket at the normal price
const SHOP_SPEND = 1.8; // dollars a visitor leaves in the museum shop
const CITY_SHARE = 0.4; // of the tickets goes to the city
const EVENTS = 0.12; // evenings, weddings, film crews: on top of tickets and shop
const CAFE_VISIT = 0.07; // share of the visitors who sit down in your café
export const DOWN = 0.4;
export const PART_YEARS = 25;
export const RESTORE_WEEKS = 26;

const TOURIST_MEAN = 12.3 / 12;

/** Visitors in a week: the season, the economy and what the one who runs it does. */
export const monumentVisitors = (s: GameState, id: LandmarkId, week = s.week, o = concessionOf(s, id)): number => {
  const m = MONUMENTS[id];
  return Math.round((m.visitors / 52) * (seasonFactor(CITIES[m.city], week, "tourists") / TOURIST_MEAN) * economyDemand(s, m.city, "tourists") * hard(s, "sights") * drawOf(o));
};
/** High, low or middle season for its visitors. */
export const monumentSeason = (city: CityId, week: number): "high" | "low" | "middle" => { const f = seasonFactor(CITIES[city], week, "tourists"); return f >= 1.15 ? "high" : f <= 0.85 ? "low" : "middle"; };

export interface MonumentMoney { visitors: number; tickets: Cents; shop: Cents; events: Cents; cafe: Cents; revenue: Cents; city: Cents; staff: Cents; upkeep: Cents; goods: Cents; result: Cents }

/** Money of one week with this many visitors. No booking: used by the week, the forecast and the price. */
function moneyFor(m: MonumentDef, visitors: number, ticket: TicketLevel, cafe: boolean, mood = 1): MonumentMoney {
  const t = TICKETS[ticket], base = (m.visitors / 52) * (INSIDE * m.ticket + SHOP_SPEND) * (1 + EVENTS), full = visitors / (m.visitors / 52);
  const tickets = cents(visitors * INSIDE * t.inside * m.ticket * t.price), shop = cents(visitors * SHOP_SPEND);
  const events = cents(base * (EVENTS / (1 + EVENTS)) * mood);
  const spend = cafe ? cents(visitors * CAFE_VISIT * CITIES[m.city].cappuccinoPrice * 1.7) : 0;
  const city = Math.round(tickets * CITY_SHARE), upkeep = cents(base * 0.15);
  const staff = cents(base * (0.1 + 0.1 * full)) + Math.round(spend * 0.4), goods = Math.round(shop * 0.45) + Math.round(spend * 0.28);
  const revenue = tickets + shop + events + spend;
  return { visitors: Math.round(visitors), tickets, shop, events, cafe: spend, revenue, city, staff, upkeep, goods, result: revenue - city - staff - upkeep - goods };
}

const nice = (c: Cents) => { const step = c >= 100_000_000_00 ? 5_000_000_00 : 1_000_000_00; return Math.round(c / step) * step; };

/** What the city asks: an average year's result against 6.5% for a local sight and 4.5% for a world wonder. */
export function monumentPrice(id: LandmarkId): Cents {
  const m = MONUMENTS[id];
  return nice((moneyFor(m, m.visitors / 52, "normal", false).result * 52) / (0.065 - 0.02 * m.fame));
}
export const restorePrice = (id: LandmarkId): Cents => Math.round((monumentPrice(id) * 0.08) / 100_000_00) * 100_000_00;
export const monumentCafePrice = (id: LandmarkId): Cents => {
  const m = MONUMENTS[id], a = moneyFor(m, m.visitors / 52, "normal", true).result - moneyFor(m, m.visitors / 52, "normal", false).result;
  return Math.max(1, Math.round((a * 52 * 2.5) / 50_000_00)) * 50_000_00;
};

export type MonumentPlan = Pick<Concession, "ticket" | "cafe" | "restored">;

/** A year with these choices, through the seasons, in the economy of today. */
export function monumentForecast(s: GameState, id: LandmarkId, plan: MonumentPlan = concessionOf(s, id) ?? { ticket: "normal" }) {
  const m = MONUMENTS[id], o = concessionOf(s, id);
  const as: Concession = { since: s.week, cost: 0, writtenOff: 0, until: 0, history: [], ticket: plan.ticket, restored: plan.restored };
  const sum: MonumentMoney = { visitors: 0, tickets: 0, shop: 0, events: 0, cafe: 0, revenue: 0, city: 0, staff: 0, upkeep: 0, goods: 0, result: 0 };
  for (let w = 0; w < 52; w++) {
    const x = moneyFor(m, monumentVisitors(s, id, s.week + w, as), plan.ticket, !!plan.cafe, economyDemand(s, m.city, "office"));
    for (const k of Object.keys(sum) as (keyof MonumentMoney)[]) sum[k] += x[k];
  }
  const paid = (o?.cost ?? monumentPrice(id)) + (plan.restored && !o?.restored ? restorePrice(id) : 0) + (plan.cafe && !o?.cafe ? monumentCafePrice(id) : 0);
  const writeOff = o ? Math.round(((o.cost - o.writtenOff) / Math.max(52, o.until - s.week)) * 52) : Math.round(paid / m.years);
  return { ...sum, paid, writeOff, yieldPct: sum.result / paid };
}

// ───────────────────────── The concession ─────────────────────────

const fmt = (c: Cents) => (c >= 1_000_000_000_00 ? `$${(c / 1_000_000_000_00).toFixed(2)}B` : Math.abs(c) >= 1_000_000_00 ? `$${(c / 1_000_000_00).toFixed(1).replace(/\.0$/, "")}M` : `$${Math.round(c / 100).toLocaleString("en-US")}`);

/** The city only talks to groups worth at least twice the price. */
export const groupNeeded = (id: LandmarkId): Cents => monumentPrice(id) * 2;

/** Why you cannot buy it yet, or null. */
export function monumentBlocked(s: GameState, id: LandmarkId): string | null {
  const m = MONUMENTS[id], worth = valuation(s).equity;
  if (concessionOf(s, id)) return "You already run it.";
  if (worth < groupNeeded(id)) return `The city wants a strong partner: a group worth ${fmt(groupNeeded(id))}. Yours is worth ${fmt(worth)}.`;
  if (!s.cities.includes(m.city)) return `Open ${CITIES[m.city].name} first: the city only deals with companies that are there.`;
  const e = propertyCo(s);
  if (!e || e.bankrupt) return "Your property company would run it. Found one first.";
  return null;
}

/** What a concession is worth on the books: what it cost, minus what is written off. */
export const concessionValue = (o: Concession): Cents => Math.max(0, o.cost - o.writtenOff);
export const monumentsValue = (s: GameState): Cents => ownedIds(s).reduce((a, id) => a + concessionValue(concessionOf(s, id)!), 0);
/** Result of all your monuments last week. */
export const monumentsResult = (s: GameState): Cents => ownedIds(s).reduce((a, id) => a + (concessionOf(s, id)!.history.at(-1)?.result ?? 0), 0);
export const monumentLoan = (s: GameState, id: LandmarkId): Loan | undefined => { const l = concessionOf(s, id)?.loan; return l ? propertyCo(s)?.loans.find((x) => x.id === l) : undefined; };
/** When you leave early, the city pays back this part of what is not written off. */
export const LEAVE_SHARE = 0.85;

export const brandBonus = (m: MonumentDef) => 0.01 + 0.03 * m.fame;
/** The name of your group on a sight: a few more guests for all your cafés in that city. */
function setBrand(s: GameState): void {
  s.modifiers = s.modifiers.filter((m) => !m.label.startsWith("Host of "));
  for (const id of ownedIds(s)) { const m = MONUMENTS[id]; s.modifiers.push({ kind: "demand", value: 1 + brandBonus(m), weeksLeft: 2, city: m.city, label: `Host of ${m.name}` }); }
}

/** Money the property company keeps in hand when it pays for a monument: winters are quiet and scaffolding costs visitors. */
export const inHand = (id: LandmarkId): Cents => Math.round(monumentPrice(id) * 0.02);
/** What the first payment takes, all at once or in parts. */
export const firstPayment = (id: LandmarkId, parts: boolean, price = monumentPrice(id)): Cents => (parts ? Math.round(price * DOWN) : price);
/** Rate and weekly payment when the rest is paid over the years. */
export function partsOffer(s: GameState, id: LandmarkId, price = monumentPrice(id)): { rest: Cents; rate: number; perWeek: Cents } {
  const rest = price - firstPayment(id, true, price), rate = mortgageRate(s, MONUMENTS[id].city);
  return { rest, rate, perWeek: annuityWeeklyPayment(rest, rate, PART_YEARS * 52) };
}

/** In the last years the city offers a new term, as long as the first. Who says yes early pays long before it starts, so the price is lower: this much for every year that is left. */
export const EXTEND_YEARS = 10, EARLY_OFF = 0.02;
export interface LongerTerm { years: number; price: Cents; /** Off the normal price, 0..1. */ off: number; /** Weeks until the city offers it: 0 is now. */ opensIn: number; /** Weeks left now. */ left: number }
export function longerTerm(s: GameState, id: LandmarkId): LongerTerm | null {
  const o = concessionOf(s, id);
  if (!o) return null;
  const left = Math.max(0, o.until - s.week), off = Math.min(EXTEND_YEARS, Math.floor(left / 52)) * EARLY_OFF;
  return { years: MONUMENTS[id].years, price: Math.round((monumentPrice(id) * (1 - off)) / 100_000_00) * 100_000_00, off, opensIn: Math.max(0, left - EXTEND_YEARS * 52), left };
}
/** "98 years left", and in the last two years "87 weeks left". */
export const leftText = (weeks: number): string => (weeks >= 104 ? `${Math.floor(weeks / 52)} years left` : weeks === 1 ? "1 week left" : `${weeks} weeks left`);

const HOLD = "You don't run this monument.";

/** Returns what went wrong, or null. */
export function applyMonument(s: GameState, d: MonumentDecision, say: Say): string | null {
  const m = MONUMENTS[d.id], o = concessionOf(s, d.id), e = propertyCo(s);
  if (!m) return "Unknown monument.";
  if (d.type === "buyMonument") {
    const why = monumentBlocked(s, d.id);
    if (why) return why;
    const price = monumentPrice(d.id), now = firstPayment(d.id, !!d.parts);
    const short = raiseAbout(s, e!.id, now, inHand(d.id));
    if (short) return short;
    let loan: string | undefined;
    if (d.parts) loan = payInParts(s, e!, d.id, price);
    else post(e!, [["fixed_assets", price], ["cash", -price]]);
    ensureMonuments(s);
    s.monuments!.owned[d.id] = { since: s.week, cost: price, writtenOff: 0, until: s.week + m.years * 52, ticket: "normal", loan, history: [] };
    setBrand(s);
    say(`🏛️ ${e!.name} runs ${m.name} for the next ${m.years} years.`, "good", {
      headline: `${s.companyName} takes over ${m.name}`, body: `${CITIES[m.city].name} hands over its famous sight for ${m.years} years, for ${fmt(price)}. The city stays the owner.`, company: e!.name,
      logo: { icon: "🏛️", color: "#b9803a" }, tag: "Monuments", badge: "you", section: "coffee", importance: 95, kind: "other",
    });
    return null;
  }
  if (!o || !e) return HOLD;
  switch (d.type) {
    case "setMonument":
      if (!TICKETS[d.ticket]) return "Pick a ticket price.";
      o.ticket = d.ticket;
      say(`🎟️ ${m.name}: a ticket now costs $${ticketPrice(m, d.ticket)}.`, "neutral");
      return null;
    case "monumentCafe": {
      if (o.cafe) return "Your café is already open here.";
      const cost = monumentCafePrice(d.id), short = raiseAbout(s, e.id, cost, inHand(d.id));
      if (short) return short;
      post(e, [["fixed_assets", cost], ["cash", -cost]]);
      o.cost += cost; o.cafe = true;
      say(`☕ Your café opens on the ground floor of ${m.name}.`, "good");
      return null;
    }
    case "restoreMonument": {
      if (o.works) return "The restoration is already going on.";
      if (o.restored) return "It has been restored: it looks like new.";
      const cost = restorePrice(d.id), short = raiseAbout(s, e.id, cost, inHand(d.id));
      if (short) return short;
      post(e, [["fixed_assets", cost], ["cash", -cost]]);
      o.cost += cost; o.works = RESTORE_WEEKS;
      say(`🔨 The restoration of ${m.name} starts: ${RESTORE_WEEKS} weeks behind scaffolding.`, "neutral");
      return null;
    }
    case "payMonument": {
      const l = monumentLoan(s, d.id);
      if (!l) return "Nothing left to pay.";
      const short = raiseAbout(s, e.id, l.balance, inHand(d.id));
      if (short) return short;
      payOff(e, l);
      delete o.loan;
      say(`🏛️ ${m.name} is paid off.`, "good");
      return null;
    }
    case "extendMonument": {
      const t = longerTerm(s, d.id)!;
      if (t.opensIn > 0) return `The city talks about more years in the last ${EXTEND_YEARS} years.`;
      if (o.loan && monumentLoan(s, d.id)) return "First pay off what is left of the first term.";
      const short = raiseAbout(s, e.id, firstPayment(d.id, !!d.parts, t.price), inHand(d.id));
      if (short) return short;
      if (d.parts) o.loan = payInParts(s, e, d.id, t.price);
      else post(e, [["fixed_assets", t.price], ["cash", -t.price]]);
      o.cost += t.price; o.until += t.years * 52;
      say(`🏛️ ${m.name} stays with you: ${t.years} more years for ${fmt(t.price)}.`, "good");
      return null;
    }
    case "leaveMonument": {
      const back = Math.round(concessionValue(o) * LEAVE_SHARE), l = monumentLoan(s, d.id);
      const rest = l ? Math.max(0, l.balance - back) : 0;
      if (rest > 0 && raiseCash(s, e.id, rest)) return `The city wants the rest of its loan back: you need ${fmt(rest)}.`;
      close(e, o, back);
      if (l) payOff(e, l);
      delete s.monuments!.owned[d.id];
      setBrand(s);
      say(`🏛️ ${m.name} goes back to the city. You get ${fmt(back)} for the years that were left.`, "neutral");
      return null;
    }
  }
}

export const ticketPrice = (m: MonumentDef, t: TicketLevel) => Math.round(m.ticket * TICKETS[t].price);

/** A part now, the rest as a loan of the city over the years. Returns the loan. */
function payInParts(s: GameState, e: Entity, id: LandmarkId, price: Cents): string {
  const { rest, rate, perWeek } = partsOffer(s, id, price), loan = `loan${s.nextId++}`;
  e.loans.push({ id: loan, principal: rest, balance: rest, annualRate: rate, weeklyPayment: perWeek, weeksLeft: PART_YEARS * 52 });
  post(e, [["fixed_assets", price], ["cash", rest - price], ["loans", -rest]]);
  return loan;
}
function payOff(e: Entity, l: Loan): void {
  post(e, [["loans", l.balance], ["cash", -l.balance]]);
  e.loans = e.loans.filter((x) => x !== l);
}

/** Takes a concession off the books, with what the city pays for it. */
function close(e: Entity, o: Concession, back: Cents, pnl?: Parameters<typeof post>[2]): void {
  post(e, [["cash", back], ["fixed_assets", -o.cost], ["accum_depreciation", o.writtenOff], ["other_income", o.cost - o.writtenOff - back]], pnl);
}

/** Every week: visitors, tickets and costs, the write-off, and the end of works and concessions. */
export function runMonuments(s: GameState, c: FeatureCtx): void {
  const ids = ownedIds(s);
  if (!ids.length) return;
  const e = propertyCo(s);
  // Sold or bankrupt: who ran the monuments is gone, the city takes them back.
  if (!e || e.bankrupt) { s.monuments!.owned = {}; setBrand(s); return; }
  const rng = Rng.fromSeed(s.seed, `monuments:${s.week}`), pnl = c.pnlFor(e);
  for (const id of ids) {
    const m = MONUMENTS[id], o = concessionOf(s, id)!;
    const x = moneyFor(m, monumentVisitors(s, id) * clamp(rng.normal(1, 0.04), 0.85, 1.15), o.ticket, !!o.cafe, economyDemand(s, m.city, "office"));
    // Ticket prices are shown without sales tax: the city collects that itself.
    post(e, [["cash", x.revenue], ["revenue", -x.revenue]], pnl);
    perkPays(s, "sights", e, "revenue", x.revenue, pnl);
    expense(e, "fees", x.city, pnl);
    expense(e, "wages", x.staff, pnl);
    expense(e, "maintenance", x.upkeep, pnl);
    expense(e, "cogs", x.goods, pnl);
    const off = Math.min(concessionValue(o), Math.round(concessionValue(o) / Math.max(1, o.until - s.week)));
    if (off > 0) { post(e, [["depreciation", off], ["accum_depreciation", -off]], pnl); o.writtenOff += off; }
    o.history = [...o.history, { week: s.week, visitors: x.visitors, revenue: x.revenue, result: x.result }].slice(-104);
    if (o.loan && !monumentLoan(s, id)) delete o.loan;
    if (o.works && (o.works -= 1) <= 0) {
      delete o.works; o.restored = true;
      c.say(`✨ The scaffolding around ${m.name} is gone. More people come to see it now.`, "good");
    }
    // Said once when the talks open and once a year before the end; the desk reminds you too.
    if (o.until - s.week === EXTEND_YEARS * 52) c.say(`🏛️ ${CITIES[m.city].name} offers you ${m.years} more years with ${m.name}. The earlier you say yes, the lower the price.`, "good");
    if (o.until - s.week === 52) c.say(`🏛️ One year left with ${m.name}. After that it goes back to the city, unless you take more years.`, "neutral");
    if (s.week + 1 >= o.until) {
      close(e, o, 0, pnl);
      delete s.monuments!.owned[id];
      c.say(`🏛️ The concession for ${m.name} has ended: it goes back to the city.`, "neutral");
    }
  }
  setBrand(s);
}
