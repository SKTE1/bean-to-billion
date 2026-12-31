import { lately } from "./scale";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense } from "./ledger";
import { BARREL, ENERGY_FIRMS, GROUNDS, PLAIN_IMAGE, PLANTS, TAP, oilPrice, oilYear } from "./energydata";
import { answerEnergy, runEnergyAsks, type EnergyAsk } from "./energyasks";
import { applyOil, blockWorth, fieldWeek, offerBlock, runOil, type Block, type OilCare, CARES, type OilDecision } from "./oil";
import { applyPlants, feedChips, plantIdeas, plantWorth, runPlants, type Plant, type PlantDecision, type Vote } from "./plants";
import { FIND_WEEKS, grown, bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, type Boss, type MakeEntity } from "./sisters";
import { OWN_FUEL } from "./air";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Your energy company. Oil is a gamble that pays fast and runs out, and people think less of everything you own because of it.
 * Sun and wind earn slowly for a quarter of a century, a nuclear plant even longer, and they carry the chips of your AI lab.
 * The oil itself stands in `oil.ts`, the plants in `plants.ts`.
 */
export type Pnl = Partial<Record<Account, Cents>>;
export interface EnergyWeek { week: number; sales: Cents; oil: Cents; plants: Cents; profit: Cents; barrels: number }
export interface EnergyState {
  companyId: string; founded: number; n: number;
  blocks: Block[]; /** Places that came by lately. */ seen: string[]; nextOffer: number; care: OilCare; /** What you sell your oil for, for a year. */ fixed?: { price: number; until: number };
  /** All fields at once: closed, new ones too, or as your boss sees fit. Nothing = field by field. */ tap?: "shut" | "boss";
  found: number; dry: number; spills: number; /** Money that went into dry holes. */ lost: Cents; /** The last hole with nothing in it. */ empty?: { place: string; spent: Cents; week: number };
  plants: Plant[]; votes: Partial<Record<CityId, Vote>>; /** Cheap power for the people until this week. */ cheap?: number;
  /** What people think, 0..1, and how much an energy company of this size counts in the group, 0..1. */ image: number; weight: number;
  boss: Boss | null; /** The boss puts what comes in into wind and sun. */ grow?: true; kitty?: Cents;
  ask?: EnergyAsk; nextAsk: number; /** What came up before, the last one at the end. */ had?: EnergyAsk["kind"][];
  history: EnergyWeek[]; top?: number;
}
export type EnergyDecision =
  | { type: "foundEnergy"; name: string } | { type: "setEnergy"; care?: OilCare; grow?: boolean } | { type: "fixOil" } | /** Every oil field at once. */ { type: "setTap"; tap: OilTap }
  | { type: "hireEnergyBoss"; bossId: string } | { type: "fireEnergyBoss" } | { type: "answerEnergy"; pick: number }
  | OilDecision | PlantDecision;

export type OilTap = "open" | "shut" | "boss";

export const ENERGY_MIN_VALUE: Cents = cents(1_000_000_000);
export const OIL_FIX_WEEKS = 52;

export const energyCo = (s: GameState): Entity | undefined => (s.energy ? s.entities[s.energy.companyId] : undefined);
export const bossOf = (a: EnergyState): Boss | null => a.boss;
/** What a buyer offers for your oil, the whole year long: they look ahead too. */
export const oilFix = (s: GameState): number => Math.round(oilYear(s) * 0.89 * 100) / 100;
/** What you get for a barrel now, against the usual price. */
export const oilNow = (s: GameState): number => { const f = s.energy?.fixed; return f && f.until > s.week ? f.price : oilPrice(s); };
/** What your planes pay for fuel in a week, and how many barrels that is: with that much oil of your own it is cheaper. */
const planesFuel = (s: GameState): Cents => (s.air ? s.air.routes.reduce((x, r) => x + (r.last?.fuel ?? 0), 0) : 0), planesNeed = (s: GameState): number => planesFuel(s) / cents(110 * oilPrice(s));
export const pumpingFields = (a: EnergyState): Block[] => a.blocks.filter((b) => b.state === "pumping");
/** How all your oil fields stand now; nothing when some pump and some wait. */
export function tapNow(a: EnergyState): OilTap | undefined {
  if (a.tap === "boss") return "boss";
  const all = pumpingFields(a), wait = all.filter((b) => b.rest).length;
  return !wait ? "open" : wait === all.length ? "shut" : undefined;
}
/** A week with every tap open, and with every tap closed, at what you get for a barrel now. Before wear, as on the page of a field. */
export function tapPlan(s: GameState): { open: Cents; shut: Cents; /** Your planes fly on your own oil, but only when enough of it comes up. */ planes: Cents } {
  const a = s.energy!, price = oilNow(s), fuel = planesFuel(s);
  let open = 0, shut = 0, barrels = 0;
  for (const b of pumpingFields(a)) { const on = fieldWeek(b, price, a.care, b.shut !== undefined && b.shut > s.week); open += on.profit; barrels += on.barrels; shut += fieldWeek(b, price, a.care, true).profit; }
  return { open, shut, planes: fuel > 0 && barrels >= planesNeed(s) ? Math.round(s.air!.ownFuel ? fuel * (1 / OWN_FUEL - 1) : fuel * (1 - OWN_FUEL)) : 0 };
}
function turn(a: EnergyState, shut: boolean): number {
  const all = pumpingFields(a).filter((b) => !!b.rest !== shut);
  for (const b of all) if (shut) b.rest = true; else delete b.rest;
  return all.length;
}
/** Your boss closes the taps when a barrel brings next to nothing, and opens them again in time. */
function mindTaps(s: GameState, a: EnergyState, say: Say): void {
  if (a.tap !== "boss") return;
  if (!a.boss) { delete a.tap; return; }
  const price = oilNow(s) * BARREL, shut = price < TAP.shut, n = shut || price >= TAP.open ? turn(a, shut) : 0;
  if (n) say(`🛢️ ${a.boss.name} ${shut ? "closes" : "opens"} the tap of ${n} oil field${n > 1 ? "s" : ""}: a barrel brings ${shut ? "only " : ""}$${Math.round(price)}${shut ? "" : " again"}.`, shut ? "neutral" : "good");
}
export function energyBlocked(s: GameState, coValue: Cents): string | null {
  if (s.energy) return "You already have an energy company.";
  return coValue < ENERGY_MIN_VALUE ? `Your company must be worth ${fmtM(ENERGY_MIN_VALUE)} first.` : null;
}
export const energyPay = (s: GameState) => (k: number): number => (14_000 + 66_000 * k * k) * grown(lately(s.entities[s.energy?.companyId ?? ""]).sales, 15e6);
export const energyBosses = (s: GameState): Boss[] => bossChoices(s, "energy", energyPay(s), s.energy?.boss ? [s.energy.boss.id] : []);
export const energyStory = (s: GameState, headline: string, body: string, importance: number) => ({ headline, body, company: energyCo(s)?.name ?? "", logo: { icon: "⚡", color: "#2f7d6b" }, tag: "Energy", badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });

/** Money in oil against money in sun and wind: where people think you stand. */
export function imageGoal(a: EnergyState): number {
  const dirt = a.blocks.reduce((x, b) => x + (b.state === "building" || b.state === "pumping" || b.state === "empty" ? b.paid * GROUNDS[b.ground].dirt : 0), 0), clean = a.plants.reduce((x, p) => x + p.paid * (p.kind === "atom" ? 0.35 : 1.25), 0);
  if (!dirt && !clean) return PLAIN_IMAGE;
  const ice = a.blocks.some((b) => b.ground === "ice" && b.paid > 0) ? 0.06 : 0;
  return clamp(0.27 + 0.55 * (clean / (clean + dirt)) - ice + (a.care === "high" ? 0.03 : a.care === "low" ? -0.03 : 0), 0.1, 0.85);
}

export function applyEnergy(s: GameState, d: EnergyDecision, coValue: Cents, make: MakeEntity, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  if (d.type === "foundEnergy") {
    const why = energyBlocked(s, coValue);
    if (why) return why;
    const e = foundSister(s, "energy", d.name || `${co.name.replace(/[.\s]+$/, "")} Energy`, make), rng = Rng.fromSeed(s.seed, `energystart:${s.week}`);
    const a: EnergyState = (s.energy = { companyId: e.id, founded: s.week, n: 1, blocks: [], seen: [], nextOffer: s.week + rng.int(3, 5), care: "normal", found: 0, dry: 0, spills: 0, lost: 0, plants: [], votes: {}, image: PLAIN_IMAGE, weight: 0, boss: null, nextAsk: s.week + rng.int(8, 13), history: [] });
    for (const g of ["desert", "coast", "deep"] as const) offerBlock(s, a, rng, g);
    say(`⚡ ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", energyStory(s, `${co.name} goes into energy`, `${e.name} looks for oil, wind and sun. The big ones say they are not worried, and lower their voices.`, 92));
    return null;
  }
  const a = s.energy, e = energyCo(s);
  if (!a || !e) return "Start an energy company first.";
  switch (d.type) {
    case "setEnergy":
      if (d.care && CARES[d.care]) a.care = d.care;
      if (d.grow !== undefined) { if (d.grow) a.grow = true; else { delete a.grow; delete a.kitty; } }
      return null;
    case "setTap":
      if (d.tap === "boss" && !a.boss) return "Nobody runs the energy company.";
      if (!pumpingFields(a).length) return "Nothing comes up yet.";
      if (d.tap === "open") delete a.tap; else a.tap = d.tap;
      turn(a, d.tap === "shut" || (d.tap === "boss" && oilNow(s) * BARREL < TAP.shut));
      return null;
    case "fixOil":
      if (a.fixed && a.fixed.until > s.week) return `The price is agreed for ${a.fixed.until - s.week} more weeks.`;
      a.fixed = { price: oilFix(s), until: s.week + OIL_FIX_WEEKS };
      say(`🤝 ${e.name} gets the same price for its oil all year, whatever happens.`, "neutral");
      return null;
    case "hireEnergyBoss": {
      const b = energyBosses(s).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * FIND_WEEKS); a.boss = { ...b, since: s.week };
      say(`🤝 ${b.name} runs ${e.name} from now on.`, "good");
      return null;
    }
    case "fireEnergyBoss":
      if (!a.boss) return "Nobody runs the energy company.";
      expense(e, "wages", a.boss.salaryWeek * 8); say(`👋 ${a.boss.name} leaves ${e.name}.`, "neutral"); a.boss = null; delete a.grow; if (a.tap === "boss") delete a.tap;
      return null;
    case "answerEnergy": return answerEnergy(s, a, e, d.pick, say);
    case "buildPlant": case "sellPlant": case "askAtom": { const err = applyPlants(s, a, e, d, say); feedChips(s); return err; }
    default: return applyOil(s, a, e, d, say);
  }
}

/** The best that is not oil: the boss builds it from what the company earns. */
function growEnergy(s: GameState, a: EnergyState, e: Entity, earned: Cents, say: Say): void {
  if (!a.grow || !a.boss) return;
  a.kitty = Math.max(0, (a.kitty ?? 0) + Math.max(0, Math.round(earned * 0.79)));
  if ((s.week - a.founded) % 4) return;
  const p = plantIdeas(s).find((x) => x.back >= 0.06);
  if (!p || p.cost > a.kitty || p.cost > e.ledger.cash) return;
  a.kitty -= p.cost; applyPlants(s, a, e, { type: "buildPlant", city: p.city, kind: p.kind }, say);
}
export const energyRank = (a: EnergyState): number => ENERGY_FIRMS.filter((x) => x.week * 100 > (a.history.at(-1)?.sales ?? 0)).length + 1;

export function runEnergy(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, a = s.energy, e = energyCo(s);
  if (!a || !e || e.bankrupt) return pnl;
  if (a.fixed && a.fixed.until <= s.week) { delete a.fixed; say("🤝 Your agreed oil price has ended. From now on you get the price of the day.", "neutral"); }
  mindTaps(s, a, say);
  const oil = runOil(s, a, e, pnl, say, oilNow(s)), power = runPlants(s, a, e, pnl, say);
  const office = Math.round(cents(a.blocks.some((b) => b.state !== "offer") || a.plants.length ? 70_000 + 14_000 * a.blocks.filter((b) => b.state !== "offer").length + 6_000 * a.plants.length : 0)) + (a.boss?.salaryWeek ?? 0);
  if (office) expense(e, "wages", office, pnl);
  const sales = oil.sales + power.sales, profit = oil.profit + power.profit - office;
  a.weight = Math.round(clamp(a.weight + (Math.min(1, (a.blocks.reduce((x, b) => x + (b.state === "building" || b.state === "pumping" ? b.paid : 0), 0) + a.plants.reduce((x, p) => x + p.paid, 0)) / cents(4_000_000_000)) - a.weight) * 0.08, 0, 1) * 1000) / 1000;
  a.image = Math.round(clamp(a.image + (imageGoal(a) - a.image) * 0.022, 0, 1) * 10_000) / 10_000;
  a.history = [...a.history, { week: s.week, sales, oil: oil.profit, plants: power.profit, profit, barrels: Math.round(oil.barrels) }].slice(-156);
  // Planes that fly on your own oil skip the refinery and the trader.
  if (s.air) { if (oil.barrels > 0 && oil.barrels >= planesNeed(s)) s.air.ownFuel = true; else delete s.air.ownFuel; }
  const rank = energyRank(a);
  if (sales > 0 && rank < (a.top ?? ENERGY_FIRMS.length + 1)) {
    a.top = rank; const passed = ENERGY_FIRMS[rank - 1]!;
    say(`🏆 ${e.name} sells more energy than ${passed.name}: number ${rank} in the world.`, "good", energyStory(s, rank === 1 ? `${e.name} is the largest energy company in the world` : `${e.name} is bigger than ${passed.name}`, rank === 1 ? "Nobody sells more. Somebody in a glass tower takes down a portrait." : `Number ${rank} in the world now. ${ENERGY_FIRMS[rank - 2]!.name} is the next one ahead.`, rank === 1 ? 99 : 76));
  }
  growEnergy(s, a, e, profit, say);
  runEnergyAsks(s, a, e, say, pnl);
  return pnl;
}

/** Every field and plant for what a buyer pays. */
export function energyValue(s: GameState): Cents {
  const a = s.energy, e = energyCo(s);
  if (!a || !e) return 0;
  return sisterValue(e, 0, 0, a.blocks.reduce((x, b) => x + blockWorth(s, b), 0) + a.plants.reduce((x, p) => x + plantWorth(s, p), 0));
}
export const energyUpstream = (s: GameState): Cents => sisterUpstream(s, energyCo(s), Math.max(5_000_000_00, (s.energy?.history.at(-1)?.sales ?? 0) * 4));
/** For the page: how much more or less everything else sells because of it. */
export const PLANT_NAMES = Object.fromEntries(Object.entries(PLANTS).map(([k, p]) => [k, p.name]));
