import type { ChainPrice } from "../stores";
import type { CityId } from "../types";

/** A part of the country around a city, where chains of that city can open stores once there is a depot. */
export interface Region {
  id: string; city: CityId; name: string;
  /** Room for stores against the city itself, what people spend there, and what building and running a store costs. */
  size: number; spend: number; cost: number;
  /** The prices people like best. */
  price: ChainPrice;
  /** 0..1: how good the stores are that are there already. */
  locals: number;
  /** Where it lies seen from the city, for the little map: degrees from the north, and 1 = far. */
  at: number; far: number;
}

const R = (city: CityId, id: string, name: string, size: number, spend: number, cost: number, price: ChainPrice, locals: number, at: number, far: number): Region => ({ id: `${city}:${id}`, city, name, size, spend, cost, price, locals, at, far });

/** Three for every city. The big ones cost more to start, and the shops that are there already are better. */
export const REGIONS: readonly Region[] = [
  R("lisbon", "porto", "Porto", 0.6, 0.94, 0.9, "fair", 0.45, 350, 0.8), R("lisbon", "algarve", "Algarve", 0.35, 1.04, 0.95, "dear", 0.3, 160, 0.65), R("lisbon", "coimbra", "Coimbra", 0.35, 0.88, 0.8, "sharp", 0.25, 70, 0.6),
  R("madrid", "barcelona", "Barcelona", 0.75, 1.03, 1, "fair", 0.6, 65, 0.95), R("madrid", "valencia", "Valencia", 0.45, 0.93, 0.85, "sharp", 0.35, 110, 0.7), R("madrid", "sevilla", "Sevilla", 0.45, 0.89, 0.8, "sharp", 0.3, 215, 0.8),
  R("brussels", "antwerp", "Antwerp", 0.55, 1.03, 1, "dear", 0.55, 10, 0.45), R("brussels", "ghent", "Ghent", 0.45, 0.98, 0.92, "fair", 0.4, 300, 0.5), R("brussels", "liege", "Liège", 0.45, 0.88, 0.8, "sharp", 0.25, 105, 0.75),
  R("paris", "lyon", "Lyon", 0.55, 0.97, 0.9, "dear", 0.5, 105, 0.8), R("paris", "marseille", "Marseille", 0.5, 0.92, 0.85, "sharp", 0.4, 170, 0.85), R("paris", "lille", "Lille", 0.45, 0.89, 0.8, "sharp", 0.3, 10, 0.45),
  R("london", "birmingham", "Birmingham", 0.5, 0.92, 0.82, "sharp", 0.45, 265, 0.6), R("london", "manchester", "Manchester", 0.6, 0.95, 0.85, "fair", 0.55, 320, 0.95), R("london", "edinburgh", "Edinburgh", 0.4, 0.98, 0.9, "dear", 0.35, 25, 0.9),
  R("new_york", "boston", "Boston", 0.45, 1.02, 1, "dear", 0.5, 45, 0.55), R("new_york", "philadelphia", "Philadelphia", 0.5, 0.92, 0.85, "sharp", 0.45, 285, 0.55), R("new_york", "miami", "Miami", 0.55, 1, 0.92, "fair", 0.4, 195, 0.9),
  R("los_angeles", "san_francisco", "San Francisco", 0.55, 1.08, 1.12, "dear", 0.6, 325, 0.85), R("los_angeles", "san_diego", "San Diego", 0.45, 0.97, 0.92, "fair", 0.35, 175, 0.4), R("los_angeles", "phoenix", "Phoenix", 0.5, 0.9, 0.8, "sharp", 0.3, 95, 0.8),
  R("osaka", "tokyo", "Tokyo", 0.95, 1.1, 1.15, "dear", 0.7, 80, 0.95), R("osaka", "nagoya", "Nagoya", 0.5, 0.96, 0.9, "fair", 0.4, 15, 0.45), R("osaka", "fukuoka", "Fukuoka", 0.45, 0.9, 0.82, "sharp", 0.3, 255, 0.95),
  R("dubai", "abu_dhabi", "Abu Dhabi", 0.6, 1.06, 1.05, "dear", 0.5, 225, 0.65), R("dubai", "sharjah", "Sharjah", 0.5, 0.88, 0.8, "sharp", 0.35, 45, 0.35), R("dubai", "al_ain", "Al Ain", 0.35, 0.94, 0.85, "fair", 0.2, 165, 0.7),
  R("sydney", "melbourne", "Melbourne", 0.75, 1.02, 1, "fair", 0.6, 235, 0.8), R("sydney", "brisbane", "Brisbane", 0.5, 0.95, 0.88, "fair", 0.35, 15, 0.8), R("sydney", "perth", "Perth", 0.4, 1, 0.98, "sharp", 0.25, 285, 1),
];
