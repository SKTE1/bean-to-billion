/**
 * Full-game balance run: a sensible bot plays from one café to a group.
 * Slow, so it only runs with BALANCE=1:  BALANCE=1 npx vitest run test/balance.test.ts --silent=false
 */
import { describe, expect, it } from "vitest";
import {
  CITY_ORDER, trailing, aiValue, diningValue, hotelsValue, propertyValue, aiBlocked, aiCandidates, aiCo, buildings, diningBlocked, diningCo, hotelCo, hotelForecast, hotels, hotelsBlocked, maxRestaurantSeats, propertyBlocked, propertyCo, restaurantCost, restaurants, RESTAURANT_MIN_M2, RESEARCH, settleOffer, suitsToAnswer, RESEARCH_IDS, forecastShop, hasDept, hasExec, hqCity, officeIn, researchBlocked, bestRoastUpgrade, isHotelLand, roasteryBuildCost, loanOffer, maxSeats, openingCost, resolveWeek, rivalCount, newGame, valuation, growthWeeklyCost,
  type CityId, type Decision, type HotelDesign, type Fitout, type GameState, type Listing,
} from "../src";
import { founderHires } from "./helpers";

const env = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const out = (x: string) => (globalThis as unknown as { console: { log: (x: string) => void } }).console.log(x);
const M = (c: number) => (Math.abs(c) >= 1e11 ? `$${(c / 1e11).toFixed(2)}B` : Math.abs(c) >= 1e8 ? `$${(c / 1e8).toFixed(1)}M` : `$${Math.round(c / 1e5)}K`);

const fitOf = (l: Listing): Fitout => ({ machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 24), beanTier: "specialty" });
const score = (s: GameState, l: Listing) => {
  const d = s.districts[l.districtId]!;
  return (d.footfall * (0.6 + 0.6 * l.visibility)) / (rivalCount(s, d.id) + 1) / (l.rentPerWeek / 100);
};

/** What a careful player does each week. */
export function sensibleBot(s: GameState): Decision[] {
  const co = s.entities[s.mainCompanyId]!;
  const cash = co.ledger.cash;
  const shops = Object.values(s.shops).filter((x) => x.status !== "closed");
  const out: Decision[] = [...founderHires(s)];
  // First café.
  if (shops.length === 0) {
    const offer = loanOffer(s, 10);
    const l = s.listings.filter((x) => x.city === s.startCity && openingCost(x, fitOf(x)).grandTotal < (cash + offer) * 0.72).sort((a, b) => score(s, b) - score(s, a))[0];
    if (!l) return out;
    const cost = openingCost(l, fitOf(l)).grandTotal;
    const borrow = Math.min(offer, Math.max(0, Math.ceil((cost - cash * 0.7) / 100_000) * 100_000));
    if (borrow > 0 && co.loans.length === 0) out.push({ type: "takeLoan", amount: borrow, years: 10 });
    out.push({ type: "openShop", listingId: l.id, name: "Bot Café", fitout: fitOf(l) });
    return out;
  }
  const value = valuation(s).equity;
  const reserve = 30_000_00 + shops.length * 8_000_00;
  // Growth officer.
  const tier = shops.length >= 15 && cash > 3_000_000_00 ? "partner" : shops.length >= 4 && cash > 400_000_00 ? "senior" : shops.length >= 1 && s.week >= 16 && cash > 120_000_00 ? "junior" : null;
  const rank = { junior: 1, senior: 2, partner: 3 } as const;
  if (tier && (!s.growthOfficer || rank[s.growthOfficer.tier] < rank[tier])) out.push({ type: "hireGrowthOfficer", tier });
  // Proposals: approve the good ones we can afford.
  let free = cash - reserve;
  for (const p of [...s.proposals].sort((a, b) => (a.estPaybackWeeks ?? 999) - (b.estPaybackWeeks ?? 999))) {
    if ((p.estPaybackWeeks ?? 999) <= 80 && p.upfront < free) { out.push({ type: "approveProposal", proposalId: p.id }); free -= p.upfront; }
  }
  // Open the best sites ourselves too: anything that pays back within a year.
  const opened = new Set(out.filter((d) => d.type === "approveProposal").map((d) => s.proposals.find((p) => p.id === (d as { proposalId: string }).proposalId)?.listingId));
  const sites = s.listings.filter((l) => !opened.has(l.id) && l.weeksLeft >= 1).map((l) => ({ l, f: forecastShop(s, l, fitOf(l), 52) }))
    .filter((x) => x.f.steadyProfit > 0 && x.f.upfront / x.f.steadyProfit <= 52).sort((a, b) => b.f.steadyProfit / b.f.upfront - a.f.steadyProfit / a.f.upfront);
  let n = 0;
  for (const x of sites) {
    if (n >= 2 || x.f.upfront > free) break;
    out.push({ type: "openShop", listingId: x.l.id, name: "Bot Café", fitout: fitOf(x.l) }); free -= x.f.upfront; n++;
  }
  // Borrow to grow when good sites wait and the bank says yes.
  if (sites.length > n && s.week % 13 === 0) {
    const offer = loanOffer(s, 5);
    if (offer >= 100_000_00) out.push({ type: "takeLoan", amount: Math.floor(offer * 0.5 / 100_000) * 100_000, years: 5 });
  }
  // New city when the current ones are filling up.
  if (shops.length >= 3 * s.cities.length && free > 300_000_00) {
    const next = CITY_ORDER.find((c) => !s.cities.includes(c));
    if (next) out.push({ type: "enterCity", city: next as CityId });
  }
  // Store managers from the third café.
  if (shops.length >= 3) {
    for (const shop of shops.filter((x) => !x.manager && x.status === "open")) {
      const c = s.managerCandidates.filter((m) => m.city === shop.city).sort((a, b) => b.skill - a.skill)[0];
      if (c) { out.push({ type: "hireManager", shopId: shop.id, candidateId: c.id }); break; }
    }
  }
  // Lawsuits: settle when cheaper than a likely loss; a firm on retainer from 10 cafés.
  for (const x of suitsToAnswer(s)) out.push({ type: "answerSuit", suitId: x.id, how: settleOffer(s, x) <= x.claim * x.merit ? "settle" : "fight" });
  if (shops.length >= 10 && (s.legal?.counsel ?? "none") === "none") out.push({ type: "setCounsel", counsel: "firm" });
  // Head office, research and a roastery as the chain grows.
  if (shops.length >= 5 && !officeIn(s, hqCity(s)) && free > 200_000_00) out.push({ type: "rentOfficeFloor", dept: "finance", city: hqCity(s) });
  if (shops.length >= 8 && free > 400_000_00) for (const d of ["marketing", "hr"] as const) if (!hasDept(s, d)) { out.push({ type: "rentOfficeFloor", dept: d, city: hqCity(s) }); break; }
  if (shops.length >= 6 && !s.research?.current) {
    const r = RESEARCH_IDS.filter((id) => !researchBlocked(s, id)).sort((a, b) => RESEARCH[a].cost - RESEARCH[b].cost)[0];
    if (r && RESEARCH[r].cost < free * 0.5) out.push({ type: "startResearch", id: r });
  }
  if (shops.length >= 10 && !s.supply.roastery && free > roasteryBuildCost(hqCity(s)) * 2) out.push({ type: "buildRoastery", city: hqCity(s) });
  const roast = bestRoastUpgrade(s);
  if (roast && free > roast.cost * 2) out.push({ type: "upgradeRoastery", track: roast.track });
  // C-suite once the company is worth a few million.
  if (value > 2_000_000_00) {
    for (const c of [...s.execCandidates].sort((a, b) => b.skill - a.skill)) {
      const payroll = Object.values(s.executives ?? {}).reduce((a, x) => a + (x?.salaryWeek ?? 0), 0) + c.salaryWeek;
      if (trailing(co).ebitda > payroll * 52 * 4 && !hasExec(s, c.role) && !out.some((d) => d.type === "hireExecutive")) out.push({ type: "hireExecutive", candidateId: c.id });
    }
  }
  out.push(...sectorBot(s, value));
  return out;
}

const HOTEL_DESIGNS: HotelDesign[] = [
  { stars: 3, floors: 6, suitePct: 0, facilities: ["restaurant", "gym"] },
  { stars: 4, floors: 8, suitePct: 0.1, facilities: ["restaurant", "bar", "gym", "meeting"] },
  { stars: 5, floors: 10, suitePct: 0.12, facilities: ["restaurant", "bar", "gym", "spa", "pool"] },
];

/** The other sectors, as a careful player would run them. */
function sectorBot(s: GameState, value: number): Decision[] {
  const co = s.entities[s.mainCompanyId]!;
  const out: Decision[] = [];
  // Save up for the AI lab once it opens.
  const saving = !s.ai && !aiBlocked(s, value);
  const spare = co.ledger.cash - 2_000_000_00 - (saving ? 30_000_000_00 : 0);
  // Restaurants: a brasserie in the roomiest spots; close the ones that keep losing money.
  if (!s.dining && !diningBlocked(s, value) && spare > 4_000_000_00) out.push({ type: "foundDining", name: "Bot Dining", capital: 3_000_000_00 });
  const dco = diningCo(s);
  if (dco) {
    const rs = restaurants(s).filter((r) => r.status !== "closed");
    for (const r of rs) {
      const h = r.history.slice(-13);
      if (h.length >= 13 && s.week - r.history[0]!.week > 26 && h.reduce((a, k) => a + k.profit, 0) < 0) out.push({ type: "closeRestaurant", restaurantId: r.id });
    }
    if (s.week % 4 === 0 && rs.length < 40) {
      const l = s.listings.filter((x) => x.sizeM2 >= RESTAURANT_MIN_M2 && x.weeksLeft >= 1).sort((a, b) => b.sizeM2 / b.rentPerWeek - a.sizeM2 / a.rentPerWeek)[0];
      if (l) {
        const cost = restaurantCost(l, "brasserie", 2, 2).grandTotal;
        if (dco.ledger.cash < cost * 1.5 && spare > cost * 3) out.push({ type: "fundDining", amount: Math.ceil(cost * 1.5 / 100_000_00) * 100_000_00 });
        else if (dco.ledger.cash >= cost * 1.5) out.push({ type: "openRestaurant", listingId: l.id, name: "Bot Brasserie", concept: "brasserie", cuisine: "local", kitchen: 2, decor: 2, seats: Math.min(90, maxRestaurantSeats(l.sizeM2, "brasserie")) });
      }
    }
  }
  // Property: buy let buildings that yield well.
  if (!s.property && !propertyBlocked(s, value) && spare > 25_000_000_00 && !!s.hotelGroup) out.push({ type: "foundProperty", name: "Bot Properties", capital: 20_000_000_00 });
  const pco = propertyCo(s);
  if (pco && s.week % 6 === 0 && buildings(s).length < 25) {
    const l = [...(s.property?.listings ?? [])].filter((x) => x.price < pco.ledger.cash).sort((a, b) => a.price / a.m2 - b.price / b.m2)[0];
    if (l) out.push({ type: "buyBuilding", listingId: l.id });
    else if (spare > 40_000_000_00) out.push({ type: "fundProperty", amount: 15_000_000_00 });
  }
  // Hotels: build where the forecast yields at least 6.5%.
  if (!s.hotelGroup && !hotelsBlocked(s, value) && spare > 15_000_000_00) out.push({ type: "foundHotels", name: "Bot Hotels", capital: Math.floor(spare * 0.7 / 1_000_000_00) * 1_000_000_00 });
  const hco = hotelCo(s);
  if (hco) {
    for (const h of hotels(s).filter((x) => x.status === "land")) {
      const best = HOTEL_DESIGNS.map((d) => ({ d, f: hotelForecast(s, h, d) })).sort((a, b) => b.f.yieldPct - a.f.yieldPct)[0]!;
      if (best.f.yieldPct > 0.05 && hco.ledger.cash > best.f.total * 0.3) out.push({ type: "buildHotel", hotelId: h.id, ...best.d });
      else if (best.f.yieldPct > 0.05 && spare > best.f.total * 0.4) out.push({ type: "fundHotels", amount: Math.ceil(best.f.total * 0.4 / 1_000_000_00) * 1_000_000_00 });
    }
    if (s.week % 8 === 0 && hotels(s).filter((x) => x.status !== "closed").length < 15 && !hotels(s).some((x) => x.status === "land")) {
      const opts = s.landPlots.filter((p) => isHotelLand(p) && p.sizeM2 >= 800 && p.price < hco.ledger.cash * 0.5).map((p) => ({ p, y: Math.max(...HOTEL_DESIGNS.map((d) => hotelForecast(s, { city: p.city, districtId: p.districtId, landM2: p.sizeM2, landCost: p.price }, d).yieldPct)) })).sort((a, b) => b.y - a.y);
      if (opts[0] && opts[0].y > 0.065) out.push({ type: "buyHotelLand", plotId: opts[0].p.id });
      else if (spare > 10_000_000_00) out.push({ type: "fundHotels", amount: Math.floor(spare * 0.6 / 1_000_000_00) * 1_000_000_00 });
    }
  }
  // AI lab: a Chief Scientist, a research team and rented GPUs; the model helps the group.
  if (saving && co.ledger.cash > 27_000_000_00) out.push({ type: "foundAi", name: "Bot AI", capital: Math.floor((co.ledger.cash - 2_000_000_00) * 0.8 / 1_000_000_00) * 1_000_000_00 });
  if (s.ai && aiCo(s)!.ledger.cash < 10_000_000_00 && spare > 20_000_000_00) out.push({ type: "fundAi", amount: Math.floor(spare * 0.5 / 1_000_000_00) * 1_000_000_00 });
  if (s.ai) {
    const a = s.ai;
    const c = aiCandidates(s);
    if (!a.scientist && c[0]) out.push({ type: "hireResearcher", candidateId: c[0].id, scientist: true });
    else if (a.researchers.length < 12) for (const x of c.filter((x) => x.skill >= 0.5).slice(0, 2)) out.push({ type: "hireResearcher", candidateId: x.id });
    if (a.gpusRented < 4000) out.push({ type: "setAi", patch: { gpusRented: 4000, license: true } });
  }
  return out;
}

describe.skipIf(!env.BALANCE)("balance: full game", () => {
  for (const city of (env.CITIES ?? "lisbon,paris,new_york").split(",") as CityId[]) {
    it(`sensible bot in ${city}`, { timeout: 3_600_000 }, () => {
      let s = newGame({ seed: Number(env.SEED ?? 4242), startCity: city, playerName: "Bot", companyName: "Bot Co" });
      const years = Number(env.YEARS ?? 10);
      const marks: Record<string, number> = {};
      const goals: [string, number][] = [["$1M", 1_000_000_00], ["$5M", 5_000_000_00], ["$25M", 25_000_000_00], ["$100M", 100_000_000_00], ["$250M", 250_000_000_00], ["$1B", 1_000_000_000_00]];
      let revYear = 0, profitYear = 0;
      let lines: Record<string, number> = {};
      for (let w = 0; w < years * 52 && !s.gameOver; w++) {
        const dec = sensibleBot(s);
        const r = resolveWeek(s, dec);
        s = r.state;
        if (env.TRACE && w >= Number(env.TRACE)) out(`w${w} cash ${M(s.entities[s.mainCompanyId]!.ledger.cash)} profit ${M(r.report.netProfit)} cashEnd ${M(r.report.cashEnd)} | ${dec.filter((d) => d.type !== "hire").map((d) => d.type).join(",")} | ${(r.report.warnings ?? []).join(" / ").slice(0, 120)}`);
        if (env.TRACE && w === Number(env.TRACE)) for (const n of r.report.news ?? []) out(`   news: ${typeof n === "string" ? n : (n as { text: string }).text}`);
        revYear += r.report.revenue ?? 0;
        profitYear += r.report.netProfit;
        for (const l of r.report.pnl ?? []) lines[l.label] = (lines[l.label] ?? 0) + l.amount;
        const v = valuation(s).equity;
        if ((w + 1) % 52 === 0 && env.HOTELS) for (const h of hotels(s)) out(`   🏨 ${h.status} ${h.stars ?? ""}★ ${h.rooms ?? ""} rooms profit/yr ${M(h.history.slice(-52).reduce((a, k) => a + k.profit, 0))}`);
        if ((w + 1) % 52 === 0) { const parts = [["🍽️", s.dining && diningValue(s)], ["🏢", s.property && propertyValue(s)], ["🏨", s.hotelGroup && hotelsValue(s)], ["🤖", s.ai && aiValue(s)]].filter((x) => x[1]); if (parts.length) out(`   groups: ${parts.map(([i, x]) => `${i} ${M(x as number)}`).join(" · ")}${s.dining ? ` · ${restaurants(s).filter((r) => r.status !== "closed").length} restaurants` : ""}${s.property ? ` · ${buildings(s).length} buildings` : ""}${s.hotelGroup ? ` · ${hotels(s).length} hotels` : ""}${s.ai ? ` · AI ${s.ai.models.map((m) => m.score).join(",")}` : ""}`); }
        for (const [k, x] of goals) if (marks[k] === undefined && v >= x) marks[k] = w;
        if ((w + 1) % 52 === 0) {
          const co = s.entities[s.mainCompanyId]!;
          const debt = co.loans.reduce((a, l) => a + l.balance, 0) + (co.creditLine?.drawn ?? 0);
          const shops = Object.values(s.shops).filter((x) => x.status !== "closed");
          out(`${city} y${(w + 1) / 52}: cafés ${shops.length} (${shops.filter((x) => x.manager).length} mgr) cities ${s.cities.length} | value ${M(v)} cash ${M(co.ledger.cash)} debt ${M(debt)} | rev/yr ${M(revYear)} profit/yr ${M(profitYear)} | execs ${Object.keys(s.executives ?? {}).length} go ${s.growthOfficer?.tier ?? "-"} roast ${s.supply.roastery ? 1 : 0} res ${Object.keys(s.research?.done ?? {}).length} | groups ${[s.dining && "🍽️", s.property && "🏢", s.hotelGroup && "🏨", s.ai && "🤖"].filter(Boolean).join("")}`);
          if (env.LINES) out(`   pnl: ${Object.entries(lines).filter(([, x]) => Math.abs(x) > 1e7).map(([k, x]) => `${k} ${M(x)}`).join(" | ")}`);
          revYear = 0; profitYear = 0; lines = {};
        }
      }
      out(`${city} milestones (week): ${goals.map(([k]) => `${k} ${marks[k] ?? "—"}`).join(" · ")}${s.gameOver ? ` · GAME OVER ${JSON.stringify(s.gameOver)}` : ""}`);
      expect(s.gameOver).toBeFalsy();
    });
  }
});
