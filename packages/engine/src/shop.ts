import { HAULED, oilyX, powerBill } from "./links";
import { hard } from "./crisisdata";
import { cents, mulRate, type Cents } from "./money";
import type { Rng } from "./rng";
import { CITIES, type CityDef } from "./data/cities";
import { DISTRICT_TEMPLATES } from "./data/districts";
import { SEGMENTS, SEGMENT_IDS } from "./data/segments";
import {
  BEAN_TIERS, DECOR, DEPRECIATION_WEEKS, DRINK_IDS, FOOD_IDS, INGREDIENT_COST, MACHINES, MENU, MENU_IDS, machineQuality,
  UTILITIES_BASE_WEEK, UTILITIES_PER_M2_WEEK,
} from "./data/menu";
import { expense, post } from "./ledger";
import { PLACE_WEEKS, marketGrowth, monthOf } from "./calendar";
import { modProduct, modSum } from "./mods";
import { MARKETING_GUESTS, ROSTER_SAVING, teamPower } from "./teams";
import { runDailyStock } from "./duties";
import { beanCostPerG, ownRoastQuality } from "./roastery";
import { rivalWeight } from "./rivals";
import { economyDemand } from "./economy";
import { nearOf } from "./lots";
import { energyGuests } from "./energydata";
import { crowdMix, sightsFactor } from "./monuments";
import { lookDemand } from "./looks";
import type {
  Account, CityId, DistrictState, Entity, GameState, MenuItemId, SegmentId, Shop, ShopKpis, Stock,
} from "./types";

// ───────────────────────── Pricing & costs ─────────────────────────

/** Reference (city-norm) customer price of an item, in cents incl. tax. */
export const refPrice = (city: CityDef, item: MenuItemId): Cents => cents(city.cappuccinoPrice * MENU[item].priceRatio);

/** Unit costs in dollars for a shop's current bean tier. */
export function unitCosts(shop: Shop, state?: Pick<GameState, "modifiers"> & Partial<GameState>) {
  const idx = CITIES[shop.city].ingredientIndex;
  return {
    beanPerG: beanCostPerG(state ?? { modifiers: [] }, shop.beanTier, shop.city, BEAN_TIERS[shop.beanTier].costPerKg * (state ? oilyX(state, HAULED.beans) : 1) * idx * modProduct(state, shop, "beanCost")),
    milkPerMl: (INGREDIENT_COST.milkPerL / 1000) * idx * modProduct(state, shop, "milkCost"),
    cup: INGREDIENT_COST.cup * idx * modProduct(state, shop, "cupCost"),
    food: INGREDIENT_COST.foodUnit * idx * modProduct(state, shop, "foodCost"),
  };
}

export function stockValue(shop: Shop, state?: Pick<GameState, "modifiers">): Cents {
  const u = unitCosts(shop, state);
  return cents(shop.stock.beansG * u.beanPerG + shop.stock.milkMl * u.milkPerMl + shop.stock.cups * u.cup + shop.stock.food * u.food);
}

/** Staff hours needed: one barista all day, plus extra hands as traffic grows. */
export function requiredStaffHours(shop: Shop): number {
  const last = shop.history[shop.history.length - 1];
  const perDay = last ? last.visits / 7 : 80;
  return Math.round(shop.hoursPerDay * 7 * (1 + Math.min(1.5, perDay / 400)));
}

export const FOUNDER_SKILL = 0.45;

/** Paid staff hours plus the founder's own (unpaid) hours behind the counter. */
/** Hours a store manager spends behind the bar each week. */
export const MANAGER_BAR_HOURS = 36;

export const staffHours = (shop: Shop) =>
  shop.staff.reduce((s, b) => s + b.hoursPerWeek, 0) + shop.founderHours + (shop.manager ? MANAGER_BAR_HOURS : 0);

/** Hours-weighted barista skill including the founder. */
export function crewSkill(shop: Shop, withMorale: boolean): number {
  const hours = staffHours(shop);
  if (hours <= 0) return 0;
  let sum = shop.founderHours * FOUNDER_SKILL * (withMorale ? 0.94 : 1) + (shop.manager ? MANAGER_BAR_HOURS * shop.manager.skill : 0);
  for (const b of shop.staff) sum += b.skill * (withMorale ? 0.7 + 0.3 * b.morale : 1) * b.hoursPerWeek;
  return sum / hours;
}

// ───────────────────────── Seasonality ─────────────────────────

const LOCAL_SEASON = [1.05, 1.03, 1.0, 0.99, 0.97, 0.95, 0.92, 0.88, 1.0, 1.03, 1.04, 1.06];
const TOURIST_SEASON = [0.7, 0.75, 0.9, 1.0, 1.1, 1.25, 1.4, 1.4, 1.15, 0.95, 0.8, 0.9];

export function seasonFactor(city: CityDef, week: number, segment: SegmentId): number {
  let m = monthOf(week);
  if (city.hemisphere === "south") m = (m + 6) % 12;
  return segment === "tourists" ? TOURIST_SEASON[m]! : LOCAL_SEASON[m]!;
}

// ───────────────────────── Attractiveness ─────────────────────────

export interface ShopQualities {
  quality: number;
  ambiance: number;
  speed: number;
  priceIndex: number;
  foodPriceIndex: number;
}

export function shopQualities(shop: Shop, state?: Pick<GameState, "modifiers">): ShopQualities {
  const city = CITIES[shop.city];
  const staffSkill = crewSkill(shop, true);
  const quality = clamp01(0.45 * BEAN_TIERS[shop.beanTier].quality + 0.25 * machineQuality(shop.machine, staffSkill) + 0.3 * staffSkill + modSum(state, shop, "quality") + ownRoastQuality(state));
  const last = shop.history[shop.history.length - 1];
  const util = last?.utilization ?? 0.6;
  const speed = clamp01(1.15 - Math.max(0, util - 0.5) * 1.1);
  // A full room is less pleasant: the more guests for each seat, the more so.
  const crowd = last ? last.visits / Math.max(1, shop.seats * 60) : 0.3;
  const ambiance = clamp01(DECOR[shop.decor].ambiance * (1 - Math.min(0.25, 0.13 * Math.log(Math.max(1, crowd / 0.7)))) + (MACHINES[shop.machine].show ?? 0));

  let ratio = 0, n = 0, fRatio = 0, fn = 0;
  for (const id of MENU_IDS) {
    const m = shop.menu[id];
    if (!m.enabled) continue;
    const r = m.price / refPrice(city, id);
    if (MENU[id].kind === "drink") { ratio += r; n++; } else { fRatio += r; fn++; }
  }
  return {
    quality,
    ambiance,
    speed,
    priceIndex: n ? ratio / n : 1,
    foodPriceIndex: fn ? fRatio / fn : 1,
  };
}

/** Utility of the shop vs. an average rival for a segment (0 = on par). */
export function segmentUtility(shop: Shop, q: ShopQualities, d: DistrictState, s: SegmentId): number {
  const seg = SEGMENTS[s];
  const reviewWeight = Math.min(1, shop.reviewCount / 60);
  // Diminishing returns: even the best café only wins a bounded share of a street.
  const raw = (
    seg.qualityWeight * (q.quality - d.competitorQuality) * 4 +
    seg.ambianceWeight * (q.ambiance - 0.45) * 2.5 +
    seg.speedWeight * (q.speed - 0.7) * 2.5 -
    seg.priceSensitivity * Math.log(q.priceIndex / d.competitorPriceIndex) * 5 +
    0.7 * (shop.rating - 3.9) * reviewWeight
  );
  return 1.4 * Math.tanh(raw / 2.2);
}

/** Your other open cafés in the quarter; one far away counts for less. */
export const cafesNear = (state: Pick<GameState, "shops">, shop: Pick<Shop, "id" | "city" | "districtId" | "lot">): number =>
  nearOf(Object.values(state.shops).filter((o) => o.districtId === shop.districtId && o.status === "open"), shop);

/** What a bit more coffee quality brings this café in a week: more people choose it over the others in the street. */
export function tasteLift(state: GameState, shop: Shop, bonus: number): Cents {
  const last = shop.history.at(-1), d = state.districts[shop.districtId];
  if (!last || !d) return 0;
  const now = shopQualities(shop, state), plain = now.quality - ownRoastQuality(state);
  const near = cafesNear(state, shop);
  const mix = DISTRICT_TEMPLATES[d.kind].segmentMix;
  const guests = (quality: number) => SEGMENT_IDS.reduce((a, s) => {
    const eu = Math.exp(segmentUtility(shop, { ...now, quality }, d, s));
    return a + mix[s] * SEGMENTS[s].occasionRate * (eu / (eu + rivalWeight(state, d, s) + near));
  }, 0);
  const without = guests(plain), more = without > 0 ? 1 - without / guests(plain + bonus) : 0;
  // Careful on purpose (measured in real games): not every extra guest gets a seat, and they use beans and milk too.
  return Math.round(last.revenueNet * more * 0.52 * (last.utilization > 1 ? 0.3 : 1));
}

const PEAK_HOURS = 3;

// ───────────────────────── Weekly simulation ─────────────────────────

export interface ShopWeekResult {
  kpis: ShopKpis;
  pnl: Partial<Record<Account, Cents>>;
  events: string[];
}

/**
 * Simulates one week of an open shop and books everything in the owner's ledger.
 * Pure aside from mutating `shop`, `entity` and the RNGs passed in.
 */
/** People walking past a spot on an average day: the street, how visible it is, and the sights nearby. */
export const passersPerDay = (s: GameState, p: { city: CityId; districtId: string; visibility: number; lot?: string }): number =>
  s.districts[p.districtId]!.footfall * marketGrowth(s.week) * (0.6 + 0.6 * p.visibility) * sightsFactor(s, p);

export function simulateShopWeek(state: GameState, shop: Shop, entity: Entity, rng: Rng): ShopWeekResult {
  const city = CITIES[shop.city];
  const district = state.districts[shop.districtId]!;
  const tmpl = DISTRICT_TEMPLATES[district.kind];
  const pnl: Partial<Record<Account, Cents>> = {};
  const events: string[] = [];
  const u = unitCosts(shop, state);

  // Food is prepared daily; buy the week's ingredients up front.
  const foodPerDay = shop.policy.autoFood
    ? Math.max(10, Math.ceil(shop.lastDailyUsage.food * 1.1))
    : shop.policy.foodPerDay;
  const foodBought = foodPerDay * 7;
  if (foodBought > 0 && FOOD_IDS.some((f) => shop.menu[f].enabled)) {
    const cost = cents(foodBought * u.food);
    post(entity, [["inventory", cost], ["cash", -cost]]);
    shop.stock.food += foodBought;
  }

  // ── Demand ──
  const q = shopQualities(shop, state);
  const demandMod = modProduct(state, shop, "demand");
  const ownNeighbours = cafesNear(state, shop);
  const noise = Math.max(0.8, rng.normal(1, 0.05));
  const hoursCoverage = Math.pow(Math.min(1, shop.hoursPerDay / 12), 0.6);
  const passers = passersPerDay(state, shop);
  const culture = 0.7 + 0.4 * city.coffeeCulture;
  const mix = crowdMix(state, shop, tmpl.segmentMix);

  const known = 1 + MARKETING_GUESTS * teamPower(state, "marketing", shop.city);
  const weekdayVisits: Record<SegmentId, number> = { students: 0, office: 0, tourists: 0, snobs: 0, families: 0 };
  const weekendVisits: Record<SegmentId, number> = { ...weekdayVisits };
  const hardly = hard(state, "coffee");
  for (const s of SEGMENT_IDS) {
    const seg = SEGMENTS[s];
    const occasionsPerDay = passers * mix[s] * seg.occasionRate * culture * seasonFactor(city, state.week, s) * noise;
    const eu = Math.exp(segmentUtility(shop, q, district, s));
    // Your own other cafés on the same streets compete for the same customers.
    const share = eu / (eu + rivalWeight(state, district, s) + ownNeighbours);
    const perDay = occasionsPerDay * shop.awareness * share * hoursCoverage * demandMod * known * economyDemand(state, shop.city, s) * energyGuests(state) * hardly * modProduct(state, shop, `demand:${s}`) * lookDemand(shop, s, district.kind) * (state.research?.done.loyalty_app !== undefined && shop.ownerId === state.mainCompanyId ? 1.05 : 1);
    weekdayVisits[s] = perDay;
    weekendVisits[s] = perDay * tmpl.weekendFactor;
  }

  // ── Capacity ──
  const hours = staffHours(shop);
  const avgOnShift = hours / Math.max(1, shop.hoursPerDay * 7);
  const peakStaff = Math.min(avgOnShift * 1.4, 4);
  const avgSkill = crewSkill(shop, false);
  const perBarista = 52 * (0.55 + 0.6 * avgSkill) * (MACHINES[shop.machine].pace ?? 1);
  const capMod = modProduct(state, shop, "capacity");
  const capPeak = Math.min(MACHINES[shop.machine].drinksPerHour, peakStaff * perBarista) * capMod;
  const capOff = Math.min(MACHINES[shop.machine].drinksPerHour, avgOnShift * perBarista) * capMod;
  const peakShare = district.kind === "business" ? 0.17 : 0.12;

  const serveDay = (demand: number) => {
    const peakDemand = demand * peakShare;
    const offHours = Math.max(1, shop.hoursPerDay - PEAK_HOURS);
    const offDemand = (demand * (1 - peakShare * PEAK_HOURS)) / offHours;
    const served = PEAK_HOURS * Math.min(peakDemand, capPeak) + offHours * Math.min(offDemand, capOff);
    const util = capPeak > 0 ? peakDemand / capPeak : 9;
    return { served: hours > 0 ? served : 0, util };
  };
  const sum = (r: Record<SegmentId, number>) => SEGMENT_IDS.reduce((a, s) => a + r[s], 0);
  const wd = serveDay(sum(weekdayVisits));
  const we = serveDay(sum(weekendVisits));
  const demandWeek = sum(weekdayVisits) * 5 + sum(weekendVisits) * 2;
  let servedWeek = wd.served * 5 + we.served * 2;
  const capacityRatio = demandWeek > 0 ? servedWeek / demandWeek : 1;
  const utilization = Math.max(wd.util, we.util);

  // ── Basket: what each served visitor orders ──
  const enabledDrinks = DRINK_IDS.filter((d) => shop.menu[d].enabled);
  const enabledFood = FOOD_IDS.filter((f) => shop.menu[f].enabled);
  const itemsSold: Record<MenuItemId, number> = Object.fromEntries(MENU_IDS.map((i) => [i, 0])) as Record<MenuItemId, number>;
  for (const s of SEGMENT_IDS) {
    const seg = SEGMENTS[s];
    const visits = (weekdayVisits[s] * 5 + weekendVisits[s] * 2) * capacityRatio;
    if (visits <= 0 || enabledDrinks.length === 0) continue;
    const weights = enabledDrinks.map((d) => (seg.drinkAppeal[d] ?? 0.5) * Math.exp(-seg.priceSensitivity * 2.5 * Math.log(shop.menu[d].price / refPrice(city, d))));
    const total = weights.reduce((a, b) => a + b, 0);
    enabledDrinks.forEach((d, i) => { itemsSold[d] += (visits * weights[i]!) / total; });
    if (enabledFood.length) {
      const attach = Math.min(0.9, seg.foodAttach * Math.exp(-seg.priceSensitivity * 2.5 * Math.log(q.foodPriceIndex)));
      const sandwichShare = enabledFood.includes("sandwich") ? (enabledFood.includes("pastry") ? (s === "office" ? 0.5 : 0.3) : 1) : 0;
      if (enabledFood.includes("sandwich")) itemsSold.sandwich += visits * attach * sandwichShare;
      if (enabledFood.includes("pastry")) itemsSold.pastry += visits * attach * (1 - sandwichShare);
    }
  }

  // ── Stock limits ──
  const need = { beansG: 0, milkMl: 0, cups: 0, food: 0 };
  for (const id of MENU_IDS) {
    const m = MENU[id];
    need.beansG += itemsSold[id] * m.beansG;
    need.milkMl += itemsSold[id] * m.milkMl;
    need.cups += itemsSold[id] * m.cups;
    need.food += itemsSold[id] * m.food;
  }
  // Fresh milk is delivered several times a week: buy what the week needs plus ~5% waste.
  const milkBuy = Math.max(0, need.milkMl * 1.05 - shop.stock.milkMl);
  if (milkBuy > 0) {
    const cost = cents(milkBuy * u.milkPerMl);
    post(entity, [["inventory", cost], ["cash", -cost]]);
    shop.stock.milkMl += milkBuy;
  }
  // Beans & cups: sold from the shelf day by day, reordered by the rule in force.
  const coffeeRatio = runDailyStock(shop, entity, need, u);
  const milkRatio = Math.min(1, need.milkMl > 0 ? shop.stock.milkMl / need.milkMl : 1);
  const foodRatio = Math.min(1, need.food > 0 ? shop.stock.food / need.food : 1);
  let wantedDrinks = 0, servedDrinks = 0;
  for (const id of MENU_IDS) {
    const m = MENU[id];
    let r = 1;
    if (m.kind === "food") r = foodRatio;
    else {
      if (m.beansG > 0 || m.cups > 0) r = Math.min(r, coffeeRatio);
      if (m.milkMl > 0) r = Math.min(r, milkRatio);
      wantedDrinks += itemsSold[id];
    }
    itemsSold[id] *= r;
    if (m.kind === "drink") servedDrinks += itemsSold[id];
  }
  const stockoutRate = wantedDrinks > 0 ? 1 - servedDrinks / wantedDrinks : 0;
  servedWeek = servedDrinks;
  if (stockoutRate > 0.05) events.push(`${shop.name} ran out of stock — ${Math.round(stockoutRate * 100)}% of orders couldn't be served.`);

  // ── Revenue & VAT ──
  let gross = 0;
  const used: Stock = { beansG: 0, milkMl: 0, cups: 0, food: 0 };
  for (const id of MENU_IDS) {
    const n = itemsSold[id];
    gross += n * shop.menu[id].price;
    const m = MENU[id];
    used.beansG += n * m.beansG; used.milkMl += n * m.milkMl; used.cups += n * m.cups; used.food += n * m.food;
  }
  const grossC = Math.round(gross);
  const netC = Math.round(grossC / (1 + city.salesTaxFoodService));
  post(entity, [["cash", grossC], ["revenue", -netC], ["vat_payable", -(grossC - netC)]], pnl);

  // ── Consume stock, spoil food & excess milk ──
  const cogs = cents(used.beansG * u.beanPerG + used.milkMl * u.milkPerMl + used.cups * u.cup + used.food * u.food);
  shop.stock.beansG = Math.max(0, shop.stock.beansG - used.beansG);
  shop.stock.milkMl = Math.max(0, shop.stock.milkMl - used.milkMl);
  shop.stock.cups = Math.max(0, shop.stock.cups - used.cups);
  shop.stock.food = Math.max(0, shop.stock.food - used.food);
  const spoiledFood = shop.stock.food;
  const milkKeep = 0;
  const spoiledMilk = Math.max(0, shop.stock.milkMl - milkKeep);
  shop.stock.food = 0;
  shop.stock.milkMl -= spoiledMilk;
  const spoilage = cents(spoiledFood * u.food + spoiledMilk * u.milkPerMl);
  post(entity, [["cogs", cogs], ["spoilage", spoilage], ["inventory", -(cogs + spoilage)]], pnl);
  // Reorder on demand, not on what we managed to sell — otherwise a stock-out shrinks the next order.
  shop.lastDailyUsage = { beansG: need.beansG / 7, milkMl: need.milkMl / 7, cups: need.cups / 7, food: need.food / 7 };

  // ── Operating costs ──
  let wageBill = 0;
  for (const b of shop.staff) wageBill += b.hoursPerWeek * b.hourlyWage;
  // An HR team plans better rosters: less overtime and fewer temps.
  const wages = mulRate(Math.round(wageBill * (1 - ROSTER_SAVING * teamPower(state, "hr", shop.city))), 1 + city.employerPayrollTax);
  expense(entity, "wages", wages, pnl);
  expense(entity, "rent", shop.rentPerWeek, pnl);
  expense(entity, "utilities", powerBill(state, "coffee", shop.city, cents((UTILITIES_BASE_WEEK + UTILITIES_PER_M2_WEEK * shop.sizeM2) * city.constructionIndex * modProduct(state, shop, "utilityCost")), 0.8), pnl);
  expense(entity, "maintenance", cents(MACHINES[shop.machine].maintenancePerWeek * city.constructionIndex), pnl);
  if (shop.marketingPerWeek > 0) expense(entity, "marketing", shop.marketingPerWeek, pnl);
  const dep = Math.min(shop.capex - shop.depreciated, Math.round(shop.capex / DEPRECIATION_WEEKS));
  if (dep > 0) {
    post(entity, [["depreciation", dep], ["accum_depreciation", -dep]], pnl);
    shop.depreciated += dep;
  }

  // ── Satisfaction & reviews ──
  const value = clamp01(1.05 - (q.priceIndex - 1) * 1.4);
  const speedNow = clamp01(1.15 - Math.max(0, utilization - 0.5) * 1.1);
  let satNum = 0, satDen = 0;
  for (const s of SEGMENT_IDS) {
    const seg = SEGMENTS[s];
    const w = weekdayVisits[s] * 5 + weekendVisits[s] * 2;
    const sat = (seg.qualityWeight * q.quality + seg.ambianceWeight * q.ambiance + seg.speedWeight * speedNow + seg.priceSensitivity * value) /
      (seg.qualityWeight + seg.ambianceWeight + seg.speedWeight + seg.priceSensitivity);
    satNum += sat * w; satDen += w;
  }
  const satisfaction = clamp01((satDen ? satNum / satDen : 0.5) - stockoutRate * 0.6 - (1 - capacityRatio) * 0.3);
  const weekStars = Math.min(5, Math.max(1, 1 + 4.4 * Math.pow(satisfaction, 0.85)));
  const newReviews = servedWeek * 0.012;
  const effCount = Math.min(shop.reviewCount, 300);
  if (newReviews > 0) {
    shop.rating = (shop.rating * effCount + weekStars * newReviews) / (effCount + newReviews);
    shop.reviewCount += newReviews;
  }

  // ── Awareness ──
  const priceLevel = city.cappuccinoPrice / 4;
  const mkt = (shop.marketingPerWeek / 100 / (100 * priceLevel)) * (1 + 0.25 * teamPower(state, "marketing", shop.city));
  const cap = Math.min(0.97, 0.55 + 0.3 * shop.visibility + 0.12 * Math.min(1, Math.log1p(mkt)));
  const wom = shop.reviewCount > 10 ? (shop.rating - 3.6) * 0.04 : 0;
  const k = 0.022 + 0.05 * shop.visibility + 0.06 * Math.log1p(mkt) + wom;
  shop.awareness = clamp01(shop.awareness + (cap - shop.awareness) * Math.max(-0.05, k));

  // ── Staff morale, learning, turnover ──
  const shortfall = Math.max(0, 1 - hours / requiredStaffHours(shop));
  for (const b of [...shop.staff]) {
    const wageRatio = b.hourlyWage / cents(city.baristaWageHourly);
    const target = clamp01((0.62 + 0.04 * teamPower(state, "hr", shop.city)) + (shop.manager ? shop.manager.skill * 0.06 : 0) + (wageRatio - 1) * 1.2 - Math.max(0, utilization - 0.85) * 0.6 - shortfall * 0.5 + (satisfaction - 0.6) * 0.3);
    b.morale = clamp01(b.morale + (target - b.morale) * 0.3);
    b.skill = Math.min(1, b.skill + 0.006 * (1 - b.skill));
    b.weeksEmployed += 1;
    const quitChance = Math.max(0, 0.5 - b.morale) * 0.3 + 0.004;
    if (rng.chance(quitChance)) {
      shop.staff = shop.staff.filter((x) => x !== b);
      events.push(`${b.name} quit at ${shop.name}${b.morale < 0.4 ? " (low morale)" : ""}.`);
    }
  }

  const revenueNet = netC;
  const profit = -Object.values(pnl).reduce((a, v) => a + (v ?? 0), 0);
  const visits = Math.round(servedWeek);
  const kpis: ShopKpis = {
    week: state.week,
    visits,
    lostCustomers: Math.max(0, Math.round(demandWeek - servedWeek)),
    revenueNet,
    profit,
    avgTicket: visits > 0 ? Math.round(grossC / visits) : 0,
    utilization: round2(utilization),
    satisfaction: round2(satisfaction),
    stars: round2(weekStars),
    stockoutRate: round2(stockoutRate),
  };
  shop.history.push(kpis);
  if (shop.history.length > PLACE_WEEKS) shop.history.splice(0, shop.history.length - PLACE_WEEKS);
  return { kpis, pnl, events };
}

/** End-of-week auto-reorder of beans, milk and cups up to the policy target. */
export function reorderStock(shop: Shop, entity: Entity, state?: Pick<GameState, "modifiers">): void {
  const u = unitCosts(shop, state);
  const daily = shop.lastDailyUsage;
  const days = shop.policy.stockDays;
  const safety = 1.2 + (shop.manager ? shop.manager.skill * 0.25 : 0);
  const buy = {
    // 20% safety stock on top of the policy target.
    beansG: Math.max(0, daily.beansG * days * safety - shop.stock.beansG),
    milkMl: 0,
    cups: Math.max(0, daily.cups * days * safety - shop.stock.cups),
  };
  const cost = cents(buy.beansG * u.beanPerG + buy.milkMl * u.milkPerMl + buy.cups * u.cup);
  if (cost <= 0) return;
  post(entity, [["inventory", cost], ["cash", -cost]]);
  shop.stock.beansG += buy.beansG;
  shop.stock.milkMl += buy.milkMl;
  shop.stock.cups += buy.cups;
}

/** Keep the ledger's inventory equal to the physical stock valuation (e.g. after a bean-tier switch). */
export function revalueInventory(state: GameState, entity: Entity): void {
  let value = 0;
  for (const s of Object.values(state.shops)) if (s.ownerId === entity.id) value += stockValue(s, state);
  const diff = value - entity.ledger.inventory;
  if (diff !== 0) post(entity, [["inventory", diff], ["cogs", -diff]]);
}

function clamp01(x: number) { return Math.min(1, Math.max(0, x)); }
function round2(x: number) { return Math.round(x * 100) / 100; }
