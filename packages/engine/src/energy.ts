import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense } from "./ledger";
import { ENERGY_FIRMS, GROUNDS, PLAIN_IMAGE, PLANTS, oilPrice } from "./energydata";
import { answerEnergy, runEnergyAsks, type EnergyAsk } from "./energyasks";
import { applyOil, blockWorth, offerBlock, runOil, type Block, type OilCare, CARES, type OilDecision } from "./oil";
import { applyPlants, feedChips, plantIdeas, plantWorth, runPlants, type Plant, type PlantDecision, type Vote } from "./plants";
import { bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, type Boss, type MakeEntity } from "./sisters";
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
  found: number; dry: number; spills: number; /** Money that went into dry holes. */ lost: Cents; /** The last hole with nothing in it. */ empty?: { place: string; spent: Cents; week: number };
  plants: Plant[]; votes: Partial<Record<CityId, Vote>>; /** Cheap power for the people until this week. */ cheap?: number;
  /** What people think, 0..1, and how much an energy company of this size counts in the group, 0..1. */ image: number; weight: number;
  boss: Boss | null; /** The boss puts what comes in into wind and sun. */ grow?: true; kitty?: Cents;
  ask?: EnergyAsk; nextAsk: number; lastAsk?: EnergyAsk["kind"];
  history: EnergyWeek[]; top?: number;
}
export type EnergyDecision =
  | { type: "foundEnergy"; name: string } | { type: "setEnergy"; care?: OilCare; grow?: boolean } | { type: "fixOil" }
  | { type: "hireEnergyBoss"; bossId: string } | { type: "fireEnergyBoss" } | { type: "answerEnergy"; pick: number }
  | OilDecision | PlantDecision;

export const ENERGY_MIN_VALUE: Cents = cents(1_000_000_000);
export const OIL_FIX_WEEKS = 52;

export const energyCo = (s: GameState): Entity | undefined => (s.energy ? s.entities[s.energy.companyId] : undefined);
export const bossOf = (a: EnergyState): Boss | null => a.boss;
/** What a buyer offers for your oil, the whole year long: they look ahead too. */
export const oilFix = (s: GameState): number => Math.round(Math.pow(oilPrice(s), 0.65) * 0.95 * 100) / 100;
/** What you get for a barrel now, against the usual price. */
export const oilNow = (s: GameState): number => { const f = s.energy?.fixed; return f && f.until > s.week ? f.price : oilPrice(s); };
export function energyBlocked(s: GameState, coValue: Cents): string | null {
  if (s.energy) return "You already have an energy company.";
  return coValue < ENERGY_MIN_VALUE ? `Your company must be worth ${fmtM(ENERGY_MIN_VALUE)} first.` : null;
}
export const energyBosses = (s: GameState): Boss[] => bossChoices(s, "energy", (k) => 7_000 + 38_000 * k * k, s.energy?.boss ? [s.energy.boss.id] : []);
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
    case "fixOil":
      if (a.fixed && a.fixed.until > s.week) return `The price is agreed for ${a.fixed.until - s.week} more weeks.`;
      a.fixed = { price: oilFix(s), until: s.week + OIL_FIX_WEEKS };
      say(`🤝 ${e.name} gets the same price for its oil all year, whatever happens.`, "neutral");
      return null;
    case "hireEnergyBoss": {
      const b = energyBosses(s).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * 4) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * 4); a.boss = { ...b, since: s.week };
      say(`🤝 ${b.name} runs ${e.name} from now on.`, "good");
      return null;
    }
    case "fireEnergyBoss":
      if (!a.boss) return "Nobody runs the energy company.";
      expense(e, "wages", a.boss.salaryWeek * 8); say(`👋 ${a.boss.name} leaves ${e.name}.`, "neutral"); a.boss = null; delete a.grow;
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
  const oil = runOil(s, a, e, pnl, say, oilNow(s)), power = runPlants(s, a, e, pnl, say);
  const office = Math.round(cents(a.blocks.some((b) => b.state !== "offer") || a.plants.length ? 70_000 + 14_000 * a.blocks.filter((b) => b.state !== "offer").length + 6_000 * a.plants.length : 0)) + (a.boss?.salaryWeek ?? 0);
  if (office) expense(e, "wages", office, pnl);
  const sales = oil.sales + power.sales, profit = oil.profit + power.profit - office;
  a.weight = Math.round(clamp(a.weight + (Math.min(1, (a.blocks.reduce((x, b) => x + (b.state === "building" || b.state === "pumping" ? b.paid : 0), 0) + a.plants.reduce((x, p) => x + p.paid, 0)) / cents(4_000_000_000)) - a.weight) * 0.08, 0, 1) * 1000) / 1000;
  a.image = Math.round(clamp(a.image + (imageGoal(a) - a.image) * 0.022, 0, 1) * 10_000) / 10_000;
  a.history = [...a.history, { week: s.week, sales, oil: oil.profit, plants: power.profit, profit, barrels: Math.round(oil.barrels) }].slice(-156);
  // Planes that fly on your own oil skip the refinery and the trader.
  if (s.air) { const need = s.air.routes.reduce((x, r) => x + (r.last?.fuel ?? 0), 0) / cents(110 * oilPrice(s)); if (oil.barrels > 0 && oil.barrels >= need) s.air.ownFuel = true; else delete s.air.ownFuel; }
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
