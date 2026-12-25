import { CHAIN_KINDS, chainForecast, chains, storeCo, storesBlocked } from "./stores";
import { sportsBlocked } from "./clubs";
import { hotelListingForecast } from "./brokers";
import { cents, mulRate, type Cents } from "./money";
import { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { forecastShop } from "./forecast";
import { cityEntryCost, maxSeats, openCity } from "./game";
import { valuation } from "./ownership";
import { START_NEED, groupMoney } from "./groupCash";
import { CONCEPTS, RESTAURANT_MIN_M2, diningBlocked, diningCo, maxRestaurantSeats, restaurantEstimate, type Concept, type Cuisine } from "./restaurant";
import { KINDS as PROPERTY_KINDS, listingForecast, propertyBlocked, propertyCo } from "./property";
import { FACILITIES, HOTEL_TRANSFER_TAX, STARS, bestHotel, hotelCo, hotelsBlocked, type HotelDesign, type HotelStars } from "./hotel";
import { aiBlocked } from "./ai";
import { isHotelLand } from "./market";
import { expense } from "./ledger";
import { BUILDERS, bestRefit, changesOf, upgradeStands, type ShopUpgrade } from "./refit";
import type { Account, CityId, Entity, Fitout, GameState, GroupSector, GrowthOfficer, GrowthTier, Listing, NewsItem, Proposal, ProposalKind } from "./types";

export interface GrowthTierDef {
  label: string;
  /** Weekly salary as a multiple of 40 h of the local barista wage. */
  wageMult: number;
  /** The chance of no, one, two or three plans in a week. Every week is drawn anew, so there is no rhythm to count on. */
  odds: readonly [number, number, number, number];
  /** After this many weeks without a plan the next one is sure to come (if there is anything good). */
  patience: number;
  /** Everyday error of an estimate (share of the profit scale). */
  error: number;
  /** Chance a plan is badly misjudged (usually too rosy). Falls as the advisor gains experience. */
  miss: number;
  /** How far a plan may really miss the bar for payback before this advisor sees it is a bad one. */
  slack: number;
  scope: "hq" | "all";
  pitch: string;
}

export const GROWTH_TIERS: Record<GrowthTier, GrowthTierDef> = {
  junior: { label: "Junior scout", wageMult: 2.5, odds: [0.68, 0.21, 0.08, 0.03], patience: 5, error: 0.15, miss: 0.3, slack: 3, scope: "all", pitch: "Cheap. Many quiet weeks, sometimes a few ideas at once, and about one in three is badly off. Double-check the numbers." },
  senior: { label: "Senior expansion manager", wageMult: 5, odds: [0.54, 0.27, 0.13, 0.06], patience: 4, error: 0.08, miss: 0.12, slack: 1.6, scope: "all", pitch: "Looks at every company and city. One week nothing, another week two plans. Usually right; now and then a dud." },
  partner: { label: "Chief Growth Officer", wageMult: 9, odds: [0.42, 0.29, 0.18, 0.11], patience: 3, error: 0.03, miss: 0.04, slack: 1.2, scope: "all", pitch: "Finds the most across the whole group: a quiet week, then one plan, then maybe three. Near-exact forecasts and first pick of prime spots. Rarely wrong, but not never." },
};

const NAMES = ["Camille Laurent", "Diego Ferreira", "Hannah Weiss", "Kofi Mensah", "Lucía Ortega", "Mika Tanaka", "Noah Brennan", "Sana Iqbal", "Theo Vasquez", "Zara Ahmed"];
/** With this many plans on the table the advisor waits for you. */
export const MAX_OPEN_PROPOSALS = 4;
/** Plans an advisor brings in an average month. */
export const plansAMonth = (t: GrowthTier) => Math.round(GROWTH_TIERS[t].odds.reduce((a, p, n) => a + p * n, 0) * 4.3);

export const growthHqCity = (s: GameState): CityId => s.hqCity ?? s.startCity;

export function growthWeeklyCost(state: GameState, tier: GrowthTier): Cents {
  const city = CITIES[growthHqCity(state)];
  return mulRate(cents(city.baristaWageHourly * 40 * GROWTH_TIERS[tier].wageMult), 1 + city.employerPayrollTax);
}

/** Hire (or change) the Growth Officer: a signing fee of two weeks' salary, paid now. */
export function hireGrowthOfficer(state: GameState, company: Entity, tier: GrowthTier): string | null {
  if (state.growthOfficer?.tier === tier) return "You already have that advisor.";
  const fee = growthWeeklyCost(state, tier) * 2;
  if (company.ledger.cash < fee) return "Not enough cash for the signing fee (two weeks' salary).";
  expense(company, "wages", fee);
  const rng = Rng.fromSeed(state.seed, `growth:${state.week}:${tier}`);
  state.growthOfficer = { id: `go${state.nextId++}`, name: rng.pick(NAMES), tier, hiredWeek: state.week, nextProposalWeek: state.week + 1, quiet: GROWTH_TIERS[tier].patience };
  state.proposals = [];
  return null;
}

export function payGrowthOfficer(state: GameState, company: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  if (!state.growthOfficer) return;
  expense(company, "wages", growthWeeklyCost(state, state.growthOfficer.tier), weekPnl);
}

/** The officer's standard fit-out for a site, following the chain's bean standard. */
export function proposalFitout(state: GameState, l: Listing, tier: GrowthTier): Fitout {
  const big = tier === "partner" && l.sizeM2 >= 70;
  return { machine: big ? 3 : 2, decor: big ? 2 : 1, seats: Math.min(maxSeats(l.sizeM2), big ? 34 : 24), beanTier: state.template.beanTier };
}

/** Chance this advisor badly misjudges a plan: by level, down to half after two years in the job. */
export function growthMissChance(state: GameState): number {
  const go = state.growthOfficer;
  if (!go) return 0;
  const years = Math.max(0, state.week - go.hiredWeek) / 52;
  return GROWTH_TIERS[go.tier].miss * Math.max(0.5, 1 - 0.25 * years);
}

/**
 * The advisor's stable misjudgement of one opportunity (same advisor, same plan → same error):
 * mostly a small error, but now and then a big one — usually too optimistic.
 */
function estimateBias(state: GameState, officerId: string, key: string, error: number, miss: number): number {
  const r = Rng.fromSeed(state.seed, `bias:${officerId}:${key}`);
  const small = r.normal(0, error);
  if (!r.chance(miss)) return small;
  return (r.chance(0.8) ? 1 : -1) * r.range(0.6, 1.4) + small;
}

/** A plan that fitted stays on the table until it costs this many times what the group has. */
const LET_GO = 1.2;

/** The largest plan that suits the group now: what it has in cash. The worth of the group or a loan do not count: a plan should be one you can say yes to. */
export const growthReach = (state: GameState): Cents => Math.max(0, groupMoney(state));

/** Takes plans off the table that cost far more than the group has. They would only keep better ones away. */
export function dropTooBig(state: GameState, say: (t: string, tone: NewsItem["tone"]) => void = () => {}): void {
  const most = growthReach(state) * LET_GO, go = state.growthOfficer;
  state.proposals = state.proposals.filter((p) => {
    if (p.upfront <= most) return true;
    if (go) say(`${go.name} takes back a plan that is too big for now: ${p.title ?? p.note}.`, "neutral");
    return false;
  });
}

/**
 * Longest payback (weeks) the advisor will still pitch. Your money can go anywhere in the group, so this is nearly one bar for
 * all; a building or hotel may take longer, because you can sell it again. At the usual prices they take ten years and more,
 * so they only come by when one is really cheap.
 */
export const HURDLE_WEEKS: Record<ProposalKind, number> = { cafe: 78, city: 104, upgrade: 52, restaurant: 78, building: 260, hotel: 260, chain: 286, found: Infinity };
/** A plan has to bring something the group notices: this share of its worth a week, and never asked to be more than the most. */
const NOTICE = 1e-5, NOTICE_MOST = 2_500_00;
export const leastGain = (equity: Cents): Cents => Math.min(NOTICE_MOST, Math.max(0, Math.round(equity * NOTICE)));
/** What a plan leaves you after two years; land and stone keep most of their price. */
const worthOf = (kind: ProposalKind, weekly: Cents, upfront: Cents) => weekly * 104 - upfront * (kind === "building" || kind === "hotel" || kind === "chain" ? 0.1 : 1);
/** A kind of plan you saw lately counts for less, so the same thing does not come every time. */
const AGAIN = 0.5, REMEMBERS = 6;

/** Takes plans off the table that take far too long to earn their money back (older versions pitched buildings of twelve years). */
export function dropWeak(state: GameState): void {
  state.proposals = state.proposals.filter((p) => p.kind === "found" || (p.estWeeklyProfit > 0 && p.upfront / p.estWeeklyProfit <= HURDLE_WEEKS[p.kind ?? "cafe"] * LET_GO));
}

type Candidate = { score: number; p: Omit<Proposal, "id" | "week" | "confidence"> };

/** Cafés and restaurants of yours in a district, also the ones still being built. */
const oursThere = (state: GameState, kind: "cafe" | "restaurant", districtId: string): number =>
  Object.values(kind === "cafe" ? state.shops : state.restaurants ?? {}).filter((x) => x.districtId === districtId && x.status !== "closed").length;

/** Fine dining earns well almost everywhere, so the officer keeps it special: looked at in some weeks only, and one in a neighbourhood. */
const FINE_WEEKS = 0.4;
const fineThere = (state: GameState, districtId: string): boolean =>
  Object.values(state.restaurants ?? {}).some((x) => x.districtId === districtId && x.status !== "closed" && x.concept === "fine");

/** What a plan for a café or restaurant brings the whole group: its own profit, minus what your places nearby lose by it. */
function netOf(state: GameState, p: Pick<Proposal, "kind" | "listingId" | "fitout" | "restaurant">): { weekly: Cents; upfront: Cents; near: number } | null {
  const l = state.listings.find((x) => x.id === p.listingId);
  if (!l) return null;
  if (p.kind === "restaurant") {
    const e = p.restaurant && restaurantEstimate(state, l, p.restaurant);
    return e ? { weekly: e.weeklyProfit - e.takes, upfront: e.upfront, near: oursThere(state, "restaurant", l.districtId) } : null;
  }
  const f = forecastShop(state, l, p.fitout, 52);
  return { weekly: f.steadyProfit, upfront: f.upfront, near: oursThere(state, "cafe", l.districtId) };
}

/** Takes back a café or restaurant that would now stand too close to others of yours, for example because you opened one there yourself. */
function dropCrowded(state: GameState, say: (t: string, tone: NewsItem["tone"]) => void): void {
  state.proposals = state.proposals.filter((p) => {
    const kind = p.kind ?? "cafe";
    if (kind !== "cafe" && kind !== "restaurant") return true;
    const n = netOf(state, p);
    const second = p.restaurant?.concept === "fine" && fineThere(state, state.listings.find((l) => l.id === p.listingId)?.districtId ?? "");
    if (!n || n.near === 0 || !second && n.weekly > 0 && n.upfront / n.weekly <= HURDLE_WEEKS[kind] * LET_GO) return true;
    if (state.growthOfficer) say(`${state.growthOfficer.name} takes back a plan: you have enough ${kind === "cafe" ? "cafés" : "restaurants"} around ${p.title?.split(" · ")[1] ?? "there"} already.`, "neutral");
    return false;
  });
}

/** Opportunities the advisor can see this week, across the group, with their real numbers. */
function scout(state: GameState, go: GrowthOfficer): { kind: ProposalKind; key: string; trueWeekly: Cents; upfront: Cents; scale: Cents; /** Places of yours of the same kind in that district. */ near?: number; p: Omit<Proposal, "id" | "week" | "confidence" | "estWeeklyProfit" | "estPaybackWeeks" | "upfront"> }[] {
  const out: ReturnType<typeof scout> = [];
  const taken = new Set(state.proposals.flatMap((p) => [p.listingId, p.plotId, p.buildingListingId, p.hotelListingId, p.chainId, p.kind === "city" ? `city:${p.city}` : "", p.sector ? `found:${p.sector}` : "", ...(p.upgrades ?? []).map((u) => u.shopId)]).filter(Boolean) as string[]);
  const cafeScale = (city: CityId) => cents(300 * (CITIES[city].cappuccinoPrice / 4));
  const main = state.mainCompanyId;
  // One plan at a time for a district: two of a kind there would take each other's guests.
  const planned = new Set(state.proposals.map((p) => `${p.kind ?? "cafe"}:${state.listings.find((l) => l.id === p.listingId)?.districtId}`));
  // Cafés in your cities.
  for (const l of state.listings) {
    if (!state.cities.includes(l.city) || taken.has(l.id) || l.weeksLeft < 1 || planned.has(`cafe:${l.districtId}`)) continue;
    const fitout = proposalFitout(state, l, go.tier);
    const f = forecastShop(state, l, fitout, 52);
    const d = state.districts[l.districtId];
    out.push({ kind: "cafe", key: l.id, near: oursThere(state, "cafe", l.districtId), trueWeekly: f.steadyProfit, upfront: f.upfront, scale: Math.max(Math.abs(f.steadyProfit), cafeScale(l.city)),
      p: { kind: "cafe", listingId: l.id, city: l.city, fitout, payerId: main, title: `Café · ${l.address}`, estVisitsPerDay: f.steadyVisitsPerDay,
        note: `${l.address}, ${d?.name ?? ""} · ${l.sizeM2} m²${l.prime ? " · prime corner" : ""}` } });
  }
  // Better machines, a finer finish or more seats for cafés you already have.
  const up = upgradePlan(state, go, taken);
  if (up) out.push(up);
  // A new city: the best café unit there, plus the entry costs. Two unexplored cities a week.
  // Only once the home market is proven (three cafés), and one city plan on the table at a time.
  const ownCafes = Object.values(state.shops).filter((x) => x.ownerId === main).length;
  const cityOpen = state.proposals.some((p) => p.kind === "city");
  const fresh = ownCafes < 3 || cityOpen ? [] : (Object.keys(CITIES) as CityId[]).filter((c) => !state.cities.includes(c) && !taken.has(`city:${c}`));
  const look = Rng.fromSeed(state.seed, `scout-city:${go.id}:${state.week}`);
  for (let n = 0; n < 2 && fresh.length; n++) {
    const city = fresh.splice(look.int(0, fresh.length - 1), 1)[0]!;
    const peek = peekCity(state, city);
    let best: { l: Listing; f: ReturnType<typeof forecastShop>; fit: Fitout } | null = null;
    for (const l of peek.listings.filter((x) => x.city === city)) {
      const fit = proposalFitout(peek, l, go.tier);
      const f = forecastShop(peek, l, fit, 52);
      if (!best || f.steadyProfit / f.upfront > best.f.steadyProfit / best.f.upfront) best = { l, f, fit };
    }
    if (!best) continue;
    const entry = cityEntryCost(city);
    const d = peek.districts[best.l.districtId];
    out.push({ kind: "city", key: `city:${city}`, trueWeekly: best.f.steadyProfit, upfront: best.f.upfront + entry, scale: Math.max(Math.abs(best.f.steadyProfit), cafeScale(city)),
      p: { kind: "city", listingId: "", address: best.l.address, city, fitout: best.fit, payerId: main, title: `Expand to ${CITIES[city].name}`, estVisitsPerDay: best.f.steadyVisitsPerDay,
        note: `Enter ${CITIES[city].name} (${fmt(entry)} permits and scouting) with a first café at ${best.l.address}, ${d?.name ?? ""} · ${best.l.sizeM2} m²` } });
  }
  // Restaurants, if you run a restaurant group.
  const dining = diningCo(state);
  if (dining) {
    const special = Rng.fromSeed(state.seed, `fine:${go.id}:${state.week}`).chance(FINE_WEEKS);
    for (const l of state.listings) {
      if (!state.cities.includes(l.city) || taken.has(l.id) || l.sizeM2 < RESTAURANT_MIN_M2 || l.weeksLeft < 1 || planned.has(`restaurant:${l.districtId}`)) continue;
      for (const concept of ["bistro", "brasserie", "fine"] as Concept[]) {
        if (concept === "fine" && (!special || fineThere(state, l.districtId))) continue;
        const seats = Math.round(maxRestaurantSeats(l.sizeM2, concept) * 0.9);
        const setup = { concept, cuisine: "local" as Cuisine, kitchen: 2 as const, decor: 2 as const, seats };
        const e = restaurantEstimate(state, l, setup, HURDLE_WEEKS.restaurant * GROWTH_TIERS[go.tier].slack), net = e.weeklyProfit - e.takes;
        out.push({ kind: "restaurant", key: `${l.id}:${concept}`, near: oursThere(state, "restaurant", l.districtId), trueWeekly: net, upfront: e.upfront, scale: Math.max(Math.abs(net), cafeScale(l.city) * 3),
          p: { kind: "restaurant", listingId: l.id, city: l.city, fitout: proposalFitout(state, l, go.tier), payerId: dining.id, restaurant: setup, estVisitsPerDay: e.covers,
            title: `${CONCEPTS[concept].label} · ${l.address}`, note: `${CONCEPTS[concept].label}, ${seats} seats at ${l.address}, ${state.districts[l.districtId]?.name ?? ""} · ${l.sizeM2} m²` } });
      }
    }
  }
  // Buildings for sale, if you run a property company.
  const prop = propertyCo(state);
  if (prop) {
    for (const l of state.property!.listings) {
      if (taken.has(l.id) || l.pack) continue;
      const f = listingForecast(state, l);
      out.push({ kind: "building", key: l.id, trueWeekly: Math.round(f.noiYear / 52), upfront: f.upfront, scale: Math.max(Math.abs(Math.round(f.noiYear / 52)), Math.round(f.upfront * 0.0006)),
        p: { kind: "building", listingId: "", buildingListingId: l.id, city: l.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: prop.id,
          title: `Buy ${l.address}`, estVisitsPerDay: 0, note: `${PROPERTY_KINDS[l.kind].label}, ${l.m2.toLocaleString("en-US")} m² at ${l.address}, ${Math.round(l.occupancy * 100)}% let today` } });
    }
  }
  // Chains whose owners want to sell, if you run a store company.
  const storesCo = storeCo(state);
  if (storesCo) for (const c of chains(state)) {
    if (c.since !== undefined || c.eager === undefined || c.eager - state.week < 3 || !state.cities.includes(c.city) || taken.has(c.id)) continue;
    const f = chainForecast(state, c), upfront = f.total + f.fix;
    out.push({ kind: "chain", key: c.id, trueWeekly: f.later, upfront, scale: Math.max(Math.abs(f.later), Math.round(upfront * 0.0006)),
      p: { kind: "chain", listingId: "", chainId: c.id, city: c.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: storesCo.id,
        title: `Take over ${c.name}`, estVisitsPerDay: 0, note: `${CHAIN_KINDS[c.kind].label}: ${c.stores} stores, and the owner wants to sell; earns this once the stores are fresh and a good boss runs them` } });
  }
  // Hotels on land, if you run a hotel company.
  const hotelsCo = hotelCo(state);
  if (hotelsCo) {
    // Hotels that already run: what one earns once your people run it.
    for (const l of (state.brokers?.hotels ?? []).filter((x) => !x.pack && !taken.has(x.id))) {
      const f = hotelListingForecast(state, l), upfront = f.total + f.fix, weekly = f.later.profitWeek;
      out.push({ kind: "hotel", key: l.id, trueWeekly: weekly, upfront, scale: Math.max(Math.abs(weekly), Math.round(upfront * 0.0006)),
        p: { kind: "hotel", listingId: "", hotelListingId: l.id, city: l.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: hotelsCo.id,
          title: `Buy ${l.name}`, estVisitsPerDay: 0, note: `A running ${STARS[l.stars].label} hotel with ${l.rooms} rooms at ${l.address}, ${state.districts[l.districtId]?.name ?? ""}${f.lacks.length ? `; it still needs a ${f.lacks.map((x) => FACILITIES[x].label.toLowerCase()).join(" and a ")}` : ""}` } });
    }
    const plots = state.landPlots.filter((x) => isHotelLand(x) && state.cities.includes(x.city) && !taken.has(x.id)), pick = Rng.fromSeed(state.seed, `hotel-plots:${go.id}:${state.week}`);
    for (const plot of plots.length <= 6 ? plots : Array.from({ length: 6 }, () => plots.splice(pick.int(0, plots.length - 1), 1)[0]!)) {
      const tax = Math.round(plot.price * HOTEL_TRANSFER_TAX);
      const stars = (state.districts[plot.districtId]?.kind === "old_town" ? 4 : 3) as HotelStars;
      const { d: design, f } = bestHotel(state, { city: plot.city, districtId: plot.districtId, landM2: plot.sizeM2, landCost: plot.price + tax }, stars, growthReach(state) - plot.price - tax);
      const weekly = Math.round((f.gopYear - f.taxYear) / 52);
      out.push({ kind: "hotel", key: plot.id, trueWeekly: weekly, upfront: plot.price + tax + f.total, scale: Math.max(Math.abs(weekly), Math.round((plot.price + f.total) * 0.0006)),
        p: { kind: "hotel", listingId: "", plotId: plot.id, hotel: design, city: plot.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: hotelsCo.id,
          title: `${STARS[stars].label} hotel · ${plot.address}`, estVisitsPerDay: 0, note: `${f.rooms} rooms on ${plot.sizeM2.toLocaleString("en-US")} m² at ${plot.address}, ${state.districts[plot.districtId]?.name ?? ""}; ready in about ${f.weeks} weeks` } });
    }
  }
  return out;
}

/** How many cafés the advisor looks at for one plan, and how many go in it. */
const LOOK_AT = 8, IN_ONE_PLAN = 4;

/** The cafés in one of your cities that would gain most from an upgrade, together no dearer than the group can pay. */
function upgradePlan(state: GameState, go: GrowthOfficer, taken: Set<string>): ReturnType<typeof scout>[number] | null {
  const rng = Rng.fromSeed(state.seed, `upgrade:${go.id}:${state.week}`), reach = growthReach(state);
  const pool = Object.values(state.shops).filter((x) => x.ownerId === state.mainCompanyId && x.status === "open" && x.history.length >= 10 && !taken.has(x.id)
    && !state.modifiers.some((m) => m.shopId === x.id && m.label === BUILDERS));
  if (!pool.length) return null;
  const city = rng.pick(pool).city, here = pool.filter((x) => x.city === city), found: ShopUpgrade[] = [];
  for (let n = 0; n < LOOK_AT && here.length; n++) {
    const u = bestRefit(state, here.splice(rng.int(0, here.length - 1), 1)[0]!, HURDLE_WEEKS.upgrade, reach);
    if (u) found.push(u);
  }
  const list: ShopUpgrade[] = [];
  let cost = 0;
  for (const u of found.sort((a, b) => b.gain / b.cost - a.gain / a.cost)) if (list.length < IN_ONE_PLAN && cost + u.cost <= reach) { list.push(u); cost += u.cost; }
  if (!list.length) return null;
  const gain = list.reduce((a, u) => a + u.gain, 0), one = list.length === 1 ? state.shops[list[0]!.shopId]! : null;
  return { kind: "upgrade", key: `up:${list.map((u) => u.shopId).join()}:${state.week}`, trueWeekly: gain, upfront: cost, scale: gain,
    p: { kind: "upgrade", listingId: "", upgrades: list, city, fitout: { machine: 2, decor: 1, seats: 0, beanTier: state.template.beanTier }, payerId: state.mainCompanyId, estVisitsPerDay: 0,
      title: one ? `Upgrade ${one.address}` : `Upgrade ${list.length} cafés in ${CITIES[city].name}`,
      note: one ? `This café gets ${changesOf(one, list[0]!).join(" and ")}` : "Together they earn more than these works cost" } };
}

/** A scratch view of the state with a city opened, to scout it without entering. */
function peekCity(state: GameState, city: CityId): GameState {
  const peek = {
    ...state, districts: { ...state.districts }, listings: [...state.listings], landPlots: [...state.landPlots], applicants: [...state.applicants],
    managerCandidates: [...state.managerCandidates], cities: [...state.cities], rivalChains: structuredClone(state.rivalChains ?? {}),
  } as GameState;
  openCity(peek, city);
  return peek;
}

/** Group companies that unlocked but that you haven't started: the advisor points them out. */
function sectorIdeas(state: GameState): Omit<Proposal, "id" | "week" | "confidence">[] {
  const v = valuation(state).equity;
  const taken = new Set(state.proposals.map((p) => p.sector).filter(Boolean));
  const ideas: [GroupSector, boolean, string, string, Cents][] = [
    ["dining", !state.dining && !diningBlocked(state, v), "Start a restaurant group", "Your cafés have proven the brand; a restaurant group can use bigger units in the same streets.", START_NEED.dining],
    ["property", !state.property && !propertyBlocked(state, v), "Start a property company", "Own the buildings your cafés rent, and earn rent from offices and flats.", START_NEED.property],
    ["hotels", !state.hotelGroup && !hotelsBlocked(state, v), "Start a hotel group", "Build hotels on land in tourist and business districts.", START_NEED.hotels],
    ["stores", !state.storeGroup && !storesBlocked(state, v), "Take over chains of stores", "Whole chains of supermarkets, beauty or home stores, with a boss who runs them.", START_NEED.stores],
    ["sports", !state.sportGroup && !sportsBlocked(state, v), "Take over a sports club", "Full stands, a title now and then, and a name the whole city knows. A chair runs it day to day.", START_NEED.sports],
    ["ai", !state.ai && !aiBlocked(state, v), "Start an AI lab", "A model that serves the API market and makes your own companies leaner.", START_NEED.ai],
  ];
  return ideas.filter(([sec, ok]) => ok && !taken.has(sec)).map(([sector, , title, note, upfront]) => ({
    kind: "found" as const, sector, listingId: "", city: state.hqCity ?? state.startCity, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), "junior"),
    title, note, upfront, estWeeklyProfit: 0, estVisitsPerDay: 0, estPaybackWeeks: null,
  }));
}

/** Drops proposals whose site, building or plot is gone (or whose city you entered meanwhile). */
export function pruneProposals(state: GameState): void {
  // A café that closed or changed drops out of an upgrade plan; the rest of the plan stays.
  for (const p of state.proposals) {
    const left = p.upgrades?.filter((u) => upgradeStands(state, u));
    if (!left || left.length === p.upgrades!.length) continue;
    const share = left.reduce((a, u) => a + u.gain, 0) / Math.max(1, p.upgrades!.reduce((a, u) => a + u.gain, 0));
    p.upgrades = left; p.upfront = left.reduce((a, u) => a + u.cost, 0); p.estWeeklyProfit = Math.round(p.estWeeklyProfit * share);
    p.estPaybackWeeks = p.estWeeklyProfit > 0 ? Math.ceil(p.upfront / p.estWeeklyProfit) + 2 : null;
    p.title = `Upgrade ${left.length} ${left.length === 1 ? "café" : "cafés"} in ${CITIES[p.city].name}`;
  }
  state.proposals = state.proposals.filter((p) => {
    switch (p.kind ?? "cafe") {
      case "cafe": case "restaurant": return state.listings.some((l) => l.id === p.listingId);
      case "upgrade": return !!p.upgrades?.length;
      case "city": return !state.cities.includes(p.city);
      case "building": return !!state.property?.listings.some((l) => l.id === p.buildingListingId);
      case "hotel": return !!state.hotelGroup && (p.hotelListingId ? !!state.brokers?.hotels.some((l) => l.id === p.hotelListingId) : state.landPlots.some((l) => l.id === p.plotId));
      case "chain": { const c = state.chains?.[p.chainId ?? ""]; return !!state.storeGroup && !!c && c.since === undefined && c.eager !== undefined; }
      case "found": return p.sector === "dining" ? !state.dining : p.sector === "property" ? !state.property : p.sector === "hotels" ? !state.hotelGroup : p.sector === "stores" ? !state.storeGroup : p.sector === "sports" ? !state.sportGroup : !state.ai;
    }
  });
}

/** How many plans this week: nothing, one, two or three. */
function plansThisWeek(state: GameState, go: GrowthOfficer): number {
  const { odds, patience } = GROWTH_TIERS[go.tier];
  let r = Rng.fromSeed(state.seed, `plans:${go.id}:${state.week}`).next(), n = 0;
  while (n < odds.length - 1 && r >= odds[n]!) r -= odds[n++]!;
  return n || ((go.quiet ?? 0) >= patience ? 1 : 0);
}

/**
 * Scouts the whole group (cafés, new cities, restaurants, buildings and hotels), estimates each
 * with the real forecast plus the advisor's own error, and proposes the best-looking ones: some
 * weeks none, some weeks up to three, never more together than the group can pay.
 * Now and then it points out a group company you could start.
 */
export function tickGrowth(state: GameState, say: (t: string, tone: NewsItem["tone"]) => void): void {
  pruneProposals(state);
  const reach = growthReach(state), go = state.growthOfficer;
  dropTooBig(state, say);
  dropCrowded(state, say);
  dropWeak(state);
  if (!go || state.week < go.nextProposalWeek) return;
  let want = Math.min(plansThisWeek(state, go), MAX_OPEN_PROPOSALS - state.proposals.length);
  if (want <= 0) { go.quiet = (go.quiet ?? 0) + 1; return; }
  const def = GROWTH_TIERS[go.tier];
  delete go.tooBig;
  const idea = sectorIdeas(state).find((x) => x.upfront <= reach);
  if (idea && !state.proposals.some((p) => p.kind === "found") && Rng.fromSeed(state.seed, `idea:${go.id}:${state.week}`).chance(0.35)) {
    state.proposals.push({ ...idea, id: `prop${state.nextId++}`, week: state.week, confidence: "medium" });
    say(`🚀 ${go.name}: ${(idea.title ?? "").toLowerCase()}? ${idea.note}`, "neutral");
    go.quiet = 0;
    if (--want <= 0) return;
  }
  const miss = growthMissChance(state);
  const least = leastGain(valuation(state).equity);
  let good: Candidate[] = [], tooBig = false;
  for (const c of scout(state, go)) {
    if (c.upfront > reach) { tooBig = true; continue; }
    // An advisor can misjudge a street, but never forgets the places you already have there.
    const real = c.trueWeekly > 0 ? c.upfront / c.trueWeekly : Infinity, bar = HURDLE_WEEKS[c.kind];
    if (real > bar * (c.near ? 1 : def.slack)) continue;
    const bias = estimateBias(state, go.id, c.key, def.error, miss);
    const est = Math.round(c.trueWeekly + bias * c.scale);
    if (est <= 0 || c.upfront <= 0 || (est < least && c.kind !== "city")) continue;
    const payback = c.upfront / est;
    if (payback > bar) continue;
    // Ranked by what it really brings, so that a plan does not win by the advisor's own mistake.
    const score = worthOf(c.kind, c.trueWeekly, c.upfront);
    good.push({ score, p: { ...c.p, upfront: c.upfront, estWeeklyProfit: est, estVisitsPerDay: Math.round(c.p.estVisitsPerDay * Math.max(0.3, 1 + bias * 0.5)), estPaybackWeeks: Math.ceil(payback) + 2 } });
  }
  const kindOf = (p: Pick<Proposal, "kind">) => p.kind ?? "cafe";
  const streetOf = (p: Candidate["p"]) => state.listings.find((l) => l.id === p.listingId)?.districtId ?? null;
  let left = reach;
  for (; want > 0; want--) {
    // The plan that brings the most goes first; a kind you saw lately (on the table or recently pitched) counts for less.
    const recent = go.recent ?? [];
    const seen = (k: ProposalKind) => state.proposals.filter((p) => kindOf(p) === k).length + recent.filter((x) => x === k).length;
    const rank = (c: Candidate) => (c.score > 0 ? c.score * AGAIN ** seen(kindOf(c.p)) : c.score);
    let best: Candidate | null = null;
    for (const c of good) if (c.p.upfront <= left && (!best || rank(c) > rank(best))) best = c;
    if (!best) break;
    const p: Proposal = { ...best.p, id: `prop${state.nextId++}`, week: state.week, confidence: go.tier === "partner" ? "high" : go.tier === "senior" ? "medium" : "low" };
    state.proposals.push(p);
    go.recent = [...recent, kindOf(p)].slice(-REMEMBERS);
    go.quiet = 0;
    say(`🚀 ${go.name} proposes: ${p.title}. Est. ${fmt(p.estWeeklyProfit)}/week ${p.kind === "upgrade" ? "more" : "once established"}.`, "neutral");
    // The next plan of this week pays from what is left, and is somewhere else: two new cafés in one
    // neighbourhood would take each other's guests.
    left -= p.upfront;
    const street = streetOf(best.p);
    good = good.filter((c) => c !== best && !(p.listingId && c.p.listingId === p.listingId) && !(street && streetOf(c.p) === street) && !(kindOf(p) === "city" && kindOf(c.p) === "city"));
  }
  if (!state.proposals.some((p) => p.week === state.week)) {
    // Nothing good, or nothing the group can pay for: no plan instead of a dream.
    if (tooBig) go.tooBig = true;
    go.quiet = (go.quiet ?? 0) + 1;
  }
}

const fmt = (c: Cents) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
