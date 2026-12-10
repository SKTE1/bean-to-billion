import { cents, mulRate, type Cents } from "./money";
import type { Rng } from "./rng";
import { CITIES } from "./data/cities";
import { MENU, MENU_IDS } from "./data/menu";
import { expense } from "./ledger";
import { refPrice } from "./shop";
import { STAR_BIOS } from "./talent";
import type {
  Account, ChainTemplate, CityId, Entity, GameState, Manager, ManagerCandidate, MenuItemId, PriceStrategy, Shop,
} from "./types";

export const MANAGER_HOURS = 40;

export const STRATEGY_MULT: Record<PriceStrategy, number> = { budget: 0.9, match: 1, premium: 1.15 };

export function defaultTemplate(): ChainTemplate {
  return {
    priceStrategy: "match",
    beanTier: "specialty",
    hoursPerDay: 12,
    menu: Object.fromEntries(MENU_IDS.map((id) => [id, MENU[id].enabledByDefault])) as Record<MenuItemId, boolean>,
    marketingPerWeek: 0,
  };
}

const FIRST = ["Alex", "Sofia", "Marco", "Léa", "Jonas", "Aiko", "Priya", "Tomás", "Nadia", "Oliver", "Yara", "Felix", "Inés", "Ravi", "Hugo", "Mei"];
const LAST = ["Moreau", "Santos", "Becker", "Ito", "Khan", "Novak", "Rossi", "Clarke", "Haddad", "Fernández", "Lindqvist", "Okafor"];

export function makeManagerCandidate(state: GameState, city: CityId, rng: Rng): ManagerCandidate {
  const skill = Math.min(0.95, Math.max(0.2, rng.normal(0.55, 0.15)));
  const c: ManagerCandidate = {
    id: `mgr${state.nextId++}`,
    city,
    name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`,
    skill: Math.round(skill * 100) / 100,
    // A shift manager earns a bit more than a barista and works the bar most of the week.
    wageAsk: Math.round((1.0 + skill * 0.3 + rng.range(-0.04, 0.06)) * 100) / 100,
    weeksLeft: rng.int(3, 6),
  };
  // Talent market: now and then a proven star is looking — briefly, and at a price.
  if (state.week > 0 && rng.chance(0.07)) {
    c.star = true;
    c.skill = Math.round(rng.range(0.85, 0.97) * 100) / 100;
    c.wageAsk = Math.round((1.0 + c.skill * 0.3 + 0.35) * 100) / 100;
    c.weeksLeft = 2;
    c.bio = rng.pick(STAR_BIOS);
  }
  return c;
}

export function tickManagerCandidates(state: GameState, cities: CityId[], rng: Rng): void {
  state.managerCandidates = state.managerCandidates.filter((c) => (c.weeksLeft -= 1) > 0);
  for (const city of cities) {
    const n = state.managerCandidates.filter((c) => c.city === city).length;
    for (let i = n; i < 3; i++) state.managerCandidates.push(makeManagerCandidate(state, city, rng));
  }
}

export function hireManager(state: GameState, shop: Shop, candidateId: string): string | null {
  const c = state.managerCandidates.find((x) => x.id === candidateId && x.city === shop.city);
  if (!c) return "That manager already took another job.";
  if (shop.manager) return "This café already has a manager.";
  shop.manager = { id: c.id, name: c.name, skill: c.skill, hourlyWage: cents(CITIES[shop.city].baristaWageHourly * c.wageAsk), weeksEmployed: 0, star: c.star };
  shop.followTemplate = true;
  shop.policy.autoStaff = true;
  shop.policy.autoFood = true;
  state.managerCandidates = state.managerCandidates.filter((x) => x !== c);
  return null;
}

export const managerWeeklyCost = (shop: Shop): Cents =>
  shop.manager ? mulRate(shop.manager.hourlyWage * MANAGER_HOURS, 1 + CITIES[shop.city].employerPayrollTax) : 0;

export function payManager(shop: Shop, entity: Entity, pnl: Partial<Record<Account, Cents>>): void {
  const cost = managerWeeklyCost(shop);
  if (cost > 0) expense(entity, "wages", cost, pnl);
  if (shop.manager) shop.manager.weeksEmployed += 1;
}

/**
 * Start of week for managed shops: apply chain standards and steer prices
 * on last week's traffic. Better managers react more precisely.
 */
export function applyManagement(state: GameState, shop: Shop): void {
  const m: Manager | null = shop.manager;
  if (!m || shop.status !== "open") return;
  shop.policy.stockDays = Math.max(shop.policy.stockDays, 7);
  if (!shop.followTemplate) return;
  const t = state.template;
  shop.beanTier = t.beanTier;
  shop.hoursPerDay = t.hoursPerDay;
  // With a CMO, menu and prices are set company-wide.
  if (state.executives?.cmo) return;
  for (const id of MENU_IDS) shop.menu[id].enabled = t.menu[id];

  const last = shop.history.at(-1);
  let nudge = 0;
  if (last) {
    if (last.utilization > 0.9) nudge = 0.04;           // queues out the door → charge a bit more
    else if (last.utilization < 0.3 && shop.awareness > 0.5) nudge = -0.03; // known but empty → a bit cheaper
  }
  const city = CITIES[shop.city];
  const target = STRATEGY_MULT[t.priceStrategy];
  for (const id of MENU_IDS) {
    const ref = refPrice(city, id);
    const current = shop.menu[id].price / ref;
    // Move toward target (+ nudge); skill = how quickly and precisely.
    const goal = Math.min(target * 1.12, Math.max(target * 0.9, current + nudge));
    const blended = current + (goal - current) * (0.4 + 0.5 * m.skill);
    const anchored = blended + (target - blended) * 0.25;
    shop.menu[id].price = Math.round((ref * anchored) / 10) * 10;
  }
}

/** Manager picks an answer for a shop-level decision event. */
export function managerChoice(shop: Shop, choices: number, defaultChoice: number): number {
  if (!shop.manager) return defaultChoice;
  // Skilled managers act proactively (first option is the "deal with it" answer).
  return shop.manager.skill >= 0.5 || choices === 1 ? 0 : defaultChoice;
}
