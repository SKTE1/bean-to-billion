import { lately } from "./scale";
import { ecoX, feel, oilyX, powerX } from "./links";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupCovers, groupMoney } from "./groupCash";
import { payTaxNow } from "./finance";
import { BUILD_LOAN_YEARS, buildBankBlocked, buildPay, openSite, siteDebts } from "./buildPay";
import { CITY_POWER } from "./energydata";
import { calm as ordinary, hard, type HardSector } from "./crisisdata";
import { CITY_WORKS, HALT_WORD, HOUSE_USES, OWN_MOST, OWN_PRICE, PRODUCTS, PRODUCT_IDS, SHELF_MOST, type ProductId } from "./industrydata";
import { bossOut, factoriesOf, factoryOut, factorySpeed, makesFull, makesNow, ownDeal, takeOwn, waitsFor, type Due, type Factory, type OwnDeal } from "./ownwork";
import { runOrders, leaveOffer, takeOrder, type Offer, type Order } from "./industryorders";
import { answerIndustry, runIndustryAsks, type IndustryAsk } from "./industryasks";
import { FIND_WEEKS, grown, bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, type Boss, type MakeEntity } from "./sisters";
import { cutRibbon } from "./stage";
import { storeGoods } from "./stores";
import { CITIES } from "./data/cities";
import type { Pnl } from "./energy";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Your factories: building material, goods for stores, chips and planes, exactly what your other companies buy elsewhere now.
 * What you make yourself costs your companies less and is there sooner, but they start to depend on it. What is left goes to the
 * world, and you decide whether your rivals may buy. How a site gets its part stands in `ownwork.ts`, big orders with a last day
 * in `industryorders.ts`, and what goes wrong in `industryasks.ts`.
 */
export interface MarketPrice { x: number; to: number; until: number }
export interface FactoryFlow { made: Cents; own: Cents; orders: Cents; sold: Cents; /** What it brought. */ got: Cents }
export interface IndustryWeek { week: number; sales: Cents; own: Cents; saved: Cents; profit: Cents }
export interface IndustryState {
  companyId: string; founded: number; n: number;
  factories: Factory[]; /** What lies in the store rooms, for the usual price, and what it cost to make. */ stock: Partial<Record<ProductId, Cents>>; made: Partial<Record<ProductId, Cents>>;
  /** "us" = your own companies first, "all" = everything goes to the world. */ use: Partial<Record<ProductId, "us" | "all">>;
  /** Your rivals may buy too. */ foes: Partial<Record<ProductId, true>>; /** How well they live from you, −1..1. */ fed: Partial<Record<ProductId, number>>;
  prices: Record<ProductId, MarketPrice>; /** Ore, sand, cotton, metal: what a factory needs. */ raw: MarketPrice;
  dues: Due[]; orders: Order[]; offers: Offer[]; nextOffer: number; done?: number; late?: number;
  /** What your stores need, which part comes from you, and which part they count on. */ shelf?: { need: Cents; part: number; dep: number };
  boss: Boss | null; /** The boss takes orders that fit. */ auto?: true;
  ask?: IndustryAsk; nextAsk: number; /** What came up before, the last one at the end. */ had?: IndustryAsk["kind"][];
  flow?: Partial<Record<ProductId, FactoryFlow>>; history: IndustryWeek[]; saved: Cents; /** What the stores of your own group paid this week. */ between?: Cents;
}
export type IndustryDecision =
  | { type: "buildFactory"; city: CityId; product: ProductId; bank?: boolean } | { type: "growFactory"; id: string; bank?: boolean } | { type: "sellFactory"; id: string }
  | { type: "setIndustry"; product?: ProductId; use?: "us" | "all"; foes?: boolean; auto?: boolean }
  | { type: "takeOrder"; id: string } | { type: "leaveOffer"; id: string }
  | { type: "hireIndustryBoss"; bossId: string } | { type: "fireIndustryBoss" } | { type: "answerIndustry"; pick: number };

export const INDUSTRY_MIN_VALUE: Cents = cents(3_000_000_000);
const YEARS = 20;

export const industryCo = (s: GameState): Entity | undefined => (s.industry ? s.entities[s.industry.companyId] : undefined);
export const industryBlocked = (s: GameState, coValue: Cents): string | null => (!s.industry && coValue < INDUSTRY_MIN_VALUE ? `Your company must be worth ${fmtM(INDUSTRY_MIN_VALUE)} first.` : null);
export const industryPay = (s: GameState) => (k: number): number => (14_000 + 70_000 * k * k) * grown(lately(s.entities[s.industry?.companyId ?? ""]).sales, 20e6);
export const industryBosses = (s: GameState): Boss[] => bossChoices(s, "industry", industryPay(s), s.industry?.boss ? [s.industry.boss.id] : []);
export const industryStory = (s: GameState, headline: string, body: string, importance: number) => ({ headline, body, company: industryCo(s)?.name ?? "", logo: { icon: "🏭", color: "#8a5a3c" }, tag: "Industry", badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });
export const factoryName = (f: Pick<Factory, "product" | "city">): string => `${PRODUCTS[f.product].one} in ${CITIES[f.city].name}`;
export const factoryIn = (s: GameState, city: CityId): Factory | undefined => s.industry?.factories.find((f) => f.city === city);
/** One of the four products with a factory that runs, or is being built. */
export const hasFactory = (s: GameState, p: ProductId): boolean => factoriesOf(s, p).length > 0;

// ───────────────────────── What it costs and earns ─────────────────────────

export const factoryCost = (city: CityId, p: ProductId, to: 1 | 2 | 3): Cents => Math.round((PRODUCTS[p].sizes[to - 1]!.cost * (0.7 + 0.3 * CITIES[city].constructionIndex)) / 1e7) * 1e9;
/** The part of what goes in that is oil (paint, plastic, ovens), and the part of the costs that is power. A plant of your own in the city keeps that the same. */
const OIL_IN: Record<ProductId, number> = { stone: 0.18, goods: 0.3, chips: 0.06, planes: 0.12 }, POWER_IN = 0.12;
/** What a week costs, with the halls running at `speed`. People and machines cost money when nothing comes out too. */
export function factoryRun(s: GameState, f: Pick<Factory, "city" | "product" | "robots">, level: number, speed = 1, /** What it needs next to usual; without it the week as it is, with the price of oil in it. */ raw?: number): Cents {
  if (level < 1) return 0;
  const P = PRODUCTS[f.product], own = (s.energy?.plants ?? []).some((p) => p.city === f.city && p.ready <= s.week), power = own ? 0.95 : raw === undefined ? 1 + POWER_IN * (powerX(s) - 1) : 1, need = raw ?? (s.industry?.raw.x ?? 1) * oilyX(s, OIL_IN[f.product]);
  return Math.round(cents(P.sizes[level - 1]!.out * P.run) * (0.4 + 0.6 * CITY_WORKS[f.city].fit[f.product]) * (0.94 + 0.06 * CITY_POWER[f.city].price) * power * (f.robots ? 0.95 : 1) * (0.4 + 0.6 * speed * (0.6 + 0.4 * need)));
}
/** What went into the halls that stand there now. */
export const paidFor = (f: Pick<Factory, "costs" | "level">): Cents => f.costs.slice(0, f.level).reduce((x, c) => x + c, 0);
export const factoryWear = (f: Pick<Factory, "costs" | "level">): Cents => Math.round(paidFor(f) / (YEARS * 52));
/** What the world pays for so much of it this week: the price of the day, and less for every part above what it needs. When it is scarce the world also takes more of it, and less when there is plenty. */
export function worldPays(s: GameState, p: ProductId, amount: Cents, price = s.industry?.prices[p].x ?? 1, foes = !!s.industry?.foes[p]): Cents {
  const most = worldNeeds(s, p, foes) * price, x = amount <= most ? amount : Math.sqrt(amount * most);
  return Math.round(x * price * (foes ? 1.04 : 1));
}
/** How much more of it the world wants in good times: builders first, then planes and chips, and people always need shoes. */
export const SWINGS: Record<ProductId, number> = { stone: 0.14, goods: 0.06, chips: 0.09, planes: 0.1 };
const TIED: Record<ProductId, HardSector> = { stone: "property", goods: "home", chips: "ai", planes: "air" };
/** What the world buys from you at the usual price without asking for less. */
export const worldNeeds = (s: GameState, p: ProductId, foes = !!s.industry?.foes[p]): Cents => Math.round(cents(PRODUCTS[p].market) * hard(s, TIED[p]) * ecoX(s, SWINGS[p]) * (foes ? 1.35 : 1));
export interface FactoryPlan {
  to: 1 | 2 | 3; own: OwnDeal; cost: Cents; weeks: number; out: Cents; more: Cents; week: Cents; /** A year, against what it costs. */ back: number;
  /** Who gets what it makes more: your own companies, and the world, which pays less for what it doesn't need. */ mine: Cents; world: Cents; worldFor: Cents;
}
/** What a new factory, or the next size of one you have, would do in an ordinary week. Scarce or not, in a crisis or not: that is over before the money is back. */
export function factoryPlan(now0: GameState, city: CityId, p: ProductId, f?: Factory): FactoryPlan | null {
  const c = ordinary(now0), s: GameState = { ...c, oil: undefined, ...(c.economy ? { economy: { ...c.economy, world: 0 } } : {}) }, to = ((f?.level ?? 0) + 1) as 1 | 2 | 3;
  if (to > 3) return null;
  const T = PRODUCTS[p].sizes[to - 1]!, own = ownDeal(s, factoryCost(city, p, to), T.weeks, { stone: 0.25 }), at = f ?? { city, product: p, plus: 0 }, was = f?.level ?? 0, out = factoryOut(at, to), more = out - factoryOut(at, was), now = makesFull(s, p);
  // First what your own companies use, then the world. Your sites take all there is until they have enough, so the world gets it in waves, and the store room takes only half of that away. Stores ask for the same every week.
  const use = s.industry?.use[p] === "all" ? 0 : ownNeed(s, p), even = p === "goods" ? 1 : 0.5, sells = (x: Cents) => (x <= use ? 0 : Math.round(worldPays(s, p, x - use, 1) * even + (1 - use / x) * worldPays(s, p, x, 1) * (1 - even))), mine = Math.min(now + more, use) - Math.min(now, use), worldFor = sells(now + more) - sells(now);
  const week = Math.round(mine + worldFor - (factoryRun(s, at, to, 1, 1) - factoryRun(s, at, was, 1, 1)) - own.cost / (YEARS * 52));
  return { to, own, cost: own.cost, weeks: own.weeks, out, more, week, back: (week * 52) / own.cost, mine, world: more - mine, worldFor };
}
/** What your own companies used of it in the last year, a week, for the usual price: everything that asked your factories for a part (see `ownDeal`), also what they could not make in time. */
export function ownNeed(s: GameState, p: ProductId): Cents {
  const year = (x: number | null | undefined) => typeof x === "number" && s.week - x < 52, sum = (xs: number[]) => xs.reduce((x, y) => x + y, 0), week = (xs: number[]) => Math.round((sum(xs) * OWN_MOST) / 52);
  const halls = (s.ai?.datacenters ?? []).filter((d) => d.status === "building" || d.depreciated / Math.max(1, d.cost) < 0.2);
  const mega = (rocket: boolean) => (s.mega?.projects ?? []).flatMap((x) => x.parts).filter((q) => year(q.started) && (q.id === "rocket" || q.id === "big") === rocket).map((q) => q.cost * 0.35);
  switch (p) {
    case "goods": return Math.round(storeGoods(s) * SHELF_MOST);
    case "planes": return week([...(s.air?.planes ?? []).filter((x) => x.how === "new" && year(x.since)).map((x) => x.price), ...mega(true)]);
    case "chips": return week(halls.map((d) => d.cost * 0.65));
    case "stone": {
      const hotels = Object.values(s.hotels ?? {}).filter((x) => !x.bought && (x.status === "building" || year(x.openedWeek))), homes = Object.values(s.buildings ?? {}).filter((x) => !x.bought && (x.status === "building" || year(x.completedWeek)));
      return week([...[...hotels, ...homes].map((x) => x.buildCost * HOUSE_USES.stone!), ...halls.filter((d) => !d.swap).map((d) => d.cost * 0.14), ...mega(false), ...(s.industry?.factories ?? []).filter((f) => f.works).map((f) => f.costs[f.works!.to - 1]! * 0.25)]);
    }
  }
}
/** How much the store room keeps for your own companies: what they use in some months, and always a few weeks of work. No more, or the money only lies there. */
export function storeRoom(s: GameState, p: ProductId): Cents {
  const week = makesFull(s, p), room = PRODUCTS[p].room;
  return s.industry?.use[p] === "all" ? 0 : Math.round(Math.min(week * room, Math.max(week * Math.min(4, room), ownNeed(s, p) * room)));
}
/** What a buyer pays for one of your factories. */
export function factoryWorth(s: GameState, f: Factory): Cents {
  const paid = paidFor(f), left = paid - f.worn;
  if (f.level < 1) return 0;
  const week = worldPays(s, f.product, factoryOut(f, f.level), 1) - factoryRun(s, f, f.level, 1, 1);
  return Math.round(clamp(week * 52 * 6, left * 0.55, left * 1.05) / 10_000_000_00) * 10_000_000_00;
}

// ───────────────────────── Decisions ─────────────────────────

const calm = (): MarketPrice => ({ x: 1, to: 1, until: 0 });
export function applyIndustry(s: GameState, d: IndustryDecision, coValue: Cents, make: MakeEntity, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  if (d.type === "buildFactory") {
    if (!PRODUCTS[d.product] || !CITY_WORKS[d.city]) return "What do you want to make, and where?";
    const why = industryBlocked(s, coValue);
    if (why) return why;
    if (!s.cities.includes(d.city)) return `First open ${CITIES[d.city].name}.`;
    if (factoryIn(s, d.city)) return `You have a factory in ${CITIES[d.city].name} already. It can grow.`;
    const plan = factoryPlan(s, d.city, d.product)!, start = buildPay(s, d.city, plan.cost, plan.weeks, d.bank), no = d.bank ? buildBankBlocked(s, start.later) : null;
    if (no) return no;
    if (groupMoney(s) < start.first) return `You need ${fmtM(start.first)} to start (a fifth of ${fmtM(plan.cost)}).`;
    const first = !s.industry;
    if (!s.industry) {
      const e = foundSister(s, "industry", `${co.name.replace(/[.\s]+$/, "")} Industries`, make), rng = Rng.fromSeed(s.seed, `industry:${s.week}`);
      s.industry = {
        companyId: e.id, founded: s.week, n: 1, factories: [], stock: {}, made: {}, use: {}, foes: {}, fed: {}, prices: { stone: calm(), goods: calm(), chips: calm(), planes: calm() }, raw: calm(),
        dues: [], orders: [], offers: [], nextOffer: s.week + rng.int(4, 8), boss: null, nextAsk: s.week + rng.int(8, 14), history: [], saved: 0,
      };
      for (const p of PRODUCT_IDS) s.industry.prices[p].until = s.week + rng.int(10, 40);
      s.industry.raw.until = s.week + rng.int(10, 40);
    }
    const a = s.industry, e = industryCo(s)!, f: Factory = { id: `f${a.n++}`, city: d.city, product: d.product, level: 0, costs: [], worn: 0, since: s.week, mood: 0.7 };
    a.factories.push(f);
    const err = startSize(s, a, e, f, plan, d.bank);
    if (err) { a.factories.pop(); return err; }
    say(`🏗️ ${CITIES[d.city].name} gets a ${PRODUCTS[d.product].one.toLowerCase()}: ready in ${plan.weeks} weeks.`, "good", industryStory(s, first ? `${co.name} builds its own factories` : `${CITIES[d.city].name} gets a ${PRODUCTS[d.product].one.toLowerCase()}`, first ? `The first one makes ${PRODUCTS[d.product].name.toLowerCase()} in ${CITIES[d.city].name}. Companies that sold it to them until now try to smile.` : `${fmtM(plan.cost)}, and work for thousands. ${CITY_WORKS[d.city].why}.`, first ? 90 : 72));
    return null;
  }
  const a = s.industry, e = industryCo(s);
  if (!a || !e) return "Build a factory first.";
  switch (d.type) {
    case "growFactory": {
      const f = a.factories.find((x) => x.id === d.id);
      if (!f) return "This factory is not yours.";
      if (f.works) return "They are building there already.";
      const plan = factoryPlan(s, f.city, f.product, f);
      if (!plan) return "It has the largest size.";
      const err = startSize(s, a, e, f, plan, d.bank);
      if (!err) say(`🏗️ The ${factoryName(f).replace(/^./, (x) => x.toLowerCase())} grows: ready in ${plan.weeks} weeks. It goes on working.`, "good");
      return err;
    }
    case "sellFactory": return sellFactory(s, a, e, d.id, say);
    case "setIndustry": {
      if (d.auto !== undefined) { if (d.auto && a.boss) a.auto = true; else delete a.auto; }
      if (!d.product) return null;
      if (!PRODUCTS[d.product]) return "Which product?";
      if (d.use) a.use[d.product] = d.use;
      if (d.foes !== undefined) { if (d.foes) a.foes[d.product] = true; else delete a.foes[d.product]; }
      return null;
    }
    case "takeOrder": return takeOrder(s, a, e, d.id, say);
    case "leaveOffer": return leaveOffer(a, d.id);
    case "hireIndustryBoss": {
      const b = industryBosses(s).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * FIND_WEEKS); a.boss = { ...b, since: s.week };
      say(`🤝 ${b.name} runs ${e.name} from now on.`, "good");
      return null;
    }
    case "fireIndustryBoss":
      if (!a.boss) return "Nobody runs the factories.";
      expense(e, "wages", a.boss.salaryWeek * 8); say(`👋 ${a.boss.name} leaves ${e.name}.`, "neutral"); a.boss = null; delete a.auto;
      return null;
    case "answerIndustry": return answerIndustry(s, a, e, d.pick, say);
  }
}
export const sizeSite = (f: Factory, to: number): string => `${f.id}.${to}`;
function startSize(s: GameState, a: IndustryState, e: Entity, f: Factory, plan: FactoryPlan, bank?: boolean): string | null {
  const { first, during, perWeek, later } = buildPay(s, f.city, plan.cost, plan.weeks, bank), no = bank ? buildBankBlocked(s, later) : null;
  if (no) return no;
  if (!groupCovers(s, e, first)) return `You need ${fmtM(first)} to start (a fifth of ${fmtM(plan.cost)}).`;
  post(e, [["fixed_assets", first], ["cash", -first]]);
  f.costs = [...f.costs.slice(0, plan.to - 1), plan.cost];
  f.works = { to: plan.to, weeks: plan.weeks, weeksLeft: plan.weeks, toPay: during, perWeek, later, ...(bank ? { bank: true } : {}) };
  takeOwn(s, plan.own, sizeSite(f, plan.to), factoryName(f));
  return null;
}
function sellFactory(s: GameState, a: IndustryState, e: Entity, id: string, say: Say): string | null {
  const f = a.factories.find((x) => x.id === id);
  if (!f) return "This factory is not yours.";
  if (f.works) return "First the builders have to finish.";
  const price = factoryWorth(s, f), paid = paidFor(f), book = paid - f.worn, debts = f.costs.flatMap((_, i) => siteDebts(s, sizeSite(f, i + 1)));
  if (price + groupMoney(s) < debts.reduce((x, d) => x + d.l.balance, 0)) return "The sale does not pay the debts on it.";
  post(e, [["cash", price], ["fixed_assets", -paid], ["accum_depreciation", f.worn], ["other_income", book - price]]); payTaxNow(e);
  for (const { e: who, l } of debts) { if (groupCovers(s, who, l.balance)) { post(who, [["loans", l.balance], ["cash", -l.balance]]); who.loans = who.loans.filter((x) => x !== l); } }
  a.factories = a.factories.filter((x) => x !== f);
  say(`💰 The ${factoryName(f).toLowerCase().replace(CITIES[f.city].name.toLowerCase(), CITIES[f.city].name)} is sold for ${fmtM(price)}.`, "neutral");
  dropDues(s, a, e, f.product, say);
  return null;
}
/** Nobody makes it any more: what you promised your own sites comes from somebody else, for the full price. */
function dropDues(s: GameState, a: IndustryState, e: Entity, p: ProductId, say: Say): void {
  if (hasFactory(s, p)) return;
  const left = a.dues.filter((d) => d.product === p).reduce((x, d) => x + d.left, 0), more = Math.round(left * (1 - OWN_PRICE)), late = a.orders.filter((o) => o.product === p);
  a.dues = a.dues.filter((d) => d.product !== p); a.offers = a.offers.filter((o) => o.product !== p); delete a.stock[p]; delete a.flow?.[p];
  if (p === "goods" && a.shelf) a.shelf.part = 0;
  if (a.made[p]) { post(e, [["inventory", -a.made[p]!], ["cogs", a.made[p]!]]); delete a.made[p]; }
  if (more && groupCovers(s, e, more)) { expense(e, "cogs", more); say(`📦 Your sites get the rest from somebody else, for ${fmtM(more)} more.`, "neutral"); }
  for (const o of late) { if (groupCovers(s, e, o.fine)) expense(e, "fees", o.fine); say(`📦 ${o.who} never gets its order, and sends a bill of ${fmtM(o.fine)}.`, "bad"); }
  a.orders = a.orders.filter((o) => o.product !== p);
}

// ───────────────────────── Every week ─────────────────────────

/** Prices swing: scarce for some months, then the whole world has too much. */
function swing(m: MarketPrice, rng: Rng, week: number, wild: number): "up" | "down" | "calm" | null {
  let news: "up" | "down" | "calm" | null = null;
  if (week >= m.until) {
    const x = rng.range(0, 1), was = m.to;
    m.to = x < 0.42 ? 1 : x < 0.7 ? 1 + rng.range(0.25, 0.55) * wild : 1 - rng.range(0.15, 0.28) * wild; m.to = Math.round(m.to * 100) / 100;
    m.until = week + rng.int(14, 34); news = m.to > 1.1 ? (was > 1.1 ? null : "up") : m.to < 0.92 ? (was < 0.92 ? null : "down") : was > 1.1 || was < 0.92 ? "calm" : null;
  }
  m.x = Math.round(clamp(m.x + (m.to - m.x) * 0.14 + rng.normal(0, 0.012), 0.6, 1.8) * 1000) / 1000;
  return news;
}
export const priceWord = (x: number): string => (x > 1.35 ? "Very scarce" : x > 1.12 ? "Scarce" : x < 0.8 ? "Far too much of it" : x < 0.92 ? "Plenty" : "Normal");

export function runIndustry(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, a = s.industry, e = industryCo(s);
  if (!a || !e || e.bankrupt) return pnl;
  const rng = Rng.fromSeed(s.seed, `industryweek:${s.week}`);
  let profit = 0, sales = 0, own = 0, saved = 0;
  const pays = (account: Account, x: Cents) => { if (x > 0) expense(e, account, x, pnl); profit -= x; }, earns = (x: Cents) => { if (x > 0) post(e, [["cash", x], ["revenue", -x]], pnl); profit += x; sales += x; };
  const waited = new Set(a.dues.filter((d) => waitsFor(s, d.id)).map((d) => d.id));
  for (const f of a.factories) buildOn(s, a, e, f, say);
  for (const f of a.factories) {
    if (f.halt && f.halt.until <= s.week) { say(`🏭 The ${lower(factoryName(f))} works again.`, "good"); delete f.halt; }
    if (f.slow !== undefined && f.slow <= s.week) delete f.slow;
    f.mood = Math.round(clamp(f.mood + (0.66 - f.mood) * 0.02 + rng.normal(0, 0.008), 0, 1) * 1000) / 1000;
  }
  for (const p of PRODUCT_IDS) {
    const news = swing(a.prices[p], rng, s.week, p === "chips" ? 1 : p === "goods" ? 0.5 : 0.8), P = PRODUCTS[p];
    if (news && news !== "calm" && hasFactory(s, p)) say(news === "up" ? `📈 The whole world wants ${P.name.toLowerCase()}, and there is not enough.` : `📉 There is far too much of it: ${P.name.toLowerCase()} get cheaper everywhere.`.replace("material get", "material gets"), news === "up" ? "good" : "bad");
  }
  swing(a.raw, rng, s.week, 0.7);
  const flow: IndustryState["flow"] = {};
  for (const p of PRODUCT_IDS) {
    const fs = factoriesOf(s, p).filter((f) => f.level > 0);
    if (!fs.length) continue;
    const P = PRODUCTS[p], F: FactoryFlow = (flow[p] = { made: 0, own: 0, orders: 0, sold: 0, got: 0 }), k = bossOut(s);
    let spent = 0;
    for (const f of fs) {
      const x = factorySpeed(s, f), made = Math.round(factoryOut(f, f.level) * x * k * clamp(rng.normal(1, 0.02), 0.94, 1.06)), run = factoryRun(s, f, f.level, x), plain = factoryRun({ ...s, oil: undefined }, f, f.level, x), wear = Math.min(factoryWear(f), paidFor(f) - f.worn);
      F.made += made; spent += run; feel(s, "oil", "industry", plain - run); if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); f.worn += wear; profit -= wear; }
      f.last = { made, cost: run }; f.total = (f.total ?? 0) + made;
    }
    let pool = (a.stock[p] ?? 0) + F.made;
    // An order has a last day, so it comes first. Then your own sites, your stores, the store room, and the world.
    for (const o of a.orders.filter((y) => y.product === p).sort((x, y) => x.due - y.due)) {
      const give = Math.min(pool, o.left, Math.ceil((o.left / Math.max(1, o.due - s.week)) * 1.15)); if (give <= 0) continue;
      pool -= give; o.left -= give; F.orders += give; F.got += Math.round(give * o.price); earns(Math.round(give * o.price));
    }
    for (const d of a.dues.filter((y) => y.product === p)) {
      const give = Math.min(pool, d.left); if (give <= 0) continue;
      pool -= give; d.left -= give; F.own += give;
    }
    const us = a.use[p] !== "all";
    if (p === "goods") {
      const X = (a.shelf ??= { need: storeGoods(s), part: 0, dep: 0 }), give = us ? Math.min(pool, Math.round(X.need * SHELF_MOST)) : 0;
      pool -= give; F.own += give; a.between = Math.round(give * OWN_PRICE); X.part = X.need ? Math.round((give / X.need) * 1000) / 1000 : 0; X.dep = Math.round(Math.max(0, X.dep + (X.part - X.dep) * (X.part > X.dep ? 0.1 : 0.06)) * 1000) / 1000;
    }
    const mine = Math.round(F.own * OWN_PRICE); earns(mine); own += mine; saved += F.own - mine;
    // Half of what is left fills the store room, until it is full.
    const full = storeRoom(s, p), was = Math.min(pool, a.stock[p] ?? 0), fresh = pool - was, keep = was > full ? Math.max(full, was - Math.round(Math.max(makesFull(s, p) * 0.5, was * 0.12))) : Math.min(full, was + Math.round(fresh * 0.5));
    const out = Math.max(0, pool - keep), brings = worldPays(s, p, out);
    // What stays in the store room is no cost yet: it stands in the books for what it cost to make.
    const lay = a.made[p] ?? 0, all = (a.stock[p] ?? 0) + F.made, good = Math.min(spent, Math.round(F.made * P.run * 1.25)), stays = all > 0 ? Math.round((lay + good) * ((pool - out) / all)) : 0;
    if (stays !== lay) post(e, [["inventory", stays - lay], ["cash", lay - stays]]);
    pays("cogs", spent - (stays - lay)); a.made[p] = stays;
    a.stock[p] = pool - out; F.sold = out; F.got += brings + mine; earns(brings);
    // Rivals who may buy grow with it; those who may not have to wait at the back of the queue.
    const part = clamp(F.made / cents(P.market), 0, 1), goal = P.rivals ? (a.foes[p] ? clamp(out / cents(P.market), 0, 1) : -0.6 * part) : 0;
    a.fed[p] = Math.round(((a.fed[p] ?? 0) + (goal - (a.fed[p] ?? 0)) * 0.05) * 1000) / 1000;
  }
  a.dues = a.dues.filter((d) => d.left > 0); a.flow = flow;
  const office = Math.round(cents(60_000 + 45_000 * a.factories.length)) + (a.boss?.salaryWeek ?? 0); pays("wages", office);
  runOrders(s, a, e, say, (x) => pays("fees", x));
  // Planes that wait for your own factory land later.
  for (const d of a.dues) if (d.product === "planes" && waitsFor(s, d.id)) for (const pl of s.air?.planes ?? []) if (pl.due === d.id && pl.since > s.week) pl.since++;
  const now = [...new Map(a.dues.filter((d) => waitsFor(s, d.id) && !waited.has(d.id)).map((d) => [d.id, d])).values()];
  if (now.length) say(`⏳ ${now.length === 1 ? `${now[0]!.name} waits` : `${now.length} of your sites wait`} for ${PRODUCTS[now[0]!.product].name.toLowerCase()} from your own factory.`, "bad");
  a.saved += saved;
  a.history = [...a.history, { week: s.week, sales, own, saved, profit }].slice(-156);
  runIndustryAsks(s, a, e, say, pnl);
  return pnl;
}
const lower = (x: string) => x.replace(/^./, (c) => c.toLowerCase());

function buildOn(s: GameState, a: IndustryState, e: Entity, f: Factory, say: Say): void {
  const w = f.works;
  if (!w) return;
  const site = sizeSite(f, w.to);
  if (waitsFor(s, site)) return;
  const pay = Math.min(w.toPay, w.weeksLeft <= 1 ? w.toPay : w.perWeek);
  if (pay > 0) {
    if (!groupCovers(s, e, pay)) { if (!w.paused) say(`⛔ Works at the ${lower(factoryName(f))} have stopped: your companies can't pay the builders.`, "bad"); w.paused = true; return; }
    post(e, [["fixed_assets", pay], ["cash", -pay]]); w.toPay -= pay;
  }
  delete w.paused; w.weeksLeft -= 1;
  if (w.weeksLeft > 0) return;
  const first = f.level === 0, T = PRODUCTS[f.product], size = T.sizes[w.to - 1]!, before = factoryOut(f, f.level);
  f.level = w.to; delete f.works;
  const debt = openSite(s, e, site, w, BUILD_LOAN_YEARS), out = factoryOut(f, f.level);
  cutRibbon(s, { what: "factory", id: f.id, name: factoryName(f), city: f.city, size: out / 100, line: `${fmtM(out)} of ${T.name.toLowerCase()} a week`, cost: f.costs[w.to - 1]!, best: Math.max(0, before, ...a.factories.map((x) => (x === f ? 0 : factoryOut(x, x.level)))) / 100, companyId: e.id });
  say(`🏭 ${first ? `The ${lower(factoryName(f))} starts` : `The ${lower(factoryName(f))} is bigger: ${lower(size.name)}`}. ${fmtM(out)} a week.${debt}`, "good", industryStory(s, first ? `The first ${T.name.toLowerCase()} from ${CITIES[f.city].name}` : `${CITIES[f.city].name} makes more ${T.name.toLowerCase()}`, first ? `${e.name} opens its ${T.one.toLowerCase()}. The mayor pressed the button twice, because the first time nothing happened.` : `The ${T.one.toLowerCase()} of ${e.name} makes ${fmtM(out)} a week now.`, 74));
}

/** Every factory for what a buyer pays, and what lies in the store rooms. */
export function industryValue(s: GameState): Cents {
  const a = s.industry, e = industryCo(s);
  if (!a || !e) return 0;
  const paid = a.factories.reduce((x, f) => x + (f.works ? f.costs[f.works.to - 1]! - f.works.toPay - (f.works.later ?? 0) : 0), 0);
  return sisterValue(e, 0, 0, a.factories.reduce((x, f) => x + factoryWorth(s, f), 0) + Math.round(paid * 0.9) + Math.round(PRODUCT_IDS.reduce((x, p) => x + (a.stock[p] ?? 0) * OWN_PRICE, 0)));
}
export const industryUpstream = (s: GameState): Cents => sisterUpstream(s, industryCo(s), Math.max(20_000_000_00, (s.industry?.history.at(-1)?.sales ?? 0) * 4));
/** Does a factory stand still, and why: for the page and the desk. */
export const haltText = (s: GameState, f: Factory): string | null => (f.halt && f.halt.until > s.week ? `${HALT_WORD[f.halt.why]}: ${f.halt.until - s.week} ${f.halt.until - s.week === 1 ? "week" : "weeks"} more` : null);
export { makesNow };
