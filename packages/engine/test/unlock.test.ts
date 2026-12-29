import { describe, expect, it } from "vitest";
import { PART_IDS, applyInstant, groupMoney, migrateState, newGame, partOpen, partsAhead, post, resolveWeek, tickParts, valuation, type GameState } from "../src";
import { play } from "./helpers";

const fresh = () => newGame({ seed: 5, startCity: "lisbon", playerName: "Jan", companyName: "Bean" });
const rich = (s: GameState, dollars: number) => { const co = s.entities[s.mainCompanyId]!; post(co, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]); return s; };

describe("parts of the game that appear step by step", () => {
  it("a new game starts with cafés only, a game from before shows everything", () => {
    const s = fresh();
    expect(PART_IDS.filter((id) => partOpen(s, id))).toEqual([]);
    const old = structuredClone(s); delete old.parts;
    const back = migrateState(old);
    expect(PART_IDS.every((id) => partOpen(back, id))).toBe(true);
    expect(partsAhead(back)).toEqual([]);
    tickParts(back);
    expect(back.parts).toBeUndefined(); expect(back.partsNew).toBeUndefined();
  });

  it("one new part a week, the nearest first", () => {
    const s = rich(fresh(), 30_000_000);
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) { tickParts(s); s.week++; seen.push(...(s.partsNew ?? [])); expect(s.partsNew?.length ?? 0).toBeLessThanOrEqual(1); delete s.partsNew; }
    expect(seen).toEqual(["exchange", "dining", "hub", "property", "stores", "funds", "hotels"]);
    expect(partsAhead(s).map((p) => p.id)).toEqual(["roastery", "sports", "ai", "air", "energy", "industry", "mega"]);
  });

  it("stays when the company gets poorer again", () => {
    const s = rich(fresh(), 600_000);
    tickParts(s);
    expect(partOpen(s, "exchange")).toBe(true);
    rich(s, -590_000); tickParts(s);
    expect(valuation(s).equity).toBeLessThan(500_000_00);
    expect(partOpen(s, "exchange")).toBe(true);
  });

  it("what you own is there at once, whatever you are worth", () => {
    const s = fresh();
    s.fundHouse = {} as never; s.ai = {} as never;
    tickParts(s);
    expect(partOpen(s, "funds") && partOpen(s, "ai")).toBe(true);
    expect(partOpen(s, "hotels")).toBe(false);
  });

  it("what you start yourself is there in the same week, without a popup", () => {
    const s = rich(fresh(), 2_000_000); s.parts = { dining: 1 };
    s.storeGroup = {} as never;
    const next = applyInstant(s, [{ type: "partSeen" }]).state;
    expect(partOpen(next, "stores")).toBe(true); expect(next.partsNew).toBeUndefined();
  });

  it("two at once are shown one after the other", () => {
    const s = fresh(); s.parts = { law: 3, dining: 3 }; s.partsNew = ["law", "dining"];
    const one = applyInstant(s, [{ type: "partSeen" }]).state;
    expect(one.partsNew).toEqual(["dining"]);
    expect(applyInstant(one, [{ type: "partSeen" }]).state.partsNew).toBeUndefined();
  });

  it("changes nothing about the money", () => {
    const run = (parts: boolean) => { let s = play(6, "lisbon", 11).state; if (!parts) delete s.parts; else s.parts ??= {}; for (let i = 0; i < 25; i++) s = resolveWeek(s, []).state; return [groupMoney(s), valuation(s).equity]; };
    expect(run(true)).toEqual(run(false));
  });
});
