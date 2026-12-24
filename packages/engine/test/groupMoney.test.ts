import { describe, expect, it } from "vitest";
import { ACCOUNTS, applyInstant, groupMoney, groupSpendable, newGame, openingCost, packageOptions, packagePrice, post, resolveWeek, type Cents, type Decision, type Entity, type GameState } from "../src";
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
    expect(groupSpendable(s, s.mainCompanyId)).toBe(109_000_00);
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

  it("pays the bills of a company that runs dry, so it does not go under", () => {
    const s = group(-3_000_00, 400_000_00), r = resolveWeek(s, []);
    expect(main(r.state).ledger.cash).toBeGreaterThanOrEqual(0);
    expect(main(r.state).weeksInsolvent).toBe(0);
    expect(balanced(r.state)).toBe(true);
  });
});
