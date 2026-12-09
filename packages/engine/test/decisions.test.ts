import { describe, expect, it } from "vitest";
import { Rng, applyInstant, openMeeting, packageOptions, post, resolveWeek, situationFit, type GameState, type Startup } from "../src";
import { play } from "./helpers";

const fund = (s: GameState, dollars: number) => post(s.entities.holding!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);
function withHub(): GameState {
  let s = structuredClone(play(6).state) as GameState;
  for (let i = 0; i < 3 && !Object.keys(s.startups).length; i++) s = resolveWeek(s, []).state;
  return s;
}
const firstOpen = (s: GameState) => Object.values(s.startups).find((x) => x.round)!;

describe("package sizes", () => {
  it("most rounds sell 5/10/15%; only very valuable companies sell 2.5/5%", () => {
    const s = withHub();
    const st = firstOpen(s);
    expect(packageOptions(st)).toEqual([0.05, 0.1, 0.15]);
    expect(packageOptions({ ...st, round: { ...st.round!, stage: 4, preMoney: 40_000_000_00 } } as Startup)).toEqual([0.025, 0.05]);
    expect(packageOptions({ ...st, round: { ...st.round!, stage: 4, preMoney: 12_000_000_00 } } as Startup)).toEqual([0.05, 0.1, 0.15]);
    fund(s, 5_000_000);
    expect(applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: 0.025 } }]).warnings[0]).toMatch(/Pick a/);
    expect(applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: 0.15 } }]).warnings).toEqual([]);
  });
});

describe("decisions depend on the moment", () => {
  it("saving fits a startup short of cash better than one with plenty", () => {
    const s = withHub();
    const st = firstOpen(s);
    const avg = (cash: number) => {
      st.cash = cash;
      let t = 0;
      for (let i = 0; i < 200; i++) t += situationFit(s, st.id, ["cash"], Rng.fromSeed(1, `t${i}`));
      return t / 200;
    };
    const tight = avg(st.burn * 5);
    const plenty = avg(st.burn * 200);
    expect(tight).toBeGreaterThan(plenty + 0.3);
  });

  it("a vote shows only the verdict; the effect and the story come in next week's paper", () => {
    let s = withHub();
    const st = firstOpen(s);
    fund(s, 5_000_000);
    s = applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: 0.15 } }]).state;
    const live = s.startups[st.id]!;
    live.board.meeting = null;
    openMeeting(s, live.board);
    const m = live.board.meeting!;
    expect(m.decisions.length).toBeGreaterThan(0);
    const r = applyInstant(s, [{ type: "boardVote", companyId: st.id, choices: m.decisions.map((d) => d.pick) }]);
    s = r.state;
    expect(s.boardResults.length).toBe(m.decisions.length);
    const o = s.boardResults[0]!;
    expect(o.company).toBe(live.name);
    expect(o.valueBefore).toBeGreaterThan(0);
    expect(["up", "flat", "down"]).toContain(o.direction);
    expect(o.valueAfter).toBe(o.valueBefore);
    expect(s.news.some((n) => n.story?.badge === "vote")).toBe(false);
    expect(s.boardPending?.length).toBe(m.decisions.length);
    const week = resolveWeek(s, []);
    expect(week.report.meetings?.length).toBe(m.decisions.length);
    expect(week.state.boardResults).toEqual([]);
    expect(week.report.news.some((n) => n.story?.badge === "vote")).toBe(false);
    const next = resolveWeek(week.state, []);
    expect(next.report.news.some((n) => n.story?.badge === "vote" && n.story.startupId === st.id)).toBe(true);
    expect(next.state.boardPending).toEqual([]);
  });
});
