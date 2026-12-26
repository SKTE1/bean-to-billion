import { describe, expect, it } from "vitest";
import { ACCOUNTS, safeCash, runCfo, raiseCash, FIRST_LEVELS, FRANCHISE_START_COST, shelfFee, applyInstant, borrowingCapacity, diningValue, groupMoney, groupWeeklyCosts, managersPay, mayManagersSpend, peopleLeave, weeklySurplus, newGame, START_NEED, openChoices, openingCost, packageOptions, packagePrice, post, resolveWeek, type Cents, type Decision, type Entity, type GameState } from "../src";
import { EVENTS } from "../src/data/events";
import { fit } from "./helpers";

const main = (s: GameState) => s.entities[s.mainCompanyId]!;
const add = (e: Entity, x: Cents) => post(e, [["cash", x], ["equity_capital", -x]]);
const balanced = (s: GameState) => Object.values(s.entities).every((e) => ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0) === 0);

/** A coffee company with little cash and a restaurant group with a lot. */
function group(home: Cents, away: Cents): GameState {
  const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" }), e = structuredClone(main(s));
  e.id = "dining"; e.name = "T Dining"; e.sector = "dining" as Entity["sector"]; e.loans = []; e.creditLine = undefined as never; e.shareholders = { [s.mainCompanyId]: e.sharesOutstanding };
  for (const k of ACCOUNTS) e.ledger[k] = 0;
  s.entities.dining = e;
  s.dining = { companyId: "dining", founded: 0, chefs: {}, chefsWeek: -99 }; s.restaurants ??= {};
  add(main(s), home - main(s).ledger.cash); add(e, away);
  return s;
}
const buy = (s: GameState, d: Decision) => { const r = applyInstant(s, [d]); expect(balanced(r.state)).toBe(true); return r; };

describe("one purse for the group", () => {
  it("counts all cash of your companies, and not the credit line", () => {
    const s = group(1_000_00, 58_000_00);
    expect(groupMoney(s)).toBe(59_000_00);
    main(s).creditLine = { limit: 50_000_00, drawn: 0 } as NonNullable<Entity["creditLine"]>;
    expect(groupMoney(s)).toBe(59_000_00);
  });

  it("opens a café with money that sits in another company, and moves only what is missing", () => {
    const s = group(5_000_00, 500_000_00), l = s.listings[0]!, cost = openingCost(l, fit(l)).grandTotal;
    expect(cost).toBeGreaterThan(5_000_00);
    const r = buy(s, { type: "openShop", listingId: l.id, name: "", fitout: fit(l) });
    expect(r.warnings).toEqual([]);
    expect(Object.keys(r.state.shops)).toHaveLength(1);
    expect(groupMoney(r.state)).toBe(505_000_00 - cost);
    expect(main(r.state).ledger.cash).toBe(0);
  });

  it("pays for a franchise, help for a partner and a supermarket with money that sits in another company", () => {
    const s = group(0, 4_000_000_00), l = s.listings[0]!;
    s.supply = { ...s.supply, roastery: { ...FIRST_LEVELS, sales: 1, city: "lisbon", builtWeek: 0, spent: 0, earned: 0, history: [] } as never };
    s.brand = { lisbon: 0.8 };
    const shop = { ownerId: s.mainCompanyId, city: "lisbon", status: "open", address: l.address };
    const asked = { ...s, shops: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`x${i}`, { ...shop, id: `x${i}` }])) } as unknown as GameState;
    const f = applyInstant(asked, [{ type: "startFranchise" }]);
    expect(f.warnings).toEqual([]);
    expect(groupMoney(f.state)).toBe(4_000_000_00 - FRANCHISE_START_COST);
    f.state.franchise!.partners = [{ id: "p", name: "P", city: "tokyo", skill: 0.5, open: 3, building: null, happy: 0.7, since: 0, sales: 0, trouble: { kind: "money", until: 9 } }];
    const h = applyInstant(f.state, [{ type: "helpPartner", partnerId: "p" }]);
    expect(h.warnings).toEqual([]);
    const m = applyInstant(h.state, [{ type: "fillShelf", city: "lisbon", pack: "house" }]);
    expect(m.warnings).toEqual([]);
    expect(groupMoney(h.state) - groupMoney(m.state)).toBe(shelfFee("lisbon"));
    expect(main(m.state).ledger.cash).toBe(0);
    expect(balanced(m.state)).toBe(true);
  });

  it("moves nothing when the whole group can't pay", () => {
    const s = group(1_000_00, 2_000_00), l = s.listings[0]!, r = buy(s, { type: "openShop", listingId: l.id, name: "", fitout: fit(l) });
    expect(r.warnings.length).toBe(1);
    expect(main(r.state).ledger.cash).toBe(1_000_00);
    expect(r.state.entities.dining!.ledger.cash).toBe(2_000_00);
  });

  it("invests in a startup with the money of the group", () => {
    let s = group(1_000_00, 90_000_000_00);
    for (let i = 0; i < 40 && !Object.values(s.startups ?? {}).some((x) => x.round && x.status === "active"); i++) s = resolveWeek(s, []).state;
    const st = Object.values(s.startups ?? {}).find((x) => x.round && x.status === "active");
    if (!st) return expect.fail("no startup round to test with");
    add(main(s), 1_000_00 - main(s).ledger.cash);
    const start = groupMoney(s), r = buy(s, { type: "investStartup", startupId: st.id, how: { kind: "package", pct: packageOptions(st)[0]! } });
    expect(r.warnings).toEqual([]);
    expect(groupMoney(r.state)).toBe(start - packagePrice(st.round!, packageOptions(st)[0]!));
  });

  it("never borrows by itself: not for a plan, not for a purchase, not for the bills", () => {
    const s = group(3_000_00, 4_000_00), l = s.listings[0]!, f = fit(l), price = openingCost(l, f).grandTotal;
    main(s).creditLine = { limit: 900_000_00, drawn: 0, annualRate: 0.08 };
    s.growthOfficer = { id: "go", name: "G", tier: "senior", hiredWeek: 0, nextProposalWeek: 99 } as never;
    s.proposals = [{ id: "p", kind: "cafe", week: s.week, listingId: l.id, city: l.city, address: l.address, fitout: f, upfront: price, estWeeklyProfit: 1, estPaybackWeeks: 1, estVisitsPerDay: 1, confidence: 1, note: "" } as never];
    const plan = applyInstant(s, [{ type: "approveProposal", proposalId: "p" }]);
    expect(plan.warnings[0]).toMatch(/You have only \$7,000/);
    expect(Object.keys(plan.state.shops)).toHaveLength(0);
    expect([main(plan.state).creditLine!.drawn, groupMoney(plan.state)]).toEqual([0, 7_000_00]);
    // The bills of a week do go below zero: you see it, and borrow yourself.
    add(main(s), -40_000_00);
    const r = resolveWeek(s, []);
    expect(groupMoney(r.state)).toBeLessThan(0);
    expect(main(r.state).creditLine!.drawn).toBe(0);
    expect(main(r.state).loans).toHaveLength(0);
    expect(r.report.warnings.some((w) => w.includes("below zero") && w.includes("Borrow at the bank"))).toBe(true);
    expect(borrowingCapacity(r.state)).toBeGreaterThanOrEqual(0);
    main(r.state).creditLine!.limit = 900_000_00;
    const fixed = applyInstant(r.state, [{ type: "drawCredit", amount: 60_000_00 }]);
    expect(groupMoney(fixed.state)).toBe(groupMoney(r.state) + 60_000_00);
    expect(resolveWeek(fixed.state, []).state.entities.dining!.weeksInsolvent).toBe(0);
  });

  it("refuses whatever would cost more than the balance, and changes nothing", () => {
    const s = group(1_000_00, 500_00), suit = { id: "x", kind: "injury", title: "A fall", plaintiff: "P", city: "lisbon", text: "", claim: 90_000_00, merit: 0.5, filed: 0, answerBy: 9, status: "open", fees: 0, paid: 0, insured: 0 };
    s.legal = { ...(s.legal ?? { counsel: "none", policies: {}, cases: [] }), suits: [suit] } as never;
    const r = applyInstant(s, [{ type: "answerSuit", suitId: "x", how: "settle" }]);
    expect(r.warnings[0]).toMatch(/You have only \$1,500/);
    expect(r.state.legal!.suits[0]!.status).toBe("open");
    expect(groupMoney(r.state)).toBe(1_500_00);
  });

  it("offers only the answers to an event you can pay, but always one", () => {
    const price = (c: { effects: (typeof EVENTS)[number]["effects"] }) => -(c.effects ?? []).reduce((a, e) => a + (e.type === "cash" ? Math.min(0, e.dollars) : 0), 0);
    const s = group(50_00, 0), def = EVENTS.find((e) => e.choices && Math.max(...e.choices.map(price)) > 500 && Math.min(...e.choices.map(price)) < 100)!, costs = def.choices!.map(price), cheap = costs.indexOf(Math.min(...costs)), dear = costs.indexOf(Math.max(...costs));
    expect(costs[dear]).toBeGreaterThan(costs[cheap]!);
    s.pendingEvents = [{ id: "e", defId: def.id, week: 0, title: "T", text: "", city: "lisbon", choices: def.choices!.map((c) => ({ label: c.label, detail: "" })), defaultChoice: dear }];
    const open = openChoices(s, s.pendingEvents[0]!);
    expect([open[cheap], open[dear]]).toEqual([true, false]);
    expect(applyInstant(s, [{ type: "resolveEvent", eventId: "e", choice: dear }]).state.pendingEvents).toHaveLength(1);
    expect(applyInstant(s, [{ type: "resolveEvent", eventId: "e", choice: cheap }]).state.pendingEvents).toHaveLength(0);
    add(main(s), 90_000_00);
    expect(openChoices(s, s.pendingEvents[0]!).every(Boolean)).toBe(true);
  });

  it("starting a company costs nothing: what you need must be there, and it stays on the balance", () => {
    const s = group(0, 0), shop = { status: "open", ownerId: s.mainCompanyId, staff: [], history: [], city: "lisbon" };
    delete s.dining; delete s.entities.dining;
    s.shops = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`x${i}`, { ...shop, id: `x${i}` }])) as never;
    main(s).ledger.fixed_assets += 5_000_000_00; main(s).ledger.equity_capital -= 5_000_000_00;
    add(main(s), START_NEED.dining - 1);
    const d: Decision = { type: "foundDining", name: "T Dining" };
    const no = applyInstant(s, [d]);
    expect(no.warnings[0]).toMatch(/You need|You have only/);
    expect(no.state.dining).toBeUndefined();
    add(main(s), 1);
    const r = buy(s, d);
    expect(r.state.dining).toBeTruthy();
    expect(groupMoney(r.state)).toBe(START_NEED.dining);
    expect(diningValue(r.state)).toBe(0);
  });

  it("moving profit between your own companies is not income, so it is not taxed again", () => {
    const s = group(0, 0), d = s.entities.dining!;
    post(d, [["cash", 9_000_000_00], ["retained_earnings", -9_000_000_00]]);
    expect(raiseCash(s, s.mainCompanyId, 8_000_000_00)).toBeNull();
    expect(main(s).ledger.cash).toBe(8_000_000_00);
    expect([main(s).quarterPnl.other_income ?? 0, main(s).ledger.other_income]).toEqual([0, 0]);
    expect(balanced(s)).toBe(true);
  });

  it("the CFO pays the credit line back from the whole balance, and leaves weeks of costs of every company", () => {
    let s = group(0, 5_000_000_00);
    s.executives.cfo = { name: "C", role: "cfo", skill: 1, salaryWeek: 1_000_00, hiredWeek: 0, bio: "" } as never;
    main(s).creditLine = { limit: 9_000_000_00, drawn: 9_000_000_00, annualRate: 0.08 } as NonNullable<Entity["creditLine"]>;
    s = applyInstant(s, [{ type: "setExecPolicy", cfoRepay: true }]).state;
    runCfo(s, main(s), () => {});
    expect(main(s).creditLine!.drawn).toBeLessThan(9_000_000_00);
    expect(groupMoney(s)).toBeGreaterThanOrEqual(safeCash(s));
    expect(groupMoney(s)).toBeLessThan(safeCash(s) * 1.3);
  });

  it("your people leave much less on the balance when the group keeps money every week", () => {
    const s = group(100_000_00, 0); s.executives.cfo = { name: "C", role: "cfo", skill: 1, salaryWeek: 5_000_00, hiredWeek: 0, bio: "" } as never;
    const costs = groupWeeklyCosts(s), weeks = (e: Entity, ebitda: Cents, n = 8) => { e.credit!.weekly = Array.from({ length: n }, (_, week) => ({ week, ebitda }) as never); };
    expect(costs).toBeGreaterThan(0); expect(peopleLeave(s)).toBe(costs * 4); // nothing is known yet
    weeks(main(s), costs); weeks(s.entities.dining!, 0); expect(weeklySurplus(s)).toBe(costs - main(s).loans.reduce((a, l) => a + l.weeklyPayment, 0));
    expect(peopleLeave(s)).toBe(Math.round(costs / 2)); expect(mayManagersSpend(s, 100_000_00 - Math.round(costs / 2))).toBe(true);
    // Losing money: the full weeks of costs. Also when one company eats what the others earn.
    weeks(s.entities.dining!, -2 * costs); expect(peopleLeave(s)).toBe(costs * 4);
    weeks(s.entities.dining!, -2 * costs, 1); expect(peopleLeave(s)).toBe(costs * 4); // a young company counts from its first week
    weeks(s.entities.dining!, 0); weeks(main(s), costs, 7); expect(peopleLeave(s)).toBe(costs * 4);
  });

  it("your people look at the balance of the group, and leave weeks of costs on it", () => {
    const s = group(100_000_00, 0), keep = groupWeeklyCosts(s) * 4, d = s.entities.dining!;
    expect(mayManagersSpend(s, 100_000_00 - keep)).toBe(true);
    expect(mayManagersSpend(s, 100_000_01 - keep)).toBe(false);
    expect(managersPay(s, d, 20_000_00)).toBe(true);
    expect(d.ledger.cash).toBe(20_000_00);
    expect(groupMoney(s)).toBe(100_000_00);
  });

  it("pays the bills of a company that runs dry, so it does not go under", () => {
    const s = group(-3_000_00, 400_000_00), r = resolveWeek(s, []);
    expect(main(r.state).ledger.cash).toBeGreaterThanOrEqual(0);
    expect(main(r.state).weeksInsolvent).toBe(0);
    expect(balanced(r.state)).toBe(true);
  });
});
