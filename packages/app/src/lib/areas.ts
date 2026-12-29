import { areaCities, areaOf, homeArea, hqCity, type CityId, type GameState, type RateArea } from "@b2b/engine";

/** The six parts of the world with a central bank of their own. `at` fits after "in". */
export const AREA: Record<RateArea, { name: string; at: string; flag: string }> = {
  EUR: { name: "Euro", at: "the euro countries", flag: "🇪🇺" }, USD: { name: "USA", at: "the USA", flag: "🇺🇸" }, GBP: { name: "UK", at: "the UK", flag: "🇬🇧" },
  AED: { name: "UAE", at: "the UAE", flag: "🇦🇪" }, JPY: { name: "Japan", at: "Japan", flag: "🇯🇵" }, AUD: { name: "Australia", at: "Australia", flag: "🇦🇺" },
};
export const inArea = (city: CityId): string => AREA[areaOf(city)].at;
/** Where you stand when you go to the bank of a country: your head office, or your first city there. */
export const bankCity = (game: GameState, a: RateArea): CityId => { const hq = hqCity(game); return areaOf(hq) === a ? hq : areaCities(game, a)[0]!; };
/** Countries where you are, home first. */
export const myAreas = (game: GameState): RateArea[] => { const home = homeArea(game); return [...new Set([home, ...game.cities.map(areaOf)])]; };
