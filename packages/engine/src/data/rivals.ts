import type { CityId, DistrictKind, RivalArchetype } from "../types";

/** Fictional rival coffee chains. All names are original. */
export interface RivalChainDef {
  id: string;
  name: string;
  archetype: RivalArchetype;
  tagline: string;
  color: string;
  /** Coffee quality 0..1 (district rivals average ~0.5). */
  quality: number;
  /** Price vs. city norm. */
  priceIndex: number;
  /** Brand awareness when the chain is first seen in a city. */
  brand: number;
  cities: CityId[];
  /** Stores per city at game start (before the city's size factor). */
  storesPerCity: number;
  /** Preferred district kinds when opening stores. */
  likes: DistrictKind[];
}

const ALL: CityId[] = ["lisbon", "madrid", "brussels", "paris", "london", "dubai", "osaka", "sydney", "new_york", "los_angeles"];

export const RIVAL_CHAINS: RivalChainDef[] = [
  {
    id: "lantern", name: "Lantern Coffee", archetype: "giant", tagline: "The global giant on every corner.",
    color: "#2f6f5e", quality: 0.52, priceIndex: 1.08, brand: 0.72, cities: ALL, storesPerCity: 4,
    likes: ["shopping", "business", "old_town"],
  },
  {
    id: "rocket", name: "Rocket Roast", archetype: "aggressive", tagline: "Fast, loud and happy to start a price war.",
    color: "#d0482c", quality: 0.46, priceIndex: 0.92, brand: 0.5,
    cities: ["lisbon", "madrid", "brussels", "paris", "london", "sydney", "new_york", "los_angeles"], storesPerCity: 3,
    likes: ["business", "shopping", "university"],
  },
  {
    id: "penny", name: "Penny Cup", archetype: "budget", tagline: "Coffee for a coin. Nobody beats them on price.",
    color: "#c99a1c", quality: 0.36, priceIndex: 0.76, brand: 0.48,
    cities: ["lisbon", "madrid", "brussels", "paris", "london", "dubai"], storesPerCity: 3,
    likes: ["university", "residential", "shopping", "suburb"],
  },
  {
    id: "noir", name: "Maison Noir", archetype: "premium", tagline: "Marble counters, velvet chairs, steep prices.",
    color: "#2b2b33", quality: 0.7, priceIndex: 1.32, brand: 0.5,
    cities: ["paris", "brussels", "london", "dubai", "new_york", "osaka"], storesPerCity: 2,
    likes: ["old_town", "business", "shopping"],
  },
  {
    id: "grove", name: "Grove & Grain", archetype: "specialty", tagline: "Third-wave roasters with a cult following.",
    color: "#6b8f3a", quality: 0.78, priceIndex: 1.18, brand: 0.42,
    cities: ["lisbon", "brussels", "london", "sydney", "new_york", "los_angeles", "osaka"], storesPerCity: 2,
    likes: ["old_town", "university", "residential"],
  },
  {
    id: "kumo", name: "Kissa Kumo", archetype: "specialty", tagline: "Osaka's hand-drip institution.",
    color: "#5a6fa8", quality: 0.76, priceIndex: 1.12, brand: 0.62, cities: ["osaka"], storesPerCity: 3,
    likes: ["old_town", "residential", "shopping"],
  },
  {
    id: "oasis", name: "Oasis Brew", archetype: "premium", tagline: "Dubai's mall favourite.",
    color: "#c2753a", quality: 0.6, priceIndex: 1.2, brand: 0.6, cities: ["dubai"], storesPerCity: 3,
    likes: ["shopping", "business", "old_town"],
  },
  {
    id: "southerly", name: "Southerly", archetype: "specialty", tagline: "Flat whites, beach light, long queues.",
    color: "#2a8fa0", quality: 0.74, priceIndex: 1.1, brand: 0.6, cities: ["sydney"], storesPerCity: 3,
    likes: ["residential", "old_town", "business"],
  },
  {
    id: "milestone", name: "Morning Mile", archetype: "budget", tagline: "Drive-thru speed, diner prices.",
    color: "#9a5bb0", quality: 0.4, priceIndex: 0.8, brand: 0.55, cities: ["new_york", "los_angeles"], storesPerCity: 3,
    likes: ["business", "residential", "shopping", "suburb"],
  },
];

export const ARCHETYPE_LABEL: Record<RivalArchetype, string> = {
  giant: "Global giant",
  aggressive: "Aggressive",
  budget: "Budget",
  premium: "Premium",
  specialty: "Specialty",
};
