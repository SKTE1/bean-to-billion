import { loanX, powerBill } from "./links";
import { PLACE_WEEKS } from "./calendar";
import { bankOpen, cheap, hard } from "./crisisdata";
import { buildBankBlocked, buildPay, openSite, repaySiteLoan } from "./buildPay";
import { noteMoney } from "./moneyNotes";
import { isOuter } from "./lots";
import { innerDistricts, isHotelLand } from "./market";
import { START_NEED, groupMoney, groupCovers } from "./groupCash";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { DISTRICT_TEMPLATES, streetsOf } from "./data/districts";
import { economyDemand } from "./economy";
import { areaOf, ownBankCut } from "./banking";
import { annuityWeeklyPayment, loanRate } from "./finance";
import { monumentsValue, sightsRent } from "./monuments";
import type { Care } from "./upkeep";
import { cutRibbon } from "./stage";
import { HOUSE_USES } from "./industrydata";
import { ownDeal, takeOwn, waitsFor } from "./ownwork";
import type { Account, CityId, DistrictState, Entity, GameState, NewsItem, SegmentId, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

// ───────────────────────── Types ─────────────────────────

export type BuildingKind = "residential" | "office" | "mall";
export type BuildingTier = 1 | 2 | 3 | 4;
export type Layout = "studios" | "flats" | "family" | "suites" | "floors" | "boutiques" | "anchors";
export type ModuleId = "lift" | "gym" | "parking" | "concierge" | "green_roof" | "conference" | "food_court" | "cinema";

export interface BuildingWeek { week: number; occupancy: number; rent: Cents; noi: Cents }

export interface Building {
  id: string;
  ownerId: string;
  name: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  address: string;
  /** land = owned plot, not built on; building = under construction; let = finished and let out; premises = your own café or restaurant's building. */
  status: "land" | "building" | "let" | "premises" | "sold";
  kind: BuildingKind | "retail";
  tier: BuildingTier;
  landM2: number;
  floors: number;
  /** Lettable floor area. */
  m2: number;
  modules: ModuleId[];
  /** How the space is cut up (studios, suites, boutiques…). */
  layout?: Layout;
  /** 1 = the going rent for this kind of space here. */
  rentLevel: number;
  occupancy: number;
  /** A managing agent sets rents and lets space faster, for 3% of the rent. */
  agent: boolean;
  /** What you paid: land and building (for the books and the value cap). */
  landCost: Cents;
  buildCost: Cents;
  /** Construction or renovation still to pay, and weeks to go. */
  works: { kind: "build" | "renovate"; weeksLeft: number; toPay: Cents; perWeek: Cents; what: string; /** What is left on the day it opens, and whether the bank pays that; see `buildPay`. */ later?: Cents; bank?: boolean; /** The group could not pay last week, so the builders wait. */ paused?: boolean } | null;
  completedWeek: number | null;
  depreciated: Cents;
  /** For premises: the café or restaurant inside. */
  tenant?: { kind: "shop" | "restaurant"; id: string };
  /** It stood there with tenants before you bought it, so it adds no new space to the district. */
  bought?: true;
  /** For sale: weeks until a buyer signs. */
  forSale?: { weeksLeft: number };
  history: BuildingWeek[];
}

export interface BuildingListing {
  id: string; city: CityId; districtId: string; /** Lot on the city plan. */ lot?: string; address: string; kind: BuildingKind; tier: BuildingTier;
  landM2: number; floors: number; m2: number; modules: ModuleId[]; occupancy: number; price: Cents; weeksLeft: number; age: number; layout?: Layout; /** Only sold together with others: the package. */ pack?: string;
}

export interface PropertyState {
  companyId: string;
  founded: number;
  /** Who looks after the upgrades. */ care?: Care;
  listings: BuildingListing[];
}

// ───────────────────────── Data ─────────────────────────

export const PROPERTY_MIN_VALUE: Cents = 5_000_000_00;
export const TRANSFER_TAX = 0.06;
export const SALE_FEES = 0.02;
export const MAX_LTV = 0.6;
export const MORTGAGE_YEARS = 20;
const DEPRECIATION_WEEKS = 2600;
/** Rents of homes, offices and malls run at the pace of the game: a good building pays itself back in six to nine years, not in twenty. */
const RENT_PACE = 2;
/** Buyers count with the same pace, so land, buildings for sale and what you own keep their prices. */
const CAP_PACE = 2.1;

export const KINDS: Record<BuildingKind, {
  label: string; icon: string; text: string; rentVsRetail: number; buildM2: number; maxFloors: number; coverage: number;
  occupancy: number; opex: number; capRate: number; elasticity: number; modules: ModuleId[];
}> = {
  residential: { label: "Apartments", icon: "🏘️", text: "Homes to rent: steady demand, low vacancy, modest rents.", rentVsRetail: 0.62, buildM2: 1900, maxFloors: 12, coverage: 0.55, occupancy: 0.96, opex: 0.22, capRate: 0.05, elasticity: 1.2, modules: ["lift", "gym", "parking", "concierge", "green_roof"] },
  office: { label: "Offices", icon: "🏢", text: "Desks for companies: higher rents, but empty floors when the economy turns.", rentVsRetail: 0.6, buildM2: 2200, maxFloors: 20, coverage: 0.6, occupancy: 0.9, opex: 0.18, capRate: 0.06, elasticity: 1.6, modules: ["lift", "parking", "conference", "gym", "green_roof"] },
  mall: { label: "Shopping mall", icon: "🛍️", text: "Shop units around a crowd: the best rents, the highest running costs.", rentVsRetail: 0.9, buildM2: 2000, maxFloors: 4, coverage: 0.75, occupancy: 0.9, opex: 0.28, capRate: 0.065, elasticity: 1.4, modules: ["parking", "food_court", "cinema", "green_roof"] },
};

export const TIERS: Record<BuildingTier, { label: string; cost: number; rent: number; occupancy: number }> = {
  1: { label: "Basic", cost: 0.75, rent: 0.8, occupancy: 0 },
  2: { label: "Standard", cost: 1, rent: 1, occupancy: 0.01 },
  3: { label: "Premium", cost: 1.4, rent: 1.3, occupancy: 0.01 },
  4: { label: "Luxury", cost: 2, rent: 1.75, occupancy: -0.02 },
};

/** Cost in dollars at construction index 1 (+ per lettable m² where noted), upkeep per year as a share of cost. */
export const MODULES: Record<ModuleId, { label: string; icon: string; fixed: number; perM2: number; rent: number; occupancy: number; upkeep: number }> = {
  lift: { label: "Lifts", icon: "🛗", fixed: 120_000, perM2: 25, rent: 0.05, occupancy: 0.02, upkeep: 0.04 },
  gym: { label: "Gym", icon: "🏋️", fixed: 150_000, perM2: 8, rent: 0.03, occupancy: 0.01, upkeep: 0.08 },
  parking: { label: "Parking garage", icon: "🅿️", fixed: 300_000, perM2: 60, rent: 0.05, occupancy: 0.02, upkeep: 0.02 },
  concierge: { label: "Concierge", icon: "🛎️", fixed: 40_000, perM2: 5, rent: 0.06, occupancy: 0.01, upkeep: 0.6 },
  green_roof: { label: "Green roof & solar", icon: "🌿", fixed: 90_000, perM2: 15, rent: 0.02, occupancy: 0.01, upkeep: -0.05 },
  conference: { label: "Conference floor", icon: "🎤", fixed: 250_000, perM2: 10, rent: 0.05, occupancy: 0.02, upkeep: 0.06 },
  food_court: { label: "Food court", icon: "🍜", fixed: 600_000, perM2: 20, rent: 0.07, occupancy: 0.04, upkeep: 0.05 },
  cinema: { label: "Cinema", icon: "🎬", fixed: 1_500_000, perM2: 10, rent: 0.08, occupancy: 0.03, upkeep: 0.05 },
};

/** Ways to cut up a building: unit size, rent per m², who wants it. */
export const LAYOUTS: Record<Layout, { kind: BuildingKind; label: string; unit: string; unitM2: number; rent: number; occupancy: number; opex: number; text: string; wants: Partial<Record<SegmentId, number>>; footfall?: number }> = {
  studios: { kind: "residential", label: "Studios", unit: "studio", unitM2: 35, rent: 1.15, occupancy: -0.01, opex: 0.03, text: "Small and pricey per m²: students and young workers.", wants: { students: 1, office: 0.7, snobs: 0.5, tourists: 0.3, families: 0.05 } },
  flats: { kind: "residential", label: "Flats", unit: "flat", unitM2: 70, rent: 1, occupancy: 0, opex: 0, text: "Two bedrooms: suits most people.", wants: { students: 0.4, office: 0.8, snobs: 0.6, families: 0.7, tourists: 0.1 } },
  family: { kind: "residential", label: "Family homes", unit: "home", unitM2: 110, rent: 0.98, occupancy: 0.02, opex: -0.02, text: "Large homes: families stay for years.", wants: { families: 1.1, office: 0.4, snobs: 0.3, students: 0.05 } },
  suites: { kind: "office", label: "Small suites", unit: "suite", unitM2: 120, rent: 1.1, occupancy: -0.02, opex: 0.03, text: "Rooms for small firms: higher rent, more turnover.", wants: { office: 0.9, snobs: 0.7, students: 0.3, tourists: 0.1 } },
  floors: { kind: "office", label: "Whole floors", unit: "floor", unitM2: 0, rent: 1, occupancy: 0.02, opex: -0.01, text: "One company per floor: long leases at a lower rent.", wants: { office: 1.05, snobs: 0.3 } },
  boutiques: { kind: "mall", label: "Boutiques", unit: "shop", unitM2: 80, rent: 1.1, occupancy: -0.02, opex: 0.02, text: "Many small shops: best rents, but they need a crowd.", wants: { tourists: 1, families: 0.8, students: 0.7, snobs: 0.6, office: 0.4 }, footfall: 1 },
  anchors: { kind: "mall", label: "Big stores", unit: "store", unitM2: 1200, rent: 0.82, occupancy: 0.05, opex: -0.03, text: "A few large stores: lower rent, steady and full.", wants: { families: 1, office: 0.6, students: 0.5, tourists: 0.5, snobs: 0.3 }, footfall: 0.5 },
};
export const LAYOUTS_FOR: Record<BuildingKind, Layout[]> = { residential: ["studios", "flats", "family"], office: ["suites", "floors"], mall: ["boutiques", "anchors"] };
export const layoutOf = (b: Pick<Building, "kind" | "layout">): Layout | null => (b.kind === "retail" ? null : b.layout ?? (b.kind === "residential" ? "flats" : b.kind === "office" ? "floors" : "boutiques"));
export const unitsOf = (b: Pick<Building, "kind" | "layout" | "m2" | "floors">) => {
  const l = layoutOf(b);
  if (!l) return 1;
  return LAYOUTS[l].unitM2 ? Math.max(1, Math.floor(b.m2 / LAYOUTS[l].unitM2)) : Math.max(1, b.floors);
};

export interface Demand { score: number; label: "Very high" | "High" | "Medium" | "Low"; footfall: number; why: string; supplyM2: number }

/**
 * How much demand there is for this kind of space in a district: who lives
 * and works there (the district's mix), the passing crowd (for malls), the
 * economy, and how much of it you have already built there.
 */
export function demandFor(s: GameState, districtId: string, kind: BuildingKind, layout?: Layout, exclude?: string): Demand {
  const d = s.districts[districtId]!;
  const lay = LAYOUTS[layout ?? layoutOf({ kind, layout: undefined })!];
  const mix = DISTRICT_TEMPLATES[d.kind].segmentMix;
  const fit = (Object.entries(lay.wants) as [SegmentId, number][]).reduce((a, [seg, w]) => a + (mix[seg] ?? 0) * w, 0);
  const seg: SegmentId = kind === "office" ? "office" : kind === "residential" ? "families" : "tourists";
  const econ = clamp(economyDemand(s, d.city, seg), 0.8, 1.15);
  const crowd = d.footfall / 15000;
  const supplyM2 = buildings(s).filter((b) => b.id !== exclude && b.districtId === districtId && b.kind === kind && b.status !== "land" && !b.bought).reduce((a, b) => a + b.m2, 0);
  const room = 20000 * CITIES[d.city].sizeFactor;
  const supply = 1 / (1 + supplyM2 / room);
  let score: number;
  if (kind === "mall") score = Math.pow(crowd, lay.footfall ?? 0.7) * (0.5 + fit) * 0.9;
  else score = (fit / (kind === "office" ? 0.62 : 0.6)) * (kind === "residential" ? 0.85 + 0.15 * Math.min(1.5, 1 / Math.max(0.5, crowd)) : 1);
  score = clamp(score * (1 + (econ - 1) * (kind === "office" ? 1.5 : 0.8)) * supply, 0.15, 1.5);
  const label = score >= 1.1 ? "Very high" : score >= 0.85 ? "High" : score >= 0.6 ? "Medium" : "Low";
  const top = (Object.entries(mix) as [SegmentId, number][]).sort((a, b) => b[1] * (lay.wants[b[0]] ?? 0) - a[1] * (lay.wants[a[0]] ?? 0))[0]![0];
  const why = kind === "mall"
    ? `${Math.round(d.footfall / 100) / 10}k people a day pass by${supplyM2 ? `; you already have ${supplyM2.toLocaleString("en-US")} m² of shops here` : ""}`
    : `Most interest from ${({ students: "students", office: "office workers", tourists: "visitors", snobs: "well-off locals", families: "families" } as Record<SegmentId, string>)[top]}${supplyM2 ? `; you already have ${supplyM2.toLocaleString("en-US")} m² of this here` : ""}${econ < 0.97 ? "; the economy is weak" : econ > 1.03 ? "; the economy is strong" : ""}`;
  return { score, label, footfall: d.footfall, why, supplyM2 };
}

/** How well each kind of building fits a district (0..1). */
export const FIT: Record<DistrictState["kind"], Record<BuildingKind, number>> = {
  business: { office: 1, mall: 0.45, residential: 0.35 },
  shopping: { mall: 1, office: 0.5, residential: 0.4 },
  old_town: { residential: 0.6, mall: 0.5, office: 0.4 },
  residential: { residential: 1, mall: 0.45, office: 0.3 },
  university: { residential: 1, office: 0.45, mall: 0.4 },
  suburb: { residential: 1, mall: 0.5, office: 0.35 },
};

// ───────────────────────── Helpers ─────────────────────────

export const propertyCo = (s: GameState): Entity | undefined => (s.property ? s.entities[s.property.companyId] : undefined);
export const buildings = (s: GameState) => Object.values(s.buildings ?? {}).filter((b) => b.status !== "sold");
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const fmt = (c: Cents) => {
  const d = c / 100;
  return Math.abs(d) >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : `$${Math.round(d).toLocaleString("en-US")}`;
};

const fitOf = (s: GameState, b: Pick<Building, "districtId" | "kind">) =>
  b.kind === "retail" ? 0.8 : FIT[s.districts[b.districtId]?.kind ?? "residential"][b.kind];

/** What demand does to the rent: a third less where few want to be, a sixth more where everyone does. */
const demandRent = (score: number) => 0.4 + 0.55 * Math.min(1.4, score);

/** Going rent per lettable m² per month (dollars) for a kind and tier in a district. */
export function rentM2Month(s: GameState, b: Pick<Building, "city" | "districtId" | "kind" | "tier" | "modules" | "layout"> & { id?: string; floors?: number; lot?: string }): number {
  const c = CITIES[b.city];
  const d = s.districts[b.districtId];
  const base = b.kind === "retail" ? c.retailRentM2Month : c.retailRentM2Month * KINDS[b.kind].rentVsRetail * RENT_PACE;
  const mods = b.modules.reduce((a, m) => a + MODULES[m].rent, 0);
  // Shops feel a famous sight nearby most, homes and offices a little.
  const sight = 1 + (sightsRent(s, b) - 1) * (b.kind === "retail" || b.kind === "mall" ? 1 : 0.4);
  if (b.kind === "retail") return sight * base * (d?.rentMultiplier ?? 1) * TIERS[b.tier].rent * (0.8 + 0.25 * fitOf(s, b)) * (1 + mods);
  const lay = layoutOf(b)!;
  const dem = demandFor(s, b.districtId, b.kind, lay, b.id).score;
  // Homes and offices vary less from district to district than shop rents do.
  const local = Math.pow(d?.rentMultiplier ?? 1, b.kind === "residential" ? 0.3 : b.kind === "office" ? 0.5 : 0.8);
  // Shoppers thin out on each floor up.
  const upstairs = b.kind === "mall" && b.floors ? Array.from({ length: b.floors }, (_, i) => Math.pow(0.85, i)).reduce((a, x) => a + x, 0) / b.floors : 1;
  return sight * base * local * upstairs * TIERS[b.tier].rent * LAYOUTS[lay].rent * demandRent(dem) * (1 + mods);
}

/** Rent the whole building would bring in a week, fully let. */
export const potentialRentWeek = (s: GameState, b: Building): Cents => cents((rentM2Month(s, b) * b.m2 * b.rentLevel * 12) / 52);

export function targetOccupancy(s: GameState, b: Building): number {
  if (b.kind === "retail") return 0.95;
  const k = KINDS[b.kind];
  const seg = b.kind === "office" ? "office" : b.kind === "residential" ? "families" : "tourists";
  const econ = clamp(economyDemand(s, b.city, seg), 0.8, 1.15);
  const mods = b.modules.reduce((a, m) => a + MODULES[m].occupancy, 0);
  const price = 1 - k.elasticity * (b.rentLevel - 1);
  const lay = layoutOf(b)!;
  const dem = demandFor(s, b.districtId, b.kind, lay, b.id).score;
  void econ;
  return clamp(k.occupancy * price * (0.72 + 0.28 * Math.min(1.15, dem)) + mods + TIERS[b.tier].occupancy + LAYOUTS[lay].occupancy, 0.15, 0.99);
}

const capRate = (b: Pick<Building, "city" | "kind">) =>
  ((b.kind === "retail" ? 0.06 : KINDS[b.kind].capRate) - (CITIES[b.city].purchasingPower - 0.6) * 0.012) * (b.kind === "retail" ? 1 : CAP_PACE);

/** Gross floor area and lettable m² for a design. */
export const floorArea = (landM2: number, kind: BuildingKind, floors: number) => {
  const gfa = Math.round(landM2 * KINDS[kind].coverage * floors);
  return { gfa, m2: Math.round(gfa * 0.85) };
};

export function moduleCost(city: CityId, m: ModuleId, m2: number): Cents {
  return cents((MODULES[m].fixed + MODULES[m].perM2 * m2) * CITIES[city].constructionIndex);
}

export interface Design { kind: BuildingKind; tier: BuildingTier; floors: number; modules: ModuleId[]; layout?: Layout }

/** What a design costs to build on a plot, and how long it takes. */
export function designCost(city: CityId, landM2: number, d: Design) {
  const { gfa, m2 } = floorArea(landM2, d.kind, d.floors);
  const hard = cents(gfa * KINDS[d.kind].buildM2 * TIERS[d.tier].cost * CITIES[city].constructionIndex);
  const soft = Math.round(hard * 0.18);
  const mods = d.modules.reduce((a, m) => a + moduleCost(city, m, m2), 0);
  const total = hard + soft + mods;
  const weeks = Math.round((30 + d.floors * 3 + (d.tier - 1) * 4 + (d.kind === "mall" ? 8 : 0)) / 2);
  return { gfa, m2, hard, soft, modules: mods, total, weeks };
}

/**
 * A design's result once let at the going rent (rent, running costs, NOI,
 * depreciation, tax, profit), how long it takes to pay back, and the
 * cumulative cash over 12 years: building, letting up, then running.
 */
export function designForecast(s: GameState, plot: { city: CityId; districtId: string; lot?: string; sizeM2: number; price?: Cents }, d: Design, bank = false) {
  const cost = designCost(plot.city, plot.sizeM2, d);
  const layout = d.layout ?? layoutOf({ kind: d.kind, layout: undefined })!;
  const b = { ...blank(), city: plot.city, districtId: plot.districtId, lot: plot.lot, kind: d.kind, tier: d.tier, modules: d.modules, layout, floors: d.floors, m2: cost.m2, buildCost: cost.total, landCost: plot.price ?? 0, rentLevel: 1, agent: true } as Building;
  const demand = demandFor(s, plot.districtId, d.kind, layout);
  const occ = targetOccupancy(s, b);
  const potential = potentialRentWeek(s, b) * 52;
  const rent = potential * occ;
  const costs = yearlyCosts(b, potential) + rent * 0.03;
  const noi = Math.round(rent - costs);
  const dep = Math.round((cost.total / DEPRECIATION_WEEKS) * 52);
  const tax = Math.max(0, Math.round((noi - dep) * CITIES[plot.city].corporateTax));
  const profit = noi - dep - tax;
  const invest = cost.total + (plot.price ?? 0);
  // Cash, quarter by quarter: building costs (a fifth up front), then letting up with the agent.
  const curve: number[] = [];
  const pay = buildPay(s, plot.city, cost.total, cost.weeks, bank);
  let cash = -(plot.price ?? 0), o = 0.05;
  for (let w = 0; w < 52 * 12; w++) {
    if (w === 0) cash -= pay.first;
    if (w < cost.weeks) cash -= Math.round(pay.during / cost.weeks);
    else { if (w < cost.weeks + pay.backWeeks) cash -= pay.backPerWeek; o = Math.min(occ, o + 0.06); cash += (potential / 52) * o - costs / 52 - Math.max(0, ((potential / 52) * o - costs / 52 - dep / 52) * CITIES[plot.city].corporateTax); }
    if (w % 13 === 12) curve.push(Math.round(cash));
  }
  const paybackYears = noi - tax > 0 ? invest / (noi - tax) : Infinity;
  return {
    ...cost, layout, units: unitsOf(b), demand, occupancy: occ, rentYear: Math.round(rent), costsYear: Math.round(costs), noiYear: noi,
    depreciationYear: dep, taxYear: tax, profitYear: profit, yieldPct: invest ? noi / invest : 0, paybackYears, curve,
    rentPerUnitMonth: Math.round(potential / 12 / Math.max(1, unitsOf(b))),
    value: Math.round(Math.min(noi / capRate(b), invest * 1.2)),
  };
}

/** The design of one kind that pays itself back fastest on a plot: tried in every layout, finish and height. */
export function bestDesign(s: GameState, plot: Parameters<typeof designForecast>[1], kind: BuildingKind) {
  const top = KINDS[kind].maxFloors, all = LAYOUTS_FOR[kind].flatMap((layout) => ([2, 3, 4] as BuildingTier[]).flatMap((tier) => [top / 2, top].flatMap((floors) =>
    [KINDS[kind].modules, KINDS[kind].modules.filter((m) => m === "lift")].map((modules) => ({ kind, layout, tier, floors, modules })))));
  return all.map((d) => ({ d, f: designForecast(s, plot, d) })).reduce((a, x) => (x.f.paybackYears < a.f.paybackYears ? x : a));
}

/** What an existing building on the market earns a year once you own it (at today's rents and occupancy). */
export function listingForecast(s: GameState, l: BuildingListing) {
  const b = { ...blank(), city: l.city, districtId: l.districtId, lot: l.lot, kind: l.kind, tier: l.tier, modules: l.modules, layout: l.layout, floors: l.floors, m2: l.m2, landM2: l.landM2, occupancy: l.occupancy, status: "let", rentLevel: 1, agent: true } as Building;
  const potential = potentialRentWeek(s, b) * 52;
  const occ = Math.max(l.occupancy, targetOccupancy(s, b) * 0.9);
  const rent = potential * occ;
  const noiYear = Math.round(rent - yearlyCosts(b, potential) - rent * 0.03);
  const upfront = l.price + Math.round(l.price * TRANSFER_TAX);
  return { noiYear, upfront, occupancy: occ };
}

function blank(): Omit<Building, "id" | "ownerId" | "name" | "city" | "districtId" | "address"> {
  return { status: "land", kind: "residential", tier: 2, landM2: 0, floors: 0, m2: 0, modules: [], rentLevel: 1, occupancy: 0, agent: true,
    landCost: 0, buildCost: 0, works: null, completedWeek: null, depreciated: 0, history: [] };
}

/** Running costs a year: service and management, maintenance, property tax, modules (and the agent). */
/** The part of what a building costs that is light and heat. */
const HEAT = 0.35;
export function yearlyCosts(b: Building, potentialYear: number): number {
  if (b.kind === "retail") return potentialYear * 0.08 + (b.landCost + b.buildCost) * 0.004;
  const mods = b.modules.reduce((a, m) => a + MODULES[m].upkeep * (MODULES[m].fixed + MODULES[m].perM2 * b.m2) * 100 * CITIES[b.city].constructionIndex, 0);
  return potentialYear * KINDS[b.kind].opex + b.buildCost * 0.01 + (b.landCost + b.buildCost) * 0.004 + mods;
}

// ───────────────────────── Value ─────────────────────────

/**
 * What a building is worth. Once let for half a year: the last year's NOI
 * (not the best week) over the cap rate, capped at 1.3× what it cost to
 * replace. Before that, what it cost. Land is worth what was paid.
 */
export function buildingValue(s: GameState, b: Building): Cents {
  if (b.status === "sold") return 0;
  const cost = b.landCost + b.buildCost - (b.works ? b.works.toPay + (b.works.later ?? 0) : 0);
  if (b.status === "land" || b.status === "building" || b.completedWeek === null) return Math.max(0, cost);
  const h = b.history.slice(-52);
  if (b.status !== "premises" && (s.week - b.completedWeek < 26 || h.length < 13)) return cost;
  // Weeks from before the rents went up count at the pace of today, so the worth of an older game does not dip.
  const pace = (week: number) => (b.kind !== "retail" && week <= (s.rentsUpWeek ?? -1) ? CAP_PACE : 1);
  const noiYear = b.status === "premises" ? tenantRent(s, b) * 52 * 0.92 : (h.reduce((a, x) => a + x.noi * pace(x.week), 0) / h.length) * 52;
  const replace = (b.landCost + b.buildCost) * 1.2;
  return Math.round(Math.max(b.landCost, Math.min(replace, (noiYear / capRate(b)) * loanX(s, b.city))));
}

export const securedDebt = (e: Entity): Cents => e.loans.reduce((a, l) => a + (l.secured ? l.balance : 0), 0);

/** The property company: buildings, land and monuments at value, plus cash, minus debt. */
export function propertyValue(s: GameState): Cents {
  const e = propertyCo(s);
  if (!e) return 0;
  const v = buildings(s).reduce((a, b) => a + buildingValue(s, b), 0) + monumentsValue(s);
  const debt = e.loans.reduce((a, l) => a + l.balance, 0) + (e.creditLine?.drawn ?? 0);
  return Math.max(0, v + e.ledger.cash - debt);
}

// ───────────────────────── Company ─────────────────────────

export function propertyBlocked(s: GameState, coValue: Cents): string | null {
  if (s.property) return "You already run a property company.";
  if (coValue < PROPERTY_MIN_VALUE) return `Your company needs to be worth ${fmt(PROPERTY_MIN_VALUE)} (now ${fmt(coValue)}).`;
  return null;
}

export function foundProperty(s: GameState, name: string, capital: Cents, coValue: Cents, makeEntity: (id: string, name: string, owner: string) => Entity, say: Say): string | null {
  const why = propertyBlocked(s, coValue);
  if (why) return why;
  const co = s.entities[s.mainCompanyId]!;
  if (groupMoney(s) < START_NEED.property) return `You need ${fmt(START_NEED.property)} on your balance to start; you have ${fmt(groupMoney(s))}.`;
  if (co.ledger.cash < capital) return `You have ${fmt(co.ledger.cash)}.`;
  const e = makeEntity("property", name.trim() || `${co.name.replace(/[.\s]+$/, "")} Properties`, s.mainCompanyId);
  s.entities[e.id] = e;
  post(co, [["investments", capital], ["cash", -capital]]);
  post(e, [["cash", capital], ["equity_capital", -capital]]);
  s.property = { companyId: e.id, founded: s.week, listings: [] };
  s.buildings ??= {};
  for (const city of new Set(Object.values(s.shops).map((x) => x.city))) for (let i = 0; i < 2; i++) s.property.listings.push(makeBuildingListing(s, city, Rng.fromSeed(s.seed, `bl:${city}:${s.week}:${i}`)));
  say(`🏢 ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", {
    headline: `${co.name} moves into property`, body: `${e.name} looks for land and buildings.`, company: e.name,
    logo: { icon: "🏢", color: "#4a6fa5" }, tag: "Property", badge: "you", section: "coffee", importance: 88, kind: "other",
  });
  return null;
}

/** Move money between the coffee company and the property company (negative = back, capital first, then a dividend). */
export function fundProperty(s: GameState, amount: Cents): string | null {
  const d = propertyCo(s);
  if (!d) return "Found a property company first.";
  const co = s.entities[s.mainCompanyId]!;
  if (amount > 0) {
    if (co.ledger.cash < amount) return `Your coffee company has ${fmt(co.ledger.cash)} in cash.`;
    post(co, [["investments", amount], ["cash", -amount]]);
    post(d, [["cash", amount], ["equity_capital", -amount]]);
  } else if (amount < 0) {
    const back = -amount;
    if (d.ledger.cash < back) return `${d.name} has ${fmt(d.ledger.cash)} in cash.`;
    const fromCapital = Math.min(back, Math.max(0, -d.ledger.equity_capital));
    post(d, [["equity_capital", fromCapital], ["retained_earnings", back - fromCapital], ["cash", -back]]);
    const atCost = Math.min(fromCapital, Math.max(0, co.ledger.investments));
    post(co, [["cash", back], ["investments", -atCost], ["retained_earnings", -(back - atCost)]]); // profit from your own company: already taxed there
  }
  return null;
}

// ───────────────────────── Buying ─────────────────────────

const newBuilding = (s: GameState, e: Entity, p: Partial<Building> & Pick<Building, "name" | "city" | "districtId" | "address">): Building => {
  const b: Building = { ...blank(), id: `bld${s.nextId++}`, ownerId: e.id, ...p };
  (s.buildings ??= {})[b.id] = b;
  return b;
};

/** Buy a plot of development land (plus transfer tax). */
export function buyLand(s: GameState, plotId: string, say: Say): string | null {
  const e = propertyCo(s);
  if (!e) return "Found a property company first.";
  const plot = s.landPlots.find((p) => p.id === plotId);
  if (!plot) return "This plot has been sold.";
  if (isHotelLand(plot)) return "This land is for a hotel.";
  const tax = Math.round(plot.price * TRANSFER_TAX);
  if (e.ledger.cash < plot.price + tax) return `${e.name} needs ${fmt(plot.price + tax)} (price plus ${Math.round(TRANSFER_TAX * 100)}% transfer tax).`;
  post(e, [["fixed_assets", plot.price + tax], ["cash", -(plot.price + tax)]]);
  s.landPlots = s.landPlots.filter((p) => p !== plot);
  newBuilding(s, e, { name: plot.address, city: plot.city, districtId: plot.districtId, lot: plot.lot, address: plot.address, landM2: plot.sizeM2, landCost: plot.price + tax });
  say(`🏗️ ${e.name} bought ${plot.sizeM2.toLocaleString("en-US")} m² of land at ${plot.address} for ${fmt(plot.price)}.`, "good");
  return null;
}

/** Start building on owned land. A fifth is paid up front; see `buildPay` for the rest. */
export function develop(s: GameState, buildingId: string, d: Design & { name?: string; bank?: boolean }, say: Say): string | null {
  const e = propertyCo(s);
  const b = s.buildings?.[buildingId];
  if (!e || !b || b.status !== "land") return "You don't own this plot.";
  if (d.floors < 1 || d.floors > KINDS[d.kind].maxFloors) return `${KINDS[d.kind].label}: 1 to ${KINDS[d.kind].maxFloors} floors.`;
  if (d.modules.some((m) => !KINDS[d.kind].modules.includes(m))) return "That option isn't available for this kind of building.";
  if (d.kind !== "mall" && d.floors > 4 && !d.modules.includes("lift")) return "Buildings over 4 floors need lifts.";
  const c = designCost(b.city, b.landM2, d), own = ownDeal(s, c.total, c.weeks, HOUSE_USES), { first, during, perWeek, later } = buildPay(s, b.city, own.cost, own.weeks, d.bank), no = d.bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (e.ledger.cash < first) return `${e.name} needs ${fmt(first)} to start (a fifth of ${fmt(own.cost)}).`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  Object.assign(b, {
    status: "building", kind: d.kind, tier: d.tier, floors: d.floors, m2: c.m2, modules: [...d.modules], layout: d.layout ?? layoutOf({ kind: d.kind, layout: undefined })!, name: d.name?.trim() || b.name,
    buildCost: own.cost, works: { kind: "build", weeksLeft: own.weeks, toPay: during, perWeek, what: `${KINDS[d.kind].label}`, later, ...(d.bank ? { bank: true } : {}) },
  });
  takeOwn(s, own, b.id, b.name);
  say(`🏗️ Building starts at ${b.address}: ${TIERS[d.tier].label.toLowerCase()} ${KINDS[d.kind].label.toLowerCase()}, ${d.floors} floors, ready in about ${own.weeks} weeks.`, "good");
  return null;
}

/** `level`: how well the brokers know you. They bring bigger buildings, next to the small ones. */
export function makeBuildingListing(s: GameState, city: CityId, rng: Rng, level = 0, outer?: DistrictState): BuildingListing {
  const big = level ? rng.range(0, level) / 3 : 0;
  const d = outer ?? rng.pick(innerDistricts(s, city));
  const kinds = (Object.keys(KINDS) as BuildingKind[]).sort((a, b) => FIT[d.kind][b] - FIT[d.kind][a]);
  const kind = rng.chance(0.65) ? kinds[0]! : rng.pick(kinds);
  const tier = rng.pick([1, 2, 2, 3, 3, 4]) as BuildingTier;
  const landM2 = Math.round((rng.range(400, 1800) * (1 + big)) / 50) * 50;
  const floors = Math.min(KINDS[kind].maxFloors, (kind === "mall" ? rng.int(1, 3) : rng.int(3, Math.min(10, KINDS[kind].maxFloors))) + Math.round(big * (kind === "mall" ? 1 : 6)));
  const modules = KINDS[kind].modules.filter((m) => (m === "lift" && floors > 4) || rng.chance(0.3));
  const { m2 } = floorArea(landM2, kind, floors);
  const layout = rng.pick(LAYOUTS_FOR[kind]);
  const b = { ...blank(), city, districtId: d.id, kind, tier, modules, layout, floors, m2, rentLevel: 1, status: "let", landCost: 0, buildCost: 0 } as Building;
  const occupancy = clamp(targetOccupancy(s, b) + rng.range(-0.12, 0.03), 0.5, 0.99);
  const potential = potentialRentWeek(s, b) * 52;
  const age = rng.int(2, 40);
  // Older buildings cost more to keep up and fetch a little less.
  const noi = potential * occupancy - (potential * KINDS[kind].opex + designCost(city, landM2, { kind, tier, floors, modules }).total * (0.014 + age * 0.0002));
  const price = Math.round((Math.max(noi, potential * 0.25) / capRate(b)) * rng.range(0.94, 1.1) * cheap(s, "property") * loanX(s, city));
  return { id: outer ? `obl-${city}-${s.week}-${rng.int(1, 1_000_000_000)}` : `bl${s.nextId++}`, city, districtId: d.id, address: `${rng.int(2, 300)} ${rng.pick(streetsOf(d))}`, kind, tier, landM2, floors, m2, modules, layout, occupancy: Math.round(occupancy * 100) / 100, price, weeksLeft: rng.int(3, 7), age };
}

/** Buy a let building off the market (price plus transfer tax). */
export function buyBuilding(s: GameState, listingId: string, say: Say, inPack = false): string | null {
  const e = propertyCo(s);
  const l = s.property?.listings.find((x) => x.id === listingId);
  if (!e || !l) return "This building has been sold.";
  if (l.pack && !inPack) return "This building is only sold together with the others in its package.";
  const tax = Math.round(l.price * TRANSFER_TAX);
  if (e.ledger.cash < l.price + tax) return `${e.name} needs ${fmt(l.price + tax)} (price plus ${Math.round(TRANSFER_TAX * 100)}% transfer tax).`;
  post(e, [["fixed_assets", l.price + tax], ["cash", -(l.price + tax)]]);
  s.property!.listings = s.property!.listings.filter((x) => x !== l);
  const landShare = 0.3;
  newBuilding(s, e, {
    name: l.address, city: l.city, districtId: l.districtId, lot: l.lot, address: l.address, status: "let", kind: l.kind, tier: l.tier, landM2: l.landM2, floors: l.floors,
    m2: l.m2, modules: [...l.modules], layout: l.layout, occupancy: l.occupancy, landCost: Math.round((l.price + tax) * landShare), buildCost: Math.round((l.price + tax) * (1 - landShare)), completedWeek: s.week - 52, bought: true,
  });
  say(`🏢 ${e.name} bought ${l.address} (${KINDS[l.kind].label.toLowerCase()}, ${l.m2.toLocaleString("en-US")} m², ${Math.round(l.occupancy * 100)}% let) for ${fmt(l.price)}.`, "good");
  return null;
}

/** What the landlord of your café or restaurant asks for the building. */
export function premisesPrice(s: GameState, kind: "shop" | "restaurant", id: string): Cents | null {
  const rent = kind === "shop" ? s.shops[id]?.rentPerWeek : s.restaurants?.[id]?.rentPerWeek;
  const city = kind === "shop" ? s.shops[id]?.city : s.restaurants?.[id]?.city;
  if (!rent || !city) return null;
  return Math.round((rent * 52 * 0.92) / (0.06 - (CITIES[city].purchasingPower - 0.6) * 0.012) * 1.05);
}

/** Buy the building your café or restaurant is in: from then on its rent goes to your property company. */
export function buyPremises(s: GameState, kind: "shop" | "restaurant", id: string, say: Say): string | null {
  const e = propertyCo(s);
  if (!e) return "Found a property company first.";
  if (buildings(s).some((b) => b.tenant?.kind === kind && b.tenant.id === id)) return "You already own this building.";
  const x = kind === "shop" ? s.shops[id] : s.restaurants?.[id];
  const price = premisesPrice(s, kind, id);
  if (!x || price === null || x.status === "closed") return "Not found.";
  const tax = Math.round(price * TRANSFER_TAX);
  if (e.ledger.cash < price + tax) return `${e.name} needs ${fmt(price + tax)} (price plus ${Math.round(TRANSFER_TAX * 100)}% transfer tax).`;
  post(e, [["fixed_assets", price + tax], ["cash", -(price + tax)]]);
  const m2 = x.sizeM2;
  newBuilding(s, e, {
    name: x.name, city: x.city, districtId: x.districtId, lot: x.lot, address: x.address, status: "premises", kind: "retail", tier: 2,
    landM2: m2, floors: 1, m2, occupancy: 1, landCost: Math.round((price + tax) * 0.4), buildCost: Math.round((price + tax) * 0.6), completedWeek: s.week, tenant: { kind, id },
  });
  say(`🔑 ${e.name} bought the building of ${x.name} for ${fmt(price)}. Its rent now stays in the group.`, "good");
  return null;
}

/** Rent the café or restaurant inside pays this week (0 once it has closed). */
function tenantRent(s: GameState, b: Building): Cents {
  if (!b.tenant) return 0;
  const x = b.tenant.kind === "shop" ? s.shops[b.tenant.id] : s.restaurants?.[b.tenant.id];
  return x && x.status !== "closed" ? x.rentPerWeek : 0;
}

// ───────────────────────── Changing and selling ─────────────────────────

export interface BuildingPatch { rentLevel?: number; agent?: boolean; name?: string }

export function setBuilding(s: GameState, id: string, p: BuildingPatch): string | null {
  const b = s.buildings?.[id];
  if (!b || b.status === "sold") return "Building not found.";
  if (p.rentLevel !== undefined) b.rentLevel = clamp(Math.round(p.rentLevel * 20) / 20, 0.7, 1.4);
  if (p.agent !== undefined) b.agent = p.agent;
  if (p.name !== undefined && p.name.trim()) b.name = p.name.trim().slice(0, 40);
  return null;
}

/** Renovate: add an option or go up a tier. Paid week by week; while the works run some space can't be let. */
export function renovationCost(s: GameState, b: Building, what: { module?: ModuleId; tier?: BuildingTier }): { cost: Cents; weeks: number } {
  if (what.module) return { cost: Math.round(moduleCost(b.city, what.module, b.m2) * 1.15), weeks: 10 + Math.round(MODULES[what.module].fixed / 150_000) };
  const t = what.tier ?? b.tier;
  const gfa = b.m2 / 0.85;
  const cost = cents(gfa * KINDS[b.kind as BuildingKind].buildM2 * (TIERS[t].cost - TIERS[b.tier].cost) * 0.8 * CITIES[b.city].constructionIndex);
  return { cost: Math.round(cost * 1.15), weeks: 16 + (t - b.tier) * 6 };
}

export function renovate(s: GameState, id: string, what: { module?: ModuleId; tier?: BuildingTier }, say: Say): string | null {
  const e = propertyCo(s);
  const b = s.buildings?.[id];
  if (!e || !b || b.status !== "let" || b.kind === "retail") return "Only let buildings can be renovated.";
  if (b.works) return "Works are already under way here.";
  if (what.module && (b.modules.includes(what.module) || !KINDS[b.kind].modules.includes(what.module))) return "That option isn't available here.";
  if (what.tier && what.tier <= b.tier) return "Pick a higher tier.";
  const { cost, weeks } = renovationCost(s, b, what);
  const first = Math.round(cost * 0.2);
  if (e.ledger.cash < first) return `${e.name} needs ${fmt(first)} to start.`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  b.buildCost += cost;
  const label = what.module ? MODULES[what.module].label : `${TIERS[what.tier!].label} upgrade`;
  b.works = { kind: "renovate", weeksLeft: weeks, toPay: cost - first, perWeek: Math.ceil((cost - first) / weeks), what: what.module ? `module:${what.module}` : `tier:${what.tier}` };
  say(`🔨 Works start at ${b.name}: ${label.toLowerCase()} (${fmt(cost)}, ${weeks} weeks).`, "neutral");
  return null;
}

/** Put a building (or land) up for sale: a buyer signs in 4–10 weeks at about its value. */
export function sellBuilding(s: GameState, id: string, on: boolean): string | null {
  const b = s.buildings?.[id];
  if (!b || b.status === "sold") return "Building not found.";
  if (b.status === "building" || b.works) return "Finish the works first.";
  if (!on) { delete b.forSale; return null; }
  const rng = Rng.fromSeed(s.seed, `sale:${id}:${s.week}`);
  b.forSale = { weeksLeft: rng.int(4, 10) };
  return null;
}

// ───────────────────────── Mortgages ─────────────────────────

/** Most the bank lends against your finished, let buildings (60% of value), minus what's already lent. */
export function mortgageRoom(s: GameState): Cents {
  const e = propertyCo(s);
  if (!e) return 0;
  const v = buildings(s).filter((b) => b.status === "let" || b.status === "premises").reduce((a, b) => a + buildingValue(s, b), 0);
  return Math.max(0, Math.floor((v * MAX_LTV * bankOpen(s) - securedDebt(e)) / 10_000_00) * 10_000_00);
}

/** The bank looks at where the buildings stand: one rate for one city, the average of the countries for a mortgage on all of them. */
export const mortgageRate = (s: GameState, city?: CityId) => {
  const e = propertyCo(s), at = (c: CityId) => Math.max(0.02, loanRate(s, e!, 10, areaOf(c)) - 0.01);
  if (!e) return 0.05;
  if (city) return at(city);
  const all = buildings(s).filter((b) => b.status === "let" || b.status === "premises").map((b) => [b.city, buildingValue(s, b)] as const), sum = all.reduce((a, [, v]) => a + v, 0);
  return sum > 0 ? Math.round(all.reduce((a, [c, v]) => a + at(c) * v, 0) / sum * 10_000) / 10_000 : at(e.hqCity);
};

export function takeMortgage(s: GameState, amount: Cents): string | null {
  const e = propertyCo(s);
  if (!e) return "Found a property company first.";
  if (amount <= 0) return "Pick an amount.";
  if (amount > mortgageRoom(s)) return `The bank lends at most ${fmt(mortgageRoom(s))} more against your buildings (${Math.round(MAX_LTV * 100)}% of their value).`;
  const rate = mortgageRate(s);
  const weeks = MORTGAGE_YEARS * 52;
  e.loans.push({ id: `loan${s.nextId++}`, principal: amount, balance: amount, annualRate: rate, weeklyPayment: annuityWeeklyPayment(amount, rate, weeks), weeksLeft: weeks, secured: true, ...(ownBankCut(s) ? { bankCut: ownBankCut(s) } : {}) });
  post(e, [["cash", amount], ["loans", -amount]]);
  return null;
}

/** Pay mortgages back early from the property company's cash, most expensive first. */
export function repayMortgage(s: GameState, amount: Cents): string | null {
  const e = propertyCo(s);
  if (!e) return "Found a property company first.";
  let left = Math.min(amount, securedDebt(e), Math.max(0, e.ledger.cash));
  if (left <= 0) return "Nothing to pay back, or no cash to do it.";
  for (const l of [...e.loans].filter((x) => x.secured).sort((a, b) => b.annualRate - a.annualRate)) {
    const pay = Math.min(left, l.balance);
    if (pay <= 0) continue;
    post(e, [["loans", pay], ["cash", -pay]]);
    l.balance -= pay; left -= pay;
    if (l.balance > 0) l.weeklyPayment = annuityWeeklyPayment(l.balance, l.annualRate, l.weeksLeft);
  }
  e.loans = e.loans.filter((l) => l.balance > 0);
  return null;
}

// ───────────────────────── The week ─────────────────────────

/** Intercompany rent received this week (to take out of the group figures). */
export function runProperties(s: GameState, rng: Rng, say: Say): { pnl: Pnl; intraRent: Cents } {
  const e = propertyCo(s);
  const pnl: Pnl = {};
  let intraRent = 0;
  if (!e) return { pnl, intraRent };
  for (const b of buildings(s)) {
    if (b.status === "land") {
      expense(e, "utilities", Math.round((b.landCost * 0.003) / 52), pnl);
      sale(s, e, b, pnl, rng, say);
      continue;
    }
    // Works: pay this week's share, with help from the group; when all money runs out, the builders stop.
    if (b.works && !waitsFor(s, b.id)) {
      const pay = Math.min(b.works.perWeek, b.works.toPay);
      if (groupCovers(s, e, pay)) {
        b.works.paused = false;
        post(e, [["fixed_assets", pay], ["cash", -pay]]);
        b.works.toPay -= pay;
        b.works.weeksLeft -= 1;
        if (b.works.weeksLeft <= 0) finishWorks(s, b, say);
      } else if (!b.works.paused) { b.works.paused = true; say(`⛔ Works at ${b.name} have stopped: your companies can't pay the builders.`, "bad"); }
    }
    if (b.status === "building") continue;
    if (b.status === "premises") {
      const r = tenantRent(s, b);
      if (r > 0) {
        post(e, [["cash", r], ["revenue", -r]], pnl);
        intraRent += r;
      } else { b.status = "let"; delete b.tenant; b.occupancy = 0; }
    }
    if (b.status === "let") {
      // Lettings: occupancy moves toward what the market will take at this rent.
      const bad = hard(s, "property"), target = targetOccupancy(s, b) * (b.works ? 0.7 : 1) * (b.kind === "residential" ? 1 - (1 - bad) / 3 : b.kind === "retail" ? 1 - (1 - bad) * 0.6 : bad);
      const step = (b.agent ? 0.06 : 0.035) * (b.occupancy < target ? 1 : 0.5);
      b.occupancy = clamp(b.occupancy + clamp(target - b.occupancy, -step, step) + rng.range(-0.004, 0.004), 0, 0.99);
      if (b.agent && b.history.length >= 8 && s.week % 4 === 0) {
        if (b.occupancy > 0.97 && target > 0.96) b.rentLevel = clamp(b.rentLevel + 0.05, 0.7, 1.4);
        else if (b.occupancy < target - 0.08 && b.occupancy < 0.85) b.rentLevel = clamp(b.rentLevel - 0.05, 0.7, 1.4);
      }
      const potential = potentialRentWeek(s, b);
      const rent = Math.round(potential * b.occupancy);
      if (rent > 0) post(e, [["cash", rent], ["revenue", -rent]], pnl);
      const costs = Math.round(yearlyCosts(b, potential * 52) / 52) + (b.agent ? Math.round(rent * 0.03) : 0);
      expense(e, "utilities", powerBill(s, "property", b.city, costs, HEAT), pnl);
      b.history.push({ week: s.week, occupancy: Math.round(b.occupancy * 1000) / 1000, rent, noi: rent - costs });
    } else {
      const r = tenantRent(s, b);
      const costs = Math.round(yearlyCosts(b, r * 52) / 52);
      expense(e, "utilities", costs, pnl);
      b.history.push({ week: s.week, occupancy: 1, rent: r, noi: r - costs });
    }
    if (b.history.length > PLACE_WEEKS) b.history.splice(0, b.history.length - PLACE_WEEKS);
    const dep = Math.min(Math.round(b.buildCost / DEPRECIATION_WEEKS), Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
    if (dep > 0) { post(e, [["depreciation", dep], ["accum_depreciation", -dep]], pnl); b.depreciated += dep; }
    sale(s, e, b, pnl, rng, say);
  }
  tickBuildingListings(s, rng);
  return { pnl, intraRent };
}

function finishWorks(s: GameState, b: Building, say: Say): void {
  const w = b.works!;
  b.works = null;
  if (w.kind === "build") {
    b.status = "let";
    b.completedWeek = s.week;
    b.occupancy = 0.05;
    const e = propertyCo(s), rest = e ? openSite(s, e, b.id, w) : "";
    if (e && b.kind !== "retail") cutRibbon(s, { what: "building", id: b.id, name: b.name, city: b.city, size: b.m2, line: `${b.m2.toLocaleString("en-US")} m² of ${KINDS[b.kind].label.toLowerCase()}`, cost: b.buildCost + b.landCost, best: Math.max(0, ...buildings(s).map((x) => (x.id === b.id || (x.status !== "let" && x.status !== "premises") ? 0 : x.m2))), companyId: e.id, look: { kind: b.kind, floors: b.floors, level: b.tier, extras: b.modules } });
    say(`🎉 ${b.name} is finished: ${b.m2.toLocaleString("en-US")} m² of ${KINDS[b.kind as BuildingKind].label.toLowerCase()} to let.${rest}`, "good");
    return;
  }
  if (w.what.startsWith("module:")) b.modules.push(w.what.slice(7) as ModuleId);
  else b.tier = Number(w.what.slice(5)) as BuildingTier;
  say(`🔨 The renovation of ${b.name} is done.`, "good");
}

function sale(s: GameState, e: Entity, b: Building, pnl: Pnl, rng: Rng, say: Say): void {
  if (!b.forSale || (b.forSale.weeksLeft -= 1) > 0) return;
  const value = buildingValue(s, b);
  const price = Math.round(value * clamp(rng.normal(1, 0.05), 0.88, 1.1));
  const fees = Math.round(price * SALE_FEES);
  const book = b.landCost + b.buildCost;
  // Take the building off the books: cost and the depreciation that belongs to it.
  const accum = Math.min(Math.max(0, -e.ledger.accum_depreciation), b.depreciated);
  const gain = price - fees - (book - accum);
  post(e, [["cash", price - fees], ["fixed_assets", -book], ["accum_depreciation", accum], ["other_income", -gain]], pnl);
  noteMoney(s, `${b.name} is sold`, price - fees, { gain, worn: accum, line: "Buildings you build or buy" });
  // Its own loan goes first, then its share of the mortgages: paid off from the sale.
  const own = e.loans.find((l) => l.site === b.id);
  if (own) repaySiteLoan(s, b.id, Math.min(own.balance, Math.max(0, e.ledger.cash)));
  const mortgages = e.loans.filter((x) => x.secured && !x.site), sec = mortgages.reduce((a, l) => a + l.balance, 0);
  if (sec > 0) {
    const totalV = buildings(s).filter((x) => x.status === "let" || x.status === "premises").reduce((a, x) => a + buildingValue(s, x), 0) || 1;
    let payoff = Math.min(sec, Math.round((sec * value) / totalV), e.ledger.cash);
    for (const l of mortgages) {
      const p = Math.min(payoff, l.balance);
      if (p <= 0) break;
      post(e, [["loans", p], ["cash", -p]]);
      l.balance -= p;
      payoff -= p;
      l.weeklyPayment = l.balance > 0 ? annuityWeeklyPayment(l.balance, l.annualRate, Math.max(1, l.weeksLeft)) : 0;
    }
    e.loans = e.loans.filter((l) => l.balance > 0);
  }
  b.status = "sold";
  delete b.forSale;
  delete b.tenant;
  say(`🤝 ${b.name} sold for ${fmt(price)} (${gain >= 0 ? "gain" : "loss"} ${fmt(Math.abs(gain))} after fees).`, gain >= 0 ? "good" : "neutral");
}

function tickBuildingListings(s: GameState, rng: Rng): void {
  const P = s.property!;
  P.listings = P.listings.filter((l) => l.pack || (l.weeksLeft -= 1) > 0 || !rng.chance(0.6));
  for (const l of P.listings) if (!l.pack && l.weeksLeft <= 0) { l.price = Math.round(l.price * 0.97); l.weeksLeft = rng.int(2, 5); }
  const cities = new Set([...Object.values(s.shops).filter((x) => x.status !== "closed").map((x) => x.city), ...buildings(s).map((b) => b.city)]);
  for (const city of cities) if (P.listings.filter((l) => l.city === city && !isOuter(l)).length < 2 && rng.chance(0.35)) P.listings.push(makeBuildingListing(s, city, rng));
}

/** Weekly cash the property company needs: loan payments, works and running costs. */
export function propertyWeeklyCosts(s: GameState): Cents {
  const e = propertyCo(s);
  if (!e) return 0;
  return (s.property!.care?.boss?.salaryWeek ?? 0) + e.loans.reduce((a, l) => a + l.weeklyPayment, 0) + buildings(s).reduce((a, b) => a + (b.works?.perWeek ?? 0) + Math.round(yearlyCosts(b, (b.history.at(-1)?.rent ?? 0) * 52) / 52), 0);
}

export const propertyReserve = (s: GameState): Cents => Math.max(250_000_00, propertyWeeklyCosts(s) * 8);

/** Quarter end: profit above the reserve goes to the coffee company as a dividend. */
export function propertyUpstream(s: GameState): Cents {
  const d = propertyCo(s);
  if (!d || d.bankrupt) return 0;
  const profit = Math.max(0, -d.ledger.retained_earnings);
  const x = Math.floor(Math.min(profit, d.ledger.cash - propertyReserve(s)) / 1000_00) * 1000_00;
  if (x <= 0) return 0;
  const co = s.entities[s.mainCompanyId]!;
  post(d, [["retained_earnings", x], ["cash", -x]]);
  post(co, [["cash", x], ["retained_earnings", -x]]); // intra-group dividend: already taxed in the subsidiary
  return x;
}

