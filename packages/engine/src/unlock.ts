import { AI_MIN_VALUE } from "./ai";
import { AIR_MIN_VALUE } from "./air";
import { casesToAnswer } from "./cases";
import { SPORTS_MIN_VALUE } from "./clubs";
import { ENERGY_MIN_VALUE } from "./energy";
import { FUND_MIN_VALUE } from "./funds";
import { HOTELS_MIN_VALUE } from "./hotel";
import { INDUSTRY_MIN_VALUE } from "./industry";
import { suitsToAnswer } from "./legal";
import { MEGA_MIN_VALUE } from "./megadata";
import { cents, type Cents } from "./money";
import { valuation } from "./ownership";
import { PROPERTY_MIN_VALUE } from "./property";
import { DINING_MIN_VALUE } from "./restaurant";
import { STORES_MIN_VALUE } from "./stores";
import type { GameState } from "./types";
import { partOpen, type PartId } from "./unlockdata";

/**
 * Parts of the game that appear one after the other. A new player starts with cafés and a bank; everything else shows up
 * when the company is big enough to do something with it, and then stays for good. This is about what you see: the rules
 * for starting a company are where they always were. A game from before this (no `parts`) shows everything.
 */
export type PartDecision = { type: "partSeen" };

interface PartDef {
  name: string;
  /** What it is, for somebody who never saw it. */
  line: string;
  /** Worth of your company, as for starting it. */ worth?: Cents;
  /** Cafés you run. */ cafes?: number;
  /** You already have it, or it needs you now. */ now: (s: GameState) => boolean;
}

export const EXCHANGE_SHOWS: Cents = cents(500_000), HUB_SHOWS: Cents = cents(2_000_000), ROASTERY_SHOWS = 3;

// The numbers of the companies are read when they are needed: their files may load after this one.
const DEFS: Record<PartId, () => PartDef> = {
  law: () => ({ name: "Law firm", line: "Somebody did you wrong? Settle, or take them to court.", now: (s) => casesToAnswer(s).length + suitsToAnswer(s).length > 0 || !!s.politics }),
  roastery: () => ({ name: "Roastery", line: "With more cafés it pays to roast your own beans, and to sell them.", cafes: ROASTERY_SHOWS, now: (s) => !!s.supply?.roastery || (s.supply?.farms.length ?? 0) > 0 }),
  exchange: () => ({ name: "Stock exchange", line: "Buy a piece of other companies. The Daily Roast tells you why their shares move.", worth: EXCHANGE_SHOWS, now: (s) => Object.values(s.exchange?.companies ?? {}).some((c) => (c.holders[s.holdingId] ?? 0) > 0) || !!s.ownListing }),
  dining: () => ({ name: "Restaurants", line: "From a bistro to fine dining, with a chef who makes the name.", worth: DINING_MIN_VALUE, now: (s) => !!s.dining }),
  hub: () => ({ name: "Startup hub", line: "Founders look for money. Buy in early, and hope that one gets huge.", worth: HUB_SHOWS, now: (s) => Object.values(s.startups ?? {}).some((x) => (x.shareholders[s.holdingId] ?? 0) + (x.shareholders[s.mainCompanyId] ?? 0) > 0) }),
  property: () => ({ name: "Property", line: "Buy land and buildings, and live from the rent. One day even a monument.", worth: PROPERTY_MIN_VALUE, now: (s) => !!s.property }),
  stores: () => ({ name: "Stores", line: "Whole chains of supermarkets and shops, or a brand of your own.", worth: STORES_MIN_VALUE, now: (s) => !!s.storeGroup }),
  funds: () => ({ name: "Fund house", line: "Invest the money of others, and get paid for it.", worth: FUND_MIN_VALUE, now: (s) => !!s.fundHouse }),
  hotels: () => ({ name: "Hotels", line: "Design your own, from two stars to five.", worth: HOTELS_MIN_VALUE, now: (s) => !!s.hotelGroup }),
  sports: () => ({ name: "Sports clubs", line: "Own the club the whole city shouts for.", worth: SPORTS_MIN_VALUE, now: (s) => !!s.sportGroup }),
  ai: () => ({ name: "AI lab", line: "Build a model that can take on the big labs.", worth: AI_MIN_VALUE, now: (s) => !!s.ai }),
  air: () => ({ name: "Airline", line: "Draw a line between two cities, and planes start to fly.", worth: AIR_MIN_VALUE, now: (s) => !!s.air }),
  energy: () => ({ name: "Energy", line: "Oil, wind and sun: everything you own needs power.", worth: ENERGY_MIN_VALUE, now: (s) => !!s.energy }),
  industry: () => ({ name: "Factories", line: "Make the things your own companies use, and sell the rest.", worth: INDUSTRY_MIN_VALUE, now: (s) => !!s.industry }),
  mega: () => ({ name: "Big plans", line: "A fast train, an island, a spaceport.", worth: cents(MEGA_MIN_VALUE), now: (s) => !!s.mega }),
};
/** In the order in which they come. */
export const PART_IDS = Object.keys(DEFS) as PartId[];
export const partInfo = (id: PartId): Omit<PartDef, "now"> & { id: PartId } => { const { now: _, ...d } = DEFS[id](); return { id, ...d }; };

const cafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status !== "closed").length;
const bigEnough = (s: GameState, id: PartId, worth: Cents): boolean => { const d = DEFS[id](); return (d.worth !== undefined && worth >= d.worth) || (d.cafes !== undefined && cafes(s) >= d.cafes); };

/** Every week: what appears now. What you have or what needs you comes at once; of the rest one a week, so that you can look at each. */
export function tickParts(s: GameState): void {
  if (!s.parts) return;
  const worth = valuation(s).equity, left = PART_IDS.filter((id) => !(id in s.parts!)), ready = left.filter((id) => DEFS[id]().now(s)), next = left.find((id) => !ready.includes(id) && bigEnough(s, id, worth));
  for (const id of next ? [...ready, next] : ready) { s.parts[id] = s.week; s.partsNew = [...(s.partsNew ?? []), id]; }
}
/** What you just started or bought shows at once, also in the middle of a week. It needs no popup: you did it yourself. */
export function openOwned(s: GameState): void { if (s.parts) for (const id of PART_IDS) if (!(id in s.parts) && DEFS[id]().now(s)) s.parts[id] = s.week; }
/** You saw the first of them. */
export function applyPart(s: GameState): string | null { s.partsNew = s.partsNew?.slice(1); if (!s.partsNew?.length) delete s.partsNew; return null; }

export interface PartAhead { id: PartId; name: string; line: string; /** What it takes, and how far you are. */ worth?: Cents; cafes?: number; have: number; share: number }
/** What still comes, the nearest first. The law firm is a surprise: it comes with the first case. */
export function partsAhead(s: GameState): PartAhead[] {
  const worth = valuation(s).equity, n = cafes(s);
  return PART_IDS.filter((id) => id !== "law" && !partOpen(s, id)).map((id) => { const d = partInfo(id), have = d.worth !== undefined ? worth : n; return { ...d, have, share: Math.min(1, have / (d.worth ?? d.cafes ?? 1)) }; });
}
