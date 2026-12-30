import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CHIPS, CITY_WORKS, FINE, HOUSE_USES, INDUSTRY_MIN_VALUE, MOST_ORDERS, OWN_FASTER, OWN_MOST, OWN_PRICE, PRODUCTS, PRODUCT_IDS, applyInstant, cents, factoriesOf, factoryIn, factoryOut, factoryPlan, factorySpeed, factoryWorth, groupMoney, hallDeal, haltText, industryBosses, industryCo,
  industryMoment, industryValue, makesFull, newGame, orderFits, orderLate, ownDeal, ownNeed, post, resolveWeek, storeRoom, takeOwn, valuation, waitsFor, worldNeeds, worldPays, type CityId, type Decision, type GameState, type ProductId,
} from "../src";
import { openCity } from "../src/game";
import { runIndustry } from "../src/industry";

const rich = (): GameState => { const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Test" }); post(s.entities[s.mainCompanyId]!, [["cash", cents(400e9)], ["equity_capital", -cents(400e9)]]); s.week = 60; for (const c of ["osaka", "paris", "new_york"] as const) openCity(s, c); return s; };
const ok = (s: GameState, d: Decision): GameState => { const r = applyInstant(s, [d]); expect(r.warnings, JSON.stringify(d)).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision): string => { const r = applyInstant(s, [d]); expect(r.warnings.length, JSON.stringify(d)).toBeGreaterThan(0); return r.warnings[0]!; };
const sum = (s: GameState): number => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
/** No questions and no offers, and prices as they usually are. */
const quiet = (s: GameState) => { const a = s.industry!; a.nextAsk = a.nextOffer = s.week + 99; delete a.ask; a.offers = []; for (const p of PRODUCT_IDS) a.prices[p] = { x: 1, to: 1, until: s.week + 99 }; a.raw = { x: 1, to: 1, until: s.week + 99 }; for (const f of a.factories) f.mood = 0.75; };
/** Only the factories live through these weeks. */
const only = (s0: GameState, weeks: number, each: (s: GameState) => void = quiet): GameState => { const s = structuredClone(s0); for (let i = 0; i < weeks; i++) { each(s); runIndustry(s, () => undefined); s.week++; } return s; };
const build = (s: GameState, city: CityId, product: ProductId): GameState => { s = ok(s, { type: "buildFactory", city, product }); return only(s, factoryIn(s, city)!.works!.weeksLeft); };
const run = (product: ProductId, city: CityId = "osaka") => build(rich(), city, product);
const the = (s: GameState) => s.industry!.factories[0]!;

describe("your own factories", () => {
  it("start only when you are big enough, one in every city, paid while they build", () => {
    const poor = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Test" }); expect(no(poor, { type: "buildFactory", city: "lisbon", product: "stone" })).toContain("worth"); expect(INDUSTRY_MIN_VALUE).toBeGreaterThan(0); expect(poor.industry).toBeUndefined();
    const s0 = rich(), plan = factoryPlan(s0, "osaka", "chips")!, s = ok(s0, { type: "buildFactory", city: "osaka", product: "chips" });
    expect(industryCo(s)).toBeTruthy(); expect(groupMoney(s0) - groupMoney(s)).toBe(Math.round(plan.cost / 5)); expect(no(s, { type: "buildFactory", city: "osaka", product: "stone" })).toContain("already"); no(s, { type: "buildFactory", city: "dubai", product: "stone" });
    const done = only(s, plan.weeks), f = the(done); expect(f.level).toBe(1); expect(f.works).toBeUndefined(); expect(sum(done)).toBe(0); expect(industryCo(done)!.ledger.fixed_assets).toBe(plan.cost);
    expect(only(s, plan.weeks - 1).industry!.factories[0]!.level).toBe(0);
  });

  it("every product earns well somewhere, no city is best for everything", () => {
    const s = rich(), best = PRODUCT_IDS.map((p) => (Object.keys(CITY_WORKS) as CityId[]).map((c) => ({ c, x: factoryPlan(s, c, p)!.back })).sort((a, b) => b.x - a.x));
    for (const [i, l] of best.entries()) { expect(l[0]!.x, PRODUCT_IDS[i]).toBeGreaterThan(0.1); expect(l[0]!.x, PRODUCT_IDS[i]).toBeLessThan(0.35); expect(l[0]!.x - l.at(-1)!.x, PRODUCT_IDS[i]).toBeGreaterThan(0.05); }
    expect(new Set(best.map((l) => l[0]!.c)).size).toBeGreaterThan(2);
  });

  it("sells what is left to the world, and too much makes it cheaper", () => {
    const s = only(run("stone"), 20), F = s.industry!.flow!.stone!; expect(F.made).toBeGreaterThan(0); expect(F.sold).toBeGreaterThan(0); expect(F.own + F.orders).toBe(0); expect(s.industry!.history.at(-1)!.profit).toBeGreaterThan(0); expect(sum(s)).toBe(0);
    const most = worldNeeds(s, "stone"); expect(worldPays(s, "stone", most, 1)).toBe(most); expect(worldPays(s, "stone", most * 4, 1)).toBeLessThan(most * 2.1);
    // The store room fills until it is full, and then everything goes out.
    const full = only(s, 60).industry!; expect(full.stock.stone!).toBeLessThanOrEqual(storeRoom(s, "stone") * 1.01); expect(full.stock.stone!).toBeGreaterThan(storeRoom(s, "stone") * 0.9); expect(full.made.stone!).toBeGreaterThan(0);
    // Nobody of yours builds now, so only a few weeks of work are kept.
    expect(storeRoom(s, "stone")).toBeLessThan(makesFull(s, "stone") * 5); expect(storeRoom(ok(s, { type: "setIndustry", product: "stone", use: "all" }), "stone")).toBe(0);
  });
});

describe("what a bigger factory would bring", () => {
  const hall = (id: string, cost: number, extra = {}) => ({ id, city: "osaka" as CityId, gpus: 25_000, status: "online" as const, cost: cents(cost), depreciated: 0, ...extra });
  it("counts everything your own companies built in the last year", () => {
    const s = only(run("stone"), 1); expect(ownNeed(s, "stone")).toBe(0);
    s.ai = { ...(s.ai ?? {}), datacenters: [hall("a", 5.2e9)] } as unknown as GameState["ai"]; expect(ownNeed(s, "stone") / cents(5.2e9 * 0.14 * OWN_MOST / 52)).toBeCloseTo(1, 3); expect(ownNeed(s, "chips")).toBeGreaterThan(ownNeed(s, "stone") * 4);
    // New chips in an old hall need no steel, and a hall of years ago no longer counts.
    s.ai!.datacenters = [hall("a", 5.2e9, { swap: true }), hall("b", 5.2e9, { depreciated: cents(3e9) })]; expect(ownNeed(s, "stone")).toBe(0);
    s.mega = { projects: [{ kind: "isle", city: "new_york", parts: [{ id: "sand", cost: cents(5.2e9), started: s.week - 10 }, { id: "shore", cost: cents(5.2e9), started: s.week - 60 }] }] } as unknown as GameState["mega"]; expect(ownNeed(s, "stone") / cents(5.2e9 * 0.35 * OWN_MOST / 52)).toBeCloseTo(1, 3);
  });
  it("earns well when your own companies lack it, badly when the world has enough, and does not look at a crisis or at the price of today", () => {
    const s = only(run("stone", "osaka"), 1), f = the(s); f.level = 3; f.costs = [cents(1e9), cents(1e9), cents(1e9)]; s.industry!.factories.push({ ...f, id: "f9", city: "paris", level: 2, costs: [cents(1e9), cents(1e9)] });
    const two = s.industry!.factories[1]!, full = factoryPlan(s, "paris", "stone", two)!; expect(full.mine).toBe(0); expect(full.world).toBe(full.more); expect(full.worldFor).toBeLessThan(full.world * 0.8); expect(full.week).toBeLessThan(0);
    const busy = structuredClone(s); busy.ai = { datacenters: [hall("a", 60e9)] } as unknown as GameState["ai"]; const wanted = factoryPlan(busy, "paris", "stone", two)!; expect(wanted.mine).toBe(wanted.more); expect(wanted.world).toBe(0); expect(wanted.week).toBeGreaterThan(0);
    const odd = structuredClone(s); odd.industry!.prices.stone.x = 1.4; odd.crises = { now: { kind: "freeze", depth: 1, bite: 1, plan: "hold", extra: 0 } } as unknown as GameState["crises"]; expect(worldNeeds(odd, "stone")).toBeLessThan(worldNeeds(s, "stone")); expect(factoryPlan(odd, "paris", "stone", two)!.week).toBe(full.week);
  });
  it("sells more when it is scarce, also of what is too much in other weeks", () => {
    const s = run("stone"), most = worldNeeds(s, "stone"); expect(worldPays(s, "stone", most * 2, 1.4)).toBeGreaterThan(worldPays(s, "stone", most * 2, 1) * 1.6); expect(worldPays(s, "stone", most * 1.3, 1.4)).toBe(Math.round(most * 1.3 * 1.4)); expect(worldPays(s, "stone", most, 0.8)).toBeLessThan(most * 0.8);
  });
});

describe("what your own companies get", () => {
  it("costs less and is there sooner, but only for the part you can make", () => {
    const s = rich(), cost = cents(400e6), plain = ownDeal(s, cost, 50, HOUSE_USES); expect(plain).toMatchObject({ cost, weeks: 50, save: 0, sooner: 0, parts: [] });
    const own = only(run("stone"), 30), d = ownDeal(own, cost, 50, HOUSE_USES), part = d.parts[0]!; expect(part.product).toBe("stone"); expect(part.got).toBeLessThanOrEqual(Math.round(part.of * OWN_MOST));
    expect(Math.abs(d.save - part.got * (1 - OWN_PRICE))).toBeLessThan(1e4); expect(d.cost).toBe(cost - d.save); expect(d.sooner).toBeLessThanOrEqual(Math.ceil(50 * OWN_FASTER)); expect(d.sooner).toBeGreaterThan(0);
    // A tower of a hundred billion gets only a small part of its steel from one works.
    const huge = ownDeal(own, cents(100e9), 50, HOUSE_USES); expect(huge.save / cents(100e9)).toBeLessThan(d.save / cost / 2);
    // Everything to the world: then your own companies pay the full price.
    expect(ownDeal(ok(own, { type: "setIndustry", product: "stone", use: "all" }), cost, 50, HOUSE_USES).save).toBe(0);
  });

  it("makes AI halls cheaper with your own chips", () => {
    const s = only(run("chips"), 30), kind = CHIPS[0]!, a = hallDeal(rich(), "osaka", 25_000, kind), b = hallDeal(s, "osaka", 25_000, kind); expect(b.cost).toBeLessThan(a.cost); expect(b.save).toBe(a.cost - b.cost); expect(b.parts.map((p) => p.product)).toContain("chips");
  });

  it("waits when the factory stands still, and goes on when it runs again", () => {
    let s = only(run("stone"), 6); s.industry!.stock.stone = 0; takeOwn(s, { cost: 0, weeks: 0, save: 0, sooner: 0, parts: [{ product: "stone", got: makesFull(s, "stone") * 6, of: 1 }] }, "house", "Some house");
    expect(waitsFor(s, "house")).toBeNull(); the(s).halt = { why: "strike", until: s.week + 5 };
    expect(haltText(s, the(s))).toContain("5 weeks"); expect(factorySpeed(s, the(s))).toBe(0); expect(waitsFor(s, "house")).toBe("stone"); expect(waitsFor(s, "other")).toBeNull();
    s = only(s, 5); expect(s.industry!.dues[0]!.left).toBeGreaterThan(0); s = only(s, 2); expect(waitsFor(s, "house")).toBeNull(); s = only(s, 9); expect(s.industry!.dues).toEqual([]); expect(s.industry!.saved).toBeGreaterThan(0); expect(sum(s)).toBe(0);
  });

  it("holds up the next size of another factory too", () => {
    let s = only(run("stone", "lisbon"), 40); s = ok(s, { type: "buildFactory", city: "osaka", product: "goods" }); const f = factoryIn(s, "osaka")!; expect(s.industry!.dues.some((d) => d.id === `${f.id}.1`)).toBe(true);
    s.industry!.stock.stone = 0; the(s).halt = { why: "strike", until: s.week + 4 }; const left = f.works!.weeksLeft; s = only(s, 3); expect(factoryIn(s, "osaka")!.works!.weeksLeft).toBe(left);
  });
});

describe("big orders", () => {
  const offer = (s: GameState, weeks: number, part = 0.5) => { const id = "t1"; s.industry!.offers = [{ id, product: "stone", who: "A dam", what: "a dam", value: Math.round(makesFull(s, "stone") * weeks * part), price: 1.2, weeks, until: s.week + 3 }]; return id; };
  it("pay more than the world when they are in time", () => {
    let s = only(run("stone"), 10); const id = offer(s, 10); expect(orderFits(s, s.industry!.offers[0]!)).toBe("easy"); const plain = only(s, 10); s = ok(s, { type: "takeOrder", id }); expect(orderLate(s, s.industry!.orders[0]!)).toBe(0);
    s = only(s, 11); expect(s.industry!.orders).toEqual([]); expect(s.industry!.done).toBe(1); expect(s.industry!.late ?? 0).toBe(0); expect(groupMoney(s)).toBeGreaterThan(groupMoney(plain)); expect(sum(s)).toBe(0);
  });
  it("cost a quarter back when they are late", () => {
    let s = only(run("stone"), 10); const id = offer(s, 8, 0.8); s.industry!.stock.stone = 0; s = ok(s, { type: "takeOrder", id }); const o = s.industry!.orders[0]!; expect(Math.abs(o.fine - o.value * o.price * FINE)).toBeLessThan(cents(1e6)); the(s).halt = { why: "broken", until: s.week + 20 };
    expect(orderLate(s, o)).toBeGreaterThan(0); const cash = groupMoney(s), weeks = 9, still = structuredClone(s); still.industry!.orders = []; s = only(s, weeks); expect(s.industry!.late).toBe(1); expect(groupMoney(only(still, weeks)) - groupMoney(s)).toBeGreaterThan(o.fine * 0.9); expect(cash).toBeGreaterThan(0); expect(sum(s)).toBe(0);
  });
  it("too much at once is refused", () => {
    const s = only(run("stone"), 10), id = offer(s, 4, 5); expect(orderFits(s, s.industry!.offers[0]!)).toBe("no"); expect(MOST_ORDERS).toBeGreaterThan(1); no(s, { type: "takeOrder", id }); const l = ok(s, { type: "leaveOffer", id }); expect(l.industry!.offers).toEqual([]);
  });
});

describe("growing, selling and people", () => {
  it("grows twice and works on while they build", () => {
    let s = only(run("planes", "paris"), 4); const one = factoryOut(the(s), 1); s = ok(s, { type: "growFactory", id: the(s).id }); no(s, { type: "growFactory", id: the(s).id }); no(s, { type: "sellFactory", id: the(s).id });
    const mid = only(s, 2); expect(the(mid).last!.made).toBeGreaterThan(one * 0.8); s = only(s, the(s).works!.weeksLeft); expect(the(s).level).toBe(2); expect(factoryOut(the(s), 2)).toBeGreaterThan(one * 1.7);
    s = ok(s, { type: "growFactory", id: the(s).id }); s = only(s, the(s).works!.weeksLeft); expect(the(s).level).toBe(3); expect(factoryPlan(s, "paris", "planes", the(s))).toBeNull(); no(s, { type: "growFactory", id: the(s).id }); expect(sum(s)).toBe(0);
  });
  it("a sale brings what a buyer pays, and what you promised yourself comes from elsewhere", () => {
    let s = only(run("stone"), 60); const worth = factoryWorth(s, the(s)), cash = groupMoney(s), owed = industryCo(s)!.loans.reduce((x, l) => x + l.balance, 0); expect(worth).toBeGreaterThan(0); expect(industryValue(s)).toBeGreaterThan(worth * 0.5);
    takeOwn(s, { cost: 0, weeks: 0, save: 0, sooner: 0, parts: [{ product: "stone", got: cents(50e6), of: 1 }] }, "house", "Some house"); s = ok(s, { type: "sellFactory", id: the(s).id });
    expect(factoriesOf(s)).toEqual([]); expect(s.industry!.dues).toEqual([]); expect(groupMoney(s) - cash).toBeLessThan(worth); expect(groupMoney(s) - cash + owed).toBeGreaterThan(worth * 0.85); expect(industryCo(s)!.loans).toEqual([]); const e = industryCo(s)!; expect(e.ledger.fixed_assets).toBe(0); expect(e.ledger.accum_depreciation).toBe(0); expect(e.ledger.inventory).toBe(0); expect(sum(s)).toBe(0);
  });
  it("somebody runs them and answers when you don't", () => {
    let s = only(run("stone"), 5); const b = industryBosses(s)[0]!; s = ok(s, { type: "hireIndustryBoss", bossId: b.id }); expect(s.industry!.boss!.name).toBe(b.name); s = ok(s, { type: "setIndustry", auto: true }); expect(s.industry!.auto).toBe(true);
    s = ok(s, { type: "fireIndustryBoss" }); expect(s.industry!.boss).toBeNull(); expect(s.industry!.auto).toBeUndefined();
  });
  it("every question can be shown and every answer keeps the books right", () => {
    const base = only(run("stone"), 30); base.industry!.prices.stone.x = 1.4; the(base).level = 1;
    for (const kind of ["strike", "broken", "raw", "foe", "batch", "smoke", "idea", "robots", "short", "smell", "class", "thief", "canteen", "spy", "road", "rush", "old_hand", "heat", "fake"] as const) {
      const s = structuredClone(base); if (kind === "fake") the(s).product = "goods"; s.industry!.stock[the(s).product] ??= cents(30e6); s.industry!.ask = { kind, week: s.week, until: s.week + 3, id: the(s).id }; const q = industryMoment(s)!; expect(q.title.length, kind).toBeGreaterThan(4); expect(q.options.length, kind).toBeGreaterThan(1);
      for (const [pick, o] of q.options.entries()) { if (o.off) continue; const t = ok(s, { type: "answerIndustry", pick }); expect(industryMoment(t), kind).toBeNull(); expect(sum(only(t, 3)), kind).toBe(0); }
    }
  });
});

describe("in the whole game", () => {
  it("lives through a year of weeks with four factories, and the books are right", () => {
    let s = rich(); for (const [city, product] of [["osaka", "chips"], ["lisbon", "goods"], ["new_york", "stone"], ["paris", "planes"]] as const) s = ok(s, { type: "buildFactory", city, product});
    const was = valuation(s).equity; for (let i = 0; i < 60; i++) s = resolveWeek(s, []).state;
    expect(factoriesOf(s).every((f) => f.level === 1)).toBe(true); expect(sum(s)).toBe(0); expect(s.industry!.history.length).toBeGreaterThan(50); expect(valuation(s).equity).toBeGreaterThan(was * 0.8);
    expect(JSON.parse(JSON.stringify(s.industry))).toEqual(s.industry);
  }, 30_000);
});
