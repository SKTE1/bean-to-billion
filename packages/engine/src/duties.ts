import { cents, mulRate, type Cents } from "./money";
import type { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { expense, post } from "./ledger";
import { marketWageMult } from "./talent";
import type { CityId, Decision, Entity, GameState, NewsItem, Shop, Stock } from "./types";
import { requiredStaffHours, staffHours } from "./shop";

/**
 * Who does what in a café:
 *  - no manager: you — marketing, the reorder rule and hiring are yours to set;
 *  - a manager runs restocking, hiring and local marketing of their café;
 *  - a CHRO hires staff everywhere and (re)hires managers;
 *  - a CMO runs marketing per city.
 */
export const FOUNDER_MAX_HOURS = 70;
export const MANAGER_REORDER_AT = 2;

export type Duty = "restock" | "hiring" | "marketing";
export function whoDoes(s: GameState, shop: Shop, duty: Duty): "you" | "manager" | "chro" | "cmo" {
  if (duty === "marketing") return s.executives?.cmo ? "cmo" : shop.manager ? "manager" : "you";
  if (duty === "hiring") return shop.manager ? "manager" : s.executives?.chro ? "chro" : "you";
  return shop.manager ? "manager" : "you";
}

export const founderHoursElsewhere = (s: GameState, shopId: string) =>
  Object.values(s.shops).reduce((a, x) => a + (x.id === shopId ? 0 : x.founderHours), 0);

// ───────────────────────── Daily restocking ─────────────────────────

const DAY_WEIGHTS = [0.9, 0.95, 1, 1, 1.05, 1.15, 0.95];

/** Reorder rule in force: [reorder when below N days, order up to M days]. N = 0 means manual only. */
export function reorderRule(shop: Shop): [number, number] {
  if (shop.manager) return [MANAGER_REORDER_AT, Math.max(5, shop.policy.stockDays)];
  return [shop.policy.reorderAt ?? 2, shop.policy.stockDays];
}

/**
 * Plays the week day by day for beans and cups: what's on the shelf is sold,
 * and at closing time an order is placed if stock fell below the reorder point
 * (delivered the next morning). Returns the share of coffee demand served.
 */
export function runDailyStock(shop: Shop, entity: Entity, need: Pick<Stock, "beansG" | "cups">, unit: { beanPerG: number; cup: number }): number {
  const [at, upTo] = reorderRule(shop);
  const avg = { beansG: Math.max(shop.lastDailyUsage.beansG, need.beansG / 7), cups: Math.max(shop.lastDailyUsage.cups, need.cups / 7) };
  const safety = shop.manager ? 1.1 + shop.manager.skill * 0.2 : 1;
  const sim = { beansG: shop.stock.beansG, cups: shop.stock.cups };
  let served = 0;
  for (const w of DAY_WEIGHTS) {
    const nb = (need.beansG * w) / 7, nc = (need.cups * w) / 7;
    const r = Math.min(1, nb > 0 ? sim.beansG / nb : 1, nc > 0 ? sim.cups / nc : 1);
    served += r * w;
    sim.beansG -= r * nb;
    sim.cups -= r * nc;
    if (at > 0 && (sim.beansG < avg.beansG * at || sim.cups < avg.cups * at)) {
      const buy = { beansG: Math.max(0, avg.beansG * upTo * safety - sim.beansG), cups: Math.max(0, avg.cups * upTo * safety - sim.cups) };
      const cost = cents(buy.beansG * unit.beanPerG + buy.cups * unit.cup);
      if (cost > 0) {
        post(entity, [["inventory", cost], ["cash", -cost]]);
        shop.stock.beansG += buy.beansG; shop.stock.cups += buy.cups;
        sim.beansG += buy.beansG; sim.cups += buy.cups;
      }
    }
  }
  return served / 7;
}

/** Manual order: top beans and cups up to this many days of use. */
export function orderStockNow(shop: Shop, entity: Entity, days: number, unit: { beanPerG: number; cup: number }): Cents {
  const d = shop.lastDailyUsage.beansG > 0 ? shop.lastDailyUsage : { ...shop.lastDailyUsage, beansG: 1800, cups: 70 };
  const buy = { beansG: Math.max(0, d.beansG * days - shop.stock.beansG), cups: Math.max(0, d.cups * days - shop.stock.cups) };
  const cost = cents(buy.beansG * unit.beanPerG + buy.cups * unit.cup);
  if (cost <= 0) return 0;
  post(entity, [["inventory", cost], ["cash", -cost]]);
  shop.stock.beansG += buy.beansG; shop.stock.cups += buy.cups;
  return cost;
}

// ───────────────────────── Marketing ─────────────────────────

const launchBudget = (city: CityId): Cents => cents(CITIES[city].cappuccinoPrice * 120);
const lastRevenue = (shop: Shop) => shop.history.at(-1)?.revenueNet ?? 0;

/** Managers spend a share of their café's revenue: more while few people know it. */
function managerMarketing(shop: Shop): Cents {
  if (!shop.history.length) return launchBudget(shop.city);
  const pct = shop.awareness < 0.5 ? 0.06 : 0.03;
  return Math.round((lastRevenue(shop) * pct) / 1000) * 1000;
}

/** Start of week: managers and the CMO set the marketing budgets they're responsible for. */
export function runMarketing(s: GameState): void {
  const open = Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId);
  if (s.executives?.cmo) {
    const pct = s.cmoBudgetPct ?? 0.04;
    for (const city of new Set(open.map((x) => x.city))) {
      const shops = open.filter((x) => x.city === city);
      const budget = shops.reduce((a, x) => a + (x.history.length ? lastRevenue(x) : launchBudget(city) / pct), 0) * pct;
      const weights = shops.map((x) => 1.3 - x.awareness);
      const total = weights.reduce((a, b) => a + b, 0);
      shops.forEach((x, i) => { x.marketingPerWeek = Math.round((budget * weights[i]!) / total / 1000) * 1000; });
    }
    return;
  }
  for (const shop of open) if (shop.manager) shop.marketingPerWeek = managerMarketing(shop);
}

/** Total marketing a city gets per week. */
export const cityMarketing = (s: GameState, city: CityId): Cents =>
  Object.values(s.shops).filter((x) => x.city === city && x.status === "open").reduce((a, x) => a + x.marketingPerWeek, 0);

// ───────────────────────── CHRO: managers ─────────────────────────

const FIRST = ["Rita", "Bruno", "Clara", "Tariq", "Sanne", "Marek", "Lucía", "Emil", "Noor", "Dario", "Yuki", "Ines"];
const LAST = ["Costa", "Meyer", "Dubois", "Saito", "Verhoeven", "Petrov", "Ortega", "Hansen", "Malik", "Greco"];

/**
 * With a CHRO, every café that lost its manager gets a new one at least as
 * good, and every new café gets one when it opens. A recruitment fee applies.
 */
export function chroStaffManagers(s: GameState, company: Entity, rng: Rng, say: (t: string, tone: NewsItem["tone"]) => void): void {
  const chro = s.executives?.chro;
  if (!chro) return;
  for (const shop of Object.values(s.shops)) {
    if (shop.ownerId !== company.id || shop.manager || shop.status === "closed") continue;
    const newCafe = shop.status === "fitting_out" && shop.weeksUntilOpen <= 0;
    const replacing = shop.managerLeftSkill !== undefined;
    // Open cafés you don't work in yourself also get a manager.
    const unrun = shop.status === "open" && shop.founderHours <= 0;
    if (!newCafe && !replacing && !unrun) continue;
    const floor = Math.max(shop.managerLeftSkill ?? 0, 0.5 + chro.skill * 0.15);
    const pool = s.managerCandidates.filter((c) => c.city === shop.city && c.skill >= floor).sort((a, b) => b.skill - a.skill);
    const wage = CITIES[shop.city].baristaWageHourly;
    let name: string, skill: number, ask: number, star: boolean | undefined;
    if (pool[0]) {
      ({ name, skill, wageAsk: ask, star } = pool[0]);
      s.managerCandidates = s.managerCandidates.filter((c) => c !== pool[0]);
    } else {
      skill = Math.round(Math.min(0.97, floor + rng.range(0, 0.05)) * 100) / 100;
      name = `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
      ask = Math.round(marketWageMult(skill) * 1.05 * 100) / 100;
    }
    const hourly = cents(wage * ask);
    shop.manager = { id: `mgr${s.nextId++}`, name, skill, hourlyWage: hourly, weeksEmployed: 0, star };
    shop.followTemplate = true;
    shop.policy.autoFood = true;
    delete shop.managerLeftSkill;
    const fee = mulRate(hourly * 40 * 3, 1 + CITIES[shop.city].employerPayrollTax);
    expense(company, "fees", fee);
    say(`🤝 ${chro.name} (CHRO) hired ${name} (skill ${Math.round(skill * 100)}) to run ${shop.name}.`, "good");
  }
}

// ───────────────────────── Hiring (yours, until someone does it for you) ─────────────────────────

/** Best-value applicants that would cover the café's opening hours — as decisions you can confirm. */
export function hiringPlan(s: GameState, shop: Shop): Decision[] {
  let gap = requiredStaffHours(shop) * 0.95 - staffHours(shop);
  const pool = s.applicants.filter((a) => a.city === shop.city).sort((a, b) => b.skill / b.wageAsk - a.skill / a.wageAsk);
  const out: Decision[] = [];
  for (const a of pool) {
    if (gap <= 0) break;
    const hours = gap > 24 ? 38 : 20;
    out.push({ type: "hire", shopId: shop.id, applicantId: a.id, hoursPerWeek: hours });
    gap -= hours;
  }
  return out;
}

/** Hours short of what the opening hours need (0 if covered). */
export const staffGap = (shop: Shop) => Math.max(0, Math.round(requiredStaffHours(shop) * 0.95 - staffHours(shop)));
