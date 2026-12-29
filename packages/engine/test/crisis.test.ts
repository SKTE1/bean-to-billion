import { describe, expect, it } from "vitest";
import { ACCOUNTS, CRISES, CRISES_FROM, CRISIS_KINDS, CRISIS_PLANS, PLAN_WEEKS, SPREAD_WEEKS, applyInstant, bankOpen, biteOf, borrowingCapacity, calm, cheap, cheapNow, creditLineMax, crisisMoment, crisisRows, depthAt, groupMoney, guessEnd, hard, ifItHits, newGame, resolveWeek, skyNow, stuckIn, trophies, unlock, valuation, type CrisisKind, type Decision, type GameState } from "../src/index";
import { tickCrises } from "../src/crisis";
import { post } from "../src/ledger";

const books = (s: GameState) => Object.values(s.entities).every((e) => Math.abs(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)) < 1);
const rich = (cash = 6e12, seed = 7) => { const s = newGame({ seed, startCity: "lisbon", playerName: "Test", companyName: "Beans" }); post(s.entities[s.mainCompanyId]!, [["cash", cash], ["equity_capital", -cash]]); return s; };
const act = (s: GameState, ...ds: Decision[]) => { const r = applyInstant(s, ds); expect(r.warnings).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision) => applyInstant(s, [d]).warnings[0] ?? "";
const says: string[] = [];
/** Weeks of the world only, with sales of `sold` for the first company. */
const weeks = (s: GameState, n: number, sold = 0) => { for (let i = 0; i < n; i++) { tickCrises(s, { pnlFor: () => ({ revenue: -sold }) as never, say: (t: string) => { says.push(t); } } as never); s.week++; } return s; };
const quiet = (cash?: number, seed?: number) => { const s = rich(cash, seed); weeks(s, 1); s.crises!.next = 1e9; return s; };
/** In the middle of bad times: the first week has passed. */
const hit = (kind: CrisisKind, s = quiet()) => { s.crises!.rumour = { kind, from: s.week, until: s.week, real: true }; weeks(s, 1); s.crises!.now!.nextAsk = 1e9; return s; };

describe("bad times", () => {
  it("leave small companies alone", () => {
    const s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "B" });
    expect(weeks(s, 5).crises).toBeUndefined(); expect(skyNow(s)).toBeNull(); expect(hard(s, "coffee")).toBe(1);
    expect(no(s, { type: "crisisPlan", plan: "save" })).toMatch(/quiet/);
    expect(biteOf(rich(CRISES_FROM))).toBeLessThan(0.55); expect(biteOf(rich(40e12))).toBe(1.25);
  });
  it("announce themselves, and sometimes blow over", () => {
    let real = 0, blown = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = weeks(rich(6e12, seed), 1); let had = false;
      for (let i = 0; i < 420; i++) { const r = s.crises!.rumour, was = !!s.crises!.now; weeks(s, 1); if (!was && s.crises!.now) { expect(r).toBeDefined(); real++; if (!had) expect(s.week).toBeLessThan(60); had = true; } else if (r && !s.crises!.rumour && !s.crises!.now) blown++; delete s.crises!.done; }
      expect(had).toBe(true);
    }
    expect(real).toBeGreaterThan(20); expect(real).toBeLessThan(60); expect(blown).toBeGreaterThan(3);
  });
  it("never come twice in a row in the same way", () => {
    const s = weeks(rich(6e12, 3), 1); for (let i = 0; i < 2500; i++) { weeks(s, 1); delete s.crises!.done; }
    const kinds = s.crises!.past.map((p) => p.kind); expect(kinds.length).toBeGreaterThan(6); for (let i = 1; i < kinds.length; i++) expect(kinds[i]).not.toBe(kinds[i - 1]);
    expect(kinds).not.toContain("ai"); // nobody without a lab feels a bubble
  });
  it("go down, stay there and come back", () => {
    const d = Array.from({ length: 40 }, (_, i) => depthAt(i, 40));
    expect(d[0]).toBeLessThan(0.3); expect(d[10]).toBe(1); expect(d[39]!).toBeLessThan(0.3); expect(Math.min(...d)).toBeGreaterThan(0);
    const s = hit("home"); weeks(s, 8); expect(hard(s, "hotels")).toBeLessThan(0.45); expect(hard(s, "food")).toBeGreaterThan(1.05); expect(hard(calm(s), "hotels")).toBe(1);
    while (s.crises!.now) weeks(s, 1);
    expect(hard(s, "hotels")).toBeCloseTo(1 + s.crises!.done!.after, 5); expect(trophies(s).some((t) => t.kind === "crisis")).toBe(true); expect(books(s)).toBe(true);
  });
  it("lock money away in a bank crash, and give it back", () => {
    const s = quiet(), had = groupMoney(s), worth = valuation(s).equity; hit("banks", s); const c = s.crises!.now!;
    expect(stuckIn(c)).toBeGreaterThan(had * 0.4); expect(groupMoney(s) + stuckIn(c)).toBeCloseTo(had, -2); expect(valuation(s).equity).toBeGreaterThan(worth * 0.9); expect(books(s)).toBe(true);
    weeks(s, 6); expect(bankOpen(s)).toBeLessThan(0.4); expect(creditLineMax(s)).toBeLessThan(creditLineMax(calm(s)) * 0.45); expect(borrowingCapacity(s)).toBeLessThan(borrowingCapacity(calm(s)) * 0.45);
    const half = unlock(s, c, 0.5); expect(half).toBeGreaterThan(0); while (s.crises!.now) weeks(s, 1);
    expect(groupMoney(s)).toBeCloseTo(had, -2); expect(books(s)).toBe(true);
  });
  it("lock away much less when your money lies in many banks", () => {
    const one = hit("banks"), s = act(quiet(), { type: "spreadCash", on: true }); weeks(s, SPREAD_WEEKS); hit("banks", s);
    expect(stuckIn(s.crises!.now!)).toBeLessThan(stuckIn(one.crises!.now!) * 0.3); expect(no(one, { type: "spreadCash", on: true })).toMatch(/too late/);
  });
  it("ask for a plan, and hold you to it for a while", () => {
    let s = hit("freeze"); weeks(s, 5, 1e9); const cash = groupMoney(s);
    weeks(s, 1, 1e9); expect(groupMoney(s)).toBe(cash);
    s = act(s, { type: "crisisPlan", plan: "save" }); expect(no(s, { type: "crisisPlan", plan: "push" })).toMatch(/Give it a chance/);
    weeks(s, 1, 1e9); expect(groupMoney(s)).toBe(cash + Math.round(1e9 * CRISIS_PLANS.save.money)); const low = hard(s, "coffee");
    s.week += PLAN_WEEKS; s = act(s, { type: "crisisPlan", plan: "push" }); expect(hard(s, "coffee")).toBeGreaterThan(low); weeks(s, 1, 1e9); expect(s.crises!.now!.spent).toBeGreaterThan(0); expect(books(s)).toBe(true);
  });
  it("make what is for sale cheaper, and take that back at the end", () => {
    const s: GameState = quiet(); s.brokers = { level: 0, hotels: [{ price: 1e10 }], packages: [{ kind: "hotels", price: 2e10, apart: 2.2e10 }], last: s.week } as unknown as GameState["brokers"];
    hit("home", s); weeks(s, 8); expect(s.brokers!.hotels[0]!.price / 1e10).toBeCloseTo(cheap(s, "hotels"), 2); expect(s.brokers!.packages[0]!.price).toBeLessThan(1.3e10); expect(cheapNow(s)[0]!.id).toBe("hotels"); expect(cheapNow(s)[0]!.off).toBeGreaterThan(0.35);
    while (s.crises!.now) weeks(s, 1); expect(s.brokers!.hotels[0]!.price / 1e10).toBeCloseTo(1, 2); expect(cheapNow(s)).toEqual([]);
  });
  it("say beforehand what they would do, about right", () => {
    const s = quiet(), e = s.entities[s.mainCompanyId]!; e.credit!.weekly = Array.from({ length: 12 }, () => ({ revenue: 5e9, ebitda: 2e9 })) as never;
    const x = ifItHits(s, "home"); expect(x.lost).toBeGreaterThan(1e9); expect(x.then).toBeLessThan(x.now); expect(x.weeks).toBeNull();
    e.credit!.weekly = Array.from({ length: 12 }, () => ({ revenue: 5e9, ebitda: 1e8 })) as never; expect(ifItHits(s, "home").weeks).toBeGreaterThan(0);
    hit("home", s); expect(crisisRows(s, s.crises!.now!)[0]!.worst).toBeLessThan(0.75); const [a, b] = guessEnd(s, s.crises!.now!); expect(a).toBeGreaterThan(s.week); expect(b).toBeGreaterThan(a);
  });
  it("bring questions, and every answer of every question works", () => {
    const met = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const s = hit(CRISIS_KINDS[seed % 5]!, quiet(6e12, seed)); s.crises!.now!.nextAsk = 0;
      while (s.crises!.now) {
        const q = crisisMoment(s), c = s.crises!.now;
        if (q) { met.add(c.ask!.id); expect(q.options.length).toBe(3); q.options.forEach((o, i) => { const t = act(s, { type: "answerCrisis", pick: i }); expect(t.crises!.now!.ask).toBeUndefined(); expect(books(t)).toBe(true); expect(o.sub).not.toMatch(/NaN|undefined/); }); if (seed % 2) Object.assign(s, act(s, { type: "answerCrisis", pick: seed % 3 })); }
        weeks(s, 1);
      }
      expect(books(s)).toBe(true);
    }
    expect(met.size).toBeGreaterThan(10);
  });
  it("run along in a real game, week after week", () => {
    let s = rich(6e12, 5);
    for (let i = 0; i < 3; i++) s = resolveWeek(s, []).state;
    s.crises!.rumour = { kind: "banks", from: s.week, until: s.week, real: true }; s = resolveWeek(s, []).state; expect(s.crises!.now).toBeDefined(); const stuck = stuckIn(s.crises!.now!); expect(stuck).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) { s = resolveWeek(s, []).state; expect(books(s)).toBe(true); }
    expect(s.crises!.past).toHaveLength(1); expect(s.crises!.done).toBeUndefined(); expect(Object.values(CRISES).every((d) => d.signs.length >= 3)).toBe(true);
  });
});
