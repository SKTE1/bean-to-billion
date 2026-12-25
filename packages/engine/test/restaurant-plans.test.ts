import { describe, expect, it } from "vitest";
import { applyInstant, newGame, post, resolveWeek, restaurantEstimate, tickGrowth, type GameState, type Listing, type Proposal, type Restaurant } from "../src";

const boss = (role: string) => ({ id: `x-${role}`, role, name: role, skill: 0.7, salaryWeek: 100_000, bio: "", hiredWeek: 0 });
/** A rich group with a restaurant company, a growth officer and room in every neighbourhood. */
function group(): GameState {
  let s = newGame({ seed: 4, startCity: "london", playerName: "T", companyName: "Bean" });
  const main = s.entities[s.mainCompanyId]!;
  post(main, [["cash", 50_000_000_00], ["equity_capital", -50_000_000_00]]);
  s.shops = {};
  s.dining = { companyId: "din", founded: 0, chefs: {}, gms: {}, chefsWeek: 0 } as never;
  s.entities.din = { ...structuredClone(main), id: "din", name: "Dining", sector: "dining", loans: [], creditLine: undefined, shareholders: { [main.id]: main.sharesOutstanding } } as never;
  s.restaurants = {};
  const l = s.listings[0]!, streets = Object.values(s.districts).filter((d) => d.city === "london");
  s.listings = streets.map((d, i): Listing => ({ ...l, id: `l${i}`, address: `${i} Test Rd`, districtId: d.id, sizeM2: 220, rentPerWeek: 300_000, weeksLeft: 9 }));
  return applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
}
const SET = { cuisine: "local" as const, kitchen: 2 as const, decor: 2 as const, seats: 80 };
const placeAt = (s: GameState, districtId: string, concept: "fine" | "brasserie"): Restaurant => ({ id: `r-${districtId}`, city: "london", districtId, status: "fitting_out", concept, ...SET, address: "", sizeM2: 220, visibility: 0.7, priceLevel: 1, rentPerWeek: 300_000, history: [], capex: 0, depreciated: 0, awareness: 0, rating: 4, reviewCount: 0, guideStars: 0, chef: null, gm: null, menuSize: "medium", produce: "fresh", lunch: true, dinner: true, daysOpen: 6, cooks: 3, waiters: 3, marketingPerWeek: 0 }) as unknown as Restaurant;
/** All restaurant plans the officer makes in these weeks, each week from the same situation. */
function plans(s: GameState, weeks: number): Proposal[] {
  const out: Proposal[] = [];
  for (let i = 0; i < weeks; i++) { const t = structuredClone(s); t.week = 10 + i; t.growthOfficer!.nextProposalWeek = 0; t.proposals = []; tickGrowth(t, () => {}); out.push(...t.proposals.filter((p) => p.kind === "restaurant")); }
  return out;
}
const streetOf = (s: GameState, p: Proposal) => s.listings.find((l) => l.id === p.listingId)!.districtId;

describe("what a restaurant would bring", () => {
  it("counts with the prices and the hours your people choose", () => {
    const s = group(), l = s.listings[0]!, plain = restaurantEstimate(s, l, { concept: "brasserie", ...SET });
    s.executives = { cmo: boss("cmo"), chro: boss("chro") } as never;
    const run = restaurantEstimate(s, l, { concept: "brasserie", ...SET });
    expect(run.weeklyProfit).toBeGreaterThan(plain.weeklyProfit);
    expect(run.upfront).toBe(plain.upfront);
    expect(restaurantEstimate(s, l, { concept: "brasserie", ...SET })).toEqual(run);
  });

  it("is close to what the place really earns once it is known", () => {
    let s = group();
    s.executives = { cmo: boss("cmo"), chro: boss("chro") } as never;
    const est = restaurantEstimate(s, s.listings[0]!, { concept: "fine", ...SET }).weeklyProfit;
    s = applyInstant(s, [{ type: "openRestaurant", listingId: s.listings[0]!.id, name: "R", concept: "fine", ...SET }]).state;
    const id = Object.keys(s.restaurants!)[0]!;
    for (let i = 0; i < 46; i++) s = resolveWeek(s, []).state;
    const h = s.restaurants![id]!.history.slice(-20), real = h.reduce((a, k) => a + k.profit, 0) / h.length;
    expect(est).toBeGreaterThan(0);
    expect(est / real).toBeGreaterThan(0.45);
    expect(est / real).toBeLessThan(1.5);
  }, 30_000);
});

describe("fine dining in the plans of the growth officer", () => {
  it("comes by in some weeks, next to other plans, and never twice in a neighbourhood", () => {
    const s = group();
    s.executives = { cmo: boss("cmo"), chro: boss("chro") } as never;
    const all = plans(s, 40), fine = all.filter((p) => p.restaurant!.concept === "fine");
    expect(fine.length).toBeGreaterThan(3);
    expect(all.length).toBeGreaterThan(fine.length);
    const taken = streetOf(s, fine[0]!);
    s.restaurants = { [`r-${taken}`]: placeAt(s, taken, "fine") };
    expect(plans(s, 40).some((p) => p.restaurant!.concept === "fine" && streetOf(s, p) === taken)).toBe(false);
  }, 30_000);

  it("is taken back when you open one there yourself", () => {
    const s = group();
    s.executives = { cmo: boss("cmo"), chro: boss("chro") } as never;
    let p: Proposal | undefined;
    for (let i = 0; i < 40 && !p; i++) { s.week = 10 + i; s.growthOfficer!.nextProposalWeek = 0; s.proposals = []; tickGrowth(s, () => {}); p = s.proposals.find((x) => x.restaurant?.concept === "fine"); }
    const at = streetOf(s, p!), said: string[] = [];
    s.restaurants = { [`r-${at}`]: placeAt(s, at, "fine") };
    s.growthOfficer!.nextProposalWeek = 999;
    tickGrowth(s, (t) => said.push(t));
    expect(s.proposals.some((x) => x.id === p!.id)).toBe(false);
    expect(said.join()).toMatch(/takes back a plan/);
  });
});
