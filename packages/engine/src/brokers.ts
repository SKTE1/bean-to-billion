import { loanX } from "./links";
import { calm, cheap } from "./crisisdata";
import { contestBlocked } from "./contest";
import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { post } from "./ledger";
import { CITIES } from "./data/cities";
import { streetsOf } from "./data/districts";
import { groupMoney } from "./groupCash";
import { isOuter } from "./lots";
import { fillOuterLand, hotelDistricts, isHotelLand, makeLandPlot } from "./market";
import { TRANSFER_TAX, buyBuilding, makeBuildingListing, propertyCo, propertyValue } from "./property";
import { FACILITIES, FACILITY_IDS, HOTEL_TRANSFER_TAX, STARS, hotelCo, hotelDesignCost, hotelWeek, hotelsValue, recommendedHotelStaff, type FacilityId, type Hotel, type HotelStars } from "./hotel";
import type { CityId, DistrictState, GameState, NewsItem, Story } from "./types";

/**
 * What is for sale for a bigger group. The more land, buildings and hotels you own, the more brokers call you:
 * more plots, more buildings, hotels that already run, and now and then a whole package at once.
 * Everything here has its own luck, so it changes nothing for the rest of the game.
 */
type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

export interface HotelListing {
  id: string; city: CityId; districtId: string; /** Lot on the city plan. */ lot?: string; address: string; name: string;
  landM2: number; stars: HotelStars; floors: number; rooms: number; suitePct: number; facilities: FacilityId[];
  rating: number; awareness: number; age: number; price: Cents; weeksLeft: number; /** Only sold together with others: the package. */ pack?: string; /** Your price, while you win a bidding. */ hammer?: Cents;
}
export interface Package { id: string; name: string; kind: "hotels" | "buildings"; ids: string[]; /** For everything together, and what it would cost one by one. */ price: Cents; apart: Cents; weeksLeft: number }
export interface BrokerState { level: number; hotels: HotelListing[]; packages: Package[]; /** The week the last package came or went. */ last: number }

/** Your name with the brokers: what you need to own, and how much each city then has for sale. */
export const BROKER_LEVELS: { need: Cents; label: string; land: number; hotelLand: number; buildings: number; hotels: number; packages: number }[] = [
  { need: 0, label: "Local agents", land: 3, hotelLand: 2, buildings: 2, hotels: 1, packages: 0 },
  { need: cents(25_000_000), label: "City brokers", land: 4, hotelLand: 2, buildings: 3, hotels: 2, packages: 0 },
  { need: cents(150_000_000), label: "Big brokers", land: 4, hotelLand: 3, buildings: 4, hotels: 3, packages: 0.1 },
  { need: cents(750_000_000), label: "World brokers", land: 5, hotelLand: 3, buildings: 5, hotels: 4, packages: 0.16 },
];
export const estateValue = (s: GameState): Cents => propertyValue(s) + hotelsValue(s);
export const brokerLevel = (s: GameState): number => { const v = estateValue(s); return BROKER_LEVELS.reduce((a, l, i) => (v >= l.need ? i : a), 0); };

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const fmt = (c: Cents) => (Math.abs(c) >= 1e11 ? `$${(c / 1e11).toFixed(1)}B` : `$${(c / 1e8).toFixed(1)}M`);

// ───────────────────────── Hotels that already run ─────────────────────────

/** The hotel as it stands, to try out or to take over. */
export function asHotel(l: HotelListing, extra: FacilityId[] = []): Hotel {
  const facilities = [...new Set([...l.facilities, ...extra])], paid = l.price + Math.round(l.price * HOTEL_TRANSFER_TAX), landCost = Math.round(paid * 0.3);
  return {
    id: l.id, name: l.name, city: l.city, districtId: l.districtId, lot: l.lot, address: l.address, landM2: l.landM2, landCost, status: "open", stars: l.stars, floors: l.floors, rooms: l.rooms, suitePct: l.suitePct,
    facilities, buildCost: paid - landCost, depreciated: 0, priceLevel: 1, seasonal: true, staff: recommendedHotelStaff({ stars: l.stars, rooms: l.rooms, facilities }, 0.7), marketingPerWeek: 0, gm: null,
    awareness: l.awareness, rating: l.rating, reviewCount: 200, history: [], bought: true,
  };
}

/** A year of this hotel through the seasons: sales, what is left after all costs but wear, and how full it is. */
function yearOf(s: GameState, h: Hotel) {
  let rev = 0, costs = 0, sold = 0;
  const N = 13;
  for (let i = 0; i < N; i++) { const x = hotelWeek(s, h, s.week + i * 4, h.awareness); rev += x.roomRevenue + x.extraRevenue; costs += x.costs + x.staffCost; sold += x.roomsSold; }
  const salesYear = Math.round((rev / (1 + CITIES[h.city].salesTaxFoodService) / N) * 52);
  return { salesYear, gopYear: Math.round(salesYear - (costs / N) * 52), occupancy: sold / (N * h.rooms * 7) };
}

/** What a hotel for sale earns a week as it runs today, and once your people have run it for a while (with what its guests miss, if that pays). */
export function hotelListingForecast(s: GameState, l: HotelListing) {
  const tax = CITIES[l.city].corporateTax, net = (h: Hotel, when = calm(s)) => { const y = yearOf(when, h); return { ...y, profitWeek: Math.round((y.gopYear - Math.max(0, y.gopYear) * tax) / 52) }; };
  const good = (extra: FacilityId[]) => net({ ...asHotel(l, extra), rating: Math.max(l.rating, 4.3), awareness: Math.max(l.awareness, 0.78) });
  let lacks = STARS[l.stars].expects.filter((f) => !l.facilities.includes(f)), later = good(lacks);
  if (lacks.length) { const plain = good([]); if (plain.profitWeek >= later.profitWeek) { lacks = []; later = plain; } }
  const fix = lacks.reduce((a, f) => a + cents((FACILITIES[f].dollars + FACILITIES[f].perRoom * l.rooms) * CITIES[l.city].constructionIndex * 1.15), 0);
  return { today: net(asHotel(l), s), later, lacks, fix, total: l.price + Math.round(l.price * HOTEL_TRANSFER_TAX) };
}

const HOTEL_NAMES = ["Grand", "Royal", "Bellevue", "Continental", "Astoria", "Victoria", "Imperial", "Riviera", "Panorama", "Miramar", "Regent", "Savannah", "Aurora", "Majestic", "Orient", "Plaza", "Belvedere", "Central", "Excelsior", "Metropole", "Park", "Terminus", "Windsor", "Esplanade", "Ambassador", "Lakeside", "Montrose", "Cardinal", "Atlantic", "Garden", "Harmony", "Beacon"];
/** A name nobody else in that city uses. */
function hotelName(s: GameState, city: CityId, rng: Rng): string {
  const used = new Set([...(s.brokers?.hotels ?? []), ...Object.values(s.hotels ?? {})].filter((x) => x.city === city).map((x) => x.name)), all = HOTEL_NAMES.flatMap((n) => [`Hotel ${n}`, `${n} Hotel`]), free = all.filter((n) => !used.has(n));
  return rng.pick(free.length ? free : all);
}

/** Better brokers bring bigger and better hotels, next to the small ones. */
export function makeHotelListing(s: GameState, city: CityId, rng: Rng, level = 0, outer?: DistrictState): HotelListing {
  const big = rng.range(0, level) / 3, d = outer ?? rng.pick(hotelDistricts(s, city)), u = Math.min(0.999, rng.next() + big * 0.35), stars = (u < 0.2 ? 2 : u < 0.55 ? 3 : u < 0.83 ? 4 : 5) as HotelStars;
  const landM2 = Math.round((rng.range(500, 1500) * (1 + big)) / 50) * 50, most = 200 + 250 * big, suitePct = stars >= 4 ? rng.pick([0, 0.05, 0.1, 0.2]) : 0;
  const facilities = FACILITY_IDS.filter((f) => f !== "cafe" && FACILITIES[f].minStars <= stars && rng.chance(STARS[stars].expects.includes(f) ? 0.7 : 0.25));
  let floors = rng.int(4, 11) + Math.round(big * 8), c = hotelDesignCost(city, landM2, { stars, floors, suitePct, facilities });
  while (c.rooms < 30 && floors < 20) c = hotelDesignCost(city, landM2, { stars, floors: ++floors, suitePct, facilities });
  while (c.rooms > most && floors > 3) c = hotelDesignCost(city, landM2, { stars, floors: --floors, suitePct, facilities });
  const l: HotelListing = {
    id: `hsale-${city}-${s.week}-${rng.int(1, 1_000_000_000)}`, city, districtId: d.id, address: `${rng.int(2, 220)} ${rng.pick(streetsOf(d))}`, name: hotelName(s, city, rng),
    landM2, stars, floors, rooms: c.rooms, suitePct, facilities, rating: Math.round(clamp(rng.normal(3.9, 0.3), 3.2, 4.6) * 10) / 10, awareness: Math.round(rng.range(0.5, 0.8) * 100) / 100, age: rng.int(4, 45), price: c.total, weeksLeft: rng.int(5, 10),
  };
  // Buyers pay for what it earns; never more than a good third above a new one, as this one is open tomorrow.
  l.price = Math.round((clamp(yearOf(calm(s), asHotel(l)).gopYear * rng.range(6, 7.4), c.total * 0.35, c.total * 1.35) * cheap(s, "hotels") * loanX(s, city)) / 1e7) * 1e7;
  return l;
}

/** Take over a running hotel: open the day you sign, with its staff, guests and reviews. */
export function buyHotel(s: GameState, listingId: string, say: Say, inPack = false): string | null {
  const e = hotelCo(s), l = s.brokers?.hotels.find((x) => x.id === listingId);
  if (!e) return "Found a hotel company first.";
  if (!l) return "This hotel has been sold.";
  if (l.pack && !inPack) return "This hotel is only sold together with the others in its package.";
  const no = contestBlocked(s, l);
  if (no) return no;
  const h = asHotel(l), total = h.landCost + h.buildCost;
  if (e.ledger.cash < total) return `${e.name} needs ${fmt(total)} (price plus ${Math.round(HOTEL_TRANSFER_TAX * 100)}% transfer tax).`;
  post(e, [["fixed_assets", total], ["cash", -total]]);
  s.brokers!.hotels = s.brokers!.hotels.filter((x) => x !== l);
  const id = `hotel${s.nextId++}`;
  (s.hotels ??= {})[id] = { ...h, id, openedWeek: s.week };
  if (!inPack) say(`🏨 ${e.name} takes over ${l.name} (${STARS[l.stars].label}, ${l.rooms} rooms) for ${fmt(l.price)}.`, "good", {
    headline: `${l.name} has a new owner`, body: `${e.name} buys the ${l.rooms}-room hotel in ${CITIES[l.city].name}.`, company: e.name, logo: { icon: "🏨", color: "#3f6fb5" }, tag: "Hotels", badge: "you", section: "coffee", importance: 72, kind: "other",
  });
  return null;
}

// ───────────────────────── Packages ─────────────────────────

const PACK_NAMES = ["Marlowe", "Castellan", "Harbour", "Lindqvist", "Belmonte", "Ashcombe", "Van Houten", "Oriente", "Kingsway", "Solana", "Fairbanks", "Montclair"];
const PACK_WEEKS = 6, PACK_PAUSE = 8;
export const packageTotal = (p: Package): Cents => p.price + Math.round(p.price * (p.kind === "hotels" ? HOTEL_TRANSFER_TAX : TRANSFER_TAX));
export const packageItems = (s: GameState, p: Package) => (p.kind === "hotels" ? s.brokers?.hotels ?? [] : s.property?.listings ?? []).filter((x) => p.ids.includes(x.id));

/** Three to six hotels or buildings from one seller, about as big as you can pay, 5 to 9% cheaper than one by one. */
function makePackage(s: GameState, rng: Rng, say: Say): void {
  const B = s.brokers!, kinds = [...(hotelCo(s) ? ["hotels" as const] : []), ...(propertyCo(s) ? ["buildings" as const] : [])];
  if (!kinds.length) return;
  const kind = rng.pick(kinds), budget = Math.max(groupMoney(s), estateValue(s) * 0.08) * rng.range(0.4, 1.1), cities = [...s.cities].sort(() => rng.next() - 0.5).slice(0, rng.int(1, 3));
  const all: (HotelListing | ReturnType<typeof makeBuildingListing>)[] = [];
  let apart = 0;
  for (let i = 0; i < 14 && all.length < 6; i++) {
    const x = kind === "hotels" ? makeHotelListing(s, cities[i % cities.length]!, rng, B.level) : makeBuildingListing(s, cities[i % cities.length]!, rng, B.level);
    if (all.length >= 3 && apart + x.price > budget || x.price > budget * 0.6) continue;
    all.push(x); apart += x.price;
  }
  if (all.length < 3) return;
  const id = `pack-${s.week}`, name = `${rng.pick(PACK_NAMES)} ${kind === "hotels" ? "Collection" : "Estates"}`, price = Math.round((apart * (1 - rng.range(0.05, 0.09))) / 1e7) * 1e7;
  for (const x of all) { x.pack = id; x.weeksLeft = PACK_WEEKS; if (kind === "hotels") B.hotels.push(x as HotelListing); else s.property!.listings.push(x as ReturnType<typeof makeBuildingListing>); }
  B.packages.push({ id, name, kind, ids: all.map((x) => x.id), price, apart, weeksLeft: PACK_WEEKS });
  B.last = s.week;
  say(`📦 ${name}: ${all.length} ${kind} for sale in one go, for ${fmt(price)}.`, "neutral", {
    headline: `${name} is for sale`, body: `One seller offers ${all.length} ${kind} together. Brokers expect a buyer within ${PACK_WEEKS} weeks.`, company: name, logo: { icon: "📦", color: "#8a6d3b" }, tag: "Property", section: "coffee", importance: 66, kind: "other",
  });
}

export function buyPackage(s: GameState, packId: string, say: Say): string | null {
  const p = s.brokers?.packages.find((x) => x.id === packId);
  if (!p) return "This package has been sold.";
  const e = p.kind === "hotels" ? hotelCo(s) : propertyCo(s), list = packageItems(s, p), total = packageTotal(p);
  if (!e) return p.kind === "hotels" ? "Found a hotel company first." : "Found a property company first.";
  if (e.ledger.cash < total) return `${e.name} needs ${fmt(total)} (price plus transfer tax).`;
  // Everything in it gets the same discount, in whole dollars, so that price and tax add up to the cent.
  let left = p.price;
  for (const [i, x] of list.entries()) {
    x.price = i === list.length - 1 ? left : Math.round((x.price * p.price) / p.apart / 100) * 100;
    left -= x.price;
    const no = p.kind === "hotels" ? buyHotel(s, x.id, say, true) : buyBuilding(s, x.id, () => {}, true);
    if (no) return no;
  }
  s.brokers!.packages = s.brokers!.packages.filter((x) => x !== p);
  s.brokers!.last = s.week;
  say(`📦 ${e.name} buys ${p.name}: ${list.length} ${p.kind} for ${fmt(p.price)}.`, "good", {
    headline: `${e.name} buys ${p.name}`, body: `${list.length} ${p.kind} change hands in one deal.`, company: e.name, logo: { icon: p.kind === "hotels" ? "🏨" : "🏢", color: "#3f6fb5" }, tag: "Property", badge: "you", section: "coffee", importance: 84, kind: "other",
  });
  return null;
}

// ───────────────────────── The week ─────────────────────────

/** Offers in the outer quarters, with their own luck: big brokers have a second plot and a second building there. */
export function fillOuter(s: GameState, cities: CityId[], luck: Rng, sure = false): void {
  const B = s.brokers; if (!B) return;
  const two = B.level >= 2 ? 2 : 1, some = sure ? 1 : 0.4;
  for (const city of cities) {
    const d = s.districts[`${city}:suburb`]; if (!d) continue;
    const add = (have: number, target: number, push: () => void) => { for (let n = have; n < target; n++) if (luck.chance(some)) push(); };
    if (s.property) { fillOuterLand(s, city, luck, two, 0, some); add(s.property.listings.filter((l) => l.districtId === d.id && !l.pack).length, two, () => s.property!.listings.push(makeBuildingListing(s, city, luck, B.level, d))); }
    if (s.hotelGroup) add(B.hotels.filter((l) => l.districtId === d.id && !l.pack).length, 1, () => B.hotels.push(makeHotelListing(s, city, luck, B.level, d)));
  }
}

export function tickBrokers(s: GameState, say: Say): void {
  if (!s.property && !s.hotelGroup) return;
  const first = !s.brokers, B = (s.brokers ??= { level: 0, hotels: [], packages: [], last: s.week - PACK_PAUSE }), rng = Rng.fromSeed(s.seed, `brokers:${s.week}`), level = brokerLevel(s), up = level > B.level, L = BROKER_LEVELS[level]!;
  // Your name does not fade the week a hotel does badly: a level is lost only a good way below it.
  if (up || estateValue(s) < BROKER_LEVELS[B.level]!.need * 0.8) B.level = level;
  if (up && !first) say(`📞 ${L.label} now call you: more land, buildings and hotels for sale in every city.`, "good");
  B.hotels = B.hotels.filter((l) => l.pack || (l.weeksLeft -= 1) > 0);
  for (const p of B.packages) p.weeksLeft -= 1;
  for (const p of B.packages.filter((x) => x.weeksLeft <= 0)) {
    B.last = s.week;
    B.hotels = B.hotels.filter((x) => x.pack !== p.id);
    if (s.property) s.property.listings = s.property.listings.filter((x) => x.pack !== p.id);
    say(`📦 ${p.name} went to another buyer.`, "neutral");
  }
  B.packages = B.packages.filter((x) => x.weeksLeft > 0);
  // A new level shows at once; after that a free place fills up in a few weeks.
  const want = BROKER_LEVELS[B.level]!, fill = (have: number, target: number, add: () => void) => { for (let n = have; n < target; n++) if (up || first || rng.chance(0.4)) add(); };
  for (const city of s.cities) {
    const plots = s.landPlots.filter((p) => p.city === city && !isOuter(p)), mine = plots.filter(isHotelLand).length;
    if (s.property) {
      fill(plots.length - mine, want.land, () => s.landPlots.push(makeLandPlot(s, city, rng)));
      fill(s.property.listings.filter((l) => l.city === city && !l.pack && !isOuter(l)).length, want.buildings, () => s.property!.listings.push(makeBuildingListing(s, city, rng, B.level)));
    }
    if (s.hotelGroup) {
      fill(mine, want.hotelLand, () => s.landPlots.push(makeLandPlot(s, city, rng, true)));
      fill(B.hotels.filter((l) => l.city === city && !l.pack && !isOuter(l)).length, want.hotels, () => B.hotels.push(makeHotelListing(s, city, rng, B.level)));
    }
  }
  fillOuter(s, s.cities, Rng.fromSeed(s.seed, `outer-brokers:${s.week}`));
  if (!B.packages.length && s.week - B.last >= (s.crises?.now ? 3 : PACK_PAUSE) && rng.chance(want.packages)) makePackage(s, rng, say);
}
