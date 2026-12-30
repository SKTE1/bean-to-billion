import type { CityId, GameState } from "./types";

/** Three things that no single company builds in a normal life. Prices are in dollars, as everywhere in this file. */
export type MegaKind = "rail" | "isle" | "space";
export type Builder = "cheap" | "solid" | "best";
export type Fare = "low" | "normal" | "high";
export type IsleStyle = "beach" | "homes" | "port";
export interface PartDef { id: string; name: string; text: string; cost: number; weeks: number; /** This one must be open first. */ needs?: string }

export const MEGA_KINDS: MegaKind[] = ["rail", "isle", "space"];
export const MEGA: Record<MegaKind, { name: string; own: string; icon: string; emoji: string; headline: string; text: string; places: CityId[]; parts: PartDef[] }> = {
  rail: {
    name: "A high-speed railway", own: "The fast railway", icon: "train", emoji: "🚄", headline: "Lisbon to London without a plane", places: ["lisbon", "madrid", "paris", "brussels", "london"],
    text: "Five cities on one line, at 320 kilometres an hour. Every stretch earns by itself, and the longer the line, the more people take it",
    parts: [
      { id: "lisbon-madrid", name: "Lisbon to Madrid", text: "Flat, hot, and hardly a village in the way", cost: 7.5e9, weeks: 26 },
      { id: "madrid-paris", name: "Madrid to Paris", text: "Right through the mountains, with a tunnel of 38 kilometres", cost: 17e9, weeks: 40 },
      { id: "paris-brussels", name: "Paris to Brussels", text: "Short, busy, and every farmer has a lawyer", cost: 6e9, weeks: 20 },
      { id: "brussels-london", name: "Brussels to London", text: "Below the sea, where it is dark and rarely dry", cost: 14e9, weeks: 36 },
    ],
  },
  isle: {
    name: "An island of your own", own: "Your island", icon: "island", emoji: "🏝️", headline: "Land where there was only sea", places: ["dubai", "new_york", "los_angeles", "osaka", "lisbon"],
    text: "First a hill of sand in the sea, then streets, then people who pay to live or stay there",
    parts: [
      { id: "sand", name: "The sand", text: "Ships spray it from a pipe, day and night", cost: 5e9, weeks: 22 },
      { id: "shore", name: "Streets, water and a bridge", text: "Nobody buys a house without a tap", cost: 4e9, weeks: 16, needs: "sand" },
      { id: "east", name: "The east side", text: "The first buildings. From here on it earns", cost: 5e9, weeks: 18, needs: "shore" },
      { id: "west", name: "The west side", text: "The same again, on the side of the sunset", cost: 5e9, weeks: 18, needs: "shore" },
      { id: "tower", name: "The tower", text: "Something for the postcards, and for everything around it", cost: 4e9, weeks: 20, needs: "east" },
    ],
  },
  space: {
    name: "A spaceport", own: "Your spaceport", icon: "rocket", emoji: "🚀", headline: "The road up", places: ["sydney", "dubai", "los_angeles"],
    text: "Build rockets, sell the places in them, and stand next to the button when it counts to zero. Some of them come down again too soon",
    parts: [
      { id: "ground", name: "The launch pads", text: "A lot of concrete, far from anybody's windows", cost: 4e9, weeks: 18 },
      { id: "halls", name: "Halls and a control room", text: "Forty screens, and one big red button", cost: 5e9, weeks: 20, needs: "ground" },
      { id: "rocket", name: "The first rocket", text: "It lands on its own feet, most of the time. From here on you fly", cost: 8e9, weeks: 28, needs: "halls" },
      { id: "big", name: "The big rocket", text: "Tall as a cathedral, and it goes to the moon", cost: 13e9, weeks: 40, needs: "rocket" },
    ],
  },
};
export const partDef = (kind: MegaKind, id: string): PartDef => MEGA[kind].parts.find((p) => p.id === id)!;

/** What a place does to the price, and to what people pay there. */
export const PLACE: Partial<Record<CityId, { cost: number; pull: number; /** Launch days that go wrong because of the weather. */ sky?: number; text: string }>> = {
  dubai: { cost: 1, pull: 1.08, sky: 0.14, text: "They have done it before, and want another one" },
  new_york: { cost: 1.2, pull: 1.22, text: "Land is worth more here than anywhere, and so is sea" },
  los_angeles: { cost: 1.1, pull: 1.1, sky: 0.2, text: "Sun all year, and famous neighbours" },
  osaka: { cost: 1.02, pull: 0.98, text: "They have the ships and the people for it" },
  lisbon: { cost: 0.9, pull: 0.9, text: "Cheap to build, and quieter" },
  sydney: { cost: 0.95, pull: 1, sky: 0.24, text: "An empty coast, and a lot of sky" },
};

export const MEGA_BUILDERS: Record<Builder, { label: string; text: string; price: number; time: number; /** How much dearer and later it gets, from a good to a bad day. */ bad: [number, number] }> = {
  cheap: { label: "The cheapest", text: "They promise a lot, on one sheet of paper", price: 0.88, time: 1, bad: [0.1, 0.6] },
  solid: { label: "A solid one", text: "Three thick folders, and most of it is true", price: 1, time: 1, bad: [0, 0.3] },
  best: { label: "The best", text: "They say no twice, and then they do what they said", price: 1.16, time: 0.9, bad: [-0.02, 0.1] },
};

/** What the trains between two cities bring a week when both are on the line, in dollars before wear. */
const PAIRS: Record<string, number> = { "0-1": 11e6, "1-2": 21e6, "2-3": 15e6, "3-4": 29e6, "0-2": 4e6, "1-3": 6e6, "2-4": 14e6, "0-3": 1.5e6, "1-4": 8e6, "0-4": 2e6 };
export const RAIL_CITIES = MEGA.rail.places;
/** Every two cities you can go between without changing to something else, for a set of open stretches. */
export function railPairs(open: readonly string[]): { a: CityId; b: CityId; week: number }[] {
  const on = MEGA.rail.parts.map((p) => open.includes(p.id));
  return Object.entries(PAIRS).flatMap(([k, week]) => { const [a, b] = k.split("-").map(Number) as [number, number]; return on.slice(a, b).every(Boolean) ? [{ a: RAIL_CITIES[a]!, b: RAIL_CITIES[b]!, week }] : []; });
}
export const railWeek = (open: readonly string[]): number => railPairs(open).reduce((x, p) => x + p.week, 0);
export const FARES: Record<Fare, { label: string; week: number; guests: number; text: string }> = {
  low: { label: "Cheap", week: 0.72, guests: 0.045, text: "Full trains, and full terraces where they stop" },
  normal: { label: "Normal", week: 1, guests: 0.028, text: "Less than a plane, and faster than a car" },
  high: { label: "Dear", week: 1.08, guests: 0.012, text: "White tablecloths. Families take the car" },
};

export const ISLE_STYLES: Record<IsleStyle, { label: string; icon: string; text: string; week: number; /** A part of the price that comes back at once, when people buy. */ sold: number; swing: number; guests: number }> = {
  beach: { label: "Holidays", icon: "sun", text: "Hotels and beaches. A lot in summer and in good years, much less in bad ones", week: 1.14, sold: 0, swing: 1.8, guests: 0.07 },
  homes: { label: "Homes", icon: "home", text: "You sell the houses, and get half of the money back at once. Less a week after that", week: 0.58, sold: 0.5, swing: 0.6, guests: 0.05 },
  port: { label: "A harbour", icon: "crane", text: "Ships and halls. Not pretty, and always the same", week: 1, sold: 0, swing: 0.35, guests: 0.02 },
};
/** What the open parts of an island bring a week, in dollars before wear. */
export function isleWeek(open: readonly string[], style: IsleStyle, city: CityId): number {
  const sides = (open.includes("east") ? 22e6 : 0) + (open.includes("west") ? 20e6 : 0);
  return sides ? (sides * (open.includes("tower") ? 1.2 : 1) + (open.includes("tower") ? 7e6 : 0)) * ISLE_STYLES[style].week * (PLACE[city]?.pull ?? 1) : 0;
}

/** Who wants to go up, and what they pay. */
export interface Cargo { id: string; name: string; icon: string; text: string; pay: number; big?: true; people?: true; /** Only once. */ first?: true }
export const CARGO: Cargo[] = [
  { id: "sats", name: "Forty satellites", icon: "signal", text: "Internet for ships and islands", pay: 185e6 },
  { id: "rain", name: "A weather satellite", icon: "cloud", text: "It will finally know when it rains", pay: 155e6 },
  { id: "food", name: "Food for the space station", icon: "bread", text: "And one birthday cake", pay: 205e6 },
  { id: "tour", name: "Six tourists", icon: "smile", text: "A dentist, two sisters and three people who made an app", pay: 270e6, people: true },
  { id: "room", name: "A room for the space station", icon: "home", text: "With the largest window ever sent up", pay: 540e6, big: true },
  { id: "eye", name: "A telescope", icon: "search", text: "Twenty years of work of nine hundred people", pay: 610e6, big: true },
  { id: "moon", name: "A house for the moon", icon: "moon", text: "In parts, with a very thick manual", pay: 760e6, big: true },
  { id: "walk", name: "Four people to the moon", icon: "flag", text: "The whole world will look", pay: 1.35e9, big: true, people: true, first: true },
];
/** What one launch costs, and what a lost rocket costs. */
export const FLIGHT = { small: { cost: 85e6, lost: 260e6, risk: 0.13 }, big: { cost: 200e6, lost: 620e6, risk: 0.16 } } as const;

/** Money the company must be worth before anybody listens. */
export const MEGA_MIN_VALUE = 10e9;

/** Asked thousands of times a week, and it only changes when something opens. */
const guestsKnown = new WeakMap<object, { at: string; x: Partial<Record<CityId, number>> }>();
/** More visitors in the cities that got something nobody else has. 1 = as always. */
export function megaGuests(s: Pick<GameState, "mega">, city: CityId): number {
  const all = s.mega?.projects;
  if (!all?.length) return 1;
  let at = ""; for (const p of all) { at += `${p.kind}${p.city}${p.fare ?? ""}${p.style ?? ""}`; for (const q of p.parts) at += q.opened === undefined ? "-" : "+"; }
  let known = guestsKnown.get(all);
  if (known?.at !== at) guestsKnown.set(all, (known = { at, x: {} }));
  return (known.x[city] ??= countGuests(s, city));
}
function countGuests(s: Pick<GameState, "mega">, city: CityId): number {
  let x = 1;
  for (const p of s.mega?.projects ?? []) {
    const open = p.parts.filter((q) => q.opened !== undefined).map((q) => q.id);
    if (p.kind === "rail" && railPairs(open).some((q) => q.a === city || q.b === city)) x += FARES[p.fare ?? "normal"].guests * (open.length > 2 ? 1.3 : 1);
    if (p.kind === "isle" && p.city === city && open.includes("east")) x += ISLE_STYLES[p.style ?? "port"].guests * (open.includes("tower") ? 1.3 : 1);
    if (p.kind === "space" && p.city === city && open.includes("rocket")) x += 0.03;
  }
  return x;
}
/** People who take your train instead of a plane between two cities: what is left for airlines. */
export function planeStays(s: Pick<GameState, "mega">, a: CityId, b: CityId): number {
  const p = s.mega?.projects.find((x) => x.kind === "rail");
  return p && railPairs(p.parts.filter((q) => q.opened !== undefined).map((q) => q.id)).some((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a)) ? 0.68 : 1;
}
