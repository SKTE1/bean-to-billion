import { feel } from "./links";
import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { payTaxNow } from "./finance";
import { valuation } from "./ownership";
import { USUAL_OIL, BARREL, GROUNDS, LAYERS, MUD, OVER_YEARS, PLACES, STUDY, oilPrice, type GroundId } from "./energydata";
import { bossOf, energyStory, type EnergyState, type Pnl } from "./energy";
import { clamp, fmtM } from "./sisters";
import type { Say } from "./features";
import type { Entity, GameState } from "./types";

/**
 * Oil. You buy the right to drill somewhere, and nobody knows what lies there. Every layer costs money and says a little more;
 * most holes are dry. What you find is gone after some years, and what it brings follows the price of the world.
 */
export type OilPace = "slow" | "normal" | "fast";
/** How big a platform you build: what it costs, and which part of the field comes up in a year. */
export const OIL_PACES: Record<OilPace, { label: string; build: number; rate: number }> = { slow: { label: "Small", build: 0.9, rate: 0.13 }, normal: { label: "Normal", build: 1, rate: 0.2 }, fast: { label: "Large", build: 1.12, rate: 0.32 } };
export type OilCare = "low" | "normal" | "high";
/** Dollars a barrel, and how often something leaks. */
export const CARES: Record<OilCare, { label: string; cost: number; spill: number; text: string }> = { low: { label: "Little", cost: -1.5, spill: 2.5, text: "Cheap, until it isn't" }, normal: { label: "Normal", cost: 0, spill: 1, text: "As the law asks" }, high: { label: "A lot", cost: 1.4, spill: 0.25, text: "Leaks are rare" } };

export interface Block {
  id: string; place: string; ground: GroundId; /** How big things are here, against a group worth ten billion. */ k: number;
  /** offer = you can buy it; mine = nothing drilled yet; look = the drill stopped and you decide; found = oil, and nothing built yet; empty = to clean up. */
  state: "offer" | "mine" | "study" | "drilling" | "look" | "found" | "building" | "pumping" | "empty";
  price: Cents; /** The offer ends, or the study, the drill or the platform is ready. */ until: number;
  /** The chance that there is oil in the layers you haven't seen yet. */ odds: number; study?: "good" | "bad"; mud?: "good" | "bad"; /** Layers drilled. */ layer: number;
  /** Nobody knows this. 0 = nothing. */ truth: { layer: number; size: number };
  /** 0.5 = a partner pays and gets half. */ share: number; /** Everything you paid before there was oil. */ spent: Cents;
  /** Millions of barrels, all of it and what is left. */ size?: number; left?: number; pace?: OilPace; paid: Cents; worn: Cents; since?: number; /** Nothing comes up: you wait for a better price. */ rest?: true; /** Repairs until this week. */ shut?: number;
  last?: { barrels: number; sales: Cents; profit: Cents }; history?: { week: number; profit: Cents }[]; /** What it brought since the first barrel. */ total?: Cents;
}
export type OilDecision =
  | { type: "buyBlock"; id: string } | { type: "studyBlock"; id: string } | { type: "drill"; id: string; partner?: boolean } | { type: "stopDrill"; id: string }
  | { type: "buildField"; id: string; pace: OilPace } | { type: "sellBlock"; id: string } | /** A partner takes half of a find, and pays half of the platform. */ { type: "shareFind"; id: string } | { type: "restField"; id: string; rest: boolean } | { type: "cleanField"; id: string; leave?: boolean };

const money = (x: number): Cents => Math.round(x * 100), nice = (x: number): Cents => { const step = 10 ** Math.max(5, Math.floor(Math.log10(Math.max(1, x))) - 1); return money(Math.max(1e5, Math.round(x / step) * step)); };
export const placeOf = (b: Pick<Block, "place">) => PLACES.find((p) => p.id === b.place)!;
export const blockName = (b: Pick<Block, "place">): string => placeOf(b).name;

// ───────────────────────── What it costs and brings ─────────────────────────

/** What is left of a barrel after bringing it up and after the country took its part, in dollars. */
export const perBarrelLeft = (ground: GroundId, price: number, care: OilCare = "normal"): number => { const g = GROUNDS[ground], x = price * BARREL - g.lift - CARES[care].cost; return x > 0 ? x * (1 - g.state) : x; };
/** Very cheap or very dear oil never stays that way: this is what you may count on over the years. */
export const longPrice = (s: Pick<GameState, "oil">): number => OVER_YEARS * Math.pow(oilPrice(s) / OVER_YEARS, 0.1);

/** Millions of barrels in a week: steady until half is gone, then less and less. */
const flow = (size: number, left: number, pace: OilPace): number => Math.min(left, (OIL_PACES[pace].rate / 52) * Math.min(size, 2 * left));
const EMPTY = 0.05;
/** Years until `left` is nearly gone, and what each barrel is worth today next to one you have now. */
function drain(size: number, left: number, pace: OilPace, wait = 0): { years: number; now: number } {
  let x = left, w = 0, got = 0;
  while (x > size * EMPTY && w < 2_000) { const q = flow(size, x, pace) * 8; got += q * Math.pow(0.92, (w + wait + 4) / 52); x -= q; w += 8; }
  return { years: w / 52, now: left > 0 ? got / left : 0 };
}
export interface FieldPlan { cost: Cents; /** Weeks from the order until it has paid for itself; nothing when it never does. */ back?: number; /** Barrels and profit in a good week, before wear. */ barrels: number; week: Cents; /** Everything it will bring, before what the platform costs. */ total: Cents; years: number; weeks: number; /** What the find is worth now, with the platform still to pay. */ worth: Cents }
/** A platform on a find of `size` million barrels, for your part. */
export function fieldPlan(s: GameState, b: Pick<Block, "ground" | "share">, size: number, pace: OilPace = "normal", price = longPrice(s)): FieldPlan {
  const g = GROUNDS[b.ground], care = s.energy?.care ?? "normal", each = perBarrelLeft(b.ground, price, care), d = drain(size, size, pace, g.works), cost = nice(size * 1e6 * g.build * OIL_PACES[pace].build * b.share), barrels = flow(size, size, pace) * 1e6 * b.share;
  let x = size, w = 0, sum = 0;
  while (sum < cost && x > size * EMPTY && each > 0) { const q = flow(size, x, pace); sum += money(q * 1e6 * b.share * each); x -= q; w++; }
  return { cost, barrels, week: money(barrels * each), total: money(size * 1e6 * (1 - EMPTY) * each * b.share), years: d.years, weeks: g.works, ...(sum >= cost ? { back: g.works + w } : {}), worth: Math.max(0, money(size * 1e6 * each * d.now * b.share) - cost) };
}
/** What one more layer costs, and how long it takes. */
export const layerCost = (b: Pick<Block, "ground" | "k" | "share">, layer: number, share = b.share): Cents => nice(GROUNDS[b.ground].drill * Math.pow(b.k, 0.8) * (LAYERS.cost[layer] ?? 0) * share);
export const layerWeeks = (b: Pick<Block, "ground">, layer: number): number => Math.max(2, Math.round(GROUNDS[b.ground].weeks * (LAYERS.weeks[layer] ?? 1)));
export const studyCost = (b: Pick<Block, "ground" | "k">): Cents => nice(GROUNDS[b.ground].drill * Math.pow(b.k, 0.8) * STUDY.cost);
/** If there is oil, the chance that it lies in the next layer. */
const inNext = (layer: number): number => LAYERS.in[layer]! / LAYERS.in.slice(layer).reduce((x, y) => x + y, 0);
/** The chance that the next layer has oil. */
export const nextOdds = (b: Pick<Block, "odds" | "layer">): number => (b.layer > 2 ? 0 : b.odds * inNext(b.layer));
const afterDry = (odds: number, layer: number): number => { const q = inNext(layer); return (odds * (1 - q)) / Math.max(1e-9, 1 - odds * q); };
const withSign = (odds: number, yes: number, no: number, good: boolean): number => { const a = good ? yes : 1 - yes, b = good ? no : 1 - no; return (odds * a) / Math.max(1e-9, odds * a + (1 - odds) * b); };
/** What experts expect to find in a layer, in millions of barrels. */
export const expected = (b: Pick<Block, "ground" | "k">, layer: number): number => GROUNDS[b.ground].size * b.k * (LAYERS.more[Math.min(2, layer)] ?? 1);
/** What it is worth to have the right to go on drilling, when you stop as soon as it no longer pays. */
export function drillWorth(s: GameState, b: Block, layer = b.layer, odds = b.odds): Cents {
  if (layer > 2) return 0;
  const hit = odds * inNext(layer), find = fieldPlan(s, b, expected(b, layer) * 1.12).worth;
  return Math.round(-layerCost(b, layer) + hit * find + (1 - hit) * Math.max(0, drillWorth(s, b, layer + 1, afterDry(odds, layer))));
}
/** What a buyer pays for it today. */
export function blockWorth(s: GameState, b: Block): Cents {
  switch (b.state) {
    case "mine": case "study": return Math.round(b.price * b.share * 0.5);
    case "look": return Math.max(0, Math.round(drillWorth(s, b) * 0.4));
    case "drilling": return Math.max(0, Math.round((drillWorth(s, b) + layerCost(b, b.layer)) * 0.6));
    case "found": return Math.round(fieldPlan(s, b, b.size!).worth * 0.62);
    case "building": case "pumping": {
      const d = drain(b.size!, b.left!, b.pace!, b.state === "building" ? Math.max(0, b.until - s.week) : 0);
      return Math.max(0, Math.round(money(b.left! * 1e6 * perBarrelLeft(b.ground, longPrice(s), s.energy!.care) * d.now * b.share) * 0.9 - cleanCost(b) * (1 - b.left! / b.size!)));
    }
    default: return 0;
  }
}
export const cleanCost = (b: Pick<Block, "paid">): Cents => Math.round((b.paid * 0.07) / 1e7) * 1e7;
/** What people see of a field before you drill: the most likely one and a big one, in millions of barrels. */
export const sizeRange = (b: Pick<Block, "ground" | "k">): [number, number] => [expected(b, 0) * 0.6, expected(b, 2) * 1.3];

// ───────────────────────── New places ─────────────────────────

const KEEP = 4;
export function offerBlock(s: GameState, a: EnergyState, rng: Rng, only?: GroundId): Block | null {
  const free = PLACES.filter((p) => !a.blocks.some((b) => b.place === p.id) && !a.seen.includes(p.id) && (!only || p.ground === only)), old = PLACES.filter((p) => !a.blocks.some((b) => b.place === p.id) && (!only || p.ground === only));
  const from = free.length ? free : old;
  if (!from.length) return null;
  const p = rng.pick(from), g = GROUNDS[p.ground], k = Math.round(clamp(Math.pow(Math.max(1, valuation(s).equity / 100) / 10e9, 0.38), 0.32, 1.8) * rng.range(0.75, 1.3) * 100) / 100, odds = Math.round(clamp(g.chance * rng.range(0.6, 1.5), 0.1, 0.75) * 100) / 100;
  const oil = rng.chance(odds), layer = !oil ? 0 : rng.chance(LAYERS.in[0]) ? 1 : rng.chance(LAYERS.in[1] / (LAYERS.in[1] + LAYERS.in[2])) ? 2 : 3, size = oil ? Math.round(expected({ ground: p.ground, k }, layer - 1) * clamp(Math.exp(rng.normal(0, 0.45)), 0.3, 3) * 10) / 10 : 0;
  const b: Block = { id: `b${a.n++}`, place: p.id, ground: p.ground, k, state: "offer", price: 0, until: s.week + rng.int(7, 15), odds, layer: 0, truth: { layer, size }, share: 1, spent: 0, paid: 0, worn: 0 };
  const worth = drillWorth(s, b) / 100;
  b.price = nice(Math.max(g.drill * Math.pow(k, 0.8) * 0.12, worth * rng.range(0.3, 1.8)));
  a.blocks.push(b); a.seen = [...a.seen, p.id].slice(-12);
  return b;
}

// ───────────────────────── What you decide ─────────────────────────

const pay = (e: Entity, b: Block, cost: Cents, pnl?: Pnl) => { expense(e, "fees", cost, pnl); b.spent += cost; };
export function applyOil(s: GameState, a: EnergyState, e: Entity, d: OilDecision, say: Say): string | null {
  const b = a.blocks.find((x) => x.id === d.id), short = (x: Cents) => (e.ledger.cash < x ? `This costs ${fmtM(x)}.` : null);
  if (!b) return "Somebody else has this place now.";
  const name = blockName(b);
  switch (d.type) {
    case "buyBlock": {
      const no = b.state !== "offer" ? "This place is yours already." : short(b.price);
      if (no) return no;
      pay(e, b, b.price); b.state = "mine"; b.until = 0;
      say(`📜 You may drill at ${name}, in ${placeOf(b).where}.`, "good");
      return null;
    }
    case "studyBlock": {
      const cost = studyCost(b), no = b.state !== "mine" ? "You can't study this place now." : b.study ? "The study is there already." : short(cost);
      if (no) return no;
      pay(e, b, cost); b.state = "study"; b.until = s.week + STUDY.weeks;
      return null;
    }
    case "drill": {
      if (b.state !== "mine" && b.state !== "look") return "There is nothing to drill here now.";
      if (b.layer > 2) return "This is as deep as it goes.";
      const share = b.layer === 0 && d.partner ? 0.5 : b.share, cost = layerCost(b, b.layer, share), no = short(cost);
      if (no) return no;
      if (share !== b.share) { const back = Math.round(b.price / 2); b.share = share; post(e, [["cash", back], ["fees", -back]]); b.spent -= back; }
      pay(e, b, cost); b.state = "drilling"; b.until = s.week + layerWeeks(b, b.layer);
      if (b.layer === 0) say(`⛏️ The drill starts at ${name}: ${GROUNDS[b.ground].layers[0].toLocaleString("en-US")} metres to go.`, "neutral");
      return null;
    }
    case "stopDrill":
      if (b.state !== "look" && b.state !== "mine") return "You can't stop here now.";
      a.blocks = a.blocks.filter((x) => x !== b); if (b.layer) a.dry += 1; a.lost += b.spent;
      say(`🕳️ You give up on ${name}. It cost ${fmtM(b.spent)}.`, "neutral");
      return null;
    case "buildField": {
      if (b.state !== "found") return "There is nothing to build on.";
      if (!OIL_PACES[d.pace]) return "How big do you build?";
      const p = fieldPlan(s, b, b.size!, d.pace), no = short(p.cost);
      if (no) return no;
      post(e, [["fixed_assets", p.cost], ["cash", -p.cost]]); b.paid = p.cost; b.pace = d.pace; b.left = b.size!; b.state = "building"; b.until = s.week + p.weeks;
      say(`🏗️ ${e.name} builds at ${name}: ready in ${p.weeks} weeks.`, "good", energyStory(s, `${e.name} builds at ${name}`, `${fmtM(p.cost)} of steel goes to ${placeOf(b).where}. The first barrel is ${p.weeks} weeks away.`, 66));
      return null;
    }
    case "sellBlock": {
      if (b.state === "offer" || b.state === "empty") return "There is nothing to sell here.";
      const price = blockWorth(s, b), book = b.paid - b.worn;
      if (price <= 0) return "Nobody wants to have it.";
      post(e, [["cash", price], ["fixed_assets", -b.paid], ["accum_depreciation", b.worn], ["other_income", book - price]]); payTaxNow(e);
      a.blocks = a.blocks.filter((x) => x !== b);
      say(`💰 ${name} is sold for ${fmtM(price)}.`, "neutral");
      return null;
    }
    case "shareFind": {
      if (b.state !== "found" || b.share < 1) return "There is no half to sell here.";
      const price = Math.round(blockWorth(s, b) / 2);
      if (price <= 0) return "Nobody wants to have it.";
      post(e, [["cash", price], ["other_income", -price]]); payTaxNow(e); b.share = 0.5;
      say(`🤝 A partner pays ${fmtM(price)} for half of ${name}, and half of what you build there.`, "good");
      return null;
    }
    case "restField":
      if (b.state !== "pumping") return "Nothing comes up here now.";
      if (d.rest) b.rest = true; else delete b.rest;
      // From now on you decide field by field again.
      delete a.tap;
      return null;
    case "cleanField": {
      if (b.state !== "empty") return "It is still in use.";
      return clean(s, a, e, b, !!d.leave, say);
    }
  }
}
function clean(s: GameState, a: EnergyState, e: Entity, b: Block, leave: boolean, say: Say, pnl?: Pnl): string | null {
  const cost = cleanCost(b), name = blockName(b);
  if (!leave) {
    if (e.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
    expense(e, "maintenance", cost, pnl); a.image = clamp(a.image + 0.015, 0, 1);
    say(`🧹 ${name} is clean again: as if nobody was ever there.`, "good");
  } else {
    const rng = Rng.fromSeed(s.seed, `leave:${b.id}`), fine = rng.chance(0.55) ? Math.min(Math.round(cost * 2.2), Math.max(0, e.ledger.cash)) : 0;
    a.image = clamp(a.image - 0.12, 0, 1);
    if (fine) expense(e, "fees", fine, pnl);
    say(`🏚️ ${e.name} leaves ${name} to rust${fine ? `, and a judge finds it: ${fmtM(fine)}` : ""}.`, "bad", energyStory(s, `Rust in ${placeOf(b).where}`, `${e.name} took the oil out of ${name} and went home. The platform is still there.`, 72));
  }
  a.blocks = a.blocks.filter((x) => x !== b);
  return null;
}

// ───────────────────────── Every week ─────────────────────────

/** What a field brings in a week when `full` million barrels could come up and `q` do. Standing still costs a little too. */
function fieldMoney(b: Block, full: number, q: number, price: number, care: OilCare): { barrels: number; got: Cents; lift: Cents; state: Cents; profit: Cents } {
  const g = GROUNDS[b.ground], barrels = q * 1e6 * b.share, got = money(barrels * price * BARREL), lift = money(barrels * (g.lift * 0.7 + CARES[care].cost) + full * 1e6 * b.share * g.lift * 0.3), state = Math.max(0, Math.round((got - lift) * g.state));
  return { barrels, got, lift, state, profit: got - lift - state };
}
/** An ordinary week of a field at this price, before wear. */
export const fieldWeek = (b: Block, price: number, care: OilCare, still: boolean): { barrels: number; profit: Cents } => { const full = flow(b.size!, b.left!, b.pace!); return fieldMoney(b, full, still ? 0 : full, price, care); };

/** Oil that runs where it should not. `x` = how bad: 1 is an ordinary one. */
export function spill(s: GameState, a: EnergyState, e: Entity, b: Block, x: number, say: Say, pnl?: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `spill:${b.id}:${s.week}`), cost = Math.min(Math.max(0, e.ledger.cash), money(Math.round(b.size! * 1e6 * b.share * GROUNDS[b.ground].dirt * 1.5 * x * clamp(Math.exp(rng.normal(0, 0.5)), 0.4, 3)))), weeks = Math.round(clamp(6 * x * rng.range(0.7, 1.4), 2, 16));
  b.shut = s.week + weeks; a.image = clamp(a.image - 0.14 * x * Math.max(0.7, GROUNDS[b.ground].dirt), 0, 1); a.spills += 1;
  expense(e, "fees", cost, pnl);
  say(`🛢️ Oil leaks at ${blockName(b)}. Cleaning up costs ${fmtM(cost)}, and nothing comes up for ${weeks} weeks.`, "bad", energyStory(s, `Black water in ${placeOf(b).where}`, `Oil leaks from ${blockName(b)}, the field of ${e.name}. Volunteers wash birds with soap and toothbrushes.`, 96));
}
/** The drill is where it had to be. */
function reached(s: GameState, a: EnergyState, b: Block, say: Say): void {
  const rng = Rng.fromSeed(s.seed, `mud:${b.id}:${b.layer}`), hit = b.truth.layer === b.layer + 1, name = blockName(b), depth = GROUNDS[b.ground].layers[b.layer]!;
  b.layer += 1;
  if (hit) {
    b.state = "found"; b.size = b.truth.size; b.odds = 1; b.until = s.week + 26; a.found += 1; delete b.mud;
    const big = b.size > expected(b, 0) * 1.8;
    say(`🛢️ Oil at ${name}! ${Math.round(b.size).toLocaleString("en-US")} million barrels, ${depth.toLocaleString("en-US")} metres down.`, "good", energyStory(s, big ? `${name} is a giant` : `Oil at ${name}`, `${s.entities[a.companyId]!.name} finds ${Math.round(b.size).toLocaleString("en-US")} million barrels in ${placeOf(b).where}. ${big ? "It is one of the largest finds in ten years." : "The crew threw their helmets in the air."}`, big ? 95 : 82));
    return;
  }
  b.odds = afterDry(b.odds, b.layer - 1);
  if (b.layer > 2) { a.blocks = a.blocks.filter((x) => x !== b); a.dry += 1; a.lost += b.spent; a.empty = { place: b.place, spent: b.spent, week: s.week }; say(`🕳️ ${name} is dry, all the way down. ${fmtM(b.spent)} is gone.`, "bad"); return; }
  const good = rng.chance(b.truth.layer > b.layer ? MUD.yes : MUD.no); b.mud = good ? "good" : "bad"; b.odds = withSign(b.odds, MUD.yes, MUD.no, good);
  b.state = "look"; b.until = s.week + 4;
  say(`🕳️ Nothing at ${depth.toLocaleString("en-US")} metres at ${name}. ${good ? "But the mud smells of oil." : "Only stone."} Do you go deeper?`, "neutral");
}
export function runOil(s: GameState, a: EnergyState, e: Entity, pnl: Pnl, say: Say, price: number): { sales: Cents; profit: Cents; barrels: number } {
  const rng = Rng.fromSeed(s.seed, `oil:${s.week}`), C = CARES[a.care], boss = bossOf(a); let sales = 0, profit = 0, all = 0;
  a.blocks = a.blocks.filter((b) => b.state !== "offer" || b.until > s.week);
  if (s.week >= a.nextOffer && a.blocks.filter((b) => b.state === "offer").length < KEEP) { offerBlock(s, a, rng); a.nextOffer = s.week + rng.int(3, 7); }
  for (const b of [...a.blocks]) {
    const g = GROUNDS[b.ground];
    if (b.state === "study" && b.until <= s.week) {
      const good = Rng.fromSeed(s.seed, `study:${b.id}`).chance(b.truth.layer ? STUDY.yes : STUDY.no); b.study = good ? "good" : "bad"; b.odds = Math.round(withSign(b.odds, STUDY.yes, STUDY.no, good) * 1000) / 1000; b.state = "mine"; b.until = 0;
      say(`🔎 The study of ${blockName(b)} looks ${good ? "good" : "bad"}: the chance of oil is now ${Math.round(b.odds * 100)}%.`, good ? "good" : "neutral");
    } else if (b.state === "drilling" && b.until <= s.week) reached(s, a, b, say);
    else if (b.state === "look" && b.until <= s.week) {
      // Nobody said anything for four weeks: the rig is needed elsewhere.
      const deeper = boss && drillWorth(s, b) > 0 && e.ledger.cash >= layerCost(b, b.layer);
      say(deeper ? `⛏️ ${boss.name} lets the drill go on at ${blockName(b)}.` : `🚢 The rig leaves ${blockName(b)}.`, "neutral");
      applyOil(s, a, e, deeper ? { type: "drill", id: b.id } : { type: "stopDrill", id: b.id }, () => undefined);
    } else if (b.state === "building" && b.until <= s.week) {
      b.state = "pumping"; b.since = s.week; b.history = []; b.total = 0;
      if (a.tap === "shut") { b.rest = true; say(`🛢️ ${blockName(b)} is ready to pump. It waits, like your other fields.`, "neutral"); }
      else say(`🛢️ The first barrel comes up at ${blockName(b)}.`, "good", energyStory(s, `First oil from ${blockName(b)}`, `${e.name} pumps ${Math.round((flow(b.size!, b.size!, b.pace!) * b.share * 1e6) / 7000).toLocaleString("en-US")} thousand barrels a day there.`, 74));
    } else if (b.state === "empty" && b.until <= s.week) clean(s, a, e, b, false, say, pnl);
    if (b.state !== "pumping") continue;
    if (b.shut !== undefined && b.shut <= s.week) delete b.shut;
    const still = b.rest || b.shut !== undefined, full = flow(b.size!, b.left!, b.pace!), q = still ? 0 : Math.min(b.left!, full * clamp(rng.normal(1, 0.025), 0.9, 1.1));
    feel(s, "oil", "energy", fieldMoney(b, full, q, price, a.care).profit - fieldMoney(b, full, q, USUAL_OIL, a.care).profit);
    const { barrels, got, lift, state } = fieldMoney(b, full, q, price, a.care), wear = Math.min(b.paid - b.worn, Math.round((b.paid * q) / (b.size! * (1 - EMPTY))));
    if (got) post(e, [["cash", got], ["revenue", -got]], pnl);
    if (lift > 0) expense(e, "cogs", lift, pnl);
    if (state) expense(e, "fees", state, pnl);
    if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); b.worn += wear; }
    b.left = b.left! - q; b.last = { barrels, sales: got, profit: got - lift - state }; b.history = [...b.history!, { week: s.week, profit: b.last.profit }].slice(-156); b.total = (b.total ?? 0) + b.last.profit;
    sales += got; profit += got - lift - state - wear; all += barrels;
    if (b.left <= b.size! * EMPTY) {
      if (b.paid > b.worn) { const rest = b.paid - b.worn; post(e, [["depreciation", rest], ["accum_depreciation", -rest]], pnl); }
      post(e, [["fixed_assets", -b.paid], ["accum_depreciation", b.paid]]);
      b.state = "empty"; b.until = s.week + 8; b.worn = b.paid;
      say(`🛢️ ${blockName(b)} is empty. It brought ${fmtM(b.total)}, and the platform still stands there.`, "neutral");
    } else if (!still && Rng.fromSeed(s.seed, `leak:${b.id}:${s.week}`).chance(g.spill * C.spill * (1.4 - 0.8 * (boss?.skill ?? 0.3)))) spill(s, a, e, b, Rng.fromSeed(s.seed, `leakx:${b.id}:${s.week}`).range(0.6, 1.7), say, pnl);
  }
  return { sales, profit, barrels: all };
}
