import { describe, expect, it } from "vitest";
import { MONEY_WEEKS, SCHEMA_VERSION, applyInstant, groupMoney, migrateState, moneyNow, moneyRows, newGame, noteMoney, post, resolveWeek, type GameState, type MoneyWeek } from "../src";

const start = (dollars = 5_000_000): GameState => {
  const s = newGame({ seed: 7, startCity: "paris", playerName: "Kim", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);
  return s;
};
const total = (w: MoneyWeek) => moneyRows(w).reduce((a, r) => a + r.amount, 0);
const open = (s: GameState) => ({ type: "openShop" as const, listingId: s.listings[0]!.id, name: "One", fitout: { machine: 2 as const, decor: 1 as const, seats: 10, beanTier: "specialty" as const } });

describe("your money, week by week", () => {
  it("explains every change of the balance, to the cent, for this week and five back", () => {
    let s = start(), before = groupMoney(s);
    s = applyInstant(s, [open(s)]).state;
    for (let i = 0; i < 9; i++) {
      if (i === 4) s = applyInstant(s, [{ type: "takeLoan", amount: 10_000_000, years: 10 }]).state;
      s = resolveWeek(s, i === 6 ? [open(s)] : []).state;
      const w = s.money!.weeks.at(-1)!;
      expect(w.start).toBe(before);
      expect(w.end).toBe(groupMoney(s));
      expect(total(w)).toBe(w.end - w.start);
      before = w.end;
    }
    expect(s.money!.weeks.length).toBe(MONEY_WEEKS);
    expect(s.money!.weeks.map((w) => w.week)).toEqual([3, 4, 5, 6, 7, 8]);
    const loan = s.money!.weeks.find((w) => w.week === 4)!;
    expect(moneyRows(loan).find((r) => r.amount === 10_000_000)).toMatchObject({ you: true, text: expect.stringContaining("Bank loan") });
    // A café opened together with "next week" is something you did as well.
    expect(moneyRows(s.money!.weeks.find((w) => w.week === 6)!).some((r) => r.you && r.text.startsWith("Lease signed"))).toBe(true);
  });

  it("shows at once what you did since the last week, and nothing when you did nothing", () => {
    let s = resolveWeek(start(), []).state;
    expect(moneyNow(s)).toBeNull();
    const had = groupMoney(s);
    s = applyInstant(s, [open(s)]).state;
    const now = moneyNow(s)!;
    expect(now.end - now.start).toBe(groupMoney(s) - had);
    expect(total(now)).toBe(now.end - now.start);
    // Refused: nothing happened, so nothing is written down.
    const refused = applyInstant(s, [{ type: "takeLoan", amount: 9e15, years: 10 }]);
    expect(refused.warnings.length).toBe(1);
    expect(refused.state.money!.did).toEqual(s.money!.did);
  });

  it("a sum with a name stands on its own, the same name twice is one line, and the rest still adds up", () => {
    const s = resolveWeek(start(), []).state, w = structuredClone(s.money!.weeks.at(-1)!);
    noteMoney(s, "Dividends from your shares", 300_000_00); noteMoney(s, "Dividends from your shares", 200_000_00);
    expect(s.money!.came).toEqual([{ text: "Dividends from your shares", amount: 500_000_00 }]);
    w.came = s.money!.came; w.end += 500_000_00; w.flow = [...w.flow, { label: "Other", amount: 500_000_00 }];
    expect(moneyRows(w)[0]).toMatchObject({ text: "Dividends from your shares", amount: 500_000_00 });
    expect(total(w)).toBe(w.end - w.start);
    // A sale with its gain in the result does not count twice.
    const b = structuredClone(s.money!.weeks.at(-1)!);
    b.came = [{ text: "Rue Une is sold", amount: 900_000_00, gain: 100_000_00, line: "Buildings you build or buy" }];
    b.profit += 100_000_00; b.end += 900_000_00; b.flow = [...b.flow, { label: "Buildings you build or buy", amount: 800_000_00 }];
    expect(total(b)).toBe(b.end - b.start);
    expect(moneyRows(b).filter((r) => Math.abs(r.amount) >= 700_000_00).map((r) => r.text)).toEqual(["Rue Une is sold"]);
  });

  it("an older game gets its last weeks from what it still knows", () => {
    let s = start();
    for (let i = 0; i < 9; i++) s = resolveWeek(s, []).state;
    const old = structuredClone(s) as GameState & { schemaVersion: number }, week = s.week - 2;
    delete old.money;
    old.schemaVersion = 41;
    const p = old.stats!.find((x) => x.week === week)!;
    for (const x of old.stats!) if (x.week >= week) x.cash += 2_000_000_00;
    post(old.entities[old.mainCompanyId]!, [["cash", 2_000_000_00], ["equity_capital", -2_000_000_00]]);
    old.news.push({ week, text: "Drew $2,000,000 from the credit line.", tone: "neutral", scope: "company" });
    const up = migrateState(old), w = up.money!.weeks.find((x) => x.week === week)!;
    expect(up.schemaVersion).toBe(SCHEMA_VERSION);
    expect(up.money!.weeks.length).toBe(MONEY_WEEKS);
    expect(w.end).toBe(p.cash);
    expect(moneyRows(w)[0]).toMatchObject({ text: "Borrowed from the bank", amount: 2_000_000_00 });
    for (const x of up.money!.weeks) expect(total(x)).toBe(x.end - x.start);
    const next = resolveWeek(up, []).state.money!.weeks.at(-1)!;
    expect(next.start).toBe(up.money!.weeks.at(-1)!.end);
    expect(total(next)).toBe(next.end - next.start);
  });
});
