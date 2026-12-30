import { cents } from "./money";
import { teamPower } from "./teams";
import { gapOf } from "./economy";
import { Rng } from "./rng";
import { emptyQuarters, isOuter, lotForPlot, lotForUnit } from "./lots";
import { sightsRent } from "./monuments";
import { CITIES } from "./data/cities";
import { DISTRICT_KINDS, DISTRICT_NAMES, DISTRICT_TEMPLATES, streetsOf, SUBURB_NAMES } from "./data/districts";
import type { Applicant, BestUse, CityId, DistrictKind, DistrictState, GameState, LandPlot, Listing } from "./types";

export function createDistricts(city: CityId, rng: Rng): Record<string, DistrictState> {
  return Object.fromEntries(DISTRICT_KINDS.map((kind, i) => { const d = district(city, kind, DISTRICT_NAMES[city][i]!, rng); return [d.id, d]; }));
}

function district(city: CityId, kind: DistrictKind, name: string, rng: Rng): DistrictState {
  const c = CITIES[city], t = DISTRICT_TEMPLATES[kind];
  const d: DistrictState = {
    id: `${city}:${kind}`, city, kind, name,
    // Bigger cities don't send more people past one shop — they have more rivals.
    footfall: Math.round(t.footfall * c.walkability * rng.range(0.9, 1.1)),
    rentMultiplier: t.rentMultiplier,
    competitors: Math.max(2, Math.round(t.competitors * c.sizeFactor * rng.range(0.85, 1.15))),
    baseCompetitors: 0,
    // Tougher cities have more, and better, rivals.
    competitorQuality: Math.min(0.85, 0.36 + c.coffeeCulture * 0.18 + c.difficulty * 0.04 + rng.range(-0.04, 0.04)),
    competitorPriceIndex: 1,
  };
  d.baseCompetitors = d.competitors;
  return d;
}

// ───────────────────────── The outer quarter ─────────────────────────

/** What an outer quarter always has on offer. Everything here has its own luck, so that it changes nothing for the rest of the game. */
export const OUTER_UNITS = 4;
const OUTER_LAND = 1;
const outerOf = (state: GameState, city: CityId): DistrictState | undefined => state.districts[`${city}:suburb`];

/** The city grows: a quarter around the airport, with people, rivals and places to rent and to buy of its own. */
function addSuburb(state: GameState, city: CityId): void {
  const rng = Rng.fromSeed(state.seed, `suburb:${city}`), d = district(city, "suburb", SUBURB_NAMES[city], rng);
  state.districts[d.id] = d;
  // Two of the big names are there already, in place of two others.
  const chains = Object.values(state.rivalChains ?? {}).filter((c) => c.status === "active" && c.stores.some((x) => x.city === city));
  for (let i = 0; i < 2 && chains.length && d.competitors > 2; i++) {
    const c = chains.splice(rng.int(0, chains.length - 1), 1)[0]!; d.competitors -= 1; d.baseCompetitors -= 1;
    c.stores.push({ id: `rs-out-${city}-${i}`, city, districtId: d.id, openedWeek: state.week - rng.int(10, 60), visitsPerDay: 0, fixedWeek: 0, weeksLoss: 0 });
  }
  for (let i = 0; i < OUTER_UNITS; i++) state.listings.push(makeListing(state, city, rng, true, d));
  for (let i = 0; i < OUTER_LAND; i++) state.landPlots.push(makeLandPlot(state, city, rng, false, d));
  state.landPlots.push(makeLandPlot(state, city, rng, true, d));
}
/** Every city of the game has one, also in games that began before there were any. */
export function ensureSuburbs(state: GameState, quiet = false): CityId[] {
  const fresh = state.cities.filter((c) => !outerOf(state, c));
  for (const c of fresh) addSuburb(state, c);
  if (!fresh.length || !state.week || quiet) return fresh;
  const names = fresh.slice(0, 2).map((c) => `${SUBURB_NAMES[c]} in ${CITIES[c].name}`).join(" and ");
  state.news.push({ week: state.week, tone: "good", text: `🏘️ ${fresh.length > 2 ? `Your ${fresh.length} cities grow. New quarters around the airports, such as ${names},` : `A new quarter around the airport: ${names}. It`} ${fresh.length > 2 ? "have" : "has"} ${state.property || state.hotelGroup ? "places to rent, land and buildings" : "guests and places to rent"} for you.` });
  return fresh;
}

const RIVAL_PREFIX = ["Little", "Daily", "Golden", "Urban", "Corner", "Blue", "Copper", "Wild", "Slow", "North", "Velvet", "Lucky"];
const RIVAL_SUFFIX = ["Grind", "Bean", "Roastery", "Brew Bar", "Crema", "Cup", "Espresso", "Coffee House", "Pour", "Kettle"];

/**
 * Rival cafés open and close over time. Districts drift around their base
 * rival count; a profitable street (our high utilisation) attracts copycats.
 */
export function tickRivals(state: GameState, cities: CityId[], rng: Rng): void {
  for (const d of Object.values(state.districts)) {
    if (!cities.includes(d.city)) continue;
    const luck = d.kind === "suburb" ? Rng.fromSeed(state.seed, `outer-rivals:${d.city}:${state.week}`) : rng;
    const ours = Object.values(state.shops).filter((s) => s.districtId === d.id && s.status === "open");
    const hot = ours.some((s) => (s.history.at(-1)?.visits ?? 0) / 7 > 180);
    const pOpen = (d.competitors < d.baseCompetitors * 1.3 ? 0.012 : 0.002) + (hot ? 0.01 : 0);
    const pClose = d.competitors > d.baseCompetitors * 0.7 ? 0.01 : 0.002;
    const name = `${luck.pick(RIVAL_PREFIX)} ${luck.pick(RIVAL_SUFFIX)}`;
    if (luck.chance(pOpen)) {
      d.competitors += 1;
      state.news.push({ week: state.week, scope: "world", tone: ours.length ? "bad" : "neutral",
        text: `New rival: "${name}" opened in ${d.name} (${d.competitors} cafés there now).` });
    } else if (d.competitors > 2 && luck.chance(pClose)) {
      d.competitors -= 1;
      state.news.push({ week: state.week, scope: "world", tone: ours.length ? "good" : "neutral",
        text: `"${name}" in ${d.name} closed its doors (${d.competitors} cafés left).` });
    }
  }
}

const LISTING_TARGET_PER_CITY = 7;

/** Bigger units rent for less per m² (as in real high streets): −~25% at 130 m². */
export const sizeRentFactor = (m2: number) => (m2 > 60 ? Math.pow(60 / m2, 0.35) : 1);

/** The quarters of the old city, where most things come up. */
export const innerDistricts = (state: GameState, city: CityId): DistrictState[] => Object.values(state.districts).filter((d) => d.city === city && d.kind !== "suburb");

function makeListing(state: GameState, city: CityId, rng: Rng, initial: boolean, outer?: DistrictState): Listing {
  const c = CITIES[city];
  const d = outer ?? rng.pick(innerDistricts(state, city));
  const prime = rng.chance(0.1);
  const visibility = prime ? rng.range(0.85, 1) : rng.range(0.3, 0.8);
  // Once you run restaurants, bigger units come up too.
  const sizeM2 = Math.round((state.dining && rng.chance(0.25) ? rng.range(150, 320) : rng.chance(0.45) ? rng.range(25, 60) : rng.range(60, 140)) / 5) * 5;
  // Rent: city base × district × visibility premium, monthly → weekly.
  // Landlords ask more in a boom and accept less in a downturn.
  const monthly = c.retailRentM2Month * d.rentMultiplier * (0.75 + visibility * 0.5) * rng.range(0.92, 1.08) * (1 + 0.08 * gapOf(state, city));
  const street = rng.pick(streetsOf(d));
  const id = outer ? `out-${city}-${state.week}-${rng.int(1, 1_000_000_000)}` : `lst${state.nextId++}`, lot = lotForUnit(state, { id, city, districtId: d.id, sizeM2, visibility });
  // Close to a famous sight the landlord wants a share of the crowds.
  const rentPerWeek = cents((monthly * sizeRentFactor(sizeM2) * sizeM2 * 12 * sightsRent(state, { city, lot })) / 52);
  return {
    id,
    city,
    districtId: d.id,
    lot,
    address: `${rng.int(2, 220)} ${street}`,
    sizeM2,
    visibility: Math.round(visibility * 100) / 100,
    rentPerWeek,
    // Prime spots go fast; regular listings stay ~2–4 weeks (longer at game start).
    weeksLeft: prime ? rng.int(1, 2) : rng.int(2, 4) + (initial ? rng.int(0, 3) : 0),
    relists: 0,
    prime,
  };
}

// ───────────────────────── Development land ─────────────────────────

const BEST_USE: Record<DistrictState["kind"], BestUse> = {
  business: "office", shopping: "mall", old_town: "mall", residential: "residential", university: "residential", suburb: "residential",
};
const LAND_TARGET_PER_CITY = 3, HOTEL_LAND_PER_CITY = 2;
/** Land is for one thing: hotels, or homes, offices and shops. So each company only sees its own. */
export const isHotelLand = (p: Pick<LandPlot, "bestUse">): boolean => p.bestUse === "hotel";

/** Hotels go where travellers sleep: the three districts with most visitors and business people. */
export function hotelDistricts(state: GameState, city: CityId): DistrictState[] {
  const pull = (d: DistrictState) => { const m = DISTRICT_TEMPLATES[d.kind].segmentMix; return m.tourists * (0.9 + CITIES[city].tourism) + m.snobs * 0.4 + m.office * 0.9; };
  return innerDistricts(state, city).sort((a, b) => pull(b) - pull(a)).slice(0, 3);
}

export function makeLandPlot(state: GameState, city: CityId, rng: Rng, hotel = false, outer?: DistrictState): LandPlot {
  const c = CITIES[city];
  const d = outer ?? rng.pick(hotel ? hotelDistricts(state, city) : innerDistricts(state, city));
  const sizeM2 = Math.round(rng.range(outer ? 1100 : hotel ? 600 : 400, 2400) / 50) * 50; // room enough outside the city
  // Land value ≈ capitalised rent potential × land share of a project.
  const perM2 = ((c.retailRentM2Month * 12) / 0.065) * 0.28 * Math.pow(c.retailRentM2Month / 30, 0.8) * d.rentMultiplier * rng.range(0.9, 1.1);
  // Hotel land has its own numbers and its own luck: what is for sale for hotels changes nothing for the rest of the game.
  const id = outer ? `oland-${city}-${state.week}-${rng.int(1, 1_000_000_000)}` : hotel ? `hland-${city}-${state.week}-${rng.int(1, 1_000_000_000)}` : `land${state.nextId++}`;
  return {
    id,
    city,
    districtId: d.id,
    lot: lotForPlot(state, { id, city, districtId: d.id }),
    address: `${rng.int(2, 220)} ${rng.pick(streetsOf(d))}`,
    sizeM2,
    price: cents(perM2 * sizeM2),
    bestUse: hotel ? "hotel" : BEST_USE[d.kind],
    weeksLeft: rng.int(4, 9),
  };
}

export function seedLand(state: GameState, city: CityId, rng: Rng): void {
  for (let i = 0; i < LAND_TARGET_PER_CITY; i++) state.landPlots.push(makeLandPlot(state, city, rng));
  fillHotelLand(state, city, Rng.fromSeed(state.seed, `hotel-land:${city}`));
}
const plotsFor = (state: GameState, city: CityId, hotel: boolean) => state.landPlots.filter((p) => p.city === city && isHotelLand(p) === hotel && !isOuter(p)).length;
function fillHotelLand(state: GameState, city: CityId, rng: Rng, chance = 1): void {
  for (let n = plotsFor(state, city, true); n < HOTEL_LAND_PER_CITY; n++) if (rng.chance(chance)) state.landPlots.push(makeLandPlot(state, city, rng, true));
}
/** Land in the outer quarter, up to so many plots of each kind. */
export function fillOuterLand(state: GameState, city: CityId, rng: Rng, land: number, hotel: number, chance = 1): void {
  const d = outerOf(state, city); if (!d) return;
  for (const [forHotel, want] of [[false, land], [true, hotel]] as const)
    for (let n = state.landPlots.filter((p) => p.districtId === d.id && isHotelLand(p) === forHotel).length; n < want; n++) if (rng.chance(chance)) state.landPlots.push(makeLandPlot(state, city, rng, forHotel, d));
}
/** Games from before land had one purpose: what an advisor chose for a hotel stays hotel land, and every city gets both kinds. */
export function splitLand(state: GameState): void {
  const chosen = new Set((state.proposals ?? []).filter((p) => p.kind === "hotel").map((p) => p.plotId));
  for (const p of state.landPlots) if (chosen.has(p.id)) p.bestUse = "hotel";
  for (const city of state.cities) {
    const rng = Rng.fromSeed(state.seed, `split-land:${city}`);
    for (let n = plotsFor(state, city, false); n < LAND_TARGET_PER_CITY; n++) state.landPlots.push(makeLandPlot(state, city, rng));
    fillHotelLand(state, city, rng);
  }
}

/** Land changes hands slowly: a plot lasts 4–9 weeks, then is sold or relisted ~3% cheaper. */
export function tickLand(state: GameState, cities: CityId[], rng: Rng): void {
  const hotelLuck = Rng.fromSeed(state.seed, `hotel-land-sold:${state.week}`), outerLuck = Rng.fromSeed(state.seed, `outer-land:${state.week}`);
  state.landPlots = state.landPlots.filter((p) => {
    const luck = isOuter(p) ? outerLuck : isHotelLand(p) ? hotelLuck : rng;
    p.weeksLeft -= 1;
    if (p.weeksLeft > 0) return true;
    if (luck.chance(0.5)) return false;
    p.price = Math.round(p.price * 0.97);
    p.weeksLeft = luck.int(3, 6);
    return true;
  });
  for (const city of cities) {
    if (plotsFor(state, city, false) < LAND_TARGET_PER_CITY && rng.chance(0.5)) state.landPlots.push(makeLandPlot(state, city, rng));
    fillHotelLand(state, city, Rng.fromSeed(state.seed, `hotel-land:${city}:${state.week}`), 0.4);
    fillOuterLand(state, city, outerLuck, OUTER_LAND, OUTER_LAND, 0.4);
  }
}

export function seedListings(state: GameState, city: CityId, rng: Rng): void {
  for (let i = 0; i < LISTING_TARGET_PER_CITY; i++) state.listings.push(makeListing(state, city, rng, true));
}

/** From this many cafés and restaurants on, one more corner is no news for the boss: it is on the map and in the list of places to rent. */
export const MANY_PLACES = 20;
export const hasManyPlaces = (s: GameState): boolean =>
  Object.values(s.shops).filter((x) => x.status !== "closed" && x.ownerId === s.mainCompanyId).length + Object.values(s.restaurants ?? {}).filter((x) => x.status !== "closed").length >= MANY_PLACES;

/**
 * Calm weekly property market: listings age out (taken by someone else, or
 * relisted at a discount), and ~1–2 new ones appear, so the board changes slowly.
 */
export function tickListings(state: GameState, cities: CityId[], rng: Rng): void {
  const keep: Listing[] = [], outerLuck = Rng.fromSeed(state.seed, `outer:${state.week}`), spareLuck = Rng.fromSeed(state.seed, `spare:${state.week}`);
  for (const l of state.listings) {
    const luck = isOuter(l) ? outerLuck : rng;
    l.weeksLeft -= 1;
    if (l.weeksLeft > 0) { keep.push(l); continue; }
    const takenChance = l.prime ? 0.85 : 0.55;
    if (luck.chance(takenChance) || l.relists >= 2) {
      if (l.prime && !hasManyPlaces(state)) {
        const dist = state.districts[l.districtId];
        state.news.push({ week: state.week, scope: "world", tone: "neutral", text: `Prime spot at ${l.address} (${dist?.name}) was snapped up by another business.` });
      }
      continue;
    }
    l.relists += 1;
    l.rentPerWeek = Math.round(l.rentPerWeek * 0.95);
    l.weeksLeft = luck.int(2, 3);
    keep.push(l);
  }
  state.listings = keep;
  for (const city of cities) {
    const count = state.listings.filter((l) => l.city === city && !isOuter(l) && !isSpare(l)).length;
    let fresh = rng.int(0, 2);
    if (count < LISTING_TARGET_PER_CITY - 2) fresh += 1;
    fresh = Math.max(fresh, 5 - count);
    for (let i = 0; i < fresh && count + i < LISTING_TARGET_PER_CITY + 3; i++) {
      state.listings.push(makeListing(state, city, rng, false));
    }
    const out = outerOf(state, city);
    if (out) for (let n = state.listings.filter((l) => l.districtId === out.id).length; n < OUTER_UNITS; n++) if (outerLuck.chance(0.6)) state.listings.push(makeListing(state, city, outerLuck, false, out));
    fillSpare(state, city, spareLuck, 0.6);
  }
}

/** A group with many places hears of more than what hangs in the window: so many units to let in the two quarters with the most room. */
const SPARE_UNITS = 8, SPARE_QUARTERS = 2;
const isSpare = (l: Listing): boolean => l.id.startsWith("spare-");
export function fillSpare(state: GameState, city: CityId, luck: Rng, chance = 1, only?: string): void {
  if (!hasManyPlaces(state)) return;
  const empty = emptyQuarters(state, [city]);
  for (const q of only ? empty.filter((x) => x.id === only) : empty.slice(0, SPARE_QUARTERS)) {
    const d = state.districts[q.id]!, want = Math.min(SPARE_UNITS, q.full - q.have);
    for (let n = state.listings.filter((l) => l.districtId === d.id).length; n < want; n++) if (luck.chance(chance)) { const l = makeListing(state, city, luck, true, d); l.id = `spare-${l.id}`; state.listings.push(l); }
  }
}

const FIRST = ["Ana", "Ben", "Chloé", "Diego", "Emma", "Farah", "Gus", "Hana", "Ivo", "Jade", "Kenji", "Lena", "Malik", "Nora",
  "Omar", "Pia", "Quinn", "Rosa", "Sami", "Tess", "Umar", "Vera", "Wes", "Ximena", "Yuki", "Zoe", "Liam", "Mia", "Noah", "Inès"];
const LAST = ["Silva", "García", "Peeters", "Martin", "Smith", "Haddad", "Tanaka", "Nguyen", "Brown", "Rossi", "Kowalski",
  "Dubois", "Jansen", "Costa", "Ali", "Kim", "Murphy", "Lopez", "Sato", "Walker"];

export function makeApplicant(state: GameState, city: CityId, rng: Rng): Applicant {
  const skill = Math.min(1, Math.max(0.1, rng.normal(0.45, 0.18)));
  return {
    id: `app${state.nextId++}`,
    city,
    name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`,
    skill: Math.round(skill * 100) / 100,
    // Better baristas ask for more.
    wageAsk: Math.round((0.95 + skill * 0.45 + rng.range(-0.05, 0.08)) * 100) / 100,
    weeksLeft: rng.int(2, 4),
  };
}

export function tickApplicants(state: GameState, cities: CityId[], rng: Rng): void {
  state.applicants = state.applicants.filter((a) => (a.weeksLeft -= 1) > 0);
  for (const city of cities) {
    const n = state.applicants.filter((a) => a.city === city).length;
    const power = teamPower(state, "hr", city), target = 6 + Math.round(3 * power);
    for (let i = n; i < target; i++) {
      const a = makeApplicant(state, city, rng);
      if (power > 0) a.skill = Math.min(1, Math.round((a.skill + 0.05 * power) * 100) / 100);
      state.applicants.push(a);
    }
  }
}
