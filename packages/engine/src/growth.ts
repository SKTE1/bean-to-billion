import { groupSales } from "./scale";
import { grown } from "./sisters";
import { known } from "./people";
import { WORLD, personName } from "./data/names";
import { contestedBy } from "./contest";
import { CHAIN_KINDS, chainForecast, chains, storeCo, storesBlocked } from "./stores";
import { sportsBlocked } from "./clubs";
import { airBlocked } from "./air";
import { energyBlocked } from "./energy";
import { industryBlocked } from "./industry";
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
import { closeness, emptyQuarters, fullAt, placesIn } from "./lots";
import { fillSpare, isHotelLand } from "./market";
import { expense } from "./ledger";
import { BUILDERS, bestRefit, changesOf, upgradeStands, type ShopUpgrade } from "./refit";
import type { Account, CityId, Entity, Fitout, GameState, GroupSector, GrowthOfficer, GrowthPace, GrowthTier, Listing, NewsItem, Proposal, ProposalKind } from "./types";

export interface GrowthTierDef {
  label: string;
  /** Weekly salary for one plan a month, as a multiple of 40 h of the local barista wage. */
  wageMult: number;
  /** How many plans they bring when you never chose. */
  pace: GrowthPace;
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
  junior: { label: "Junior scout", wageMult: 1, pace: 2, error: 0.15, miss: 0.3, slack: 3, scope: "all", pitch: "A cheap first help. About one plan in three is badly off, so double-check the numbers." },
  senior: { label: "Senior expansion manager", wageMult: 3, pace: 3, error: 0.08, miss: 0.12, slack: 1.6, scope: "all", pitch: "Usually right; now and then a dud." },
  partner: { label: "Chief Growth Officer", wageMult: 5, pace: 4, error: 0.03, miss: 0.04, slack: 1.2, scope: "all", pitch: "Near-exact forecasts and first pick of prime spots. Rarely wrong, but not never." },
};

/** With this many plans on the table the advisor waits for you. */
export const MAX_OPEN_PROPOSALS = 4;
/** How many plans a month you ask for, apart from how good the advisor is. More work is more pay, but every next plan costs a bit less. */
export const GROWTH_PACES: Record<GrowthPace, {
  /** Pay against one plan a month. */
  pay: number;
  /** The chance of no, one, two or three plans in a week. Every week is drawn anew, so there is no rhythm to count on. */
  odds: readonly [number, number, number, number];
  /** After this many weeks without a plan the next one is sure to come (if there is anything good). */
  patience: number;
}> = {
  1: { pay: 1, odds: [0.82, 0.14, 0.03, 0.01], patience: 8 },
  2: { pay: 1.8, odds: [0.68, 0.21, 0.08, 0.03], patience: 5 },
  3: { pay: 2.6, odds: [0.54, 0.27, 0.13, 0.06], patience: 4 },
  4: { pay: 3.2, odds: [0.42, 0.29, 0.18, 0.11], patience: 3 },
};
export const paceOf = (go: Pick<GrowthOfficer, "tier" | "pace">): GrowthPace => go.pace ?? GROWTH_TIERS[go.tier].pace;

export const growthHqCity = (s: GameState): CityId => s.hqCity ?? s.startCity;

/** Weeks of pay it takes to find one. */
export const GROWTH_FIND = 8;
/** Someone who looks around for a bigger group asks for more. */
export function growthWeeklyCost(state: GameState, tier: GrowthTier, pace: GrowthPace = GROWTH_TIERS[tier].pace): Cents {
  const city = CITIES[growthHqCity(state)];
  return mulRate(cents(city.baristaWageHourly * 40 * GROWTH_TIERS[tier].wageMult * GROWTH_PACES[pace].pay * grown(groupSales(state), 2e6)), 1 + city.employerPayrollTax);
}

/** What it costs now: the search for somebody new, or the same weeks of the extra pay when your own advisor does more. Less work is free. */
export function growthFee(state: GameState, tier: GrowthTier, pace: GrowthPace = GROWTH_TIERS[tier].pace): Cents {
  const go = state.growthOfficer, now = go?.tier === tier ? growthWeeklyCost(state, tier, paceOf(go)) : 0;
  return Math.max(0, growthWeeklyCost(state, tier, pace) - now) * GROWTH_FIND;
}

/** Hire a growth advisor, or change how many plans your own one brings. */
export function hireGrowthOfficer(state: GameState, company: Entity, tier: GrowthTier, pace: GrowthPace = GROWTH_TIERS[tier].pace): string | null {
  const go = state.growthOfficer;
  if (!GROWTH_PACES[pace]) return "Choose one to four plans a month.";
  if (go?.tier === tier && paceOf(go) === pace) return "You already have that advisor.";
  const fee = growthFee(state, tier, pace);
  if (company.ledger.cash < fee) return "Not enough cash for the search (eight weeks' salary).";
  if (fee) expense(company, "wages", fee);
  if (go?.tier === tier) { go.pace = pace; return null; }
  const rng = Rng.fromSeed(state.seed, `growth:${state.week}:${tier}`);
  state.growthOfficer = { id: `go${state.nextId++}`, name: personName(rng, growthHqCity(state), known(state), WORLD), tier, pace, hiredWeek: state.week, nextProposalWeek: state.week + 1, quiet: GROWTH_PACES[pace].patience };
  state.proposals = [];
  return null;
}

export function payGrowthOfficer(state: GameState, company: Entity, weekPnl: Partial<Record<Account, Cents>>): void {
  if (!state.growthOfficer) return;
  expense(company, "wages", growthWeeklyCost(state, state.growthOfficer.tier, paceOf(state.growthOfficer)), weekPnl);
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
 * all; a building, a hotel or a chain may take longer, because you can sell it again. At the usual prices they take five to
 * seven years, so one only comes by when it is a real bargain.
 */
export const HURDLE_WEEKS: Record<ProposalKind, number> = { cafe: 78, city: 104, upgrade: 52, restaurant: 78, building: 234, hotel: 234, quarter: 234, chain: 234, found: Infinity };
/** A plan has to bring something the group notices: this share of its worth a week, and never asked to be more than the most. */
const NOTICE = 1e-5, NOTICE_MOST = 100_000_00;
/** Money that is back within a year may be a smaller plan. */
const QUICK_WEEKS = 52, QUICK_MOST = 20_000_00;
export const leastGain = (equity: Cents, paybackWeeks = Infinity): Cents => Math.round(Math.min(paybackWeeks <= QUICK_WEEKS ? QUICK_MOST : NOTICE_MOST, Math.max(0, equity * NOTICE)));
/** From this worth on, one café or restaurant (and later one hotel) is too small to talk about: they come several at a time. */
const TOGETHER_FROM = 1_000_000_000_00, HOTELS_FROM = 5_000_000_000_00;
const TOGETHER: Partial<Record<ProposalKind, [least: number, most: number, name: string]>> = { cafe: [3, 8, "cafés"], restaurant: [3, 8, "restaurants"], hotel: [2, 5, "hotels"] };
/** A hotel in such a plan brings at least this part of what a plan has to bring. */
const HOTEL_SHARE = 0.4;
/** Weeks between two of those plans: long enough for new places to come up. */
const TOGETHER_REST = 8;
/**
 * A quarter with a lot of room, in one plan: cafés and restaurants that stand well apart, and what is for sale there. One small
 * café far from the centre never reaches what a plan has to bring a large group, so those quarters stayed empty. It may bring
 * less than another plan, and its cafés may take two years: people have to find them first.
 */
const QUARTER = { least: 3, cafes: 3, restaurants: 4, hotels: 2, share: 0.1, eat: 104, building: 312, rest: 2, asked: 1.6, near: 0.6, takes: 0.25, look: 2 };
/** Units a large group looks at in one week. */
const LOOK_MOST = 60;
/** What a plan of this kind has to bring a week. */
const needOf = (kind: ProposalKind, equity: Cents, paybackWeeks: number): Cents => leastGain(equity, paybackWeeks) * (kind === "quarter" ? QUARTER.share : kind === "city" ? 0 : 1);
/** Weeks a plan you turned down stays away. */
export const NO_MEANS_NO = 52;
const targetsOf = (p: Partial<Proposal>): string[] => [p.listingId, p.districtId && `quarter:${p.districtId}`, p.plotId, p.buildingListingId, p.hotelListingId, p.chainId, p.kind === "city" ? `city:${p.city}` : "", p.sector ? `found:${p.sector}` : "", ...(p.upgrades ?? []).map((u) => u.shopId), ...(p.places ?? []).map((x) => x.listingId)].filter((x): x is string => !!x);

/** "Not now": the officer remembers it, and looks at another part of the group first. */
export function refusePlan(state: GameState, proposalId: string): void {
  const p = state.proposals.find((x) => x.id === proposalId), go = state.growthOfficer;
  state.proposals = state.proposals.filter((x) => x !== p);
  if (!p || !go) return;
  const no = Object.fromEntries(Object.entries(go.refused ?? {}).filter(([, w]) => state.week - w < NO_MEANS_NO));
  for (const id of targetsOf(p)) no[id] = state.week;
  go.refused = no;
  go.recent = [...(go.recent ?? []), p.kind ?? "cafe"].slice(-REMEMBERS);
}
const refused = (state: GameState): string[] => Object.entries(state.growthOfficer?.refused ?? {}).filter(([, w]) => state.week - w < NO_MEANS_NO).map(([id]) => id);
/** What a plan leaves you after two years; land and stone keep most of their price. */
const worthOf = (kind: ProposalKind, weekly: Cents, upfront: Cents) => weekly * 104 - upfront * (kind === "building" || kind === "hotel" || kind === "quarter" || kind === "chain" ? 0.1 : 1);
/** A kind of plan you saw lately counts for less, so the same thing does not come every time. */
const AGAIN = 0.5, REMEMBERS = 6;

/** Takes plans off the table that take far too long to earn their money back, or that the group has long outgrown. */
export function dropWeak(state: GameState): void {
  if (!state.proposals.length) return;
  const equity = valuation(state).equity;
  state.proposals = state.proposals.filter((p) => {
    const back = p.upfront / p.estWeeklyProfit;
    return p.kind === "found" || (p.estWeeklyProfit > 0 && back <= HURDLE_WEEKS[p.kind ?? "cafe"] * LET_GO && p.estWeeklyProfit >= needOf(p.kind ?? "cafe", equity, back) / 2);
  });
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
    if (p.places || (kind !== "cafe" && kind !== "restaurant")) return true;
    const n = netOf(state, p);
    const second = p.restaurant?.concept === "fine" && fineThere(state, state.listings.find((l) => l.id === p.listingId)?.districtId ?? "");
    if (!n || n.near === 0 || !second && n.weekly > 0 && n.upfront / n.weekly <= HURDLE_WEEKS[kind] * LET_GO) return true;
    if (state.growthOfficer) say(`${state.growthOfficer.name} takes back a plan: you have enough ${kind === "cafe" ? "cafés" : "restaurants"} around ${p.title?.split(" · ")[1] ?? "there"} already.`, "neutral");
    return false;
  });
}

/** Opportunities the advisor can see this week, across the group, with their real numbers. */
function scout(state: GameState, go: GrowthOfficer, equity: Cents, /** Only what is in this quarter: you asked for it. */ only?: string): { kind: ProposalKind; key: string; trueWeekly: Cents; upfront: Cents; scale: Cents; /** Places of yours of the same kind in that district. */ near?: number; p: Omit<Proposal, "id" | "week" | "confidence" | "estWeeklyProfit" | "estPaybackWeeks" | "upfront"> }[] {
  const out: ReturnType<typeof scout> = [], big = equity >= TOGETHER_FROM || !!only;
  const taken = new Set([...state.proposals.flatMap(targetsOf), ...(only ? [] : refused(state))]);
  const cafeScale = (city: CityId) => cents(300 * (CITIES[city].cappuccinoPrice / 4));
  const main = state.mainCompanyId;
  const last = go.last ?? {}, rests = (k: ProposalKind) => state.week - (last[k] ?? -Infinity) < (k === "quarter" ? QUARTER.rest : TOGETHER_REST);
  // A large group only looks where a plan can come from this week: a year of a café is a lot of work to think through.
  const pick = Rng.fromSeed(state.seed, `units:${go.id}:${state.week}`), room = only ? [only] : big && !rests("quarter") ? emptyQuarters(state).filter((q) => !taken.has(`quarter:${q.id}`)).map((q) => ({ id: q.id, at: q.share + pick.next() * 0.25 })).sort((a, b) => a.at - b.at).slice(0, QUARTER.look).map((q) => q.id) : [];
  const some = new Set(!big || only ? [] : state.listings.length <= LOOK_MOST ? state.listings.map((l) => l.id) : (() => { const all = state.listings.map((l) => l.id); return Array.from({ length: LOOK_MOST }, () => all.splice(pick.int(0, all.length - 1), 1)[0]!); })());
  const looks = (l: Listing, kind: "cafe" | "restaurant") => !big || room.includes(l.districtId) || (!only && !rests(kind) && some.has(l.id));
  // One plan at a time for a district: two of a kind there would take each other's guests.
  const planned = new Set(state.proposals.flatMap((p) => (p.kind === "quarter" ? [`cafe:${p.districtId}`, `restaurant:${p.districtId}`] : [p.listingId, ...(p.places ?? []).map((x) => x.listingId)].map((id) => `${p.kind ?? "cafe"}:${state.listings.find((l) => l.id === id)?.districtId}`))));
  // Cafés in your cities.
  for (const l of state.listings) {
    if (!state.cities.includes(l.city) || taken.has(l.id) || l.weeksLeft < 1 || planned.has(`cafe:${l.districtId}`) || !looks(l, "cafe")) continue;
    const fitout = proposalFitout(state, l, go.tier);
    const f = forecastShop(state, l, fitout, 52);
    const d = state.districts[l.districtId];
    out.push({ kind: "cafe", key: l.id, near: oursThere(state, "cafe", l.districtId), trueWeekly: f.steadyProfit, upfront: f.upfront, scale: Math.max(Math.abs(f.steadyProfit), cafeScale(l.city)),
      p: { kind: "cafe", listingId: l.id, city: l.city, fitout, payerId: main, title: `Café · ${l.address}`, estVisitsPerDay: f.steadyVisitsPerDay,
        note: `${l.address}, ${d?.name ?? ""} · ${l.sizeM2} m²${l.prime ? " · prime corner" : ""}` } });
  }
  // Better machines, a finer finish or more seats for cafés you already have.
  const up = only ? null : upgradePlan(state, go, taken, big);
  if (up) out.push(up);
  // A new city: the best café unit there, plus the entry costs. Two unexplored cities a week.
  // Only once the home market is proven (three cafés), and one city plan on the table at a time.
  const ownCafes = Object.values(state.shops).filter((x) => x.ownerId === main).length;
  const cityOpen = state.proposals.some((p) => p.kind === "city");
  const fresh = only || ownCafes < 3 || cityOpen ? [] : (Object.keys(CITIES) as CityId[]).filter((c) => !state.cities.includes(c) && !taken.has(`city:${c}`));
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
      if (!state.cities.includes(l.city) || taken.has(l.id) || l.sizeM2 < RESTAURANT_MIN_M2 || l.weeksLeft < 1 || planned.has(`restaurant:${l.districtId}`) || !looks(l, "restaurant")) continue;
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
      if (taken.has(l.id) || l.pack || (only && l.districtId !== only)) continue;
      const f = listingForecast(state, l);
      out.push({ kind: "building", key: l.id, trueWeekly: Math.round(f.noiYear / 52), upfront: f.upfront, scale: Math.max(Math.abs(Math.round(f.noiYear / 52)), Math.round(f.upfront * 0.0006)),
        p: { kind: "building", listingId: "", buildingListingId: l.id, city: l.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: prop.id,
          title: `Buy ${l.address}`, estVisitsPerDay: 0, note: `${PROPERTY_KINDS[l.kind].label}, ${l.m2.toLocaleString("en-US")} m² at ${l.address}, ${Math.round(l.occupancy * 100)}% let today` } });
    }
  }
  // Chains whose owners want to sell, if you run a store company.
  const storesCo = storeCo(state);
  if (storesCo && !only) for (const c of chains(state)) {
    if (c.since !== undefined || c.eager === undefined || c.eager - state.week < 3 || !state.cities.includes(c.city) || taken.has(c.id) || contestedBy(state, c.id)) continue;
    const f = chainForecast(state, c), upfront = f.total + f.fix;
    out.push({ kind: "chain", key: c.id, trueWeekly: f.later, upfront, scale: Math.max(Math.abs(f.later), Math.round(upfront * 0.0006)),
      p: { kind: "chain", listingId: "", chainId: c.id, city: c.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: storesCo.id,
        title: `Take over ${c.name}`, estVisitsPerDay: 0, note: `${CHAIN_KINDS[c.kind].label}: ${c.stores} stores, and the owner wants to sell; earns this once the stores are fresh and a good Retail Director runs them` } });
  }
  // Hotels on land, if you run a hotel company.
  const hotelsCo = hotelCo(state);
  if (hotelsCo) {
    // Hotels that already run: what one earns once your people run it.
    for (const l of (state.brokers?.hotels ?? []).filter((x) => !x.pack && !taken.has(x.id) && (!only || x.districtId === only) && !contestedBy(state, x.id))) {
      const f = hotelListingForecast(state, l), upfront = f.total + f.fix, weekly = f.later.profitWeek;
      out.push({ kind: "hotel", key: l.id, trueWeekly: weekly, upfront, scale: Math.max(Math.abs(weekly), Math.round(upfront * 0.0006)),
        p: { kind: "hotel", listingId: "", hotelListingId: l.id, city: l.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: hotelsCo.id,
          title: `Buy ${l.name}`, estVisitsPerDay: 0, note: `A running ${STARS[l.stars].label} hotel with ${l.rooms} rooms at ${l.address}, ${state.districts[l.districtId]?.name ?? ""}${f.lacks.length ? `; it still needs a ${f.lacks.map((x) => FACILITIES[x].label.toLowerCase()).join(" and a ")}` : ""}` } });
    }
    const plots = only ? [] : state.landPlots.filter((x) => isHotelLand(x) && state.cities.includes(x.city) && !taken.has(x.id)), pick = Rng.fromSeed(state.seed, `hotel-plots:${go.id}:${state.week}`);
    for (const plot of plots.length <= 6 ? plots : Array.from({ length: 6 }, () => plots.splice(pick.int(0, plots.length - 1), 1)[0]!)) {
      const tax = Math.round(plot.price * HOTEL_TRANSFER_TAX);
      const { d: design, f } = ([3, 4, 5] as HotelStars[]).map((x) => bestHotel(state, { city: plot.city, districtId: plot.districtId, landM2: plot.sizeM2, landCost: plot.price + tax }, x, growthReach(state) - plot.price - tax)).reduce((a, x) => (x.f.paybackYears < a.f.paybackYears ? x : a));
      const weekly = Math.round((f.gopYear - f.taxYear) / 52);
      out.push({ kind: "hotel", key: plot.id, trueWeekly: weekly, upfront: plot.price + tax + f.total, scale: Math.max(Math.abs(weekly), Math.round((plot.price + f.total) * 0.0006)),
        p: { kind: "hotel", listingId: "", plotId: plot.id, hotel: design, city: plot.city, fitout: proposalFitout(state, state.listings[0] ?? ({ sizeM2: 60 } as Listing), go.tier), payerId: hotelsCo.id,
          title: `${STARS[design.stars].label} hotel · ${plot.address}`, estVisitsPerDay: 0, note: `${f.rooms} rooms on ${plot.sizeM2.toLocaleString("en-US")} m² at ${plot.address}, ${state.districts[plot.districtId]?.name ?? ""}; ready in about ${f.weeks} weeks` } });
    }
  }
  if (only) return quarters(state, out, equity, room, true);
  return big ? [...together(state, out, equity), ...quarters(state, out, equity, room)].filter((c) => !(c.p.places || c.p.upgrades) || !rests(c.kind)) : out;
}

/** For a large group: the best cafés, restaurants or hotels of the week in one plan. New places each get a neighbourhood of their own. */
function together(state: GameState, all: ReturnType<typeof scout>, equity: Cents): ReturnType<typeof scout> {
  type Found = (typeof all)[number];
  const out = all.filter((c) => c.kind !== "cafe" && c.kind !== "restaurant"), reach = growthReach(state), idOf = (c: Found) => (c.kind === "hotel" ? c.p.hotelListingId! : c.p.listingId);
  const street = (c: Found) => (c.kind === "hotel" ? idOf(c) : state.listings.find((l) => l.id === c.p.listingId)!.districtId), addressOf = (c: Found) => (c.kind === "hotel" ? (c.p.title ?? "").replace(/^Buy /, "") : state.listings.find((l) => l.id === c.p.listingId)!.address);
  for (const [kind, [fewest, most, name]] of Object.entries(TOGETHER) as [ProposalKind, NonNullable<(typeof TOGETHER)[ProposalKind]>][]) {
    if (kind === "hotel" && equity < HOTELS_FROM) continue;
    const streets = new Set<string>(), pick: Found[] = [], floor = kind === "hotel" ? leastGain(equity) * HOTEL_SHARE : 0;
    let cost = 0;
    for (const c of all.filter((x) => x.kind === kind && idOf(x) && x.trueWeekly > floor && x.upfront / x.trueWeekly <= HURDLE_WEEKS[kind]).sort((a, b) => worthOf(kind, b.trueWeekly, b.upfront) - worthOf(kind, a.trueWeekly, a.upfront))) {
      if (pick.length >= most || streets.has(street(c)) || cost + c.upfront > reach) continue;
      pick.push(c); streets.add(street(c)); cost += c.upfront;
    }
    if (pick.length < fewest) continue;
    const first = pick[0]!.p, weekly = pick.reduce((a, c) => a + c.trueWeekly, 0), cities = new Set(pick.map((c) => c.p.city)).size, hotel = kind === "hotel";
    if (hotel) for (const c of pick) out.splice(out.indexOf(c), 1);
    out.push({ kind, key: `${kind}s:${pick.map(idOf).join()}`, trueWeekly: weekly, upfront: cost, scale: weekly,
      p: { kind, listingId: "", city: first.city, fitout: first.fitout, payerId: first.payerId, title: `${hotel ? "Buy" : "Open"} ${pick.length} ${name}`, estVisitsPerDay: pick.reduce((a, c) => a + c.p.estVisitsPerDay, 0),
        note: `${hotel ? "The best hotels for sale" : "The best places to rent"} this week, ${cities > 1 ? `in ${cities} cities` : `all in ${CITIES[first.city].name}`}`,
        places: pick.map((c) => ({ listingId: idOf(c), address: addressOf(c), city: c.p.city, upfront: c.upfront, weekly: c.trueWeekly, ...(hotel ? { hotel: true as const } : kind === "cafe" ? { fitout: c.p.fitout } : { restaurant: c.p.restaurant }) })) } });
  }
  return out;
}

/** The quarters with the most room, each as one plan: the best of every kind that earns itself back. */
function quarters(state: GameState, all: ReturnType<typeof scout>, equity: Cents, room: string[], /** You asked for it yourself: it may take longer to earn itself back, and be small. */ asked = false): ReturnType<typeof scout> {
  type Found = (typeof all)[number];
  const out: Found[] = [], reach = growthReach(state), floor = asked ? 1 : leastGain(equity) * QUARTER.share, late = asked ? QUARTER.asked : 1;
  const placeOf = (c: Found) => c.p.listingId || c.p.hotelListingId || c.p.buildingListingId || "";
  const spot = new Map<string, { districtId: string; city: CityId; lot?: string; address: string }>([...state.listings, ...(state.brokers?.hotels ?? []), ...(state.property?.listings ?? [])].map((x) => [x.id, x]));
  for (const id of room) {
    const d = state.districts[id]!, city = d.city, free = fullAt(d) - placesIn(state, id);
    const here = all.filter((c) => c.trueWeekly > 0 && !c.p.places && !c.p.plotId && spot.get(placeOf(c))?.districtId === id && c.upfront / c.trueWeekly <= (c.kind === "building" ? QUARTER.building : c.kind === "cafe" || c.kind === "restaurant" ? QUARTER.eat : HURDLE_WEEKS[c.kind]) * late);
    const best = (kind: ProposalKind, n: number, not: Found[] = []) => here.filter((c) => c.kind === kind && !not.some((x) => placeOf(x) === placeOf(c))).sort((a, b) => worthOf(kind, b.trueWeekly, b.upfront) - worthOf(kind, a.trueWeekly, a.upfront)).slice(0, n);
    // Two of a kind stand well apart, and one unit is for one of them.
    const apart = (kind: ProposalKind, n: number, not: Found[] = []) => best(kind, Infinity, not).reduce<Found[]>((a, c) => (a.length < n && !a.some((x) => placeOf(x) === placeOf(c) || closeness(spot.get(placeOf(x))!, spot.get(placeOf(c))!) > QUARTER.near) ? [...a, c] : a), []);
    const dining = apart("restaurant", QUARTER.restaurants), pick = [...best("hotel", QUARTER.hotels), ...dining, ...apart("cafe", QUARTER.cafes, dining), ...best("building", 1)].slice(0, Math.max(0, free));
    while (pick.length && pick.reduce((a, c) => a + c.upfront, 0) > reach) pick.splice(pick.reduce((m, c, i) => (c.upfront > pick[m]!.upfront ? i : m), 0), 1);
    const cost = pick.reduce((a, c) => a + c.upfront, 0), lost = (c: Found) => pick.reduce((a, x) => a + (x !== c && x.kind === c.kind && (c.kind === "cafe" || c.kind === "restaurant") ? QUARTER.takes * closeness(spot.get(placeOf(x))!, spot.get(placeOf(c))!) : 0), 0);
    const share = new Map(pick.map((c) => [c, Math.round(c.trueWeekly * Math.max(0, 1 - lost(c)))])), weekly = pick.reduce((a, c) => a + share.get(c)!, 0);
    if (pick.length < (asked ? 1 : QUARTER.least) || weekly < floor || cost / weekly > HURDLE_WEEKS.quarter * late) continue;
    const n = (k: ProposalKind) => pick.filter((c) => c.kind === k).length, words = [n("cafe") && (n("cafe") > 1 ? `${n("cafe")} cafés` : "a café"), n("restaurant") && (n("restaurant") > 1 ? `${n("restaurant")} restaurants` : "a restaurant"), n("hotel") && (n("hotel") > 1 ? `${n("hotel")} hotels` : "a hotel"), n("building") && "a building"].filter(Boolean) as string[], first = pick[0]!.p;
    out.push({ kind: "quarter", key: `quarter:${id}:${pick.map(placeOf).join()}`, trueWeekly: weekly, upfront: cost, scale: weekly,
      p: { kind: "quarter", listingId: "", districtId: id, city, fitout: first.fitout, payerId: state.mainCompanyId, title: `${placesIn(state, id) < QUARTER.least ? "Into" : "More in"} ${d.name}`, estVisitsPerDay: 0,
        note: `${words.length > 1 ? `${words.slice(0, -1).join(", ")} and ` : ""}${words.at(-1)} in a quarter of ${CITIES[city].name} with a lot of room`.replace(/^./, (x) => x.toUpperCase()),
        places: pick.map((c) => ({ listingId: placeOf(c), address: c.kind === "hotel" ? (c.p.title ?? "").replace(/^Buy /, "") : spot.get(placeOf(c))!.address, city, upfront: c.upfront, weekly: share.get(c)!, ...(c.kind === "hotel" ? { hotel: true as const } : c.kind === "building" ? { building: true as const } : c.kind === "cafe" ? { fitout: c.p.fitout } : { restaurant: c.p.restaurant }) })) } });
  }
  return out;
}

/** How many cafés the advisor looks at for one plan, and how many go in it. In a large group the finds are kept until there are enough. */
const LOOK_AT = 8, IN_ONE_PLAN = 4, IN_ONE_BIG_PLAN = 30;

const citiesOf = (state: GameState, list: ShopUpgrade[]): string => { const c = [...new Set(list.map((u) => state.shops[u.shopId]!.city))]; return c.length === 1 ? CITIES[c[0]!].name : `${c.length} cities`; };

/** The cafés that would gain most from an upgrade, together no dearer than the group can pay: those of one city, or all over the world for a large group. */
function upgradePlan(state: GameState, go: GrowthOfficer, taken: Set<string>, big: boolean): ReturnType<typeof scout>[number] | null {
  const rng = Rng.fromSeed(state.seed, `upgrade:${go.id}:${state.week}`), reach = growthReach(state);
  const pool = Object.values(state.shops).filter((x) => x.ownerId === state.mainCompanyId && x.status === "open" && x.history.length >= 10 && !taken.has(x.id)
    && !state.modifiers.some((m) => m.shopId === x.id && m.label === BUILDERS));
  if (!pool.length) return null;
  const known = big ? (go.notes ?? []).filter((u) => pool.some((x) => x.id === u.shopId) && upgradeStands(state, u)) : [];
  const city = rng.pick(pool).city, here = pool.filter((x) => (big ? !known.some((u) => u.shopId === x.id) : x.city === city)), found: ShopUpgrade[] = [...known];
  for (let n = 0; n < LOOK_AT && here.length; n++) {
    const u = bestRefit(state, here.splice(rng.int(0, here.length - 1), 1)[0]!, HURDLE_WEEKS.upgrade, reach);
    if (u) found.push(u);
  }
  const list: ShopUpgrade[] = [];
  let cost = 0;
  for (const u of found.sort((a, b) => b.gain / b.cost - a.gain / a.cost)) if (list.length < (big ? IN_ONE_BIG_PLAN : IN_ONE_PLAN) && cost + u.cost <= reach) { list.push(u); cost += u.cost; }
  if (big) go.notes = list; else delete go.notes;
  if (!list.length) return null;
  const gain = list.reduce((a, u) => a + u.gain, 0), one = list.length === 1 ? state.shops[list[0]!.shopId]! : null;
  return { kind: "upgrade", key: `up:${list.map((u) => u.shopId).join()}:${state.week}`, trueWeekly: gain, upfront: cost, scale: gain,
    p: { kind: "upgrade", listingId: "", upgrades: list, city: state.shops[list[0]!.shopId]!.city, fitout: { machine: 2, decor: 1, seats: 0, beanTier: state.template.beanTier }, payerId: state.mainCompanyId, estVisitsPerDay: 0,
      title: one ? `Upgrade ${one.address}` : `Upgrade ${list.length} cafés in ${citiesOf(state, list)}`,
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
  const taken = new Set([...state.proposals.map((p) => p.sector).filter(Boolean), ...refused(state).filter((x) => x.startsWith("found:")).map((x) => x.slice(6))]);
  const ideas: [GroupSector, boolean, string, string, Cents][] = [
    ["dining", !state.dining && !diningBlocked(state, v), "Start a restaurant group", "Your cafés have proven the brand; a restaurant group can use bigger units in the same streets.", START_NEED.dining],
    ["property", !state.property && !propertyBlocked(state, v), "Start a property company", "Own the buildings your cafés rent, and earn rent from offices and flats.", START_NEED.property],
    ["hotels", !state.hotelGroup && !hotelsBlocked(state, v), "Start a hotel group", "Build hotels on land in tourist and business districts.", START_NEED.hotels],
    ["stores", !state.storeGroup && !storesBlocked(state, v), "Take over chains of stores", "Whole chains of supermarkets, beauty or home stores, with a Retail Director who runs them.", START_NEED.stores],
    ["sports", !state.sportGroup && !sportsBlocked(state, v), "Take over a sports club", "Full stands, a title now and then, and a name the whole city knows. A Club Director runs it day to day.", START_NEED.sports],
    ["air", !state.air && !airBlocked(state, v), "Start an airline", "Draw routes between your cities, and one day buy the airport too. It costs a fortune and can go wrong, but the whole world sees your name.", START_NEED.air],
    ["energy", !state.energy && !energyBlocked(state, v), "Start an energy company", "Drill for oil, which is a gamble, or build wind and sun, which is not. Your AI chips and your planes can run on it.", START_NEED.energy],
    ["industry", !state.industry && !industryBlocked(state, v) && [state.ai, state.air, state.storeGroup, state.hotelGroup].filter(Boolean).length > 1, "Build your own factories", "Your companies buy chips, planes, steel and soap from others. What you make yourself costs less and is there sooner, but everything hangs together then.", START_NEED.industry],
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
  // And a plan for several places goes on without the ones that somebody else took.
  for (const p of state.proposals) {
    const free = p.places?.filter((x) => (x.hotel ? state.brokers?.hotels ?? [] : x.building ? state.property?.listings ?? [] : state.listings).some((l) => l.id === x.listingId) && !contestedBy(state, x.listingId));
    if (free && free.length < p.places!.length) {
      const was = p.places!.reduce((a, x) => a + x.weekly, 0), gone = p.places!.length - free.length;
      p.estWeeklyProfit = Math.round(p.estWeeklyProfit * (free.reduce((a, x) => a + x.weekly, 0) / Math.max(1, was)));
      p.places = free; p.upfront = free.reduce((a, x) => a + x.upfront, 0);
      p.estPaybackWeeks = p.estWeeklyProfit > 0 ? Math.ceil(p.upfront / p.estWeeklyProfit) + 2 : null;
      if (p.kind !== "quarter") p.title = p.title?.replace(String(free.length + gone), String(free.length));
    }
    const left = p.upgrades?.filter((u) => upgradeStands(state, u));
    if (!left || left.length === p.upgrades!.length) continue;
    const share = left.reduce((a, u) => a + u.gain, 0) / Math.max(1, p.upgrades!.reduce((a, u) => a + u.gain, 0));
    p.upgrades = left; p.upfront = left.reduce((a, u) => a + u.cost, 0); p.estWeeklyProfit = Math.round(p.estWeeklyProfit * share);
    p.estPaybackWeeks = p.estWeeklyProfit > 0 ? Math.ceil(p.upfront / p.estWeeklyProfit) + 2 : null;
    p.title = `Upgrade ${left.length} ${left.length === 1 ? "café" : "cafés"} in ${citiesOf(state, left)}`;
  }
  state.proposals = state.proposals.filter((p) => {
    switch (p.kind ?? "cafe") {
      case "cafe": case "restaurant": return p.places ? p.places.length > 1 : state.listings.some((l) => l.id === p.listingId);
      case "quarter": return !!p.places?.length;
      case "upgrade": return !!p.upgrades?.length;
      case "city": return !state.cities.includes(p.city);
      case "building": return !!state.property?.listings.some((l) => l.id === p.buildingListingId);
      case "hotel": return !!state.hotelGroup && (p.places ? p.places.length > 1 : p.hotelListingId ? !!state.brokers?.hotels.some((l) => l.id === p.hotelListingId) && !contestedBy(state, p.hotelListingId) : state.landPlots.some((l) => l.id === p.plotId));
      case "chain": { const c = state.chains?.[p.chainId ?? ""]; return !!state.storeGroup && !!c && c.since === undefined && c.eager !== undefined && !contestedBy(state, c.id); }
      case "found": return p.sector === "dining" ? !state.dining : p.sector === "property" ? !state.property : p.sector === "hotels" ? !state.hotelGroup : p.sector === "stores" ? !state.storeGroup : p.sector === "sports" ? !state.sportGroup : p.sector === "air" ? !state.air : p.sector === "energy" ? !state.energy : p.sector === "industry" ? !state.industry : !state.ai;
    }
  });
}

/** With an order to fill the quarters: one of so many of the emptiest, so that no city waits for the others. */
const FILL_PICK = 10;
/** You point at a quarter, and the officer works out at once what fits there. */
export function askQuarter(state: GameState, districtId: string): string | null {
  const go = state.growthOfficer, d = state.districts[districtId];
  if (!go) return "Hire a growth advisor first.";
  if (!d || !state.cities.includes(d.city)) return "You are not in this city yet.";
  if (state.proposals.some((p) => p.kind === "quarter" && p.districtId === districtId)) return `There is a plan for ${d.name} already.`;
  if (state.proposals.length >= MAX_OPEN_PROPOSALS) return "The table is full. Say yes or no to another plan first.";
  // First a walk past every door: owners who never put up a sign.
  fillSpare(state, d.city, Rng.fromSeed(state.seed, `asked:${districtId}:${state.week}`), 1, districtId);
  const c = scout(state, go, valuation(state).equity, districtId)[0], est = c ? Math.round(c.trueWeekly + estimateBias(state, go.id, c.key, GROWTH_TIERS[go.tier].error, 0) * c.scale) : 0;
  if (!c || est <= 0) return `Nothing to rent or buy in ${d.name} pays off now. New places come up every week.`;
  state.proposals.push({ ...c.p, id: `prop${state.nextId++}`, week: state.week, confidence: go.tier === "partner" ? "high" : go.tier === "senior" ? "medium" : "low", upfront: c.upfront, estWeeklyProfit: est, estPaybackWeeks: Math.ceil(c.upfront / est) + 2 });
  return null;
}

/** How many plans this week: nothing, one, two or three. */
function plansThisWeek(state: GameState, go: GrowthOfficer): number {
  const { odds, patience } = GROWTH_PACES[paceOf(go)];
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
  if (go.fill && state.proposals.length < MAX_OPEN_PROPOSALS && !state.proposals.some((p) => p.kind === "quarter")) {
    const no = refused(state), next = emptyQuarters(state).filter((q) => !no.includes(`quarter:${q.id}`)).slice(0, FILL_PICK);
    if (next.length && !askQuarter(state, Rng.fromSeed(state.seed, `fill:${state.week}`).pick(next).id)) { (go.last ??= {}).quarter = state.week; go.quiet = 0; }
  }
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
  const equity = valuation(state).equity;
  let good: Candidate[] = [], tooBig = false;
  for (const c of scout(state, go, equity)) {
    if (c.upfront > reach) { tooBig = true; continue; }
    // An advisor can misjudge a street, but never forgets the places you already have there.
    const real = c.trueWeekly > 0 ? c.upfront / c.trueWeekly : Infinity, bar = HURDLE_WEEKS[c.kind];
    if (real > bar * (c.near ? 1 : def.slack)) continue;
    const bias = estimateBias(state, go.id, c.key, def.error, miss);
    const est = Math.round(c.trueWeekly + bias * c.scale);
    if (est <= 0 || c.upfront <= 0) continue;
    const payback = c.upfront / est;
    if (payback > bar || est < needOf(c.kind, equity, payback)) continue;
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
    if (p.kind === "upgrade") delete go.notes;
    (go.last ??= {})[kindOf(p)] = state.week;
    say(`🚀 ${go.name} proposes: ${p.title}. Est. ${fmt(p.estWeeklyProfit)}/week ${p.kind === "upgrade" ? "more" : "once established"}.`, "neutral");
    // The next plan of this week pays from what is left, and is somewhere else: two new cafés in one
    // neighbourhood would take each other's guests.
    left -= p.upfront;
    const street = streetOf(best.p), had = new Set(targetsOf(p));
    good = good.filter((c) => c !== best && !targetsOf(c.p).some((id) => had.has(id)) && !(street && streetOf(c.p) === street) && !(kindOf(p) === "city" && kindOf(c.p) === "city"));
  }
  if (!state.proposals.some((p) => p.week === state.week)) {
    // Nothing good, or nothing the group can pay for: no plan instead of a dream.
    if (tooBig) go.tooBig = true;
    go.quiet = (go.quiet ?? 0) + 1;
  }
}

const fmt = (c: Cents) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
