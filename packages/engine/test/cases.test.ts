import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CASES, Rng, adviseCase, answerCase, applyInstant, casesToAnswer, inboxItems, legal, letterPays, lossCost, makeCase, migrateState, resolveWeek, turnText, turnValue, winChance, type GameState, type MyCase,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const base = play(20).state;
const fresh = () => { const s = structuredClone(base) as GameState; s.legal = { counsel: "none", suits: [], nextId: 1, cases: [], lastCase: s.week }; return s; };
/** A case of this scenario, waiting for an answer. */
function wronged(s: GameState, def: string, over: Partial<MyCase> = {}): MyCase {
  const x = { ...makeCase(s, Rng.fromSeed(3, def), def)!, ...over };
  legal(s).cases!.push(x);
  return x;
}
const answer = (s: GameState, x: MyCase, how: Parameters<typeof answerCase>[2]) => applyInstant(s, [{ type: "answerCase", caseId: x.id, how }]);
const the = (s: GameState, x: MyCase) => s.legal!.cases!.find((y) => y.id === x.id)!;
const run = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };

describe("suing someone", () => {
  it("has many scenarios, each with its own upside and price", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(CASES.map((d) => d.id)).size).toBe(CASES.length);
    const s = fresh();
    for (const d of CASES) {
      expect(d.texts.length).toBeGreaterThan(1);
      if (!d.names.length) expect(d.when, d.id).toBeTruthy();
      const x: MyCase = { ...makeCase(s, Rng.fromSeed(1, "x"), "bad_beans")!, def: d.id };
      for (const e of [...d.start, ...d.win, ...d.lose, ...(d.drop ?? [])]) expect(turnText(s, x, e).text).not.toMatch(/undefined|NaN/);
    }
    // Suing a guest or someone of your staff always costs goodwill, also when you are right.
    for (const d of CASES.filter((y) => y.who === "staff")) expect(d.start.some((e) => e.t === "mood" && e.delta < 0), d.id).toBe(true);
  });

  it("does not repeat a scenario while others still wait their turn", () => {
    let s = structuredClone(base) as GameState;
    const seen: string[] = [];
    for (let i = 0; i < 260; i++) {
      s = resolveWeek(s, []).state;
      for (const x of casesToAnswer(s)) if (x.filed === s.week - 1) seen.push(x.def);
      if (s.gameOver) break;
    }
    expect(seen.length).toBeGreaterThan(6);
    for (let i = 1; i < seen.length; i++) expect(seen.slice(Math.max(0, i - 6), i)).not.toContain(seen[i]);
  });

  it("going to court costs lawyers every week and ends in a verdict", () => {
    for (const [strength, status] of [[2, "won"], [-2, "lost"]] as const) {
      let ends = 0;
      for (let k = 0; k < 6; k++) {
        const s = fresh(), x = wronged(s, "unpaid_party", { id: `t${status}${k}`, strength, courtWeeks: 6 });
        const r = answer(s, x, "sue");
        expect(r.warnings).toEqual([]);
        expect(the(r.state, x).status).toBe("court");
        const y = the(run(r.state, 12), x);
        expect(["won", "lost"]).toContain(y.status);
        if (y.status === status) ends++;
        expect(y.paid).toBeGreaterThan(status === "lost" && y.status === "lost" ? lossCost(x) : 0);
        expect(y.got > 0).toBe(y.status === "won");
      }
      expect(ends).toBeGreaterThanOrEqual(5);
    }
  });

  it("suing a guest keeps some guests away from the first day", () => {
    const s = fresh(), x = wronged(s, "fake_story");
    const r = answer(s, x, "sue").state;
    expect(r.modifiers.find((m) => m.kind === "demand" && m.city === x.city && m.label === x.title)!.value).toBeCloseTo(0.96);
    const brand = s.brand[x.city]!;
    expect(answer(s, x, "drop").state.brand[x.city]!).toBeCloseTo(brand + 0.01, 3);
  });

  it("a letter is answered the same week, and can only be sent once", () => {
    let paid = 0, laughed = 0;
    for (let k = 0; k < 24; k++) {
      const s = fresh(), x = wronged(s, "bad_beans", { id: `letter${k}` });
      const r = run(answer(s, x, "letter").state, 1), y = the(r, x);
      if (y.status === "settled") { paid++; expect(y.got).toBe(letterPays(x)); }
      else { laughed++; expect(y.status).toBe("new"); expect(answer(r, y, "letter").warnings.length).toBe(1); }
      expect(sum(r)).toBe(0);
    }
    expect(paid).toBeGreaterThan(3);
    expect(laughed).toBeGreaterThan(3);
  });

  it("proof takes two weeks and lifts your chance, once", () => {
    const s = fresh(), x = wronged(s, "bad_floor", { strength: 0.5 }), before = winChance(s, x);
    const one = run(answer(s, x, "proof").state, 1);
    expect(the(one, x).status).toBe("proof");
    const two = run(one, 1), y = the(two, x);
    expect(y.status).toBe("new");
    expect(winChance(two, y)).toBeGreaterThan(before + 0.04);
    expect(answer(two, y, "proof").warnings.length).toBe(1);
  });

  it("the lawyer does not advise to sue a guest when the lost sales cost more than you can win", () => {
    const s = fresh(), x = wronged(s, "fake_story", { strength: 1, award: 6_000_00 });
    expect(turnValue(s, x, { t: "guests", pct: -4, weeks: 6 })).toBeLessThan(0);
    expect(adviseCase(s, x)).toBe("sue");
    for (const c of Object.values(s.shops)) for (const h of c.history) h.revenueNet *= 20;
    expect(adviseCase(s, x)).toBe("letter");
  });

  it("better lawyers mean a better chance", () => {
    const s = fresh(), x = wronged(s, "copy_cafe", { strength: 0.4 }), none = winChance(s, x);
    s.legal!.counsel = "top";
    expect(winChance(s, x)).toBeCloseTo(none + 0.25);
  });

  it("an offer can be taken, and stopping has a price", () => {
    const s = fresh(), x = wronged(s, "till", { status: "court", dueWeek: s.week + 5, offer: 3_000_00 });
    expect(inboxItems(s).some((i) => i.id === `case:${x.id}`)).toBe(true);
    const cash = s.entities[s.mainCompanyId]!.ledger.cash;
    const a = answer(s, x, "accept").state;
    expect(a.entities[a.mainCompanyId]!.ledger.cash).toBe(cash + 3_000_00);
    expect(the(a, x).status).toBe("settled");
    const b = answer(s, x, "stop").state;
    expect(b.entities[b.mainCompanyId]!.ledger.cash).toBeLessThan(cash);
    expect(the(b, x).status).toBe("dropped");
    expect(sum(a) + sum(b)).toBe(0);
    // Saying no costs nothing: the offer is gone, the case goes on, and it no longer waits for you.
    const c = answer(s, x, "refuse").state;
    expect(the(c, x)).toMatchObject({ status: "court" });
    expect(the(c, x).offer).toBeUndefined();
    expect(c.entities[c.mainCompanyId]!.ledger.cash).toBe(cash);
    expect(inboxItems(c).some((i) => i.id === `case:${x.id}`)).toBe(false);
    expect(answer(c, x, "refuse").warnings[0]).toMatch(/no offer/);
  });

  it("forgotten without lawyers it is over; with a firm they write a letter first", () => {
    const s = fresh(), x = wronged(s, "bad_beans", { answerBy: s.week });
    expect(the(run(s, 1), x).status).toBe("dropped");
    const t = fresh();
    t.legal!.counsel = "firm";
    const y = wronged(t, "bad_beans", { answerBy: t.week });
    expect(the(run(t, 1), y).letterSent).toBe(true);
  });

  it("a win against a rival really hurts the rival", () => {
    const s = fresh(), x = wronged(s, "stolen_site", { id: "corner", strength: 2, courtWeeks: 2, status: "court", dueWeek: s.week, asked: s.week - 1 });
    const stores = (g: GameState) => g.rivalChains![x.rivalId!]!.stores.filter((st) => st.city === x.city).length;
    // The same week without the case, because the chain may open or close a café by itself.
    const without = structuredClone(s);
    without.legal!.cases = [];
    const after = run(s, 1);
    expect(the(after, x).status).toBe("won");
    expect(stores(after)).toBe(stores(run(without, 1)) - 1);
  });

  it("works in a game that was saved before this existed", () => {
    const old = structuredClone(base) as GameState;
    delete old.legal;
    expect(() => run(migrateState(old), 20)).not.toThrow();
  });
});
