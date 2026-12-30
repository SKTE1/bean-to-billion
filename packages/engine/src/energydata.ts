import { CRISES, crisisNow } from "./crisisdata";
import type { CityId, GameState } from "./types";

/** Everything about energy that does not change: the ground you drill in, the places, what the sun and the wind do in the ten cities, and the others. */

// ───────────────────────── The price of oil ─────────────────────────

/** `s.oil.price` 1 is this many dollars for a barrel. With the shocks it is a little more over the years. */
export const BARREL = 62, OVER_YEARS = 1.16;
/** What people call the usual price, for oil and for what planes burn: half of all weeks are cheaper, half are dearer. */
export const USUAL_OIL = 1.12;
export interface OilState { price: number; past: number[]; /** A shock holds the price up (or down) here until that week. */ held?: { at: number; until: number }; /** The last time it jumped, by how much (a logarithm), and why. */ jump?: { week: number; x: number; why?: "meet" | "flood" } }
/** Closing the tap keeps the oil, but you sell it years later: measured over many worlds it only pays when a barrel is this cheap, in dollars. */
export const TAP = { shut: 40, open: 46 } as const;
export const oilPrice = (s: Pick<GameState, "oil">): number => s.oil?.price ?? 1;
/** How cheap (below zero) or dear (above zero) oil has been lately, the last weeks counting most. A few better weeks in between hardly change it. */
export function oilLean(s: Pick<GameState, "oil">): number {
  let m = 0; for (const x of s.oil?.past ?? []) m += (Math.log(x / USUAL_OIL) - m) / 34;
  return m;
}
/** The world burns less oil because of what happens now: 1 is as always. */
export const oilBurns = (s: Pick<GameState, "crises" | "week">): number => { const c = crisisNow(s); return c ? 1 - (1 - (CRISES[c.kind].burns ?? 1)) * c.depth : 1; };
/**
 * Where the price goes when nothing happens, and how fast. After a cheap year too many wells are closed, so it goes past the usual
 * price; after a dear year there are too many. So cheap and dear follow each other. In bad times the world burns less.
 */
export function oilPull(s: Pick<GameState, "oil" | "crises" | "week" | "economy">): { to: number; part: number } {
  const burns = oilBurns(s), lean = Math.max(-0.4, Math.min(0.4, oilLean(s) * (burns < 1 ? 0.4 : 1.5)));
  // Factories and planes burn more in good years, and less in a recession.
  return { to: 1.1 * burns * (1 + 0.07 * ((s.economy?.world ?? 0.3) - 0.3)) * Math.exp(-lean), part: 0.045 };
}
/** What a barrel costs over the coming year, as people who trade it see it. In a shock they expect it to stay dear. */
export const oilYear = (s: Pick<GameState, "oil">): number => (s.oil?.held ? 1.5 : 1.143 * Math.pow(oilPrice(s), 0.156) * Math.exp(-0.457 * Math.max(-0.35, Math.min(0.35, oilLean(s)))));
/** The price of oil next to the usual price. */
export const oilRel = (s: Pick<GameState, "oil">): number => (s.oil ? oilPrice(s) / USUAL_OIL : 1);
/** The same for who buys it by contract: power and transport follow in about eight weeks. */
export function oilLately(s: Pick<GameState, "oil">): number {
  const p = s.oil?.past.slice(-8) ?? [];
  return p.length ? p.reduce((a, b) => a + b, 0) / p.length / USUAL_OIL : oilRel(s);
}
/** Dear oil leaves less for everything else, all over the world. */
export const oilDrag = (s: Pick<GameState, "oil">): number => -0.13 * Math.max(-0.6, Math.min(1.2, oilLately(s) - 1));

export const perBarrel = (s: Pick<GameState, "oil">): number => Math.round(oilPrice(s) * BARREL);

// ───────────────────────── Oil ─────────────────────────

export type GroundId = "desert" | "coast" | "deep" | "ice";
export interface Ground {
  name: string; text: string; /** Metres of each of the three layers. */ layers: [number, number, number];
  /** How often there is oil, and how much: millions of barrels for a group worth ten billion. */ chance: number; size: number;
  /** In dollars, for that group: the first hole, and what a barrel costs to reach and to bring up. */ drill: number; build: number; lift: number;
  /** The part of what is left that the country keeps. */ state: number;
  /** Weeks to drill the first layer, and to build on it. */ weeks: number; works: number;
  /** A spill, in a normal week, and how much people mind oil from here. */ spill: number; dirt: number;
}
export const GROUNDS: Record<GroundId, Ground> = {
  desert: { name: "Desert", text: "Cheap and quick, but the country keeps most of it", layers: [1_600, 2_500, 3_400], chance: 0.46, size: 45, drill: 26e6, build: 11.5, lift: 13.5, state: 0.55, weeks: 4, works: 24, spill: 0.00025, dirt: 0.55 },
  coast: { name: "Shallow sea", text: "A steel platform on legs, close to land", layers: [2_100, 3_200, 4_300], chance: 0.41, size: 110, drill: 78e6, build: 14, lift: 18, state: 0.42, weeks: 5, works: 32, spill: 0.0006, dirt: 0.9 },
  deep: { name: "Deep sea", text: "Two kilometres of water first. Big, dear and hard to reach", layers: [3_800, 5_100, 6_400], chance: 0.37, size: 320, drill: 215e6, build: 14.5, lift: 21, state: 0.34, weeks: 7, works: 42, spill: 0.0009, dirt: 1 },
  ice: { name: "Under the ice", text: "The largest fields there are left. Nobody wants you there", layers: [2_900, 4_000, 5_300], chance: 0.3, size: 600, drill: 410e6, build: 16, lift: 24, state: 0.24, weeks: 8, works: 52, spill: 0.0013, dirt: 1.7 },
};
export const GROUND_IDS = Object.keys(GROUNDS) as GroundId[];
/** Oil lies in one of three layers; deeper there is more of it. The next layers are cheaper: the hole is there already. */
export const LAYERS = { in: [0.5, 0.3, 0.2], more: [1, 1.35, 1.8], cost: [1, 0.4, 0.5], weeks: [1, 0.6, 0.6] } as const;
/** What a study says when there is oil, and when there is none; and what the mud says after a dry layer. */
export const STUDY = { yes: 0.8, no: 0.25, cost: 0.16, weeks: 3 } as const, MUD = { yes: 0.7, no: 0.2 } as const;

/** Places where oil may lie. The names are made up by the people who drill there. */
export const PLACES: { id: string; name: string; where: string; ground: GroundId; at: [lat: number, lon: number] }[] = [
  { id: "moon", name: "Copper Moon", where: "the Sahara", ground: "desert", at: [27, 8] }, { id: "camel", name: "Sleeping Camel", where: "Arabia", ground: "desert", at: [21, 50] },
  { id: "salt", name: "Salt Lake Road", where: "Central Asia", ground: "desert", at: [43, 58] }, { id: "ranch", name: "Widow's Ranch", where: "Texas", ground: "desert", at: [32, -102] },
  { id: "gibber", name: "Red Kettle", where: "the Outback", ground: "desert", at: [-26, 134] }, { id: "pampa", name: "Long Wind", where: "Patagonia", ground: "desert", at: [-40, -68] },
  { id: "tom", name: "Old Tom", where: "the North Sea", ground: "coast", at: [57.5, 2] }, { id: "light", name: "Lighthouse", where: "the Gulf of Mexico", ground: "coast", at: [28, -91] },
  { id: "mango", name: "Mango", where: "West Africa", ground: "coast", at: [3, 5] }, { id: "pearl", name: "Black Pearl", where: "the Persian Gulf", ground: "coast", at: [26.5, 52] },
  { id: "lantern", name: "Paper Lantern", where: "the South China Sea", ground: "coast", at: [8, 108] }, { id: "albatross", name: "Albatross", where: "south of Australia", ground: "coast", at: [-39.5, 147] },
  { id: "samba", name: "Slow Samba", where: "off Brazil", ground: "deep", at: [-25, -41] }, { id: "whale", name: "Blue Whale", where: "off Angola", ground: "deep", at: [-9, 9.5] },
  { id: "storm", name: "Stormwatch", where: "west of Shetland", ground: "deep", at: [61, -7] }, { id: "turtle", name: "Turtle", where: "off Guyana", ground: "deep", at: [9, -55] },
  { id: "dhow", name: "Lost Dhow", where: "off East Africa", ground: "deep", at: [-9, 43] }, { id: "coral", name: "Deep Coral", where: "north-west of Australia", ground: "deep", at: [-17, 117] },
  { id: "bear", name: "White Bear", where: "Greenland", ground: "ice", at: [73, -20] }, { id: "north", name: "Last Light", where: "the Barents Sea", ground: "ice", at: [74, 35] },
  { id: "seal", name: "Grey Seal", where: "northern Alaska", ground: "ice", at: [71, -150] }, { id: "aurora", name: "Aurora", where: "northern Canada", ground: "ice", at: [72, -115] },
];

// ───────────────────────── Power ─────────────────────────

export type PlantId = "sun" | "wind" | "atom";
export interface PlantType {
  name: string; one: string; text: string; /** Megawatts of one block, and its price in dollars for a megawatt. */ mw: number; price: number;
  weeks: number; /** Dollars a year to run a megawatt, and how many years it lasts. */ run: number; years: number;
}
export const PLANTS: Record<PlantId, PlantType> = {
  sun: { name: "Sun park", one: "a sun park", text: "Quick to build and hardly any work. Nothing at night", mw: 300, price: 1.12e6, weeks: 24, run: 14_000, years: 25 },
  wind: { name: "Wind park", one: "a wind park", text: "Tall as a church, and best where it storms", mw: 500, price: 2.3e6, weeks: 40, run: 46_000, years: 25 },
  atom: { name: "Nuclear plant", one: "a nuclear plant", text: "Day and night, for half a century. The city has to want it, and it is never ready in time", mw: 1_600, price: 4.6e6, weeks: 130, run: 128_000, years: 45 },
};
export const PLANT_IDS = Object.keys(PLANTS) as PlantId[];
/** Dollars for a megawatt hour in an ordinary city. */
export const POWER_USUAL = 80;
/** Which part of the time a plant makes power, how many blocks fit, what power costs next to other cities, and how a city thinks of nuclear power. */
export const CITY_POWER: Record<CityId, { sun: number; wind: number; atom: number; fit: Record<PlantId, number>; price: number; likes: number }> = {
  lisbon: { sun: 0.26, wind: 0.36, atom: 0.91, fit: { sun: 4, wind: 2, atom: 1 }, price: 1, likes: 0.3 },
  madrid: { sun: 0.27, wind: 0.29, atom: 0.91, fit: { sun: 5, wind: 2, atom: 1 }, price: 0.96, likes: 0.45 },
  brussels: { sun: 0.12, wind: 0.43, atom: 0.91, fit: { sun: 2, wind: 3, atom: 1 }, price: 1.08, likes: 0.5 },
  osaka: { sun: 0.17, wind: 0.36, atom: 0.91, fit: { sun: 2, wind: 3, atom: 1 }, price: 1.1, likes: 0.35 },
  dubai: { sun: 0.31, wind: 0.2, atom: 0.91, fit: { sun: 6, wind: 1, atom: 2 }, price: 0.86, likes: 0.9 },
  paris: { sun: 0.14, wind: 0.36, atom: 0.92, fit: { sun: 2, wind: 3, atom: 2 }, price: 0.92, likes: 0.8 },
  sydney: { sun: 0.27, wind: 0.37, atom: 0.91, fit: { sun: 5, wind: 3, atom: 1 }, price: 0.98, likes: 0.25 },
  london: { sun: 0.11, wind: 0.46, atom: 0.92, fit: { sun: 1, wind: 4, atom: 2 }, price: 1.18, likes: 0.6 },
  los_angeles: { sun: 0.28, wind: 0.27, atom: 0.91, fit: { sun: 5, wind: 1, atom: 1 }, price: 1.12, likes: 0.3 },
  new_york: { sun: 0.17, wind: 0.42, atom: 0.92, fit: { sun: 2, wind: 3, atom: 2 }, price: 1.06, likes: 0.5 },
};
/** Chips of the first kind that one megawatt keeps running, and the part of their power bill that is left when it comes from a plant of your own. */
export const CHIPS_PER_MW = 300, OWN_POWER = 0.65;

// ───────────────────────── What people think ─────────────────────────

/** 0.55 = nobody thinks anything of it. Oil pulls it down, wind and sun push it up, and a spill costs years. */
export const PLAIN_IMAGE = 0.55;
/** More or fewer guests in cafés, restaurants and stores: a small energy company hardly counts. */
export function energyGuests(s: Pick<GameState, "energy">): number {
  const e = s.energy;
  return e ? 1 + (e.image - PLAIN_IMAGE) * 0.14 * Math.min(1, e.weight) : 1;
}

/** The others, from the biggest down, with what they sell in a week in dollars. All made up. */
export const ENERGY_FIRMS: { id: string; name: string; color: string; week: number }[] = [
  { id: "crown", name: "Crown Petroleum", color: "#a3303a", week: 6_800e6 }, { id: "desert", name: "Desert Star", color: "#b0812c", week: 5_100e6 },
  { id: "atlas", name: "Atlas Oil", color: "#3a4fa3", week: 3_600e6 }, { id: "bluebird", name: "Bluebird Energy", color: "#2b7fb8", week: 2_300e6 },
  { id: "polder", name: "Polder Power", color: "#d98026", week: 1_300e6 }, { id: "fjord", name: "Fjord & Sons", color: "#2f8f7d", week: 720e6 },
  { id: "volta", name: "Volta", color: "#8a5fb5", week: 380e6 }, { id: "sunday", name: "Sunday Sun", color: "#d9a441", week: 170e6 },
  { id: "breeze", name: "Breeze", color: "#4a8a35", week: 70e6 }, { id: "candle", name: "Candle & Co", color: "#8a5a2b", week: 20e6 },
];
