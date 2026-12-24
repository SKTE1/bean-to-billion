import { CITIES } from "./data/cities";
import { DECOR, MACHINES, SEAT_COST } from "./data/menu";
import type { Say } from "./features";
import { emptyLedger, post } from "./ledger";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { reorderStock, requiredStaffHours, simulateShopWeek, staffHours } from "./shop";
import type { DecorTier, Entity, GameState, MachineTier, Shop, ShopId } from "./types";

/** Making an open café better: another machine, a finer finish, more seats. */
export interface RefitChange { machine?: MachineTier; decor?: DecorTier; seats?: number }
export type RefitDecision = { type: "refitShop"; shopId: ShopId } & RefitChange;

/** One café in a plan of the growth advisor. `from` = how it was when the plan was made. */
export interface ShopUpgrade extends RefitChange { shopId: ShopId; from: { machine: MachineTier; decor: DecorTier; seats: number }; cost: Cents; gain: Cents }

/** Weeks of works for a finish or seats, and how many guests still come meanwhile. A machine is swapped overnight. */
export const REFIT_WEEKS = 1, REFIT_TRADE = 0.5;
export const BUILDERS = "Builders at work";
/** What the old finish still saves on the new one. */
const OLD_FINISH = 0.4;

/** Seats that fit in a café. */
export const maxSeats = (sizeM2: number) => Math.floor(sizeM2 * 0.6);

export function refitCost(shop: Pick<Shop, "city" | "sizeM2" | "machine" | "decor" | "seats">, c: RefitChange): Cents {
  const ci = CITIES[shop.city].constructionIndex;
  let sum = 0;
  if (c.machine && c.machine !== shop.machine) sum += cents(MACHINES[c.machine].cost * Math.sqrt(ci));
  if (c.decor !== undefined && c.decor > shop.decor) sum += cents((1500 + (DECOR[c.decor].costPerM2 - OLD_FINISH * DECOR[shop.decor].costPerM2) * shop.sizeM2) * ci);
  if (c.seats && c.seats > shop.seats) sum += cents((500 + (c.seats - shop.seats) * SEAT_COST) * ci);
  return sum;
}

export function applyRefit(s: GameState, d: RefitDecision, say: Say): string | null {
  const shop = s.shops[d.shopId], co = s.entities[s.mainCompanyId]!;
  if (!shop || shop.ownerId !== co.id) return "That café is not yours.";
  if (shop.status !== "open") return "The café has to be open first.";
  if (d.machine && !MACHINES[d.machine]) return "Nobody sells that machine.";
  if (d.decor !== undefined && (!DECOR[d.decor] || d.decor < shop.decor)) return "The finish can only get better.";
  if (d.seats !== undefined && (!Number.isInteger(d.seats) || d.seats < shop.seats || d.seats > maxSeats(shop.sizeM2))) return `There is room for ${maxSeats(shop.sizeM2)} seats.`;
  const works = (d.decor ?? shop.decor) > shop.decor || (d.seats ?? 0) > shop.seats;
  if (works && s.modifiers.some((m) => m.shopId === shop.id && m.label === BUILDERS)) return "The builders are still at work there.";
  const cost = refitCost(shop, d);
  if (cost <= 0) return "Choose something that is new for this café.";
  if (co.ledger.cash < cost) return "Not enough cash for this work.";
  const what = changesOf(shop, d);
  post(co, [["fixed_assets", cost], ["cash", -cost]]);
  shop.capex += cost;
  shop.machine = d.machine ?? shop.machine; shop.decor = d.decor ?? shop.decor; shop.seats = d.seats ?? shop.seats;
  if (works) s.modifiers.push({ kind: "demand", value: REFIT_TRADE, weeksLeft: REFIT_WEEKS, shopId: shop.id, label: BUILDERS });
  say(`🔨 ${shop.name} gets ${what.join(" and ")}.${works ? " It is quiet for a week." : ""}`, "good");
  return null;
}

/** The changes in words: "a Magpie machine", "a stylish finish", "8 more seats". */
export function changesOf(shop: Pick<Shop, "machine" | "decor" | "seats">, c: RefitChange): string[] {
  const out: string[] = [];
  if (c.machine && c.machine !== shop.machine) out.push(`${/^[AEIOU]/.test(MACHINES[c.machine].label) ? "an" : "a"} ${MACHINES[c.machine].label} machine`);
  if (c.decor !== undefined && c.decor > shop.decor) out.push(`a ${DECOR[c.decor].label.toLowerCase()} finish`);
  if (c.seats && c.seats > shop.seats) out.push(`${c.seats - shop.seats} more seats`);
  return out;
}

// ───────────────────────── What it would bring ─────────────────────────

const AHEAD = 26, LAST = 8;

/** Profit a week of this café in about half a year, with a change (or none), worked out with the real shop model. */
export function profitWith(state: GameState, shop: Shop, c: RefitChange): Cents {
  const x: Shop = structuredClone({ ...shop, history: shop.history.slice(-8) });
  x.machine = c.machine ?? x.machine; x.decor = c.decor ?? x.decor; x.seats = c.seats ?? x.seats;
  const e: Entity = {
    id: "refit", name: "refit", kind: "company", sector: "coffee", hqCity: x.city, shareholders: {}, sharesOutstanding: 1, ledger: emptyLedger(), quarterPnl: {},
    taxLossCarryforward: 0, loans: [], creditLine: null, weeksInsolvent: 0, bankrupt: false,
  };
  x.ownerId = e.id;
  const box: GameState = { ...state, shops: { ...state.shops, [x.id]: x }, modifiers: state.modifiers.filter((m) => m.shopId !== x.id) };
  // The same luck with and without the change, so that only the change makes a difference.
  const rng = Rng.fromSeed(state.seed, `refit:${x.id}:${state.week}`), pay = cents(CITIES[x.city].baristaWageHourly * 1.15);
  let sum = 0;
  for (let w = 0; w < AHEAD; w++) {
    while (staffHours(x) < requiredStaffHours(x) * 0.95) x.staff.push({ id: `r${w}-${x.staff.length}`, name: "Barista", skill: 0.45, morale: 0.7, hourlyWage: pay, hoursPerWeek: 38, weeksEmployed: 0 });
    const k = simulateShopWeek({ ...box, week: state.week + 1 + w }, x, e, rng).kpis;
    reorderStock(x, e, box);
    if (w >= AHEAD - LAST) sum += k.profit;
  }
  return Math.round(sum / LAST);
}

/** The best set of changes for one café: every step has to earn itself back within `hurdle` weeks. Null = leave it as it is. */
export function bestRefit(state: GameState, shop: Shop, hurdle: number, most: Cents = Infinity): ShopUpgrade | null {
  const base = profitWith(state, shop, {}), room = maxSeats(shop.sizeM2);
  let set: RefitChange = {}, cost = 0, gain = 0;
  for (let round = 0; round < 3; round++) {
    const steps: RefitChange[] = [];
    if (!set.machine) for (const m of Object.keys(MACHINES).map(Number) as MachineTier[]) if (m !== shop.machine && (MACHINES[m].drinksPerHour > MACHINES[shop.machine].drinksPerHour || MACHINES[m].quality > MACHINES[shop.machine].quality)) steps.push({ machine: m });
    if (set.decor === undefined) for (const d of [1, 2, 3] as DecorTier[]) if (d > shop.decor) steps.push({ decor: d });
    if (!set.seats && room >= shop.seats + 4) steps.push({ seats: room });
    let best: { set: RefitChange; cost: Cents; gain: Cents; worth: number } | null = null;
    for (const step of steps) {
      const next = { ...set, ...step }, c = refitCost(shop, next);
      if (c > most || c <= cost) continue;
      const g = profitWith(state, shop, next) - base, extra = g - gain, weeks = (c - cost) / Math.max(1, extra);
      if (extra <= 0 || weeks > hurdle) continue;
      // What it leaves after two years counts, not only the quickest win.
      const worth = extra * hurdle - (c - cost);
      if (!best || worth > best.worth) best = { set: next, cost: c, gain: g, worth };
    }
    if (!best) break;
    ({ set, cost, gain } = best);
  }
  return cost > 0 ? { ...set, shopId: shop.id, from: { machine: shop.machine, decor: shop.decor, seats: shop.seats }, cost, gain } : null;
}

/** Is a café still as it was when the plan was made? */
export function upgradeStands(s: GameState, u: ShopUpgrade): boolean {
  const x = s.shops[u.shopId];
  return !!x && x.status === "open" && x.ownerId === s.mainCompanyId && x.machine === u.from.machine && x.decor === u.from.decor && x.seats === u.from.seats;
}
