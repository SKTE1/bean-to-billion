import { describe, expect, it } from "vitest";
import { ACCOUNTS, BLOC_IDS, LEAD, LOBBY, POLITICS_FROM, RULINGS, VOTES, applyInstant, favoursFor, fineFor, forecast, govMood, groupMoney, hearingNow, lead, lobbyCost, newGame, pieces, politicsBill, politicsWaits, probeMoment, resolveWeek, rulingFor, stateMoment, votesOf, type Decision, type GameState } from "../src/index";
import { tickPolitics } from "../src/politics";
import { post } from "../src/ledger";

const books = (s: GameState) => Object.values(s.entities).every((e) => Math.abs(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)) < 1);
const rich = (cash = 60e12, seed = 11) => { const s = newGame({ seed, startCity: "lisbon", playerName: "Test", companyName: "Beans" }); post(s.entities[s.mainCompanyId]!, [["cash", cash], ["equity_capital", -cash]]); return s; };
const act = (s: GameState, ...ds: Decision[]) => { const r = applyInstant(s, ds); expect(r.warnings).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision) => applyInstant(s, [d]).warnings[0] ?? "";
const says: string[] = [];
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) { tickPolitics(s, { pnlFor: () => ({}) as never, say: (t: string) => { says.push(t); } } as never); s.week++; } return s; };
/** A giant that three parliaments know, and nobody asks for a bridge. */
const known = (cash?: number, seed?: number) => { const s = rich(cash, seed); weeks(s, 1); s.politics!.nextAsk = 1e9; s.politics!.nextProbe = 1e9; return s; };
/** A giant with a lab that sells for a lot of money. */
const lab = (cash?: number, seed?: number) => {
  const s = act(known(cash, seed), { type: "foundAi", name: "Bean AI", capital: 300_000_000_00 } as Decision), a = s.ai!;
  a.models = [{ id: "m1", name: "Bean 1", score: 120, week: s.week, efficiency: 1, safety: 0 }] as never; a.datacenters = Array.from({ length: 4 }, (_, i) => ({ id: `h${i}`, city: "lisbon", gpus: 100_000, status: "online", cost: 4_000_000_000_00, depreciated: 0 })) as never;
  const e = Object.values(s.entities).find((x) => x.sector === "ai")! as unknown as { history: unknown; ledger: { cash: number } }; e.history = Array.from({ length: 13 }, (_, i) => ({ week: s.week - 13 + i, revenue: 800_000_000_00, netProfit: 400_000_000_00, cash: e.ledger.cash }));
  return s;
};
/** An investigation into the AI lab, with the letter on the table. */
const probed = (o: { forYou?: number; against?: number; mood?: number } = {}) => {
  const s = lab(), P = s.politics!, B = P.blocs.europe;
  B.forYou = o.forYou ?? 10; B.against = o.against ?? 34; B.warned = s.week - 20;
  P.probe = { id: "europe:1", bloc: "europe", sector: "ai", week: s.week, vote: s.week + 24, mood: o.mood ?? 0.5, heavy: 1, next: s.week, done: [], step: { kind: "letter", until: s.week + 4 } };
  return s;
};
const toHearing = (s: GameState) => { for (let i = 0; i < 30 && !hearingNow(s); i++) { if (probeMoment(s)) s = act(s, { type: "answerProbe", pick: probeMoment(s)!.kind === "letter" ? 0 : probeMoment(s)!.options.findIndex((x) => !x.cost) }); weeks(s, 1); } return s; };
/** On to the vote; with `seats`, nobody changes their mind before it. */
const toVote = (s: GameState, seats?: { forYou: number; against: number }) => { for (let i = 0; i < 40 && !s.politics!.verdict; i++) { if (seats) Object.assign(s.politics!.blocs.europe, seats); weeks(s, 1); } return s; };

describe("governments", () => {
  it("leave small companies alone", () => {
    const s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "B" });
    expect(weeks(s, 3).politics).toBeUndefined(); expect(no(s, { type: "setLobby", bloc: "europe", size: 1 })).toMatch(/knows your name/);
    expect(weeks(rich(POLITICS_FROM / 2), 1).politics).toBeUndefined(); expect(known().politics).toBeDefined();
  });
  it("have sixty seats, whatever happens", () => {
    const s = known(400e12);
    for (let i = 0; i < 80; i++) { weeks(s, 1); for (const b of BLOC_IDS) { const v = votesOf(s.politics!.blocs[b]); expect(v.forYou + v.against + v.open).toBe(VOTES); expect(v.open).toBeGreaterThanOrEqual(0); } }
    expect(books(s)).toBe(true);
  });
  it("listen to your own people there, who cost money every week", () => {
    const a = known(400e12), b = act(structuredClone(a), ...BLOC_IDS.map((bloc) => ({ type: "setLobby", bloc, size: 3 }) as Decision)), cost = 3 * lobbyCost(b, 3);
    expect(politicsBill(b)).toBe(cost); expect(lobbyCost(b, 1)).toBeLessThan(lobbyCost(b, 2)); const was = groupMoney(b);
    weeks(b, 1); expect(was - groupMoney(b)).toBe(cost);
    weeks(a, 80); weeks(b, 80);
    for (const x of BLOC_IDS) expect(lead(b.politics!.blocs[x])).toBeLessThan(lead(a.politics!.blocs[x]) - LOBBY[3].seats * 0.6);
  });
  it("go from a letter to a hearing to a vote", () => {
    let s = probed({ forYou: 20, against: 24 }); expect(govMood(s, "europe")).toBe("probe"); expect(politicsWaits(s)).toBe(1); expect(probeMoment(s)!.options).toHaveLength(3);
    s = toHearing(s); const h = hearingNow(s)!; expect(h.members).toHaveLength(3); expect(new Set(h.asks.map((q) => q.text)).size).toBe(3);
    const before = s.politics!.probe!.mood;
    for (const q of h.asks) { const m = h.members[q.by]!; expect(q.answers).toHaveLength(3); expect(q.answers.some((a) => a.kind === m.likes)).toBe(true); s = act(s, { type: "hearingSay", pick: q.answers.findIndex((a) => a.kind === m.likes) }); }
    expect(s.politics!.probe!.mood).toBeGreaterThan(before + 0.15); expect(no(s, { type: "hearingSay", pick: 0 })).toMatch(/Nobody asks/);
    s = toVote(s); const v = s.politics!.verdict!; expect(v.forYou + v.against + v.came + v.left).toBe(VOTES); expect(v.ruling).toBe(rulingFor(v.against + v.left)); expect(s.politics!.probe).toBeUndefined(); expect(s.politics!.past).toHaveLength(1); expect(books(s)).toBe(true);
  });
  it("mind an empty chair", () => {
    const s = toHearing(probed()), mood = s.politics!.probe!.mood; weeks(s, 6);
    expect(hearingNow(s)).toBeNull(); expect(s.politics!.probe!.mood).toBeLessThan(mood);
  });
  it("judge harder the more seats are against you", () => {
    expect(RULINGS.map((r) => rulingFor(r.from))).toEqual(["split", "tax", "fine", "free"]); expect(rulingFor(VOTES / 2)).toBe("free");
    const s = probed(), p = s.politics!.probe!; expect(fineFor(s, p, 44)).toBeGreaterThan(fineFor(s, p, 31)); p.mood = 0.9; const kind = forecast(s, p).against; p.mood = 0.1; expect(forecast(s, p).against).toBeGreaterThan(kind);
  });
  it("take a fine at once, week by week, or let a judge look at it", () => {
    const at = () => { const s = toVote(toHearing(probed({ mood: 0.95 })), { forYou: 8, against: 34 }); expect(s.politics!.verdict!.fine).toBeGreaterThan(0); delete s.politics!.order; s.politics!.rules = []; return s; }, a = at(), fine = a.politics!.verdict!.fine, was = groupMoney(a);
    const now = act(a, { type: "settleFine", how: "now" }); expect(was - groupMoney(now)).toBe(Math.round(fine * 0.9)); expect(now.politics!.verdict).toBeUndefined();
    const slow = act(at(), { type: "settleFine", how: "weeks" }), w = groupMoney(slow); weeks(slow, 52); expect(slow.politics!.fines).toHaveLength(0); expect(Math.abs(w - groupMoney(slow) - fine)).toBeLessThan(100);
    const judge = act(at(), { type: "settleFine", how: "appeal" }), j = groupMoney(judge); weeks(judge, 10); expect(groupMoney(judge)).toBe(j); weeks(judge, 14); expect(judge.politics!.fines[0]!.appeal).toBeUndefined();
    for (const s of [now, slow, judge]) expect(books(s)).toBe(true);
  });
  it("never let you owe more than you have", () => {
    const s = act(toVote(toHearing(probed({ mood: 0.95 })), { forYou: 8, against: 34 }), { type: "settleFine", how: "weeks" }), co = s.entities[s.mainCompanyId]!;
    for (const e of Object.values(s.entities)) if (e.kind === "company") { const c = e.ledger.cash; post(e, [["cash", -c], ["equity_capital", c]]); }
    const left = s.politics!.fines[0]!.left; weeks(s, 5); expect(co.ledger.cash).toBeGreaterThanOrEqual(0); expect(s.politics!.fines[0]!.left).toBeGreaterThan(left);
  });
  it("make you let go of a part, and choose themselves when you wait", () => {
    const s = probed(); delete s.politics!.probe; s.politics!.order = { bloc: "europe", sector: "ai", week: s.week, until: s.week + 26 };
    const list = pieces(s); expect(list.length).toBeGreaterThan(1); expect(list[0]!.price).toBeGreaterThan(0);
    const chosen = act(s, { type: "letGo", pick: 0 }); expect(chosen.politics!.order).toBeUndefined(); expect(chosen.politics!.lost).toBeGreaterThan(0); expect(books(chosen)).toBe(true); expect(no(chosen, { type: "letGo", pick: 0 })).toMatch(/Nobody asks/);
    says.length = 0; weeks(s, 28); expect(s.politics!.order).toBeUndefined(); expect(says.join(" ")).toMatch(/waited too long/); expect(books(s)).toBe(true);
  });
  it("do something back for a friend, and only for a friend", () => {
    const s = lab(400e12); expect(favoursFor(s, "europe").every((f) => f.off)).toBe(true); expect(no(s, { type: "askFavour", bloc: "europe", favour: "contract" })).not.toBe("");
    s.politics!.blocs.europe.good = 28; const f = favoursFor(s, "europe").find((x) => !x.off)!; expect(f).toBeDefined();
    const t = act(s, { type: "askFavour", bloc: "europe", favour: f.id }); expect(t.politics!.blocs.europe.good).toBeLessThan(28 - f.seats + 1); expect(books(t)).toBe(true);
  });
  it("ask you things, and remember who never answers", () => {
    const s = known(400e12); s.politics!.nextAsk = s.week; for (let i = 0; i < 10 && !stateMoment(s); i++) weeks(s, 1);
    const q = stateMoment(s)!; expect(q.options.length).toBeGreaterThan(1); expect(politicsWaits(s)).toBe(1);
    for (let i = 0; i < q.options.length; i++) { const t = applyInstant(s, [{ type: "answerState", pick: i }]); if (!t.warnings.length) { expect(t.state.politics!.ask).toBeUndefined(); expect(books(t.state)).toBe(true); } }
    const cross = s.politics!.blocs[q.bloc].cross; weeks(s, 6); expect(s.politics!.ask).toBeUndefined(); expect(s.politics!.blocs[q.bloc].cross).toBeGreaterThan(cross);
  });
  it("only look into you when many more seats are against you than for you", () => {
    const run = (against: number) => { let n = 0; for (let k = 0; k < 6; k++) { const s = lab(60e12, 20 + k); for (let i = 0; i < 60; i++) { s.politics!.nextProbe = 0; for (const b of BLOC_IDS) Object.assign(s.politics!.blocs[b], { forYou: 10, against, quiet: 0 }); weeks(s, 1); if (s.politics!.probe) { n++; break; } } } return n; };
    expect(run(10 + LEAD - 3)).toBe(0); expect(run(38)).toBeGreaterThan(2);
  });
  it("play along in a normal week of the game", () => { let s = known(); s.politics!.nextAsk = s.week; s = resolveWeek(s, []).state; expect(s.politics).toBeDefined(); expect(books(s)).toBe(true); });
});
