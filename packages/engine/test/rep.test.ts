import { describe, expect, it } from "vitest";
import {
  applyInstant, boardOf, openMeeting, optionWorth, repChoice, repVotes, resolveWeek, startupSeats, waitsForYou, yourPart,
  type Executive, type GameState,
} from "../src";
import { play } from "./helpers";

const rep = (skill: number): Executive => ({ role: "rep", name: "Robin Vale", skill, salaryWeek: 500_000, hiredWeek: 1, bio: "" }) as Executive;

/** A game with seats at one startup and one listed company, and a representative. */
function seated(skill = 0.9) {
  let s = structuredClone(play(6).state) as GameState;
  for (let i = 0; i < 3 && !Object.keys(s.startups).length; i++) s = resolveWeek(s, []).state;
  const st = Object.values(s.startups).find((x) => x.status === "active")!, lc = Object.values(s.exchange!.companies)[0]!;
  const give = (h: Record<string, number>, part: number) => { const all = Object.values(h).reduce((a, b) => a + b, 0); for (const k of Object.keys(h)) h[k] = Math.round(h[k]! * (1 - part)); h[s.holdingId] = Math.round(all * part); };
  give(st.shareholders, 0.3); give(lc.holders, 0.2);
  s.executives.rep = rep(skill);
  return { s, st: st.id, lc: lc.id };
}

describe("board representative", () => {
  it("votes at startups and listed companies in the week the meeting opens, and you are not called", () => {
    const { s, st, lc } = seated();
    expect(startupSeats(s, s.startups[st]!)).toBeGreaterThan(0);
    for (const id of [st, lc]) boardOf(s, id)!.nextMeetingWeek = s.week;
    const after = resolveWeek(s, []).state;
    for (const id of [st, lc]) { const b = boardOf(after, id)!; expect(b.meeting, id).toBeFalsy(); expect(waitsForYou(after, b)).toBe(false); }
    expect(after.executives.rep!.record!.votes).toBeGreaterThan(0);
    expect(after.boardResults?.some((o) => o.rep && o.votes.includes("Robin Vale")) || after.boardPending?.some((p) => p.rep)).toBe(true);
  });

  it("leaves your own company's board, the companies you keep and, if you want, a sale to you", () => {
    const { s, st } = seated();
    const own = Object.values(s.boards)[0];
    if (own) expect(repVotes(s, own)).toBe(false);
    const b = boardOf(s, st)!;
    expect(repVotes(s, b)).toBe(true);
    let t = applyInstant(s, [{ type: "setBoardSelf", companyId: st, on: true }]).state;
    expect(repVotes(t, boardOf(t, st)!)).toBe(false);
    openMeeting(t, boardOf(t, st)!);
    expect(waitsForYou(t, boardOf(t, st)!)).toBe(true);
    t = applyInstant(s, [{ type: "setExecPolicy", repAsks: true }]).state;
    const m = openMeeting(t, boardOf(t, st)!);
    expect(repVotes(t, boardOf(t, st)!)).toBe(true);
    m.decisions[0]!.kind = "buyout";
    expect(repVotes(t, boardOf(t, st)!)).toBe(false);
    expect(waitsForYou(t, boardOf(t, st)!)).toBe(true);
  });

  it("picks what your shares gain by, sharper with more skill", () => {
    const { s, st } = seated();
    let good = 0, poor = 0, n = 0;
    for (let k = 0; k < 40; k++) {
      const t = structuredClone(s); t.seed = s.seed + k * 101; t.week += k;
      const b = boardOf(t, st)!; b.meeting = undefined as never;
      for (const d of openMeeting(t, b).decisions) {
        const worth = optionWorth(t, st, d, () => 0), of = (skill: number) => { t.executives.rep = rep(skill); return worth[repChoice(t, st, d)]!; };
        good += of(1); poor += of(0.2); n++;
      }
    }
    expect(n).toBeGreaterThan(20);
    expect(good).toBeGreaterThan(poor);
    expect(yourPart(s, st)).toBeGreaterThan(0);
  });
});
