import type { Cents } from "./money";
import type { CityId, GameState } from "./types";

/** Everything about flying that does not change: the planes, the airports of the ten cities, the distances and the others in the air. */

export type PlaneId = "swift" | "merlin" | "heron" | "condor";
export type AirStyle = "budget" | "normal" | "luxury";
export type PlaneHow = "new" | "used" | "lease";

export interface PlaneType {
  name: string; text: string; seats: number; /** Kilometres. */ range: number;
  /** In dollars: what a new one costs, fuel for a kilometre at the usual price, the crew and the mechanics for an hour. */
  price: number; fuel: number; crew: number; upkeep: number;
  /** Weeks before the first one of an order comes out of the factory. */ weeks: number;
}
export const PLANES: Record<PlaneId, PlaneType> = {
  swift: { name: "Swift", text: "Small and quick, for short hops", seats: 112, range: 3_200, price: 44e6, fuel: 3.1, crew: 1_250, upkeep: 760, weeks: 10 },
  merlin: { name: "Merlin", text: "The workhorse, up to an ocean away", seats: 188, range: 6_300, price: 94e6, fuel: 4.2, crew: 1_750, upkeep: 1_020, weeks: 14 },
  heron: { name: "Heron", text: "Reaches every city in the world", seats: 304, range: 18_500, price: 238e6, fuel: 7.7, crew: 2_750, upkeep: 1_800, weeks: 20 },
  condor: { name: "Condor", text: "A giant, for the busiest long routes", seats: 492, range: 13_500, price: 372e6, fuel: 11.6, crew: 3_900, upkeep: 2_900, weeks: 28 },
};
export const PLANE_IDS = Object.keys(PLANES) as PlaneId[];

/** What kind of airline you are. Cheap seats sell best on short flights, comfort on long ones. */
export const AIR_STYLES: Record<AirStyle, { label: string; text: string; seats: number; fare: number; care: number; crew: number; name: number; /** How much people look at the price: the lower, the fewer stay away from a dear ticket. */ feel: number; /** How much more your name counts than at another airline: dear tickets are for a name people trust. */ trust: number; /** The boss never asks less than this part of the usual price: comfort is not sold for next to nothing. */ least: number; near: number; far: number }> = {
  budget: { label: "Low fares", text: "Full planes and small prices. At its best on short flights", seats: 1.14, fare: 0.8, care: 0.45, crew: 0.9, name: 0.42, feel: 1.9, trust: 0, least: 0.6, near: 1.55, far: 0.95 },
  normal: { label: "For everybody", text: "Something of everything, good on every distance", seats: 1, fare: 1, care: 1, crew: 1, name: 0.56, feel: 1.9, trust: 0, least: 0.6, near: 1, far: 1 },
  luxury: { label: "Comfort", text: "Fewer seats, better service, dear tickets. Needs a loved name and long flights", seats: 0.72, fare: 1.6, care: 4, crew: 1.18, name: 0.72, feel: 1.7, trust: 0.4, least: 0.8, near: 0.52, far: 0.9 },
};

/** The colours of your planes. */
export const LIVERIES: { id: string; a: string; b: string }[] = [
  { id: "sea", a: "#1f6f8b", b: "#f2b441" }, { id: "cherry", a: "#b8323f", b: "#f4e3c8" }, { id: "forest", a: "#2f6b4f", b: "#e8c468" },
  { id: "plum", a: "#5b3f8c", b: "#f29f8f" }, { id: "night", a: "#24324f", b: "#d9a441" }, { id: "sunset", a: "#d9632f", b: "#24485e" },
];

/** Where the airport lies, how much it draws, how many people pass there in a year (millions) and what the right to one more take-off a week costs (dollars). */
export const AIRPORTS: Record<CityId, { at: [lat: number, lon: number]; pull: number; /** Millions of passengers a year. */ pax: number; /** What one of them brings, against an ordinary airport: long flights and big spenders. */ rich: number; slot: number; /** Free places a week, on average. */ frees: number }> = {
  lisbon: { at: [38.7, -9.1], pull: 0.72, pax: 33, rich: 0.95, slot: 0.35e6, frees: 7 },
  madrid: { at: [40.4, -3.7], pull: 0.95, pax: 58, rich: 1, slot: 0.45e6, frees: 8 },
  brussels: { at: [50.8, 4.4], pull: 0.68, pax: 25, rich: 0.92, slot: 0.4e6, frees: 7 },
  osaka: { at: [34.7, 135.5], pull: 0.95, pax: 31, rich: 1, slot: 0.6e6, frees: 6 },
  dubai: { at: [25.2, 55.3], pull: 1.25, pax: 86, rich: 1.2, slot: 0.6e6, frees: 8 },
  paris: { at: [48.9, 2.4], pull: 1.25, pax: 70, rich: 1.2, slot: 0.9e6, frees: 5 },
  sydney: { at: [-33.9, 151.2], pull: 0.9, pax: 41, rich: 1.05, slot: 0.6e6, frees: 5 },
  london: { at: [51.5, -0.1], pull: 1.5, pax: 81, rich: 1.32, slot: 1.6e6, frees: 3 },
  los_angeles: { at: [34, -118.2], pull: 1.2, pax: 76, rich: 1.15, slot: 0.9e6, frees: 5 },
  new_york: { at: [40.7, -74], pull: 1.5, pax: 63, rich: 1.32, slot: 1.3e6, frees: 4 },
};

/** The others in the air, from the biggest down: passengers a week. All made up. */
export const AIRLINES: { id: string; name: string; home: CityId; color: string; pax: number }[] = [
  { id: "union", name: "Grand Union Air", home: "new_york", color: "#3a4fa3", pax: 1_250_000 },
  { id: "tern", name: "Silver Tern", home: "london", color: "#6b7a8f", pax: 930_000 },
  { id: "lantern", name: "Gulf Lantern", home: "dubai", color: "#b0812c", pax: 720_000 },
  { id: "chanson", name: "Air Chanson", home: "paris", color: "#c2556b", pax: 530_000 },
  { id: "pelican", name: "Pelican Pacific", home: "los_angeles", color: "#2f8f7d", pax: 380_000 },
  { id: "siesta", name: "Siesta Jet", home: "madrid", color: "#d98026", pax: 260_000 },
  { id: "paper", name: "Paper Crane", home: "osaka", color: "#a34a86", pax: 170_000 },
  { id: "kite", name: "Southern Kite", home: "sydney", color: "#4a8a35", pax: 105_000 },
  { id: "saudade", name: "Saudade Air", home: "lisbon", color: "#2b7fb8", pax: 58_000 },
  { id: "waffle", name: "Flying Waffle", home: "brussels", color: "#8a5a2b", pax: 24_000 },
];

const rad = (x: number) => (x * Math.PI) / 180;
/** Kilometres between two cities, as the crow flies. */
export function kmBetween(a: CityId, b: CityId): number {
  const [la, oa] = AIRPORTS[a].at, [lb, ob] = AIRPORTS[b].at;
  const h = Math.sin(rad(lb - la) / 2) ** 2 + Math.cos(rad(la)) * Math.cos(rad(lb)) * Math.sin(rad(ob - oa) / 2) ** 2;
  return Math.round(12_742 * Math.asin(Math.sqrt(h)));
}
/** Hours from gate to gate. */
export const hoursFor = (km: number): number => km / 860 + 0.7;
/** One-way flights one plane makes in a week. */
export const flightsFor = (km: number): number => { const h = hoursFor(km); return 112 / (h + 0.6 + 0.08 * h); };
/** The usual price of a ticket, in dollars. */
export const usualFare = (km: number): number => 48 + 0.082 * km;
/** People who fly between two cities in a week, both ways together. Under 700 kilometres most take the train. */
export function flyersBetween(a: CityId, b: CityId): number {
  const km = kmBetween(a, b);
  return Math.round(44_000 * AIRPORTS[a].pull * AIRPORTS[b].pull * (km < 700 ? 0.55 : 1) / (1 + (km / 7_000) ** 1.25));
}

/** More visitors come to a city you fly to, and most of all where the airport is yours: for cafés, restaurants, hotels and sights. 1 = as always. */
export function airGuests(s: Pick<GameState, "air">, city: CityId): number {
  const a = s.air;
  if (!a) return 1;
  const flown = a.routes.reduce((x, r) => x + (r.a === city || r.b === city ? (r.last?.pax ?? 0) / 2 : 0), 0), full = 26_000 * AIRPORTS[city].pull;
  return 1 + 0.07 * (1 - Math.exp((-1.6 * flown) / full)) + (a.airports[city] ? airportPull(a.airports[city]!) : 0);
}

/** What an airport of your own adds to the visitors of its city. */
export const airportPull = (p: { halls: number; runways: number; train?: true }): number => 0.008 + 0.007 * p.halls + 0.005 * p.runways + (p.train ? 0.01 : 0);

export const money = (x: number): Cents => Math.round(x * 100);
