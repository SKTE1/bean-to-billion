import {
  CITIES, buildingValue, chainWorth, clubWorth, concessionOf, concessionValue, economyMood, gapOf, monumentsIn, myChains, myClubs, rivalCount, valuation, type CityDef, type CityId, type Cents, type GameState,
} from "@b2b/engine";
import { mapScene } from "../map/scene";

export interface CityFacts {
  id: CityId;
  cafes: number; restaurants: number; hotels: number; buildings: number; chains: number; clubs: number; monuments: number;
  /** Head office here, or rented floors. */
  seat: "hq" | "office" | null;
  /** What you own here is worth about this. */
  value: Cents;
  /** Last week's result of everything here, before head-office costs. Null = nothing has run yet. */
  profit: Cents | null;
  economy: { label: string; tone: "good" | "bad" | "neutral"; gap: number };
  rivals: number;
  toRent: number; plots: number; forSale: number;
  /** Places that need you. */
  needs: number;
}

/** Everything the city picker says about one city. */
export function cityFacts(game: GameState, id: CityId): CityFacts {
  const here = <T extends { city: CityId; status: string }>(xs: Record<string, T> | undefined, gone = "closed") => Object.values(xs ?? {}).filter((x) => x.city === id && x.status !== gone);
  const shops = here(game.shops), rest = here(game.restaurants), hotels = here(game.hotels), builds = here(game.buildings, "sold");
  const sights = monumentsIn(id).flatMap((m) => concessionOf(game, m.id) ?? []);
  const stores = myChains(game).filter((c) => c.city === id);
  const teams = myClubs(game).filter((c) => c.city === id);
  const last = (h: readonly { week: number }[], pick: (k: never) => Cents) => { const k = h.at(-1); return k && k.week >= game.week - 1 ? pick(k as never) : 0; };
  const year = (h: readonly { profit: Cents }[]) => { const w = h.slice(-52); return w.length ? (w.reduce((a, k) => a + k.profit, 0) / w.length) * 52 : 0; };
  // A café is worth its fit-out, or some years of profit when it does well: as many as buyers pay for your company.
  const years = Math.max(4, valuation(game).multiple);
  const place = (x: { capex: Cents; depreciated: Cents; history: readonly { profit: Cents }[] }) => Math.max(0, x.capex - x.depreciated, year(x.history) * years);
  const value = [...shops, ...rest].reduce((a, x) => a + place(x), 0) + builds.reduce((a, b) => a + buildingValue(game, b), 0) + sights.reduce((a, o) => a + concessionValue(o), 0)
    + stores.reduce((a, c) => a + chainWorth(game, c), 0) + teams.reduce((a, c) => a + clubWorth(game, c), 0)
    + hotels.reduce((a, h) => a + Math.max(0, h.landCost + h.buildCost - (h.works?.toPay ?? 0) - (h.works?.later ?? 0) - h.depreciated, year(h.history) * 9), 0);
  const profit = [...shops, ...rest, ...hotels, ...stores, ...teams].reduce((a, x) => a + last(x.history, (k: { profit: Cents }) => k.profit), 0)
    + builds.reduce((a, b) => a + last(b.history, (k: { noi: Cents }) => k.noi), 0) + sights.reduce((a, o) => a + last(o.history, (k: { result: Cents }) => k.result), 0);
  const gap = gapOf(game, id);
  return {
    id, cafes: shops.length, restaurants: rest.length, hotels: hotels.length, buildings: builds.length, chains: stores.length, clubs: teams.length, monuments: sights.length,
    seat: id === (game.hqCity ?? game.startCity) ? "hq" : game.offices?.[id]?.floors.length ? "office" : null,
    value: Math.round(value), profit: [...shops, ...rest, ...hotels, ...stores, ...teams, ...builds, ...sights].some((x) => x.history.length) ? profit : null,
    economy: { ...economyMood(gap), gap },
    rivals: Object.values(game.districts).filter((d) => d.city === id).reduce((a, d) => a + rivalCount(game, d.id), 0),
    toRent: game.listings.filter((l) => l.city === id).length, plots: game.landPlots.filter((l) => l.city === id).length, forSale: [...(game.property?.listings ?? []), ...(game.brokers?.hotels ?? [])].filter((l) => l.city === id).length,
    needs: mapScene(game, id).pins.filter((p) => p.kind === "mine" && p.badge).length,
  };
}

/** What a city is like, in plain words. `good`: it helps you (true), it costs you (false), or neither. */
export interface CityWord { icon: string; label: string; word: string; figure: string; good: boolean | null }
const three = (v: number, lo: number, hi: number): 0 | 1 | 2 => (v <= lo ? 0 : v < hi ? 1 : 2);
const cost = (v: 0 | 1 | 2) => [true, null, false][v]!;
export function cityWords(c: CityDef): CityWord[] {
  const rent = three(c.retailRentM2Month, 32, 80), pay = c.baristaWageHourly * (1 + c.employerPayrollTax), wage = three(pay, 12, 18.5), tax = three(c.corporateTax, 0.21, 0.3);
  return [
    { icon: "camera", label: "Guests", word: c.tourism >= 0.9 ? "Crowds of tourists" : c.tourism >= 0.7 ? "Tourists and locals" : "Mostly locals", figure: `pay $${c.cappuccinoPrice.toFixed(2)} a cup`, good: c.tourism >= 0.9 ? true : null },
    { icon: "beans", label: "Coffee", word: c.coffeeCulture >= 0.95 ? "Real connoisseurs" : c.coffeeCulture >= 0.75 ? "A daily ritual" : c.coffeeCulture >= 0.65 ? "Fond of a good cup" : "Still discovering it", figure: c.coffeeCulture >= 0.75 ? "many coffee lovers" : "fewer coffee lovers", good: c.coffeeCulture >= 0.75 ? true : null },
    { icon: "key", label: "Rent", word: ["Low", "Average", "High"][rent]!, figure: `$${c.retailRentM2Month} per m² a month`, good: cost(rent) },
    { icon: "team", label: "Wages", word: ["Low", "Average", "High"][wage]!, figure: `$${pay.toFixed(0)} an hour with charges`, good: cost(wage) },
    { icon: "percent", label: "Tax", word: ["Low", "Average", "High"][tax]!, figure: `${Math.round(c.corporateTax * 100)}% of profit`, good: cost(tax) },
  ];
}

export const CITY_LEVEL = ["", "Easy", "Moderate", "Challenging", "Hard", "Brutal"];
