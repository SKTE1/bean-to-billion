import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CALLS, CALL_WEEKS, COUNSEL, answerCase, answerSuit, applyInstant, bellChoices, bigCase, bigSuit, callAnswers, coverHeads, firmsPaid, groupMoney, groupWeek, legal, migrateState, post, resolveWeek, retainer, ringBell, shows, stageShows, stakeIn, winChance, yoursOf,
  type Call, type GameState, type Show,
} from "../src";
import { noRivals, play } from "./helpers";

const quiet = () => undefined;
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const cash = (s: GameState) => s.entities[s.mainCompanyId]!.ledger.cash;
const base = noRivals(play(30).state);
/** A café company with money, and nothing on the stage. */
function fresh(money = 50_000_000_00): GameState {
  const s = structuredClone(base) as GameState;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  s.shows = { last: s.week - 30, seen: {}, call: s.week + 999, calls: [], covers: [] };
  s.legal = { counsel: "none", suits: [], nextId: 1, cases: [], lastCase: s.week };
  return s;
}
const ringing = (s: GameState, def: string): Call => { const d = CALLS[def]!; return { def, of: d.of, companyId: s.mainCompanyId, who: d.who, role: d.role, job: d.job, title: d.title, text: d.texts[0]!, city: "lisbon", week: 100_000_00 }; };
const pick = (s: GameState, n: number) => applyInstant(s, [{ type: "answerShow", pick: n }]);
const opened = (s: GameState) => s.shows!.open as Show & { done: NonNullable<Show["done"]> };

describe("the phone rings", () => {
  it("has many calls, and every answer does what it says without breaking the books", () => {
    expect(Object.keys(CALLS).length).toBeGreaterThanOrEqual(20);
    for (const def of Object.keys(CALLS)) for (let i = 0; i < 3; i++) for (let seed = 1; seed <= 6; seed++) {
      const s = fresh(); s.seed = seed; s.shows!.open = { kind: "call", week: s.week, call: ringing(s, def) };
      const list = callAnswers(s, ringing(s, def)); expect(list.length, def).toBe(3); expect(CALLS[def]!.quiet).toBeLessThan(3);
      // The one that counts when nobody picks up never has to be paid up front.
      expect(list[CALLS[def]!.quiet]!.cost, def).toBeUndefined();
      const r = pick(s, i), done = opened(r.state).done;
      expect(r.warnings, def).toEqual([]); expect(sum(r.state)).toBe(sum(s));
      expect(`${list[i]!.label}${list[i]!.sub}${done.head}${done.text}`, def).not.toMatch(/undefined|NaN|\{/);
      // Nothing that happens on the phone is bigger than one and a half week of that company.
      expect(Math.abs(cash(r.state) - cash(s)), def).toBeLessThanOrEqual(150_000_00);
      expect(pick(r.state, i).warnings.length).toBe(1);
    }
  });

  it("does not take what you cannot pay", () => {
    const s = fresh(0); s.shows!.open = { kind: "call", week: s.week, call: { ...ringing(s, "sawdust"), week: groupMoney(s) * 50 } };
    const r = pick(s, 0); expect(r.warnings.length).toBe(1); expect(cash(r.state)).toBe(cash(s)); expect(opened(r.state).done).toBeUndefined();
  });

  it("goes on without you when you don't pick up", () => {
    const s = fresh(); s.shows!.open = { kind: "call", week: s.week - 1, call: ringing(s, "sawdust") };
    const later = applyInstant(s, [{ type: "closeShow" }]).state; expect(later.shows!.open).toBeTruthy();
    const r = resolveWeek(later, []); expect(r.state.shows!.open).toBeUndefined(); expect(JSON.stringify(r.report)).toContain("nobody picked up");
    expect(r.state.modifiers.some((m) => m.label === CALLS.sawdust!.title)).toBe(true);
  });

  it("comes about once in two months, never as early as the first half year, and not the same one twice in a row", () => {
    const weeks: number[] = [], who: string[] = []; let s = noRivals(play(1).state);
    for (let i = 0; i < 170 && !s.gameOver; i++) {
      const e = s.entities[s.mainCompanyId]!; if (e.ledger.cash < 5_000_000_00) post(e, [["cash", 5_000_000_00], ["equity_capital", -5_000_000_00]]);
      // The party for a milestone is over as soon as you have seen it.
      delete s.party; s = resolveWeek(s, []).state; const x = s.shows?.open; if (x?.kind === "call" && x.week >= s.week - 1) { weeks.push(x.week); who.push(x.call.def); }
    }
    expect(weeks.length).toBeGreaterThan(6); expect(weeks.length).toBeLessThan(20); expect(weeks[0]).toBeGreaterThanOrEqual(26);
    for (let i = 1; i < weeks.length; i++) { expect(weeks[i]! - weeks[i - 1]!).toBeGreaterThanOrEqual(CALL_WEEKS[0]); expect(who[i]).not.toBe(who[i - 1]); }
  });
});

describe("the verdict", () => {
  const inCourt = () => { const s = fresh(), x = bigCase(s, quiet)!; answerCase(s, x.id, "sue", quiet); x.asked = x.dueWeek = s.week; stageShows(s, quiet); return { s, x }; };
  it("asks you once more: a sum for sure, or the judge", () => {
    const { s, x } = inCourt(), v = s.shows!.open!; if (v.kind !== "verdict") throw new Error(v.kind);
    expect(v.v).toMatchObject({ side: "you", id: x.id, sum: x.award }); expect(v.v.odds).toBeCloseTo(winChance(s, x)); expect(v.v.deal).toBeGreaterThan(0); expect(v.v.deal).toBeLessThan(x.award * 1.1);
    const deal = pick(s, 0); expect(deal.warnings).toEqual([]); expect(cash(deal.state) - cash(s)).toBe(v.v.deal); expect(sum(deal.state)).toBe(sum(s)); expect(deal.state.legal!.cases!.find((y) => y.id === x.id)!.status).toBe("settled");
    const court = pick(s, 1).state, y = court.legal!.cases!.find((z) => z.id === x.id)!; expect(["won", "lost"]).toContain(y.status); // The judge decides how much: about what it was for.
    if (y.status === "won") { expect(y.got).toBeGreaterThan(x.award * 0.84); expect(y.got).toBeLessThan(x.award * 1.21); } expect(cash(court) - cash(s)).toBe(y.status === "won" ? y.got : -Math.round(x.award * 0.2)); expect(sum(court)).toBe(sum(s));
  });
  it("is fair both ways: over many cases neither choice is always better", () => {
    let deals = 0, judge = 0, wins = 0; const n = 60;
    for (let k = 0; k < n; k++) { const s = fresh(); s.seed = 100 + k; const x = bigCase(s, quiet)!; answerCase(s, x.id, "sue", quiet); x.asked = s.week; stageShows(s, quiet); deals += (cash(pick(s, 0).state) - cash(s)) / x.award; const r = (cash(pick(s, 1).state) - cash(s)) / x.award; judge += r; if (r > 0) wins++; }
    expect(wins).toBeGreaterThan(n * 0.2); expect(wins).toBeLessThan(n * 0.95); expect(Math.abs(deals - judge) / n).toBeLessThan(0.25);
  });
  it("falls by itself when you leave it open, and also works when somebody sues you", () => {
    const { s, x } = inCourt(), r = resolveWeek(applyInstant(s, [{ type: "closeShow" }]).state, []).state; expect(["won", "lost"]).toContain(r.legal!.cases!.find((y) => y.id === x.id)!.status);
    const t = fresh(), z = bigSuit(t, quiet)!; answerSuit(t, z.id, "fight", quiet); z.asked = t.week; stageShows(t, quiet); const v = t.shows!.open!; if (v.kind !== "verdict") throw new Error(v.kind);
    expect(v.v).toMatchObject({ side: "them", risk: z.claim }); const a = pick(t, 0).state; expect(cash(a) - cash(t)).toBe(-v.v.deal); const b = pick(t, 1).state; const won = b.legal!.suits.find((y) => y.id === z.id)!.status === "won", paid = cash(t) - cash(b); if (won) expect(paid).toBe(0); else { expect(paid).toBeGreaterThan(z.claim * 0.79); expect(paid).toBeLessThan(z.claim * 1.21); } expect(sum(b)).toBe(sum(t));
  });
});

describe("lawyers", () => {
  it("ask a fixed amount that grows with you, and a part of what they win", () => {
    const s = fresh(), small = retainer(s, "top"); expect(small).toBeGreaterThan(0); expect(retainer(s, "none")).toBe(0);
    const big = structuredClone(s); for (const e of Object.values(big.entities)) for (const w of e.credit?.weekly ?? []) w.revenue *= 50_000;
    expect(retainer(big, "top")).toBeGreaterThan(small * 5); expect(retainer(big, "firm")).toBeLessThan(retainer(big, "top"));
    s.legal!.counsel = "top"; const x = bigCase(s, quiet)!; answerCase(s, x.id, "sue", quiet); x.asked = s.week; stageShows(s, quiet); const v = s.shows!.open!; if (v.kind !== "verdict") throw new Error(v.kind);
    const r = pick(s, 0); expect(cash(r.state) - cash(s)).toBe(yoursOf(s, x, v.v.deal)); expect(yoursOf(s, x, 100_00)).toBe(100_00 - COUNSEL.top.part * 100_00); expect(opened(r.state).done.sum).toBe(yoursOf(s, x, v.v.deal));
  });
  it("cannot be sent away just before the money comes: the firm that began a case finishes it", () => {
    const s = fresh(); s.legal!.counsel = "top"; const x = bigCase(s, quiet)!; answerCase(s, x.id, "sue", quiet); const odds = winChance(s, x);
    const t = applyInstant(s, [{ type: "setCounsel", counsel: "none" }]).state, y = t.legal!.cases!.find((z) => z.id === x.id)!;
    expect(legal(t).counsel).toBe("none"); expect(yoursOf(t, y, 100_00)).toBe(70_00); expect(winChance(t, y)).toBeCloseTo(odds); expect(firmsPaid(t)).toContain("top");
  });
  it("big cases are about weeks of the whole group, and never more than you can stand", () => {
    for (let k = 0; k < 12; k++) { const s = fresh(); s.seed = k; const x = bigCase(s, quiet)!, y = bigSuit(s, quiet)!; expect(x.award).toBeGreaterThan(groupWeek(s) * 0.3); expect(x.award).toBeLessThan(groupWeek(s) * 2); expect(y.claim).toBeLessThanOrEqual(groupWeek(s) * 2); expect(x.letterSent).toBe(true); }
  });
});

describe("the bell", () => {
  const listing = () => {
    const s = fresh(); let t = s; while (!Object.values(t.startups).some((x) => x.status === "active")) t = resolveWeek(t, []).state;
    t = structuredClone(t); t.shows = { last: t.week - 30, seen: {}, call: t.week + 999, calls: [], covers: [] };
    const st = Object.values(t.startups).find((x) => x.status === "active")!, n = Math.round((st.sharesOutstanding * 0.4) / 0.6); st.shareholders[t.holdingId] = n; st.sharesOutstanding += n; st.yourCost = 1_000_000_00; st.round = null; st.board.meeting = null; st.listing = { week: t.week, value: 40_000_000_00 };
    post(t.entities[t.mainCompanyId]!, [["investments", 1_000_000_00], ["cash", -1_000_000_00]]);
    return { s: t, st };
  };
  it("opens on the day, with a price that moves and three choices", () => {
    const { s, st } = listing(); expect(ringBell(s, st)).toBe(true); const x = s.shows!.open!; if (x.kind !== "bell") throw new Error(x.kind);
    expect(x.b.path.length).toBe(24); expect(x.b.path[0]).toBe(1); expect(x.b.path.at(-1)! * x.b.from).toBeCloseTo(x.b.to, -4); expect(x.b.to / x.b.from).toBeGreaterThan(0.83); expect(x.b.to / x.b.from).toBeLessThan(1.23);
    const list = bellChoices(s, x.b); expect(list.map((c) => c.sell)).toEqual([1, 0.5, 0]);
    for (let i = 0; i < 3; i++) { const r = pick(s, i); expect(r.warnings).toEqual([]); expect(r.state.startups[st.id]!.status).toBe("listed"); expect(sum(r.state)).toBe(sum(s)); expect(opened(r.state).done.sum).toBe(list[i]!.cash); expect(r.state.startups[st.id]!.exit!.kept ?? 0).toBeCloseTo(stakeIn(st, s.holdingId) * (1 - list[i]!.sell), 4); }
  });
  it("goes on as planned next week when you let it be, and does not ring twice", () => {
    const { s, st } = listing(), a = resolveWeek(s, []).state; expect(a.shows!.open?.kind).toBe("bell"); expect(a.startups[st.id]!.status).toBe("active");
    const b = resolveWeek(applyInstant(a, [{ type: "closeShow" }]).state, []).state; expect(b.startups[st.id]!.status).toBe("listed"); expect(b.shows!.open?.kind).not.toBe("bell");
  });
});

describe("the others", () => {
  it("a cover fits how you play, and does not repeat itself", () => {
    const s = fresh(), all = coverHeads(s); expect(all.length).toBeGreaterThan(0); expect(all[0]!.fit).toBeGreaterThanOrEqual(all.at(-1)!.fit); for (const h of all) expect(h.head + h.sub).not.toMatch(/undefined|NaN/);
  });
  it("they keep their distance: one thing at a time", () => {
    const { s, st } = (() => { const s = fresh(); return { s, st: Object.values(s.startups)[0] }; })();
    shows(s).other = s.week - 3; if (st) { st.shareholders[s.holdingId] = st.sharesOutstanding; st.listing = { week: s.week, value: 90_000_000_00 }; expect(ringBell(s, st)).toBe(false); }
    s.shows!.open = { kind: "call", week: s.week, call: ringing(s, "sawdust") }; shows(s).other = s.week - 99; if (st) expect(ringBell(s, st)).toBe(false);
  });
  it("a game that was saved before this existed just goes on", () => { const old = structuredClone(base) as GameState; delete old.shows; let s = migrateState(old); expect(() => { for (let i = 0; i < 20; i++) s = resolveWeek(s, []).state; }).not.toThrow(); });
});
