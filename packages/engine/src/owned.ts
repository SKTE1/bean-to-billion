import { ownAirport, airportWorth } from "./airports";
import { areaOf } from "./banking";
import { GROUP_KINDS, groupCoValue, groupCompanyId, type GroupKind } from "./bids";
import { buildings, buildingValue } from "./property";
import { chainWorth, myChains } from "./stores";
import { clubWorth, myClubs } from "./clubs";
import { concessionOf, concessionValue, MONUMENTS, ownedIds } from "./monuments";
import { factoryWorth } from "./industry";
import { hotels } from "./hotel";
import { megaWorth } from "./mega";
import { plantWorth } from "./plants";
import { restaurants } from "./restaurant";
import { valuation } from "./ownership";
import { hqCity } from "./office";
import type { Cents } from "./money";
import type { CityId, GameState, Loan, RateArea } from "./types";

/**
 * What you own in each part of the world with a central bank of its own. A bank lends at the rate of its own country. At home,
 * where your head office stands, it lends against your whole group; anywhere else at most what you own there.
 */
export type Owned = Record<RateArea, Cents>;
type Part = readonly [CityId, Cents];

const cities = (s: GameState) => Object.keys(s.air?.airports ?? {}) as CityId[];
/** What a company has in which city. */
function partsOf(s: GameState, k: GroupKind): Part[] {
  switch (k) {
    case "dining": return restaurants(s).filter((r) => r.status !== "closed").map((r) => [r.city, r.capex - r.depreciated]);
    case "hotels": return hotels(s).filter((h) => h.status !== "closed").map((h) => [h.city, h.landCost + h.buildCost - (h.works?.toPay ?? 0) - (h.works?.later ?? 0)]);
    case "property": return [...buildings(s).map((b) => [b.city, buildingValue(s, b)] as const), ...ownedIds(s).map((id) => [MONUMENTS[id].city, concessionValue(concessionOf(s, id)!)] as const)];
    case "stores": return myChains(s).map((c) => [c.city, chainWorth(s, c)]);
    case "sports": return myClubs(s).map((c) => [c.city, clubWorth(s, c)]);
    case "mega": return (s.mega?.projects ?? []).map((p) => [p.city, megaWorth(s, p)]);
    case "industry": return (s.industry?.factories ?? []).map((f) => [f.city, factoryWorth(s, f)]);
    case "energy": return (s.energy?.plants ?? []).map((p) => [p.city, plantWorth(s, p)]);
    case "air": return cities(s).filter((c) => ownAirport(s, c)).map((c) => [c, airportWorth(s, c)]);
    case "ai": return [...(s.ai?.datacenters ?? []), ...(s.ai?.extras ?? [])].map((d) => [d.city ?? hqCity(s), d.cost - d.depreciated - (d.works?.toPay ?? 0) - (d.works?.later ?? 0)]);
  }
}
/** Of these companies the whole value stands somewhere. Models, planes and oil at sea do not: they count at home, with your head office. Where a company was founded does not matter, nobody can see that. */
const PLACES: GroupKind[] = ["dining", "hotels", "property", "stores", "sports", "mega", "industry"];

export function ownedIn(s: GameState): Owned {
  const out: Owned = { EUR: 0, GBP: 0, AED: 0, JPY: 0, AUD: 0, USD: 0 }, me = s.entities[s.mainCompanyId]!, home = homeArea(s), v = valuation(s);
  /** Shares a value out over places; what is more than they are worth counts at home, unless all of it stands somewhere. */
  const share = (value: Cents, parts: Part[], all: boolean) => {
    const list = parts.filter(([, w]) => w > 0), sum = list.reduce((a, [, w]) => a + w, 0), spread = sum <= 0 ? 0 : all ? value : Math.min(value, sum);
    for (const [c, w] of list) out[areaOf(c)] += Math.round((spread * w) / sum);
    out[home] += Math.max(0, value - spread);
  };
  const cafes = Object.values(s.shops).filter((x) => x.ownerId === me.id && x.status !== "closed"), sales = (x: (typeof cafes)[number]) => x.history.slice(-8).reduce((a, h) => a + h.revenueNet, 0) / Math.max(1, Math.min(8, x.history.length));
  let rest = v.equity;
  for (const k of GROUP_KINDS) {
    const id = groupCompanyId(s, k), e = id ? s.entities[id] : undefined;
    if (!e) continue;
    const value = groupCoValue(s, k), cash = Math.min(value, Math.max(0, e.ledger.cash));
    rest -= value;
    out[home] += cash;
    share(value - cash, partsOf(s, k), PLACES.includes(k));
  }
  // The cafés: by what they sell. The balance and everything else counts at home.
  const cafesWorth = Math.max(0, Math.min(rest, v.ev)), sold = cafes.reduce((a, x) => a + sales(x), 0);
  share(cafesWorth, cafes.map((x) => [x.city, sold > 0 ? sales(x) : x.capex]), true);
  out[home] += Math.max(0, rest - cafesWorth);
  return out;
}

/** So long a bank sees you as at home in the old country after your head office moved: nobody moves for a cheap loan and goes back. */
export const HOME_WEEKS = 52;
/** The country of your head office, as the banks see it. */
export const homeArea = (s: GameState): RateArea => (s.hqMove && s.week < s.hqMove.week + HOME_WEEKS ? s.hqMove.from : areaOf(hqCity(s)));
/** Weeks until the banks where your head office stands now see you as at home. */
export const homeIn = (s: GameState): number => (homeArea(s) === areaOf(hqCity(s)) ? 0 : s.hqMove!.week + HOME_WEEKS - s.week);
/** Your head office goes to another city. */
export function setHq(s: GameState, city: CityId): void {
  const from = homeArea(s);
  s.hqCity = city;
  if (areaOf(city) === from) delete s.hqMove;
  else if (s.hqMove?.from !== from || areaOf(city) !== s.hqMove.to) s.hqMove = { from, to: areaOf(city), week: s.week };
}
/** Which bank a loan of the main company is from. Loans from before came from where you began. */
export const loanArea = (s: GameState, l: Loan): RateArea => l.area ?? areaOf(s.entities[s.mainCompanyId]!.hqCity);
/** What you borrowed there, without what stands against a building. */
export const owedIn = (s: GameState, a: RateArea): Cents => s.entities[s.mainCompanyId]!.loans.reduce((x, l) => x + (!l.secured && loanArea(s, l) === a ? l.balance : 0), 0);
