import { describe, expect, it } from "vitest";
import {
  billsAhead, bankTakesAll, emptyWith, groupMoney, worksPerWeek, ACCOUNTS, CHIP_LOAN_YEARS, datacenterCost, datacenterWeeks, inboxItems, ownGpus, BUILD_SOLD_RATE, BUILD_STAKE, applyInstant, bankBuilds, bankBuildsPrice, bankCo, bankTakes, buildBankRoom, buildPay, designCost, hotelDesignCost, migrateState, moneyRows, newGame, post, resolveWeek, siteLoan, valuation,
  type Building, type Design, type GameState, type Hotel, type HotelDesign,
} from "../src/index";

const DESIGN: Design = { kind: "office", tier: 2, floors: 4, modules: [] }, HOTEL: HotelDesign = { stars: 3, floors: 5, suitePct: 0, facilities: [] };
/** A rich group with a property and a hotel company, and a plot for each. */
function rich(cash = 500_000_000_00): GameState {
  let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
  post(s.entities[s.mainCompanyId]!, [["cash", cash], ["equity_capital", -cash]]);
  s = applyInstant(s, [{ type: "foundProperty", name: "P" }, { type: "foundHotels", name: "H" }]).state;
  const d = Object.values(s.districts).find((x) => x.city === "lisbon")!;
  const plot = { city: "lisbon", districtId: d.id, address: "1 Rua", landM2: 500, landCost: 0, status: "land", history: [], depreciated: 0, buildCost: 0, floors: 0 };
  s.buildings = { b1: { ...plot, id: "b1", name: "Block", kind: "office", tier: 1, m2: 0, modules: [], rentLevel: 1, occupancy: 0, works: null, completedWeek: null, agent: true } as unknown as Building };
  s.hotels = { h1: { ...plot, id: "h1", name: "Inn", stars: 3, rooms: 0, suitePct: 0, facilities: [], staff: 0, priceLevel: 1, seasonal: true, rating: 3.8, awareness: 0, marketingPerWeek: 0, openedWeek: null } as unknown as Hotel };
  return s;
}
const act = (s: GameState, ...ds: Parameters<typeof applyInstant>[1]) => applyInstant(s, ds);
const buyBank = (s: GameState) => act(s, { type: "tradeShares", companyId: bankCo(s)!.id, trade: { side: "buy", amount: Math.round(bankBuildsPrice(s) * 1.05) } }).state;
const books = (s: GameState) => { for (const e of Object.values(s.entities)) { expect(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)).toBe(0); expect(e.ledger.loans + e.loans.reduce((a, l) => a + l.balance, 0)).toBe(0); } };
const run = (s: GameState, n: number) => { for (let i = 0; i < n; i++) { s = resolveWeek(s, []).state; books(s); } return s; };

describe("what a new building costs a week", () => {
  it("goes up twice as fast, for no more a week than before", () => {
    const s = rich(), c = hotelDesignCost("new_york", 2500, { stars: 5, floors: 24, suitePct: 0.2, facilities: [] }), p = buildPay(s, "new_york", c.total, c.weeks);
    expect(c.weeks).toBeLessThanOrEqual(75);
    expect(designCost("new_york", 1000, { ...DESIGN, tier: 3, floors: 20 }).weeks).toBeLessThanOrEqual(50);
    // Four fifths over twice the weeks: what it was when building took twice as long.
    expect(p.perWeek).toBe(Math.ceil((c.total - p.first) / (2 * c.weeks)));
    expect(p.first + p.during + p.later).toBe(c.total);
    expect(p).toMatchObject({ rate: 0, backPerWeek: p.perWeek });
    const b = buildPay(s, "new_york", c.total, c.weeks, true);
    expect(b.first + b.during + b.later).toBe(c.total);
    expect(b.later / c.total).toBeCloseTo(0.6, 3);
    expect(b.perWeek).toBeLessThan(p.perWeek * 0.55);
    expect(b.backPerWeek * b.backWeeks).toBeGreaterThan(b.later * 1.1);
  });

  it("is paid off without interest while it already earns", () => {
    let s = act(rich(), { type: "develop", buildingId: "b1", ...DESIGN }, { type: "buildHotel", hotelId: "h1", ...HOTEL }).state;
    const b = s.buildings!.b1!, weeks = b.works!.weeksLeft, later = b.works!.later!, perWeek = b.works!.perWeek;
    expect(b.works!.toPay + later + Math.round(b.buildCost * 0.2)).toBe(b.buildCost);
    s = run(s, weeks);
    expect(s.buildings!.b1!.status).toBe("let");
    const l = siteLoan(s, "b1")!.l;
    expect(l).toMatchObject({ builder: true, annualRate: 0, weeklyPayment: perWeek, principal: later });
    const at = l.balance;
    s = run(s, 1);
    expect(siteLoan(s, "b1")!.l.balance).toBe(at - perWeek);
    s = run(s, l.weeksLeft);
    expect(siteLoan(s, "b1")).toBeNull();
  }, 30_000);

  it("shows up in the money of the week as building, never as money from the bank", () => {
    let s = act(rich(), { type: "buildHotel", hotelId: "h1", ...HOTEL }).state;
    const perWeek = s.hotels!.h1!.works!.perWeek;
    s = run(s, s.hotels!.h1!.works!.weeksLeft);
    expect(s.hotels!.h1!.status).toBe("open");
    for (const w of [s.money!.weeks.at(-1)!, run(s, 2).money!.weeks.at(-1)!]) {
      const rows = moneyRows(w);
      expect(rows.some((r) => /bank/i.test(r.text))).toBe(false);
      expect(rows.find((r) => /building/i.test(r.text))!.amount).toBe(-perWeek);
      expect(rows.reduce((a, r) => a + r.amount, 0)).toBe(w.end - w.start);
    }
  }, 30_000);
});

describe("the bank pays the last part, for owners of a piece of it", () => {
  it("asks for one percent of the bank", () => {
    const s = rich();
    expect(bankBuilds(s)).toBe(false);
    const no = act(s, { type: "buildHotel", hotelId: "h1", ...HOTEL, bank: true });
    expect(no.state.hotels!.h1!.status).toBe("land");
    const own = buyBank(s);
    expect(bankBuilds(own)).toBe(true);
    expect(act(own, { type: "buildHotel", hotelId: "h1", ...HOTEL, bank: true }).state.hotels!.h1!.works).toMatchObject({ bank: true });
    // Out of reach for a company that has just begun.
    expect(bankBuildsPrice(s)).toBeGreaterThan(5_000_000_00);
    expect(BUILD_STAKE).toBe(0.01);
  });

  it("never borrows by itself, and lends no more than half of what the group is worth", () => {
    const s = buyBank(rich());
    expect(act(s, { type: "buildHotel", hotelId: "h1", ...HOTEL }).state.hotels!.h1!.works!.bank).toBeUndefined();
    const room = buildBankRoom(s);
    expect(room).toBeLessThanOrEqual(valuation(s).equity / 2 + 1);
    const t = act(s, { type: "buildHotel", hotelId: "h1", ...HOTEL, bank: true }).state;
    expect(buildBankRoom(t)).toBeLessThanOrEqual(room - t.hotels!.h1!.works!.later! + 1_000_00);
  });

  it("takes over a building that is going up, and one that still owes its builders", () => {
    let s = act(buyBank(rich()), { type: "develop", buildingId: "b1", ...DESIGN }, { type: "buildHotel", hotelId: "h1", ...HOTEL }).state;
    s = run(s, 4);
    const w = s.hotels!.h1!.works!, left = w.toPay + w.later!, offer = bankTakes(s, "h1")!;
    s = act(s, { type: "bankSite", siteId: "h1" }).state;
    expect(s.hotels!.h1!.works).toMatchObject({ bank: true, later: offer.later, perWeek: offer.perWeek });
    expect(s.hotels!.h1!.works!.toPay + s.hotels!.h1!.works!.later!).toBe(left);
    expect(offer.perWeek).toBeLessThan(w.perWeek);
    s = run(s, Math.max(s.hotels!.h1!.works!.weeksLeft, s.buildings!.b1!.works!.weeksLeft));
    expect(siteLoan(s, "h1")!.l).toMatchObject({ secured: true, principal: offer.later });
    expect(siteLoan(s, "h1")!.l.annualRate).toBeGreaterThan(0.02);
    const owed = siteLoan(s, "b1")!.l.balance;
    s = act(s, { type: "bankSite", siteId: "b1" }).state;
    expect(siteLoan(s, "b1")!.l.builder).toBeUndefined();
    expect(siteLoan(s, "b1")!.l).toMatchObject({ balance: owed, weeksLeft: 520 });
    expect(bankTakes(s, "b1")).toBeNull();
    s = act(s, { type: "repaySiteLoan", siteId: "b1", amount: owed }).state;
    expect(siteLoan(s, "b1")).toBeNull();
    books(s);
  }, 30_000);

  it("costs more when you sell your part of the bank", () => {
    let s = act(buyBank(rich()), { type: "buildHotel", hotelId: "h1", ...HOTEL, bank: true }).state;
    s = run(s, s.hotels!.h1!.works!.weeksLeft);
    const l = siteLoan(s, "h1")!.l, bank = bankCo(s)!;
    expect(l.penalty).toBeUndefined();
    s = act(s, { type: "tradeShares", companyId: bank.id, trade: { side: "sell", shares: Math.ceil(bank.shares * 0.005) } }).state;
    expect(bankBuilds(s)).toBe(false);
    s = run(s, 1);
    expect(siteLoan(s, "h1")!.l.penalty).toBe(BUILD_SOLD_RATE);
    expect(siteLoan(s, "h1")!.l.weeklyPayment).toBeGreaterThan(l.weeklyPayment);
  }, 30_000);
});

describe("an older game", () => {
  it("halves the weeks that were left, for the same amount a week", () => {
    const s = act(rich(), { type: "buildHotel", hotelId: "h1", ...HOTEL }).state, h = s.hotels!.h1!;
    h.works = { weeksLeft: 121, toPay: 1210_000_00, perWeek: 10_000_00, what: "hotel" };
    s.schemaVersion = 42;
    const w = migrateState(structuredClone(s)).hotels!.h1!.works!;
    expect(w).toMatchObject({ weeksLeft: 61, perWeek: 10_000_00, toPay: 610_000_00, later: 600_000_00 });
  });
});

describe("a datacenter is paid like every other new building", () => {
  const lab = (cash?: number) => act(rich(cash), { type: "foundAi", name: "Lab" }).state;
  it("runs after half the time, for the same amount a week, and the rest comes once it works", () => {
    let s = lab();
    const cost = datacenterCost("lisbon", 2000), weeks = datacenterWeeks(2000);
    s = act(s, { type: "buildDatacenter", city: "lisbon", gpus: 2000 }).state;
    const w = s.ai!.datacenters[0]!.works!;
    expect(w.weeksLeft).toBe(weeks);
    // It was a quarter first and the rest in 30 weeks.
    expect(w.perWeek).toBeLessThanOrEqual(Math.ceil((cost * 0.75) / 30));
    expect(Math.round(cost * 0.2) + w.toPay + w.later!).toBe(cost);
    s = run(s, weeks);
    const d = s.ai!.datacenters[0]!, l = siteLoan(s, d.id)!.l;
    expect(d).toMatchObject({ status: "online" });
    expect(d.works).toBeUndefined();
    expect(ownGpus(s.ai!)).toBe(2000);
    expect(l).toMatchObject({ builder: true, annualRate: 0 });
    s = run(s, weeks + 1);
    expect(siteLoan(s, d.id)).toBeNull();
  }, 60_000);

  it("lets the bank pay the last part, for owners, over five years", () => {
    const poor = act(lab(), { type: "buildDatacenter", city: "lisbon", gpus: 2000, bank: true });
    expect(poor.state.ai!.datacenters).toHaveLength(0);
    let s = act(buyBank(lab()), { type: "buildDatacenter", city: "lisbon", gpus: 2000, bank: true }, { type: "buildDatacenter", city: "lisbon", gpus: 2000 }).state;
    const [a, b] = s.ai!.datacenters as [NonNullable<GameState["ai"]>["datacenters"][0], NonNullable<GameState["ai"]>["datacenters"][0]];
    expect(a.works!.perWeek).toBeLessThan(b.works!.perWeek * 0.55);
    // The one you pay yourself can go to the bank later on.
    const offer = bankTakes(s, b.id)!;
    s = act(s, { type: "bankSite", siteId: b.id }).state;
    expect(s.ai!.datacenters[1]!.works).toMatchObject({ bank: true, later: offer.later });
    s = run(s, datacenterWeeks(2000));
    for (const x of [a, b]) expect(siteLoan(s, x.id)!.l.weeksLeft).toBe(CHIP_LOAN_YEARS * 52);
    s = act(s, { type: "repaySiteLoan", siteId: a.id, amount: 1e15 }).state;
    expect(siteLoan(s, a.id)).toBeNull();
    books(s);
  }, 60_000);

  it("waits, and says so, when the group cannot pay the builders", () => {
    let s = act(lab(), { type: "buildDatacenter", city: "lisbon", gpus: 8000 }).state;
    for (const e of Object.values(s.entities)) if (e.kind === "company" && e.ledger.cash > 0) post(e, [["equity_capital", e.ledger.cash], ["cash", -e.ledger.cash]]);
    const before = s.ai!.datacenters[0]!.works!.weeksLeft;
    s = resolveWeek(s, []).state;
    expect(s.ai!.datacenters[0]!.works).toMatchObject({ paused: true, weeksLeft: before });
    expect(inboxItems(s).some((x) => x.id === `works:${s.ai!.datacenters[0]!.id}`)).toBe(true);
  });

  it("halves the weeks of one that was going up already", () => {
    const s = act(lab(), { type: "buildDatacenter", city: "lisbon", gpus: 2000 }).state, d = s.ai!.datacenters[0]! as unknown as Record<string, unknown>;
    delete d.works; d.weeksLeft = 21; d.toPay = 21_000_000_00;
    s.schemaVersion = 43;
    const x = migrateState(structuredClone(s)).ai!.datacenters[0]!;
    expect(x.works).toMatchObject({ weeksLeft: 11, perWeek: 1_000_000_00, toPay: 11_000_000_00, later: 10_000_000_00 });
    expect(x).not.toHaveProperty("weeksLeft");
    expect(x).not.toHaveProperty("toPay");
  });
});

describe("what you ordered and still have to pay", () => {
  const lab = (cash?: number) => act(rich(cash), { type: "foundAi", name: "Lab" }).state;
  it("lists every bill, for as long as it really runs, and warns before the balance is empty", () => {
    let s = lab();
    expect(billsAhead(s)).toMatchObject({ list: [], left: 0, empty: null });
    for (let i = 0; i < 4; i++) s = act(s, { type: "buildDatacenter", city: "lisbon", gpus: 2000 }).state;
    const b = billsAhead(s), works = s.ai!.datacenters.map((d) => d.works!);
    expect(b.list).toHaveLength(4);
    expect(b.left).toBe(works.reduce((a, w) => a + w.toPay + w.later!, 0));
    expect(b.perWeek).toBe(worksPerWeek(s));
    // Nothing comes in yet: with little left on the balance the desk says so, with a way to the page.
    const co = s.entities[s.mainCompanyId]!, poor = structuredClone(s), take = groupMoney(s) - b.perWeek * 5;
    post(poor.entities[co.id]!, [["cash", -take], ["equity_capital", take]]);
    expect(billsAhead(poor).empty).not.toBeNull();
    expect(inboxItems(poor).find((i) => i.id === "bills")).toMatchObject({ link: { kind: "bank", tab: "debts" } });
    expect(inboxItems(s).some((i) => i.id === "bills")).toBe(b.empty !== null && b.empty < 26);
    // Two weeks later exactly two payments are gone.
    const later = billsAhead(run(s, 2));
    expect(b.left - later.left).toBe(b.perWeek * 2);
  });

  it("says before you order whether you can carry it", () => {
    const s = lab(100_000_000_00), have = groupMoney(s), none = emptyWith(s, 0, []);
    expect(none === null || none > 50).toBe(true);
    expect(emptyWith(s, 0, [{ perWeek: Math.round(have / 5), from: 0, weeks: 20 }])).toBeLessThanOrEqual(5);
    // The same bill from week ten on gives ten weeks more.
    const at = emptyWith(s, 0, [{ perWeek: Math.round(have / 5), from: 10, weeks: 20 }])!;
    expect(at).toBeGreaterThanOrEqual(12); expect(at).toBeLessThanOrEqual(15);
  });

  it("lets the bank pay the rest of everything at once", () => {
    let s = buyBank(lab(200_000_000_000_00));
    for (let i = 0; i < 3; i++) s = act(s, { type: "buildDatacenter", city: "lisbon", gpus: 2000 }).state;
    const before = billsAhead(s), all = bankTakesAll(s), had = groupMoney(s);
    expect(all.ids).toHaveLength(3);
    s = act(s, { type: "bankSite", siteId: "all" }).state;
    expect(groupMoney(s)).toBe(had);
    expect(s.ai!.datacenters.every((d) => d.works!.bank)).toBe(true);
    const after = billsAhead(s);
    expect(before.left - after.left).toBe(all.later);
    expect(after.perWeek).toBeLessThan(before.perWeek);
    expect(bankTakesAll(s).ids).toHaveLength(0);
    // Asking again changes nothing.
    expect(billsAhead(act(s, { type: "bankSite", siteId: "all" }).state).left).toBe(after.left);
    books(s);
  });

  it("has its own line in your money of the week, and every line still adds up", () => {
    let s = act(lab(200_000_000_000_00), { type: "foundAir", name: "Air" }).state;
    s = act(s, { type: "buildDatacenter", city: "lisbon", gpus: 2000 }).state;
    s = run(s, 2);
    const w = s.money!.weeks.at(-1)!, rows = moneyRows(w), line = rows.find((r) => r.text === "The next part of all you are building");
    expect(rows.reduce((a, r) => a + r.amount, 0)).toBe(w.end - w.start);
    expect(line!.amount).toBeLessThanOrEqual(-worksPerWeek(s));
  });
});
