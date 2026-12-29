import { describe, expect, it } from "vitest";
import { ACCOUNTS, MEGA, applyInstant, inWork, launchRisk, megaBill, megaGuests, megaMoment, megaWorth, newGame, openParts, partPlan, partsLeft, planeStays, projectOf, railPairs, railWeek, resolveWeek, valuation, groupMoney, type Decision, type GameState } from "../src/index";
import { runMega } from "../src/mega";
import { post } from "../src/ledger";

const books = (s: GameState) => Object.values(s.entities).every((e) => Math.abs(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)) < 1);
const rich = (cash = 60e12) => { const s = newGame({ seed: 11, startCity: "lisbon", playerName: "Test", companyName: "Beans" }); post(s.entities[s.mainCompanyId]!, [["cash", cash], ["equity_capital", -cash]]); return s; };
const act = (s: GameState, ...ds: Decision[]) => { const r = applyInstant(s, ds); expect(r.warnings).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision) => applyInstant(s, [d]).warnings[0] ?? "";
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) { runMega(s, () => undefined); s.week++; } return s; };
/** Nothing comes up, and nobody finds a crack. */
const calm = (s: GameState) => { s.mega!.nextAsk = 1e9; for (const p of s.mega!.projects) for (const q of p.parts) q.bad = 0; return s; };

describe("megaprojects", () => {
  it("needs a very large company, and starts it by itself", () => {
    expect(no(newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "B" }), { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "solid" })).toMatch(/worth/);
    const s = act(rich(), { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "solid" });
    expect(s.mega!.projects).toHaveLength(1); expect(s.entities[s.mega!.companyId]!.sector).toBe("mega"); expect(books(s)).toBe(true);
    expect(no(s, { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "best" })).toMatch(/already/);
  });
  it("takes a tenth at once and the rest week by week, until it opens", () => {
    const s0 = rich(), s = calm(act(s0, { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "solid" })), plan = partPlan(s0, "rail", "paris-brussels", "solid");
    expect(groupMoney(s0) - groupMoney(s)).toBe(plan.start);
    expect(megaBill(s) / plan.perWeek).toBeCloseTo(1, 2);
    const v = valuation(s).equity; weeks(s, plan.weeks);
    const p = projectOf(s, "rail")!;
    expect(openParts(p)).toEqual(["paris-brussels"]); expect(p.parts[0]!.paid).toBe(plan.cost); expect(books(s)).toBe(true); expect(v).toBeGreaterThan(0);
    weeks(s, 40); expect(p.last!.profit * 52).toBeGreaterThan(p.paid * 0.06); expect(p.last!.profit * 52).toBeLessThan(p.paid * 0.2);
  });
  it("waits when there is no money, and never borrows", () => {
    const s = calm(act(rich(1.2e12), { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "solid" }));
    const co = s.entities[s.mainCompanyId]!, all = co.ledger.cash; post(co, [["cash", -all + 1_000_00], ["equity_capital", all - 1_000_00]]);
    weeks(s, 6);
    const q = inWork(projectOf(s, "rail"))[0]!; expect(q.done).toBe(0); expect(q.dry).toBe(6); expect(groupMoney(s)).toBeGreaterThan(-1e9); expect(books(s)).toBe(true);
  });
  it("keeps to the order of the work", () => {
    const s = act(rich(), { type: "buildPart", kind: "isle", part: "sand", builder: "best", city: "dubai", style: "beach" });
    expect(no(s, { type: "buildPart", kind: "isle", part: "shore", builder: "best" })).toMatch(/First comes/);
    expect(partsLeft(projectOf(s, "isle"), "isle").filter((x) => !x.wait)).toHaveLength(0);
    expect(no(rich(), { type: "buildPart", kind: "isle", part: "sand", builder: "best", city: "madrid", style: "beach" })).toMatch(/place/);
    expect(no(rich(), { type: "buildPart", kind: "isle", part: "sand", builder: "best", city: "dubai" })).toMatch(/for/);
  });
  it("a cheap builder is dearer in the end more often", () => {
    const over = (builder: "cheap" | "best") => { let x = 0; for (let i = 0; i < 12; i++) { const s = rich(); s.seed = i; x += act(s, { type: "buildPart", kind: "rail", part: "madrid-paris", builder }).mega!.projects[0]!.parts[0]!.bad; } return x / 12; };
    expect(over("cheap")).toBeGreaterThan(0.2); expect(over("best")).toBeLessThan(0.08);
  });
  it("a longer line brings more than its stretches", () => {
    const ids = MEGA.rail.parts.map((p) => p.id);
    expect(railWeek(ids)).toBeGreaterThan(ids.reduce((x, i) => x + railWeek([i]), 0) * 1.3); expect(railPairs(ids)).toHaveLength(10);
    const s = calm(act(rich(), { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "best" })); weeks(s, 30);
    expect(planeStays(s, "brussels", "paris")).toBeLessThan(1); expect(planeStays(s, "london", "paris")).toBe(1); expect(megaGuests(s, "paris")).toBeGreaterThan(1); expect(megaGuests(s, "madrid")).toBe(1);
  });
  it("houses on an island bring a part of the money back at once", () => {
    let s = calm(act(rich(), { type: "buildPart", kind: "isle", part: "sand", builder: "best", city: "lisbon", style: "homes" })); weeks(s, 24);
    s = calm(act(s, { type: "buildPart", kind: "isle", part: "shore", builder: "best" })); weeks(s, 18);
    s = calm(act(s, { type: "buildPart", kind: "isle", part: "east", builder: "best" })); const paid = projectOf(s, "isle")!.paid; weeks(s, 20);
    expect(projectOf(s, "isle")!.paid).toBeLessThan(paid + projectOf(s, "isle")!.parts[2]!.paid); expect(books(s)).toBe(true); expect(megaWorth(s, projectOf(s, "isle")!)).toBeGreaterThan(0);
  });
  it("a rocket flies when you press the button, and weather counts", () => {
    let s = calm(act(rich(), { type: "buildPart", kind: "space", part: "ground", builder: "best", city: "sydney" })); weeks(s, 20);
    for (const part of ["halls", "rocket"]) { s = calm(act(s, { type: "buildPart", kind: "space", part, builder: "best" })); weeks(s, 28); }
    let flights = 0, ok = 0;
    for (let i = 0; i < 160; i++) {
      const sp = projectOf(s, "space")!.space!, l = sp.launch;
      if (l && l.week <= s.week) {
        expect(launchRisk(s, sp, { ...l, sky: 2 })).toBeGreaterThan(launchRisk(s, sp, { ...l, sky: 0 }));
        const n = sp.n; s = act(s, { type: "launch", how: l.sky || l.light ? "check" : "go" }); const now = projectOf(s, "space")!.space!; if (now.n > n) { flights++; if (now.last!.ok) ok++; }
      }
      weeks(s, 1); expect(books(s)).toBe(true);
    }
    expect(flights).toBeGreaterThan(20); expect(ok / flights).toBeGreaterThan(0.75); expect(no(s, { type: "launch", how: "go" }) === "" || projectOf(s, "space")!.space!.launch === undefined || projectOf(s, "space")!.space!.launch!.week > s.week).toBe(true);
  });
  it("asks something now and then, every answer works, and somebody answers when you don't", () => {
    const s = act(rich(200e12), { type: "buildPart", kind: "rail", part: "madrid-paris", builder: "cheap" }, { type: "buildPart", kind: "isle", part: "sand", builder: "cheap", city: "osaka", style: "port" }, { type: "buildPart", kind: "space", part: "ground", builder: "cheap", city: "dubai" }), kinds = new Set<string>();
    let t = s;
    for (let i = 0; i < 150; i++) {
      for (const p of t.mega!.projects) for (const { def, wait } of partsLeft(p, p.kind)) if (!wait) t = act(t, { type: "buildPart", kind: p.kind, part: def.id, builder: "cheap" });
      const q = megaMoment(t);
      if (q && !kinds.has(t.mega!.ask!.kind)) { kinds.add(t.mega!.ask!.kind); for (let k = 0; k < q.options.length; k++) { const u = act(structuredClone(t), { type: "answerMega", pick: k }); expect(books(u)).toBe(true); expect(u.mega!.ask).toBeUndefined(); } if (i % 2) t = act(t, { type: "answerMega", pick: q.quiet }); }
      weeks(t, 1);
    }
    expect(kinds.size).toBeGreaterThan(7); expect(books(t)).toBe(true);
  });
  it("is sold for less than it cost while it is a building site", () => {
    const s = calm(act(rich(), { type: "buildPart", kind: "space", part: "ground", builder: "solid", city: "dubai" })); weeks(s, 5);
    const paid = projectOf(s, "space")!.paid, before = groupMoney(s), t = act(s, { type: "sellMega", kind: "space" });
    expect(groupMoney(t) - before).toBeLessThan(paid); expect(t.mega!.projects).toHaveLength(0); expect(books(t)).toBe(true);
  });
  it("lives through whole weeks of the game", () => {
    let s = act(rich(), { type: "buildPart", kind: "rail", part: "paris-brussels", builder: "solid" });
    for (let i = 0; i < 6; i++) { const r = resolveWeek(s, []); s = r.state; }
    expect(projectOf(s, "rail")!.parts[0]!.done).toBe(6); expect(books(s)).toBe(true);
  });
});
