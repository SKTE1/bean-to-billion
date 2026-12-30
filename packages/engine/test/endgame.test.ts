import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CROWN_ROUNDS, CROWN_WEEKS, Rng, addPlayed, applyInstant, canPlayOn, casesToAnswer, crownLeft, crownReady, crownRematch, crownStakes, crownStep, crownVoteNow, crownWaits, crownWeek, foeWorth, groupMoney, haltNow, inboxItems, knownNow, makeCase, netWorth,
  newGame, post, rankOn, resolveWeek, richList, rivals, smallJobs, smallLimits, smallNow, smallOpen, startPlayed, storeBosses, teamPrice, tooBig, trophies, voteChance, winVote, yourTeams,
  type Decision, type ExecRole, type Executive, type GameState, type ListedCo, type MyCase, type SceneKind,
} from "../src";
import { play } from "./helpers";

const books = (s: GameState) => Object.values(s.entities).every((e) => Math.abs(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)) < 1);
const act = (s: GameState, ...d: Decision[]) => { const r = applyInstant(s, d); expect(r.warnings).toEqual([]); return r.state; };
const no = (s: GameState, d: Decision) => { const r = applyInstant(s, [d]); expect(r.warnings).toHaveLength(1); return r.warnings[0]!; };
const chief = (role: ExecRole): Executive => ({ id: `x-${role}`, role, name: `Robin ${role}`, skill: 0.8, salaryWeek: 500_000, hiredWeek: -60, bio: "" });

/** A rich group with a supermarket chain and a lawyer. Nobody attacks, nobody calls. */
function rich(money = 2_000_000_000_000_00, seed = 11): GameState {
  let s = newGame({ seed, startCity: "madrid", playerName: "T", companyName: "Bean" }); post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  s = resolveWeek(s, []).state; s = act(s, { type: "foundStores", name: "Stores" }); s = act(s, { type: "buyChain", chainId: "madrid-food" }); s = act(s, { type: "hireStoreBoss", bossId: storeBosses(s)[0]!.id });
  s.executives.gc = chief("gc"); s = resolveWeek(s, []).state;
  s.moguls!.next = s.moguls!.arrive = 9999; s.parts = { ...s.parts, exchange: 0 } as never; delete s.partsNew; delete s.party; if (s.shows) { delete s.shows.open; s.shows.call = s.shows.last = 9999; }
  return s;
}
/** What each part sold: the last chapter picks its fronts by it. */
const sold = (s: GameState): GameState => { const parts = [["☕", 9e10], ["🏨", 3e11], ["🛍️", 8e11], ["🤖", 3e12], ["✈️", 7e11], ["🏭", 2e12]].map(([icon, revenue]) => ({ name: "x", icon: icon as string, revenue: revenue as number, netProfit: 0 })); for (const w of s.money!.weeks) w.parts = parts; return s; };
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) { s = resolveWeek(sold(s), []).state; delete s.party; delete s.partsNew; if (s.shows) delete s.shows.open; s.pendingEvents = []; } return sold(s); };

describe("small things", () => {
  const asked = (s: GameState, kind: SceneKind = "pay"): GameState => { s.storeGroup!.scene = { kind, chainId: "madrid-food", week: s.week, until: s.week + 3 }; return s; };

  it("is a choice only once there is something to choose", () => {
    const s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "Bean" });
    expect(smallOpen(s)).toBe(false); expect(no(s, { type: "setSmall", limit: 1_000_000 })).toBeTruthy(); expect(smallNow(s)).toEqual([]);
  });

  it("offers limits that grow with your wealth, and keeps the one you chose on the list", () => {
    const small = smallLimits(rich(900_000_000_00)), big = smallLimits(rich());
    expect(small).toHaveLength(4); expect(big).toHaveLength(4); expect(big[0]!).toBeGreaterThan(small[0]!); expect([...big].sort((a, b) => a - b)).toEqual(big);
    const s = act(rich(), { type: "setSmall", limit: 12_345_00 }); expect(smallLimits(s)).toContain(12_345_00); expect(smallLimits(s)).toHaveLength(4);
  });

  it("lets the lawyer answer small cases, and leaves dear and big ones to you", () => {
    let s = play(20).state; s.executives.gc = chief("gc"); post(s.entities[s.mainCompanyId]!, [["cash", 900_000_000_00], ["equity_capital", -900_000_000_00]]); s.legal = { counsel: "none", suits: [], nextId: 1, cases: [], lastCase: s.week };
    const sue = (id: string, more: Partial<MyCase>) => s.legal!.cases!.push({ ...makeCase(s, Rng.fromSeed(3, id), "bad_beans")!, id, title: `Case ${id}`, ...more });
    sue("small", { award: 40_000_00 }); sue("dear", { award: 40_000_000_000_00 }); sue("big", { award: 40_000_00, big: true } as never);
    s = act(s, { type: "setSmall", limit: 1_000_000_00 }); expect(s.small!.done.map((d) => d.title)).toEqual(["Case small"]); expect(s.small!.done[0]!.who).toBe("Robin gc");
    expect(casesToAnswer(s).map((x) => x.id)).toEqual(["dear", "big"]);
    // Without a lawyer nobody answers them.
    delete s.executives.gc; sue("late", { award: 40_000_00 }); expect(smallNow(s)).toEqual([]);
  });

  it("answers what is on the desk now, and what comes later, without you", () => {
    let s = asked(rich());
    const limit = 1_000_000_000_00, before = smallJobs(s, limit).filter((j) => j.id === "scene");
    expect(before).toHaveLength(1);
    s = act(s, { type: "setSmall", limit });
    expect(s.storeGroup!.scene).toBeUndefined(); expect(s.small!.done[0]).toMatchObject({ title: before[0]!.title, how: before[0]!.how }); expect(books(s)).toBe(true);
    const r = resolveWeek(asked(s), []); expect(r.report.small?.length).toBeGreaterThan(0); expect(inboxItems(r.state).some((i) => i.id.startsWith("scene:"))).toBe(false);
    expect(r.report.news.some((n) => n.text.includes(r.report.small![0]!.title))).toBe(false);
  });

  it("does nothing above the limit, and nothing at all when it is off", () => {
    const s = asked(rich(), "theft"); expect(smallNow(s)).toEqual([]); const all = smallJobs(s, 1e13).find((j) => j.id === "scene")!; expect(all.size).toBeGreaterThan(0);
    { const t = act(s, { type: "setSmall", limit: Math.max(1, Math.round(all.size / 2)) }); expect(t.storeGroup!.scene).toBeDefined(); }
    // Somebody who may leave you does not answer that.
    expect(smallJobs(asked(s, "headhunt"), 1e13).some((j) => j.id === "scene")).toBe(false);
  });

  it("does a plan of the growth officer only when you say so, and never founds a company", () => {
    const base = rich(), plan = { id: "p1", kind: "building", title: "A plan", city: "madrid", upfront: 1_000_00, estWeeklyProfit: 10_00, estPaybackWeeks: 100, confidence: "high", week: base.week } as never, found = { ...(plan as object), id: "p2", kind: "found", title: "A company" } as never;
    base.growthOfficer = { id: "g", name: "Robin Grow", skill: 0.8, salaryWeek: 1000_00, hiredWeek: 0 } as never; base.proposals = [plan, found]; base.small = { limit: 1e9, done: [] };
    expect(smallNow(base).filter((j) => j.plan)).toEqual([]);
    base.small.plans = true; expect(smallNow(base).filter((j) => j.plan).map((j) => j.id)).toEqual(["prop:p1"]);
  });
});

describe("playing on", () => {
  it("is there from a hundred billion on, and stays when the group gets poorer", () => {
    const s = rich(); expect(canPlayOn(s)).toBe(true); expect(canPlayOn(rich(50_000_000_000_00))).toBe(false);
    const poor = rich(50_000_000_000_00); poor.tips = { playon: 1 }; expect(canPlayOn(poor)).toBe(true);
    s.gameOver = true as never; expect(canPlayOn(s)).toBe(false);
  });
  it("goes on through quiet weeks, and stops for what is big", () => {
    const s = rich(); s.proposals = []; const known = knownNow(s);
    expect(haltNow(s, known, "big")).toBeNull();
    expect(haltNow({ ...s, party: { mark: 1, week: 1 } }, known, "big")?.self).toBe(true);
    const poor = structuredClone(s); for (const e of Object.values(poor.entities)) if (e.ledger.cash > 0) post(e, [["cash", -e.ledger.cash - 100_00], ["equity_capital", e.ledger.cash + 100_00]]);
    expect(groupMoney(poor)).toBeLessThan(0); expect(haltNow(poor, known, "big")?.title).toMatch(/short/); expect(haltNow(poor, knownNow(poor), "big")).toBeNull();
  });
  it("a phone call stops you only when you want to be asked everything", () => {
    const s = rich(); s.shows!.open = { week: s.week, kind: "call", call: { def: "x", title: "x" } } as never;
    expect(haltNow(s, knownNow(s), "big")).toBeNull(); expect(haltNow(s, knownNow(s), "asks")?.title).toMatch(/phone/);
    s.shows!.open = { week: s.week, kind: "final", f: {} } as never; expect(haltNow(s, knownNow(s), "big")?.title).toMatch(/final/);
  });
  it("counts what happened in those weeks", () => {
    let s = rich(); const p = startPlayed(s);
    for (let i = 0; i < 3; i++) { const r = resolveWeek(s, []); s = r.state; addPlayed(p, s, r.report.small); }
    expect(p.weeks).toBe(3); expect(p.week).toHaveLength(3); expect(p.profit).toBe(p.week.reduce((a, x) => a + x, 0)); expect(p.cash[1]).toBe(groupMoney(s)); expect(p.worth[1]).toBe(netWorth(s));
  });
});

describe("giants", () => {
  it("very large companies grow slower than they used to, small ones do not notice", () => {
    const s = rich(), co = Object.values(s.exchange!.companies)[0]!, at = (rev: number): ListedCo => ({ ...co, revenueQ: rev });
    expect(tooBig(s, at(10_000_000_000_00))).toBe(0); expect(tooBig(s, at(100_000_000_000_00))).toBe(0); expect(tooBig(s, at(600_000_000_000_00))).toBe(1); expect(tooBig(s, at(200_000_000_000_00))).toBeGreaterThan(0);
    const c = s.exchange!.companies[co.id]!; c.revenueQ = 1_000_000_000_000_00; c.growth = 0.2; delete (c as { story?: unknown }).story; const t = weeks(s, 26).exchange!.companies[co.id];
    if (t) expect(t.growth).toBeLessThan(0.15);
  });
  it("no rival who comes for you is richer than the richest person there is", () => {
    const s = rich(); s.moguls!.arrive = s.week; const t = weeks(s, 4), top = Math.max(netWorth(t), ...richList(t).filter((p) => !p.rival).map((p) => p.worth));
    expect(rivals(t).length).toBeGreaterThan(0); for (const m of rivals(t)) expect(m.worth).toBeLessThanOrEqual(top * 1.12);
    // One from an older game, who is far above that, comes down within half a year.
    for (const m of t.moguls!.list) { m.worth = top * 2; m.them = 3; } const u = weeks(t, 26), first = Math.max(netWorth(u), ...richList(u).filter((p) => !p.rival).map((p) => p.worth)); for (const m of rivals(u)) expect(m.worth).toBeLessThanOrEqual(first * 1.05);
  });
});

describe("number one", () => {
  const ask = (seed = 11) => { let s = sold(rich(undefined, seed)); expect(crownReady(s)).toBe(true); for (let i = 0; i < 9 && s.crown?.phase !== "asked"; i++) s = weeks(s, 1); expect(s.crown!.phase).toBe("asked"); return s; };
  const start = (seed = 11) => act(ask(seed), { type: "crownAnswer", yes: true });

  it("is not for beginners", () => {
    const s = sold(rich(900_000_000_00)); expect(crownReady(s)).toBe(false); expect(weeks(s, 2).crown).toBeUndefined();
  });
  it("comes a few weeks after you are near the top, and can wait", () => {
    const s = sold(rich()), at = s.week; let t = s; while (t.crown?.phase !== "asked") t = weeks(t, 1);
    expect(t.week - at).toBeGreaterThanOrEqual(5); expect(t.week - at).toBeLessThanOrEqual(9); expect(crownWaits(t)).toBe(true); expect(inboxItems(t).some((i) => i.id.startsWith("crown:"))).toBe(true); expect(richList(t).some((p) => p.name === t.crown!.foe!.name)).toBe(true);
    const later = act(t, { type: "crownAnswer", yes: false }); expect(later.crown!.phase).toBe("wait"); expect(later.crown!.from - later.week).toBeGreaterThan(20); expect(crownWaits(later)).toBe(false);
  });
  it("gives you an odd number of fronts, six teams, and never more than you may place", () => {
    const s = start(), C = s.crown!; expect(C.fronts.length % 2).toBe(1); expect(C.fronts.length).toBeGreaterThanOrEqual(3); expect(yourTeams(C)).toBe(6); expect(C.seen).toHaveLength(2); expect(crownLeft(s)).toBe(CROWN_WEEKS);
    const [a, b] = C.fronts.map((f) => f.id); expect(no(s, { type: "crownPlan", plan: { [a!]: 5 } })).toMatch(/At most/); expect(no(s, { type: "crownPlan", plan: { [a!]: 4, [b!]: 3 } })).toMatch(/6 teams/);
    const more = act(s, { type: "crownTeam" }); expect(groupMoney(s) - groupMoney(more)).toBe(teamPrice(C)); expect(yourTeams(more.crown!)).toBe(7); expect(act(more, { type: "crownPlan", plan: { [a!]: 4, [b!]: 3 } }).crown!.set).toBe(true); expect(books(more)).toBe(true);
  });
  it("moves a front to whoever sends more, and twice as far where it is hot", () => {
    expect(crownStep(2, 2, true)).toBe(0); expect(crownStep(2, 1, false)).toBe(1); expect(crownStep(0, 3, false)).toBe(-2); expect(crownStep(1, 3, true)).toBe(-2); expect(crownStep(4, 0, true)).toBe(4);
  });
  it("customers follow, and the books stay right", () => {
    let s = start(); const C = s.crown!, f = C.fronts.find((x) => C.seen.includes(x.id) && (C.theirs[x.id] ?? 0) < 4)!; s = act(s, { type: "crownPlan", plan: { [f.id]: 4, [C.fronts.find((x) => x !== f)!.id]: 2 } });
    s = weeks(s, CROWN_WEEKS); const now = s.crown!; expect(now.log).toHaveLength(1); expect(now.round).toBe(1); expect(now.fresh).toBe(true); expect(now.fronts.find((x) => x.id === f.id)!.at).toBeGreaterThan(f.at); expect(now.set).toBeUndefined(); expect(books(s)).toBe(true);
    expect(crownWeek(s)).toBe(crownWeek(sold(s)));
  });
  it("whoever looks at what they do, does much better than whoever lets it run", () => {
    const run = (seed: number, look: boolean) => { let s = start(seed); while (s.crown!.phase === "on") { const C = s.crown!; if (C.fresh) s = act(s, { type: "crownSeen" });
      if (look) { const plan: Record<string, number> = {}; let left = 6; for (const f of [...C.fronts].sort((a, b) => Number(b.id === C.hot) - Number(a.id === C.hot) || Number(C.seen.includes(b.id)) - Number(C.seen.includes(a.id)))) { const n = Math.min(4, left, C.seen.includes(f.id) ? (C.theirs[f.id] ?? 0) + 1 : 2); if (n > 0) plan[f.id] = n; left -= n; } s = act(s, { type: "crownPlan", plan }); }
      s = weeks(s, CROWN_WEEKS); } return winVote(s.crown!); };
    const seeds = [11, 12, 13], own = seeds.map((x) => run(x, true)).reduce((a, x) => a + x, 0) / 3, idle = seeds.map((x) => run(x, false)).reduce((a, x) => a + x, 0) / 3;
    expect(own).toBeGreaterThan(idle); expect(idle).toBeLessThan(0.6);
  }, 60_000);

  /** Right before the vote, with every front as far as it goes. */
  const evening = (at: number): GameState => { let s = start(); for (const m of rivals(s)) m.worth = netWorth(s) * 3; const C = s.crown!; C.round = CROWN_ROUNDS - 1; C.due = s.week; s = weeks(s, 1); s = act(s, { type: "crownSeen" }); expect(s.crown!.phase).toBe("vote"); s = weeks(s, 3); expect(crownVoteNow(s)).toBe(true); for (const f of s.crown!.fronts) f.at = at; return s; };
  let night: GameState | undefined;
  const evening0 = (i: number): GameState => { night ??= evening(0); const s = structuredClone(night); s.seed += i * 101; return s; };
  it("winning makes you number one, with a part of their company, and the game goes on", () => {
    const s = evening(3); for (const [at, alone, spoken] of [[1, 1, 1], [0, 0.5, 0.75], [-1, 0, 0.3], [-2, 0, 0]] as const) { expect(voteChance({ id: "name", at })).toBe(alone); expect(voteChance({ id: "name", at }, "name")).toBe(spoken); } const stakes = crownStakes(s); expect(stakes.worth).toBeGreaterThan(0);
    const t = act(s, { type: "crownVote", speech: s.crown!.fronts[0]!.id }); expect(t.crown!.phase).toBe("won"); expect(t.gameOver).toBeFalsy(); expect(foeWorth(t)).toBeLessThan(netWorth(t)); expect(trophies(t).some((x) => x.kind === "crown")).toBe(true); expect(books(t)).toBe(true);
    expect(rankOn(richList(t), netWorth(t))).toBe(1); const c = t.exchange!.companies[t.crown!.foe!.listedId ?? ""]; if (c) expect(Object.values(c.holders).reduce((a, n) => a + n, 0)).toBe(c.shares);
    const u = weeks(act(t, { type: "crownSeen" }), 3); expect(u.gameOver).toBeFalsy(); expect(u.crown!.phase).toBe("won"); expect(books(u)).toBe(true);
  });
  it("whoever leads in most places always wins, whatever the dice say", () => {
    for (let i = 0; i < 25; i++) { const s = evening0(i), n = Math.floor(s.crown!.fronts.length / 2) + 1; s.crown!.fronts.forEach((f, j) => { f.at = j < n ? 1 : -3; }); expect(winVote(s.crown!)).toBe(1); expect(act(s, { type: "crownVote", speech: s.crown!.fronts.at(-1)!.id }).crown!.phase).toBe("won"); }
  });
  it("counts the votes again for who led and lost under the old dice, and pays the costs back", () => {
    let s = act(evening(-3), { type: "crownVote", speech: "name" }), C = s.crown!; expect(C.phase).toBe("lost"); s = act(s, { type: "crownSeen" }); expect(resolveWeek(sold(s), []).state.crown!.phase).toBe("lost");
    C = s.crown!; const fee = C.prize!.fee!; C.log.at(-1)!.rows.forEach((r, i) => { r.to = i === 0 ? 0 : 1; }); const r = resolveWeek(sold(s), []).state;
    expect(r.crown!.phase).toBe("won"); expect(r.crown!.recount).toBe(fee); expect(r.crown!.fresh).toBe(true); expect(rankOn(richList(r), netWorth(r))).toBe(1); expect(books(r)).toBe(true); expect(resolveWeek(sold(act(r, { type: "crownSeen" })), []).state.crown!.phase).toBe("won");
  });
  it("losing costs money, never the game, and you can try again after a year", () => {
    const s = evening(-3), before = groupMoney(s), t = act(s, { type: "crownVote", speech: s.crown!.fronts[0]!.id }); expect(t.crown!.phase).toBe("lost"); expect(before - groupMoney(t)).toBe(t.crown!.prize!.fee); expect(groupMoney(t)).toBeGreaterThan(before / 2); expect(t.gameOver).toBeFalsy(); expect(books(t)).toBe(true);
    expect(no(t, { type: "crownAgain" })).toBe("Not yet."); expect(crownRematch(t)).toBe(false); const rematch = (x: GameState) => inboxItems(x).some((i) => i.id.startsWith("crown:again:")); expect(rematch(t)).toBe(false);
    // After the year it comes on the desk, stops "play on" once, and does not stay there for ever.
    const known = knownNow(act(t, { type: "crownSeen" })); t.week = t.crown!.from; const u = act(sold(t), { type: "crownSeen" }); u.shows = undefined as never; delete u.party; expect(crownRematch(u)).toBe(true); expect(rematch(u)).toBe(true); expect(haltNow(u, known, "big")?.link).toEqual({ kind: "crown" }); expect(haltNow(u, knownNow(u), "big")).toBeNull();
    expect(rematch({ ...u, week: u.week + 30 })).toBe(false); expect(crownRematch({ ...u, week: u.week + 30 })).toBe(true); expect(act(u, { type: "crownAgain" }).crown!.phase).toBe("asked");
  });
  it("counts the votes without you when you stay away, and stops when you have had enough", () => {
    const s = weeks(evening(0), 6); expect(["won", "lost"]).toContain(s.crown!.phase); expect(s.crown!.votes).toHaveLength(s.crown!.fronts.length);
    const t = act(start(), { type: "crownStop" }); expect(t.crown!.phase).toBe("wait"); expect(crownWeek(t)).toBe(0); expect(weeks(t, 2).crown!.phase).toBe("wait");
  });
  it("survives being saved and loaded in every phase", () => {
    for (const s of [ask(), start(), evening(1)]) { const t = JSON.parse(JSON.stringify(s)) as GameState; expect(resolveWeek(t, []).state.crown).toEqual(resolveWeek(structuredClone(s), []).state.crown); }
  });
});
