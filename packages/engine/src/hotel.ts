import { PLACE_WEEKS } from "./calendar";
import { calm, hard } from "./crisisdata";
import { buildBankBlocked, buildPay, openSite } from "./buildPay";
import { START_NEED, groupMoney, groupCovers } from "./groupCash";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { DISTRICT_TEMPLATES } from "./data/districts";
import { seasonFactor } from "./shop";
import { economyDemand } from "./economy";
import { airGuests } from "./airdata";
import { megaGuests } from "./megadata";
import { isHotelLand } from "./market";
import { trailing } from "./credit";
import { debtOf } from "./ownership";
import type { GeneralManager } from "./restaurant";
import type { Care } from "./upkeep";
import { cutRibbon } from "./stage";
import { HOUSE_USES } from "./industrydata";
import { ownDeal, takeOwn, waitsFor } from "./ownwork";
import type { Account, CityId, Entity, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

// ───────────────────────── Types ─────────────────────────

export type HotelStars = 2 | 3 | 4 | 5;
export type FacilityId = "restaurant" | "bar" | "spa" | "pool" | "gym" | "meeting" | "parking" | "cafe";

export interface HotelKpis {
  week: number;
  occupancy: number;
  adr: Cents;
  roomsSold: number;
  lostRooms: number;
  roomRevenue: Cents;
  extraRevenue: Cents;
  revenueNet: Cents;
  profit: Cents;
  business: number; // share of guests on business
  satisfaction: number;
  stars: number; // this week's review score
}

export interface Hotel {
  id: string;
  name: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  address: string;
  landM2: number;
  landCost: Cents;
  status: "land" | "building" | "open" | "closed";
  stars: HotelStars;
  floors: number;
  rooms: number;
  suitePct: number;
  facilities: FacilityId[];
  works?: { weeksLeft: number; toPay: Cents; perWeek: Cents; what: string; /** What is left on the day it opens, and whether the bank pays that; see `buildPay`. */ later?: Cents; bank?: boolean; facility?: FacilityId; /** The group could not pay last week, so the builders wait. */ paused?: boolean };
  buildCost: Cents;
  depreciated: Cents;
  priceLevel: number;
  seasonal: boolean;
  staff: number;
  marketingPerWeek: Cents;
  gm?: GeneralManager | null;
  awareness: number;
  rating: number;
  reviewCount: number;
  openedWeek?: number;
  /** It was there before you bought it, so it adds no new rooms to the city. */
  bought?: true;
  history: HotelKpis[];
}

export interface HotelState {
  companyId: string;
  founded: number;
  /** Who looks after the upgrades. */ care?: Care;
  gms?: Partial<Record<CityId, GeneralManager[]>>;
  gmsWeek?: number;
}

export interface HotelDesign { stars: HotelStars; floors: number; suitePct: number; facilities: FacilityId[] }
export type HotelPatch = Partial<Pick<Hotel, "priceLevel" | "seasonal" | "staff" | "marketingPerWeek" | "name">>;

// ───────────────────────── Data ─────────────────────────

/** Star levels: room size (m² of building per room), room price and build cost at a mid-priced city. */
export const STARS: Record<HotelStars, { label: string; roomM2: number; adr: number; costM2: number; staffPerRoom: number; perNight: number; expects: FacilityId[]; text: string }> = {
  2: { label: "2★ Budget", roomM2: 26, adr: 70, costM2: 1700, staffPerRoom: 0.25, perNight: 10, expects: [], text: "Small rooms, low prices, few staff. Fills up on price." },
  3: { label: "3★ Comfort", roomM2: 34, adr: 110, costM2: 2300, staffPerRoom: 0.42, perNight: 15, expects: ["restaurant"], text: "The middle of the market: tourists and business travellers alike." },
  4: { label: "4★ Upscale", roomM2: 46, adr: 185, costM2: 3300, staffPerRoom: 0.7, perNight: 26, expects: ["restaurant", "bar", "gym"], text: "Bigger rooms and a full service. Guests expect a restaurant, bar and gym." },
  5: { label: "5★ Luxury", roomM2: 68, adr: 380, costM2: 5000, staffPerRoom: 1.25, perNight: 52, expects: ["restaurant", "bar", "gym", "spa"], text: "Top prices and top costs. Without a spa, bar and fine restaurant the reviews suffer." },
};
export const STAR_IDS: HotelStars[] = [2, 3, 4, 5];

/** Facilities: what they cost, what they earn per occupied room, and who they draw. */
export const FACILITIES: Record<FacilityId, { label: string; icon: string; dollars: number; perRoom: number; perNight: number; margin: number; business: number; leisure: number; staff: number; minStars: HotelStars; text: string }> = {
  restaurant: { label: "Restaurant", icon: "🍽️", dollars: 700_000, perRoom: 1500, perNight: 22, margin: 0.22, business: 0.04, leisure: 0.04, staff: 9, minStars: 2, text: "Breakfast and dinner for guests, and people from outside." },
  bar: { label: "Rooftop bar", icon: "🍸", dollars: 350_000, perRoom: 600, perNight: 11, margin: 0.4, business: 0.02, leisure: 0.05, staff: 4, minStars: 3, text: "Drinks with a view: popular with visitors." },
  spa: { label: "Spa", icon: "💆", dollars: 1_100_000, perRoom: 2500, perNight: 14, margin: 0.3, business: 0.01, leisure: 0.07, staff: 7, minStars: 4, text: "Treatments and a sauna. Lifts reviews at the top end." },
  pool: { label: "Pool", icon: "🏊", dollars: 750_000, perRoom: 1500, perNight: 0, margin: 0, business: 0.01, leisure: 0.07, staff: 2, minStars: 3, text: "Earns nothing itself, but leisure guests pick hotels with a pool." },
  gym: { label: "Gym", icon: "🏋️", dollars: 120_000, perRoom: 400, perNight: 0, margin: 0, business: 0.04, leisure: 0.01, staff: 0, minStars: 2, text: "Cheap, and business travellers check for it." },
  meeting: { label: "Meeting rooms", icon: "📊", dollars: 450_000, perRoom: 1200, perNight: 9, margin: 0.45, business: 0.09, leisure: 0, staff: 3, minStars: 3, text: "Conferences and meetings: draws companies during the week." },
  parking: { label: "Parking", icon: "🅿️", dollars: 400_000, perRoom: 2000, perNight: 4, margin: 0.7, business: 0.02, leisure: 0.02, staff: 1, minStars: 2, text: "Paid parking under the hotel." },
  cafe: { label: "Your coffee bar", icon: "☕", dollars: 180_000, perRoom: 300, perNight: 5, margin: 0.45, business: 0.02, leisure: 0.02, staff: 2, minStars: 2, text: "A café of your own brand in the lobby: guests and passers-by." },
};
export const FACILITY_IDS = Object.keys(FACILITIES) as FacilityId[];

export const HOTELS_MIN_VALUE: Cents = 25_000_000_00;
export const HOTEL_MAX_FLOORS = 24;
const SOFT_COSTS = 0.18;
const DEPRECIATION_WEEKS = 40 * 52;
const LAND_COVER = 0.6;
const EFFICIENCY = 0.7; // rooms take 70% of the floor area; the rest is corridors, lobby and back of house
const SUITE_PRICE = 2.2;
const SUITE_SIZE = 2;
/** Rooms cost this much more than before version 0.37, when a hotel took 10 to 18 years to pay back. Building one costs the same. */
const ROOM_PACE = 1.25;
/** A hotel is worth this many years of its profit before wear and tax. It was 9 with the old room prices, which earned about 1.45 times less: what a hotel is worth stays the same. */
const OLD_YEARS = 9, PROFIT_PACE = 1.45;
const ONLINE_FEES = 0.09; // booking sites and cards, on room revenue

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const level = (city: CityId) => CITIES[city].cappuccinoPrice / 3.5;
const weekWage = (city: CityId) => cents(CITIES[city].baristaWageHourly * 40);
const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${Math.round(a).toLocaleString("en-US")}`;
  return d < 0 ? `−${t}` : t;
};

export const hotels = (s: GameState) => Object.values(s.hotels ?? {});
export const hotelCo = (s: GameState): Entity | undefined => (s.hotelGroup ? s.entities[s.hotelGroup.companyId] : undefined);

// ───────────────────────── Company ─────────────────────────

export function hotelsBlocked(s: GameState, coValue: Cents): string | null {
  if (s.hotelGroup) return "You already run a hotel company.";
  if (coValue < HOTELS_MIN_VALUE) return `Your company needs to be worth ${fmt(HOTELS_MIN_VALUE)} (now ${fmt(coValue)}).`;
  return null;
}

/** Your coffee company founds a hotel company and owns all of it. */
export function foundHotels(s: GameState, name: string, capital: Cents, coValue: Cents, makeEntity: (id: string, name: string, owner: string) => Entity, say: Say): string | null {
  const why = hotelsBlocked(s, coValue);
  if (why) return why;
  const co = s.entities[s.mainCompanyId]!;
  if (groupMoney(s) < START_NEED.hotels) return `You need ${fmt(START_NEED.hotels)} on your balance to start; you have ${fmt(groupMoney(s))}.`;
  if (co.ledger.cash < capital) return `You have ${fmt(co.ledger.cash)}.`;
  const id = "hotels";
  const e = makeEntity(id, name.trim() || `${co.name.replace(/[.\s]+$/, "")} Hotels`, s.mainCompanyId);
  s.entities[id] = e;
  post(co, [["investments", capital], ["cash", -capital]]);
  post(e, [["cash", capital], ["equity_capital", -capital]]);
  s.hotelGroup = { companyId: id, founded: s.week };
  s.hotels ??= {};
  say(`🏨 ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", {
    headline: `${co.name} moves into hotels`, body: `${e.name} looks for land for its first hotel.`, company: e.name,
    logo: { icon: "🏨", color: "#3f6fb5" }, tag: "Hotels", badge: "you", section: "coffee", importance: 90, kind: "other",
  });
  return null;
}

/** Move money from the coffee company into the hotels (positive) or back (negative). */
export function fundHotels(s: GameState, amount: Cents): string | null {
  const d = hotelCo(s);
  if (!d) return "Found a hotel company first.";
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

// ───────────────────────── Land & design ─────────────────────────

export const HOTEL_TRANSFER_TAX = 0.06;

/** Buy a plot from the land market for a hotel. */
export function buyHotelLand(s: GameState, plotId: string, say: Say): string | null {
  const e = hotelCo(s);
  if (!e) return "Found a hotel company first.";
  const plot = s.landPlots.find((p) => p.id === plotId);
  if (!plot) return "This plot has been sold.";
  if (!isHotelLand(plot)) return "You can't build a hotel on this land. It is for homes, offices and shops.";
  const total = plot.price + Math.round(plot.price * HOTEL_TRANSFER_TAX);
  if (e.ledger.cash < total) return `${e.name} needs ${fmt(total)} (price plus ${Math.round(HOTEL_TRANSFER_TAX * 100)}% transfer tax).`;
  post(e, [["fixed_assets", total], ["cash", -total]]);
  s.landPlots = s.landPlots.filter((p) => p !== plot);
  const id = `hotel${s.nextId++}`;
  s.hotels ??= {};
  s.hotels[id] = {
    id, name: `Hotel ${plot.address.replace(/^\d+\s*/, "")}`, city: plot.city, districtId: plot.districtId, lot: plot.lot, address: plot.address, landM2: plot.sizeM2, landCost: total,
    status: "land", stars: 3, floors: 0, rooms: 0, suitePct: 0, facilities: [], buildCost: 0, depreciated: 0,
    priceLevel: 1, seasonal: true, staff: 0, marketingPerWeek: 0, gm: null, awareness: 0, rating: 4, reviewCount: 0, history: [],
  };
  say(`🏨 ${e.name} bought ${plot.sizeM2.toLocaleString("en-US")} m² of land at ${plot.address} for a hotel.`, "good");
  return null;
}

/** Rooms, floor area, cost and building time for a design on a plot. */
export function hotelDesignCost(city: CityId, landM2: number, d: HotelDesign) {
  const st = STARS[d.stars];
  const floorM2 = Math.round(landM2 * LAND_COVER);
  const gfa = floorM2 * d.floors;
  const keysM2 = st.roomM2 * (1 + d.suitePct * (SUITE_SIZE - 1));
  const rooms = Math.max(0, Math.floor((gfa * EFFICIENCY) / keysM2));
  const ci = CITIES[city].constructionIndex;
  const hard = cents(gfa * st.costM2 * ci * (d.floors > 8 ? 1 + (d.floors - 8) * 0.015 : 1));
  const soft = Math.round(hard * SOFT_COSTS);
  const fac = d.facilities.reduce((a, f) => a + cents((FACILITIES[f].dollars + FACILITIES[f].perRoom * rooms) * ci), 0);
  const total = hard + soft + fac;
  const weeks = Math.round(clamp(18 + gfa / 700 + d.facilities.length, 20, 75));
  return { floorM2, gfa, rooms, hard, soft, facilities: fac, total, weeks };
}

export function facilityCost(h: Pick<Hotel, "city" | "rooms">, f: FacilityId): Cents {
  return cents((FACILITIES[f].dollars + FACILITIES[f].perRoom * h.rooms) * CITIES[h.city].constructionIndex * 1.15);
}

function checkDesign(d: HotelDesign): string | null {
  if (!STARS[d.stars]) return "Pick a star level.";
  if (d.floors < 1 || d.floors > HOTEL_MAX_FLOORS) return `1 to ${HOTEL_MAX_FLOORS} floors.`;
  if (d.suitePct < 0 || d.suitePct > 0.4) return "Suites: up to 40% of the rooms.";
  for (const f of d.facilities) {
    if (!FACILITIES[f]) return "Unknown facility.";
    if (FACILITIES[f].minStars > d.stars) return `${FACILITIES[f].label} needs at least ${FACILITIES[f].minStars} stars.`;
  }
  return null;
}

/** Start building a hotel on owned land. A fifth is paid up front; see `buildPay` for the rest. */
export function buildHotel(s: GameState, hotelId: string, d: HotelDesign & { name?: string; bank?: boolean }, say: Say): string | null {
  const e = hotelCo(s);
  const h = s.hotels?.[hotelId];
  if (!e || !h || h.status !== "land") return "You don't own this plot.";
  const bad = checkDesign(d);
  if (bad) return bad;
  const c = hotelDesignCost(h.city, h.landM2, d);
  if (c.rooms < 10) return "Too small: a hotel needs at least 10 rooms. Add floors.";
  const own = ownDeal(s, c.total, c.weeks, HOUSE_USES), { first, during, perWeek, later } = buildPay(s, h.city, own.cost, own.weeks, d.bank), no = d.bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (e.ledger.cash < first) return `${e.name} needs ${fmt(first)} to start (a fifth of ${fmt(own.cost)}).`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  const facilities = [...new Set(d.facilities)];
  Object.assign(h, {
    status: "building", stars: d.stars, floors: d.floors, rooms: c.rooms, suitePct: d.suitePct, facilities, name: d.name?.trim() || h.name,
    buildCost: own.cost, works: { weeksLeft: own.weeks, toPay: during, perWeek, what: `${STARS[d.stars].label} hotel`, later, ...(d.bank ? { bank: true } : {}) },
    staff: recommendedHotelStaff({ ...h, stars: d.stars, rooms: c.rooms, facilities }, 0.7),
  });
  takeOwn(s, own, h.id, h.name);
  say(`🏗️ Building starts at ${h.address}: a ${STARS[d.stars].label} hotel with ${c.rooms} rooms, open in about ${own.weeks} weeks.`, "good");
  return null;
}

/** Add a facility to an open hotel; ready after a few weeks of works. */
export function addFacility(s: GameState, hotelId: string, f: FacilityId, say: Say): string | null {
  const e = hotelCo(s);
  const h = s.hotels?.[hotelId];
  if (!e || !h || h.status !== "open") return "Only an open hotel can add facilities.";
  if (h.works) return "Works are already going on.";
  if (h.facilities.includes(f)) return "It has one already.";
  if (FACILITIES[f].minStars > h.stars) return `${FACILITIES[f].label} needs at least ${FACILITIES[f].minStars} stars.`;
  const cost = facilityCost(h, f);
  if (e.ledger.cash < cost) return `${e.name} needs ${fmt(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]);
  h.buildCost += cost;
  h.works = { weeksLeft: 8, toPay: 0, perWeek: 0, what: FACILITIES[f].label, facility: f };
  say(`🔨 Works start on a ${FACILITIES[f].label.toLowerCase()} at ${h.name} (${fmt(cost)}, 8 weeks).`, "neutral");
  return null;
}

export function setHotel(s: GameState, id: string, p: HotelPatch): string | null {
  const h = s.hotels?.[id];
  if (!h || h.status === "closed") return "Hotel not found.";
  Object.assign(h, p);
  h.priceLevel = clamp(Math.round(h.priceLevel * 100) / 100, 0.6, 1.8);
  h.staff = Math.max(1, Math.round(h.staff));
  h.marketingPerWeek = Math.max(0, Math.round(h.marketingPerWeek));
  return null;
}

// ───────────────────────── Managers ─────────────────────────

const FIRST = ["Adèle", "Bastian", "Carmen", "Dmitri", "Esther", "Farid", "Greta", "Hamza", "Ingrid", "Julien", "Kaito", "Leonor", "Matteo", "Nadia", "Oskar", "Paloma", "Quentin", "Rosa", "Sven", "Talia"];
const LAST = ["Andrade", "Brandt", "Castillo", "Dubois", "Engel", "Ferreira", "Gallo", "Haas", "Iglesias", "Jovanović", "Klein", "Laurent", "Marino", "Nilsson", "Ortega", "Petit", "Ramos", "Schmidt", "Takeda", "Weiss"];

/** Hotel managers on the market in a city (refreshed every 6 weeks). */
export function hotelGmsFor(s: GameState, city: CityId): GeneralManager[] {
  const H = s.hotelGroup;
  if (!H) return [];
  if (s.week - (H.gmsWeek ?? -99) >= 6) { H.gms = {}; H.gmsWeek = s.week; }
  H.gms ??= {};
  if (!H.gms[city]) {
    const rng = Rng.fromSeed(s.seed, `hotelgms:${city}:${H.gmsWeek}`);
    H.gms[city] = Array.from({ length: 3 }, (_, i) => {
      const star = rng.chance(0.08);
      const skill = Math.round((star ? rng.range(0.85, 0.96) : clamp(rng.normal(0.55, 0.15), 0.25, 0.9)) * 100) / 100;
      return { id: `hgm${city}${H.gmsWeek}${i}`, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, skill, star: star || undefined,
        salaryWeek: Math.round(weekWage(city) * (2.6 + 2.4 * skill + (star ? 1 : 0)) * rng.range(0.93, 1.07)) };
    });
  }
  return H.gms[city]!;
}

export function hireHotelGm(s: GameState, id: string, candidateId: string | null): string | null {
  const h = s.hotels?.[id];
  if (!h || h.status === "closed" || h.status === "land") return "Hotel not found.";
  if (candidateId === null) { h.gm = null; return null; }
  const pool = hotelGmsFor(s, h.city);
  const c = pool.find((x) => x.id === candidateId);
  if (!c) return "That manager has taken another job.";
  h.gm = { ...c, weeks: 0 };
  s.hotelGroup!.gms![h.city] = pool.filter((x) => x !== c);
  return null;
}

export function hotelWhoDoes(s: GameState, h: Hotel, duty: "staff" | "prices" | "marketing" | "manager"): "you" | "manager" | "cmo" | "chro" {
  if (duty === "prices" || duty === "marketing") return s.executives?.cmo ? "cmo" : h.gm ? "manager" : "you";
  if (duty === "manager") return s.executives?.chro ? "chro" : "you";
  return h.gm ? "manager" : "you";
}

// ───────────────────────── Economics ─────────────────────────

/** Room price per night before price level and season. */
export const baseAdr = (h: Pick<Hotel, "city" | "districtId" | "stars">, s: GameState): Cents => {
  const d = s.districts[h.districtId];
  const loc = d ? Math.pow(DISTRICT_TEMPLATES[d.kind].rentMultiplier, 0.35) : 1;
  return cents(ROOM_PACE * STARS[h.stars].adr * Math.pow(level(h.city), 0.75) * (0.85 + 0.3 * CITIES[h.city].tourism) * loc);
};

export interface HotelDemand { score: number; label: "Very high" | "High" | "Medium" | "Low"; business: number; leisure: number; why: string; rooms: number }

/** How many travellers want a hotel here: visitors (with the season) and business guests (with the economy). */
export function hotelDemand(s: GameState, districtId: string, stars: HotelStars, week = s.week, exclude?: string): HotelDemand {
  const d = s.districts[districtId]!;
  const city = CITIES[d.city];
  const mix = DISTRICT_TEMPLATES[d.kind].segmentMix;
  const season = seasonFactor(city, week, "tourists");
  const leisure = (mix.tourists * 1.6 + mix.snobs * (stars >= 4 ? 0.9 : 0.3) + mix.families * 0.25) * (0.55 + 0.75 * city.tourism) * season * airGuests(s, d.city) * megaGuests(s, d.city);
  // In the outer quarter: people with an early flight, whatever the season.
  const flights = d.kind === "suburb" ? 0.32 : 0;
  const business = (mix.office * 1.25 + mix.snobs * 0.2 + flights) * clamp(economyDemand(s, d.city, "office"), 0.75, 1.2) * (0.7 + 0.5 * city.purchasingPower);
  const own = hotels(s).filter((h) => h.id !== exclude && !h.bought && h.city === d.city && (h.status === "open" || h.status === "building")).reduce((a, h) => a + h.rooms * (h.districtId === districtId ? 1 : 0.25), 0);
  const room = 900 * city.sizeFactor;
  const supply = 1 / (1 + own / room);
  const score = clamp((leisure + business) * 1.25 * supply * hard(s, "hotels"), 0.15, 1.5);
  const label = score >= 1.05 ? "Very high" : score >= 0.8 ? "High" : score >= 0.55 ? "Medium" : "Low";
  const parts = [flights ? "people with an early flight" : leisure > business ? "mostly visitors" : "mostly business travellers", season > 1.08 ? "high season now" : season < 0.92 ? "low season now" : "", own ? `you already have ${Math.round(own)} rooms nearby` : ""].filter(Boolean);
  return { score, label, business: business / Math.max(0.01, leisure + business), leisure: leisure / Math.max(0.01, leisure + business), why: parts.join("; "), rooms: Math.round(own) };
}

export function recommendedHotelStaff(h: Pick<Hotel, "stars" | "rooms" | "facilities">, occupancy: number): number {
  const fac = h.facilities.reduce((a, f) => a + FACILITIES[f].staff, 0);
  return Math.max(3, Math.round(h.rooms * STARS[h.stars].staffPerRoom * (0.55 + 0.45 * occupancy) + fac * (h.stars >= 4 ? 1.3 : 1)));
}

export const weeklyHotelStaffCost = (h: Pick<Hotel, "city" | "stars" | "staff" | "gm">): Cents =>
  Math.round(h.staff * weekWage(h.city) * (1.2 + 0.1 * (h.stars - 2)) * (1 + CITIES[h.city].employerPayrollTax)) + (h.gm?.salaryWeek ?? 0);

const seasonPrice = (s: GameState, h: Pick<Hotel, "city" | "seasonal">, week: number) =>
  h.seasonal ? clamp(1 + (seasonFactor(CITIES[h.city], week, "tourists") - 1) * 1.2, 0.8, 1.25) : 1;

/** Guest satisfaction 0..1 from service, facilities guests expect, value and the manager. */
export function hotelQuality(s: GameState, h: Hotel, occupancy: number): number {
  const need = recommendedHotelStaff(h, occupancy);
  const service = clamp(h.staff / Math.max(1, need), 0.3, 1.15);
  const st = STARS[h.stars];
  const missing = st.expects.filter((f) => !h.facilities.includes(f)).length;
  const extras = h.facilities.filter((f) => !st.expects.includes(f)).length;
  const value = clamp(1.05 - (h.priceLevel * seasonPrice(s, h, s.week) - 1) * 1.1, 0.2, 1.1);
  const gm = h.gm ? 0.05 + 0.1 * h.gm.skill : 0;
  return clamp(0.45 * Math.min(1, service) + 0.25 * value + 0.15 - 0.09 * missing + 0.02 * extras + gm, 0, 1);
}

export interface HotelWeek { occupancy: number; adr: Cents; roomsSold: number; lostRooms: number; roomRevenue: Cents; extraRevenue: Cents; extraCost: Cents; business: number; costs: Cents; staffCost: Cents }

/** One week of a hotel at a given awareness and noise: no posting, used by the simulation and the forecast. */
export function hotelWeek(s: GameState, h: Hotel, week: number, awareness: number, noise = 1): HotelWeek {
  const dem = hotelDemand(s, h.districtId, h.stars, week, h.id);
  const fac = h.facilities.reduce((a, f) => ({ b: a.b + FACILITIES[f].business, l: a.l + FACILITIES[f].leisure }), { b: 0, l: 0 });
  const pull = 1 + fac.b * dem.business + fac.l * dem.leisure;
  const reviews = h.reviewCount > 15 ? 1 + (h.rating - 4) * 0.25 : 1;
  const price = h.priceLevel * seasonPrice(s, h, week);
  const elastic = Math.pow(price, -(h.stars >= 4 ? 1.1 : 1.6));
  const want = 0.66 * dem.score * pull * reviews * elastic * (0.35 + 0.65 * awareness) * noise;
  const occupancy = clamp(want, 0.04, 0.95);
  const nights = h.rooms * 7;
  const roomsSold = Math.round(nights * occupancy);
  const lostRooms = Math.max(0, Math.round(nights * (want - occupancy)));
  const adr = Math.round(baseAdr(h, s) * price * (1 + h.suitePct * (SUITE_PRICE - 1)));
  const roomRevenue = roomsSold * adr;
  const lv = Math.pow(level(h.city), 0.8);
  let extraRevenue = 0, extraCost = 0;
  for (const f of h.facilities) {
    const F = FACILITIES[f];
    const rev = cents(F.perNight * lv * roomsSold * (f === "restaurant" ? (h.stars >= 4 ? 1.6 : 1) : 1) + (f === "restaurant" || f === "cafe" || f === "bar" ? F.perNight * lv * 120 : 0));
    extraRevenue += rev;
    extraCost += Math.round(rev * (1 - F.margin) * 0.7); // goods; the facility's staff are in the staff line
  }
  const ci = CITIES[h.city].constructionIndex;
  const roomCosts = cents(STARS[h.stars].perNight * lv * roomsSold); // laundry, amenities, cleaning supplies
  const fixed = cents((h.rooms * 20 + 400) * ci) + Math.round((h.buildCost * 0.012) / 52) + Math.round(((h.landCost + h.buildCost) * 0.006) / 52);
  const fees = Math.round(roomRevenue * ONLINE_FEES);
  const staffCost = weeklyHotelStaffCost(h);
  return { occupancy, adr, roomsSold, lostRooms, roomRevenue, extraRevenue, extraCost, business: dem.business, costs: extraCost + roomCosts + fixed + fees + h.marketingPerWeek, staffCost };
}

// ───────────────────────── Forecast ─────────────────────────

/** What a design would earn once established: a year at today's demand, through the seasons. */
export function hotelForecast(s: GameState, site: { city: CityId; districtId: string; landM2: number; landCost: Cents }, d: HotelDesign, bank = false) {
  // A hotel stands for forty years: what it earns in the long run counts, not this winter.
  s = calm(s);
  const c = hotelDesignCost(site.city, site.landM2, d);
  const h: Hotel = {
    id: "forecast", name: "", city: site.city, districtId: site.districtId, address: "", landM2: site.landM2, landCost: site.landCost, status: "open",
    stars: d.stars, floors: d.floors, rooms: c.rooms, suitePct: d.suitePct, facilities: d.facilities, buildCost: c.total, depreciated: 0,
    priceLevel: 1, seasonal: true, staff: 0, marketingPerWeek: 0, gm: null, awareness: 0.8, rating: 4.2, reviewCount: 50, history: [],
  };
  h.staff = recommendedHotelStaff(h, 0.7);
  let rev = 0, costs = 0, sold = 0, nights = 0, roomRev = 0, extra = 0;
  for (let w = 0; w < 52; w++) {
    const x = hotelWeek(s, h, s.week + w, 0.8);
    rev += x.roomRevenue + x.extraRevenue;
    costs += x.costs + x.staffCost;
    sold += x.roomsSold; nights += h.rooms * 7; roomRev += x.roomRevenue; extra += x.extraRevenue;
  }
  const tax = CITIES[site.city].salesTaxFoodService;
  const revenueYear = Math.round(rev / (1 + tax));
  const costsYear = Math.round(costs);
  const gopYear = revenueYear - costsYear;
  const depreciationYear = Math.round((c.total / DEPRECIATION_WEEKS) * 52);
  const pre = gopYear - depreciationYear;
  const taxYear = Math.max(0, Math.round(pre * CITIES[site.city].corporateTax));
  const profitYear = pre - taxYear;
  const invest = c.total + site.landCost;
  const yieldPct = invest > 0 ? gopYear / invest : 0;
  const cashYear = gopYear - taxYear;
  const paybackYears = cashYear > 0 ? invest / cashYear : Infinity;
  // Cash per quarter over 12 years: land, building, a slow first year, then established.
  const curve: number[] = [];
  let cash = -site.landCost;
  const buildQ = Math.ceil(c.weeks / 13), pay = buildPay(s, site.city, c.total, c.weeks, bank);
  for (let q = 0; q < 48; q++) {
    if (q < buildQ) cash -= (q ? 0 : pay.first) + pay.during / buildQ;
    else cash += (cashYear / 4) * (q - buildQ < 4 ? 0.55 + 0.1 * (q - buildQ) : 1) - pay.backPerWeek * clamp(pay.backWeeks - (q - buildQ) * 13, 0, 13);
    curve.push(Math.round(cash));
  }
  return {
    ...c, occupancy: sold / Math.max(1, nights), adr: sold ? Math.round(roomRev / sold) : 0, revenueYear, roomRevenueYear: Math.round(roomRev / (1 + tax)), extraYear: Math.round(extra / (1 + tax)),
    costsYear, gopYear, depreciationYear, taxYear, profitYear, yieldPct, paybackYears, curve, staff: h.staff,
    demand: hotelDemand(s, site.districtId, d.stars), value: Math.max(invest, Math.round((gopYear * OLD_YEARS) / PROFIT_PACE)),
  };
}

/** The design of this many stars that pays its land and building back fastest; with `most`, among those that cost no more to build. */
export function bestHotel(s: GameState, site: Parameters<typeof hotelForecast>[1], stars: HotelStars, most = Infinity) {
  const all = [[...STARS[stars].expects], FACILITY_IDS.filter((f) => FACILITIES[f].minStars <= stars)];
  return [HOTEL_MAX_FLOORS / 2, HOTEL_MAX_FLOORS].flatMap((floors) => [0.2, 0.4].flatMap((suitePct) => all.map((facilities) => ({ stars, floors, suitePct, facilities }))))
    .map((d) => ({ d, f: hotelForecast(s, site, d) })).reduce((a, x) => (x.f.total <= most === a.f.total <= most ? x.f.paybackYears < a.f.paybackYears : x.f.total <= most) ? x : a);
}

// ───────────────────────── The week ─────────────────────────

export function simulateHotelWeek(s: GameState, h: Hotel, e: Entity, rng: Rng, pnl: Pnl): HotelKpis {
  const city = CITIES[h.city];
  const x = hotelWeek(s, h, s.week, h.awareness, Math.max(0.8, rng.normal(1, 0.06)));
  const gross = x.roomRevenue + x.extraRevenue;
  const net = Math.round(gross / (1 + city.salesTaxFoodService));
  if (gross > 0) post(e, [["cash", gross], ["revenue", -net], ["vat_payable", -(gross - net)]], pnl);
  const roomCosts = cents(STARS[h.stars].perNight * Math.pow(level(h.city), 0.8) * x.roomsSold);
  if (x.extraCost + roomCosts > 0) expense(e, "cogs", x.extraCost + roomCosts, pnl);
  expense(e, "wages", x.staffCost, pnl);
  expense(e, "fees", Math.round(x.roomRevenue * ONLINE_FEES), pnl);
  expense(e, "utilities", cents((h.rooms * 20 + 400) * city.constructionIndex) + Math.round(((h.landCost + h.buildCost) * 0.006) / 52), pnl);
  expense(e, "maintenance", Math.round((h.buildCost * 0.012) / 52), pnl);
  if (h.marketingPerWeek > 0) expense(e, "marketing", h.marketingPerWeek, pnl);
  const dep = Math.min(h.buildCost - h.depreciated, Math.round(h.buildCost / DEPRECIATION_WEEKS));
  if (dep > 0) { post(e, [["depreciation", dep], ["accum_depreciation", -dep]], pnl); h.depreciated += dep; }

  const q = hotelQuality(s, h, x.occupancy);
  const weekStars = Math.min(5, Math.max(1, 1 + 4.3 * Math.pow(q, 0.8)));
  const newReviews = x.roomsSold * 0.015;
  const eff = Math.min(h.reviewCount, 400);
  if (newReviews > 0) { h.rating = (h.rating * eff + weekStars * newReviews) / (eff + newReviews); h.reviewCount += newReviews; }
  const mkt = h.marketingPerWeek / 100 / (400 * level(h.city));
  const ceiling = Math.min(0.97, 0.55 + 0.15 * Math.min(1, Math.log1p(mkt)) + (h.reviewCount > 20 ? (h.rating - 3.8) * 0.15 : 0));
  const k = 0.04 + 0.05 * Math.log1p(mkt);
  h.awareness = clamp(h.awareness + (ceiling - h.awareness) * k, 0, 1);

  const profit = -Object.values(pnl).reduce((a, v) => a + (v ?? 0), 0);
  const kpi: HotelKpis = {
    week: s.week, occupancy: Math.round(x.occupancy * 100) / 100, adr: x.adr, roomsSold: x.roomsSold, lostRooms: x.lostRooms,
    roomRevenue: Math.round(x.roomRevenue / (1 + city.salesTaxFoodService)), extraRevenue: Math.round(x.extraRevenue / (1 + city.salesTaxFoodService)),
    revenueNet: net, profit, business: Math.round(x.business * 100) / 100, satisfaction: Math.round(q * 100) / 100, stars: Math.round(weekStars * 100) / 100,
  };
  h.history = [...h.history, kpi].slice(-PLACE_WEEKS);
  return kpi;
}

/** Start of the week: the hotel manager sets the team, and prices and marketing unless the CMO does. */
export function manageHotel(s: GameState, h: Hotel): void {
  const m = h.gm;
  if (!m) return;
  m.weeks = (m.weeks ?? 0) + 1;
  const last = h.history.at(-1);
  h.staff = recommendedHotelStaff(h, last?.occupancy ?? 0.6) + (m.skill < 0.45 ? 2 : 0);
  h.seasonal = true;
  if (s.executives?.cmo) return;
  if (last) {
    let nudge = 0;
    if (last.occupancy > 0.9 || last.lostRooms > last.roomsSold * 0.08) nudge = 0.04;
    else if (last.occupancy < 0.55) nudge = -0.04;
    h.priceLevel = clamp(Math.round((h.priceLevel + nudge * (0.5 + m.skill)) * 100) / 100, 0.75, 1.5);
  }
  const rev = last?.revenueNet ?? baseAdr(h, s) * h.rooms * 4;
  h.marketingPerWeek = Math.round((rev * (h.awareness < 0.6 ? 0.04 : 0.02)) / 1000) * 1000;
}

/** Weekly cash the hotel company needs: staff, building works and loans. */
export function hotelWeeklyCosts(s: GameState): Cents {
  const e = hotelCo(s);
  if (!e) return 0;
  return (s.hotelGroup!.care?.boss?.salaryWeek ?? 0) + hotels(s).reduce((a, h) => a + (h.status === "open" ? weeklyHotelStaffCost(h) : 0) + (h.works?.perWeek ?? 0), 0) + e.loans.reduce((a, l) => a + l.weeklyPayment, 0);
}

export const hotelReserve = (s: GameState): Cents => Math.max(250_000_00, hotelWeeklyCosts(s) * 8);

/** Your C-suite runs the hotels too: the CHRO hires managers, the CMO sets prices and marketing. */
export function runHotelExecs(s: GameState, e: Entity, pnl: Pnl, say: Say): void {
  const ex = s.executives ?? {};
  const live = hotels(s).filter((h) => h.status === "open" || (h.status === "building" && (h.works?.weeksLeft ?? 9) <= 2));
  if (ex.chro) {
    for (const h of live) {
      if (h.gm) continue;
      const floor = 0.5 + ex.chro.skill * 0.15;
      let c = hotelGmsFor(s, h.city).filter((x) => x.skill >= floor).sort((a, b) => b.skill - a.skill)[0];
      if (c) s.hotelGroup!.gms![h.city] = hotelGmsFor(s, h.city).filter((x) => x !== c);
      else {
        const rng = Rng.fromSeed(s.seed, `chrohgm:${h.id}:${s.week}`);
        const skill = Math.round(Math.min(0.95, floor + rng.range(0, 0.05)) * 100) / 100;
        c = { id: `hgm${s.nextId++}`, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, skill, salaryWeek: Math.round(weekWage(h.city) * (2.6 + 2.4 * skill)) };
      }
      h.gm = { ...c, weeks: 0 };
      expense(e, "fees", c.salaryWeek * 3, pnl);
      say(`🤝 ${ex.chro.name} (CHRO) hired ${c.name} (skill ${Math.round(c.skill * 100)}) to run ${h.name}.`, "good");
    }
  }
  if (ex.cmo) {
    const open = live.filter((h) => h.status === "open");
    for (const h of open) {
      const last = h.history.at(-1);
      let target = 1 + 0.5 * (h.rating - 4.1);
      if (last && (last.occupancy > 0.9 || last.lostRooms > last.roomsSold * 0.08)) target += 0.06;
      if (last && last.occupancy < 0.55) target -= 0.06;
      target = clamp(target, 0.8, 1.45);
      h.priceLevel = Math.round((h.priceLevel + (target - h.priceLevel) * (0.5 + 0.5 * ex.cmo.skill)) * 100) / 100;
      h.seasonal = true;
      const rev = last?.revenueNet ?? baseAdr(h, s) * h.rooms * 4;
      h.marketingPerWeek = Math.round((rev * (h.awareness < 0.7 ? 0.035 : 0.02)) / 1000) * 1000;
    }
  }
}

/** Weekly: building works, then every open hotel's week. */
export function runHotels(s: GameState, rng: Rng, say: Say): Pnl {
  const e = hotelCo(s);
  const pnl: Pnl = {};
  if (!e) return pnl;
  runHotelExecs(s, e, pnl, say);
  for (const h of hotels(s)) {
    if (h.status === "open") manageHotel(s, h);
    if (h.works && waitsFor(s, h.id)) { if (h.status !== "open") continue; }
    else if (h.works) {
      const w = h.works;
      if (w.perWeek > 0) {
        const pay = Math.min(w.perWeek, w.toPay);
        if (!groupCovers(s, e, pay)) { if (!w.paused) say(`⛔ Works at ${h.name} have stopped: your companies can't pay the builders.`, "bad"); w.paused = true; continue; }
        w.paused = false;
        post(e, [["fixed_assets", pay], ["cash", -pay]]);
        w.toPay -= pay;
      }
      w.weeksLeft -= 1;
      if (w.weeksLeft <= 0) {
        if (w.toPay > 0) { post(e, [["fixed_assets", w.toPay], ["cash", -w.toPay]]); }
        h.works = undefined;
        if (w.facility) { h.facilities = [...h.facilities, w.facility]; say(`✨ ${h.name} opens its new ${FACILITIES[w.facility].label.toLowerCase()}.`, "good"); }
        else if (h.status === "building") {
          h.status = "open"; h.openedWeek = s.week; h.awareness = 0.2;
          cutRibbon(s, { what: "hotel", id: h.id, name: h.name, city: h.city, size: h.rooms, line: `${h.rooms.toLocaleString("en-US")} rooms`, cost: h.buildCost + h.landCost, best: Math.max(0, ...Object.values(s.hotels ?? {}).map((x) => (x.id === h.id || x.status !== "open" ? 0 : x.rooms))), companyId: e.id, look: { kind: "hotel", floors: h.floors, level: h.stars - 1, extras: h.facilities, stars: h.stars } });
          const rest = openSite(s, e, h.id, w);
          say(`🎉 ${h.name} opens: ${h.rooms} rooms in ${s.districts[h.districtId]?.name}.${rest}`, "good", {
            headline: `${h.name} opens its doors`, body: `A ${STARS[h.stars].label} hotel with ${h.rooms} rooms in ${CITIES[h.city].name}.`, company: e.name,
            logo: { icon: "🏨", color: "#3f6fb5" }, tag: "Hotels", badge: "you", section: "coffee", importance: 80, kind: "other",
          });
        }
      }
      if (h.status !== "open") continue;
    }
    if (h.status !== "open") continue;
    const p: Pnl = {};
    simulateHotelWeek(s, h, e, rng, p);
    for (const [k, v] of Object.entries(p)) pnl[k as Account] = (pnl[k as Account] ?? 0) + (v ?? 0);
  }
  if (e.bankrupt) for (const h of hotels(s)) if (h.status === "open") { h.status = "closed"; say(`🔒 ${h.name} closes: ${e.name} went bankrupt.`, "bad"); }
  return pnl;
}

/** A hotel you build or bought lately has no year of profit to show yet. Until then it counts for what you paid, less every week. */
function notYetEarned(s: GameState, h: Hotel): Cents {
  if (h.status === "closed") return 0;
  const toPay = h.status === "building" ? (h.works?.toPay ?? 0) + (h.works?.later ?? 0) : 0, paid = h.landCost + Math.max(0, h.buildCost - h.depreciated - toPay);
  return Math.round(paid * (h.status === "open" ? Math.max(0, 1 - (s.week - (h.openedWeek ?? 0)) / 52) : 1));
}

/** What the hotel company is worth: a few years of profit, at least the books; minus debt, plus cash. */
export function hotelsValue(s: GameState): Cents {
  const e = hotelCo(s);
  if (!e) return 0;
  const t = trailing(e);
  const l = e.ledger;
  const assets = l.fixed_assets + l.accum_depreciation + l.deposits + l.inventory;
  // In an older game the past year still holds weeks with the old room prices.
  const fresh = s.hotelsUpWeek === undefined ? 1 : Math.min(1, Math.max(0, s.week - 1 - s.hotelsUpWeek) / 52);
  const ev = Math.max(assets, t.weeks >= 13 ? (t.ebitda * OLD_YEARS) / (1 + (PROFIT_PACE - 1) * fresh) + hotels(s).reduce((x, h) => x + notYetEarned(s, h), 0) : 0);
  return Math.max(0, ev - debtOf(e) + Math.max(0, l.cash));
}

/** Quarter end: profit above the reserve goes up to the coffee company as a dividend. */
export function hotelsUpstream(s: GameState): Cents {
  const d = hotelCo(s);
  if (!d || d.bankrupt) return 0;
  const profit = Math.max(0, -d.ledger.retained_earnings);
  const x = Math.floor(Math.min(profit, d.ledger.cash - hotelReserve(s)) / 1000_00) * 1000_00;
  if (x <= 0) return 0;
  const co = s.entities[s.mainCompanyId]!;
  post(d, [["retained_earnings", x], ["cash", -x]]);
  post(co, [["cash", x], ["retained_earnings", -x]]); // intra-group dividend: already taxed in the subsidiary
  return x;
}
