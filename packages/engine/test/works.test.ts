import { describe, expect, it } from "vitest";
import { ACCOUNTS, inboxItems, groupMoney, post, resolveWeek, type Building, type Cents, type Entity, type GameState, type Hotel, newGame } from "../src";

/** A coffee company with `home` in cash that owns a property and a hotel company with empty accounts; both are building. */
function sites(home: Cents): GameState {
  const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" }), main = s.entities[s.mainCompanyId]!;
  for (const [id, sector] of [["prop", "property"], ["hot", "hotels"]] as const) {
    const e = structuredClone(main);
    Object.assign(e, { id, name: id, sector, loans: [], creditLine: undefined, shareholders: { [s.mainCompanyId]: e.sharesOutstanding } });
    for (const k of ACCOUNTS) e.ledger[k] = 0;
    s.entities[id] = e as Entity;
  }
  post(main, [["cash", home - main.ledger.cash], ["equity_capital", main.ledger.cash - home]]);
  const d = Object.values(s.districts).find((x) => x.city === "lisbon")!;
  s.property = { companyId: "prop", founded: 0, listings: [] } as unknown as GameState["property"];
  s.hotelGroup = { companyId: "hot", founded: 0, gms: {}, gmsWeek: 0 } as unknown as GameState["hotelGroup"];
  const site = { city: "lisbon", districtId: d.id, lot: undefined, address: "1 Rua", landM2: 400, landCost: 0, status: "building", history: [], depreciated: 0, modules: [], facilities: [], staff: {} };
  s.buildings = { b1: { ...site, id: "b1", name: "Block", kind: "office", tier: 2, floors: 3, m2: 900, rentLevel: 1, occupancy: 0, completedWeek: null, buildCost: 700_000_00, works: { kind: "build", weeksLeft: 62, toPay: 620_000_00, perWeek: 10_000_00, what: "Offices" } } as unknown as Building };
  s.hotels = { h1: { ...site, id: "h1", name: "Inn", stars: 3, rooms: 40, floors: 3, openedWeek: null, buildCost: 700_000_00, works: { weeksLeft: 62, toPay: 620_000_00, perWeek: 10_000_00, what: "hotel" } } as unknown as Hotel };
  return s;
}
const run = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };
const stopped = (s: GameState) => inboxItems(s).filter((x) => x.id.startsWith("works:")).map((x) => x.id);

describe("building works are paid by the whole group", () => {
  it("goes on every week while another company has the money", () => {
    const s = run(sites(5_000_000_00), 3);
    expect(s.buildings!.b1!.works).toMatchObject({ weeksLeft: 59, toPay: 590_000_00 });
    expect(s.hotels!.h1!.works).toMatchObject({ weeksLeft: 59, toPay: 590_000_00 });
    expect(stopped(s)).toEqual([]);
    for (const e of Object.values(s.entities)) expect(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)).toBe(0);
  });

  it("stops and says so when nobody can pay, and goes on when there is money again", () => {
    let s = run(sites(1_000_00), 1);
    expect(groupMoney(s)).toBeLessThan(10_000_00);
    expect(s.buildings!.b1!.works!.weeksLeft).toBe(62);
    expect(stopped(s).sort()).toEqual(["works:b1", "works:h1"]);
    s = structuredClone(s);
    post(s.entities[s.mainCompanyId]!, [["cash", 5_000_000_00], ["equity_capital", -5_000_000_00]]);
    s = run(s, 1);
    expect(s.buildings!.b1!.works!.weeksLeft).toBe(61);
    expect(stopped(s)).toEqual([]);
  });
});

describe("the cash overview of the week", () => {
  it("calls the money for the builders what it is, and adds up for the whole group", () => {
    let s = sites(5_000_000_00);
    for (let i = 0; i < 6; i++) {
      const r = resolveWeek(s, []), g = r.report.group!, line = (x: string) => g.cashFlow!.find((l) => l.label === x)?.amount ?? 0;
      s = r.state;
      expect(line("Buildings you build or buy")).toBe(-20_000_00);
      expect(line("Shares and startups")).toBe(0);
      expect(g.cashFlow![0]!.amount).toBe(g.netProfit);
      expect(g.cashFlow!.reduce((a, l) => a + l.amount, 0)).toBe(g.cashEnd - g.cashStart);
    }
  });
});
