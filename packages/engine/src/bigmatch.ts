import type { SportId } from "./data/clubs";
import { bigNight, type BigNight } from "./clubGames";
import { myClubs, type Club } from "./clubs";
import type { Outcome } from "./phone";
import { Rng } from "./rng";
import { firstTeam, isHurt, SHAPES, type Player } from "./squad";
import { waits } from "./shows";
import type { GameState } from "./types";

/**
 * The final of a club of yours, played in front of you: the first half goes by itself, at half time you say what happens next, and then you watch.
 * It is the same match as the one behind the scenes: a team that plays as usual wins as often as it always did.
 */
export interface Goal { at: number; you: boolean; who?: string }
/** How the score stood at a minute of the match. */
export interface Tick { at: number; us: number; them: number; who?: string }
export type NightNote = "tired" | "counter" | "strong" | "wall" | "nervous";
export type NightPlan = "keep" | "attack" | "guard" | "kid";
export interface FinalShow extends BigNight {
  club: string; name: string; color: string; sport: SportId;
  /** The first half: for cricket the innings of your team, and the others still have to bat. */ us: number; them: number; first: Tick[];
  /** What your people on the bench see. */ note: NightNote; /** A young player who could come on. */ kid?: { id: string; name: string; age: number; job: string };
  /** Your chance at half time when nothing changes. */ odds: number;
  /** How it went on, once you chose. */ rest?: Tick[]; end?: { us: number; them: number; pens?: boolean; extra?: boolean };
}
/** The result of a final that is played already: the week takes it over. */
export interface Tonight { week: number; comp: BigNight["comp"]; vs: string; us: number; them: number; pens?: boolean; /** Matches of the final before this week, and the points of the ones of this week so far. */ from?: number; games?: [number, number][]; /** Nobody looked: the report still has to tell it. */ alone?: boolean }

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** Points of one team in one half, how far apart two equal teams end up in a whole match, and minutes in a half. */
const POINTS: Record<Exclude<SportId, "football">, { half: number; apart: number; mins: number }> = {
  basketball: { half: 51, apart: 13, mins: 20 }, gridiron: { half: 12, apart: 13, mins: 30 }, baseball: { half: 3, apart: 4, mins: 27 }, rugby: { half: 12, apart: 14, mins: 40 }, cricket: { half: 162, apart: 30, mins: 20 }, aussie: { half: 42, apart: 30, mins: 40 },
};
export const minutesOf = (sport: SportId): number => (sport === "football" ? 45 : POINTS[sport].mins);
/** What a plan does to the goals of both teams in football, and elsewhere to the difference: how much of `apart` it moves, and how much wilder it gets. */
const PLAN: Record<Exclude<NightPlan, "kid">, { goals: [number, number]; move: number; wild: number }> = {
  keep: { goals: [1, 1], move: 0, wild: 1 }, attack: { goals: [1.75, 1.7], move: -0.02, wild: 1.6 }, guard: { goals: [0.5, 0.5], move: -0.03, wild: 0.55 },
};
/** What the bench saw, and which plan it makes better or worse. */
const NOTE: Record<NightNote, Partial<Record<NightPlan, { goals: [number, number]; move: number }>>> = {
  tired: { attack: { goals: [1.25, 1], move: 0.18 } }, counter: { attack: { goals: [0.95, 1.4], move: -0.22 } }, strong: { keep: { goals: [1, 1.25], move: -0.13 }, attack: { goals: [1, 1.1], move: -0.05 } },
  wall: { keep: { goals: [0.75, 0.9], move: -0.1 }, kid: { goals: [1.2, 1], move: 0.1 } }, nervous: { keep: { goals: [1.12, 0.95], move: 0.06 }, attack: { goals: [1.15, 1], move: 0.12 } },
};
/** The young one has the night of a lifetime, or runs around like a chicken. */
const KID = { good: { goals: [1.45, 1] as const, move: 0.24 }, bad: { goals: [0.85, 1.25] as const, move: -0.2 } };

const poisson = (rng: Rng, mean: number): number => { let n = 0, p = Math.exp(-mean), x = rng.next(), sum = p; while (x > sum && n < 9) { n++; p *= mean / n; sum += p; } return n; };
const HALVES = [0.45, 0.55] as const;
/** Goals both teams may expect in a whole match, and by how much of `apart` one is better. */
const means = (gap: number, c: Pick<Club, "sport" | "shape">): [number, number] => { const x = SHAPES[c.shape ?? "4-4-2"]; return [1.36 * Math.exp(gap / 23) * x.us, 1.36 * Math.exp(-gap / 23) * x.them]; };
const edge = (sport: SportId, gap: number) => gap / (sport === "baseball" ? 16 : 8) / 1.702;
const effect = (note: NightNote, plan: NightPlan, good: boolean) => {
  const base = plan === "kid" ? { ...(good ? KID.good : KID.bad), wild: 1 } : PLAN[plan], n = NOTE[note][plan];
  return { us: base.goals[0] * (n?.goals[0] ?? 1), them: base.goals[1] * (n?.goals[1] ?? 1), move: base.move + (n?.move ?? 0), wild: base.wild };
};
/** The young player is good on the night one time in two; who may become great a bit more often. */
const kidLuck = (p?: Pick<Player, "pot">): number => clamp(0.5 + ((p?.pot ?? 66) - 70) * 0.012, 0.42, 0.62);
const penalties = (gap: number): number => 0.5 + clamp(gap / 100, -0.12, 0.12);
/** Scores of gridiron go by three and seven. */
const fair = (sport: SportId, n: number): number => { const x = Math.max(0, Math.round(n)); return sport !== "gridiron" ? x : ({ 1: 0, 2: 3, 4: 3, 5: 6, 8: 7, 11: 10 } as Record<number, number>)[x] ?? x; };

/** The second half in goals or points: `ahead` is how much you lead by. */
function secondHalf(x: Pick<FinalShow, "sport" | "gap" | "us" | "them" | "note">, shape: Club["shape"], rng: Rng, plan: NightPlan, good: boolean): { us: number; them: number } {
  const e = effect(x.note, plan, good);
  if (x.sport === "football") { const [a, b] = means(x.gap, { sport: x.sport, shape }); return { us: poisson(rng, a * HALVES[1] * e.us), them: poisson(rng, b * HALVES[1] * e.them) }; }
  const S = POINTS[x.sport], d = S.apart * (edge(x.sport, x.gap) / 2 + e.move) + rng.normal(0, 1) * S.apart * Math.SQRT1_2 * e.wild;
  // In cricket the others bat now: how far they come from what your team made.
  if (x.sport === "cricket") return { us: 0, them: Math.max(40, Math.round(S.half - d)) };
  const mean = S.half + rng.normal(0, S.half * 0.1);
  return { us: fair(x.sport, mean + d / 2), them: fair(x.sport, mean - d / 2) };
}
/** The chance to win from here with a plan, from 400 second halves. */
export function chanceNow(x: Pick<FinalShow, "sport" | "gap" | "us" | "them" | "note" | "club">, shape: Club["shape"], plan: NightPlan, luck = 0.5, seed = 1): number {
  const rng = Rng.fromSeed(seed, `half:${x.club}:${plan}`), n = 400; let won = 0;
  for (let i = 0; i < n; i++) { const g = secondHalf(x, shape, rng, plan, rng.chance(luck)), us = x.us + g.us, them = x.them + g.them; won += us > them ? 1 : us < them ? 0 : x.sport === "football" ? penalties(x.gap) : 0.5; }
  return won / n;
}

/** Turns the points of a half into a line you can watch: when each of them fell. */
function ticks(sport: SportId, rng: Rng, from: number, us: number, them: number, startUs = 0, startThem = 0, scorer: () => string | undefined = () => undefined): Tick[] {
  const M = minutesOf(sport), out: Tick[] = [];
  if (sport === "football") {
    const all: Goal[] = [...Array.from({ length: us }, () => ({ at: 0, you: true, who: scorer() })), ...Array.from({ length: them }, () => ({ at: 0, you: false }))].map((g) => ({ ...g, at: from + rng.int(2, M) })).sort((a, b) => a.at - b.at);
    let a = startUs, b = startThem;
    for (const g of all) { if (g.you) a++; else b++; out.push({ at: g.at, us: a, them: b, ...(g.who ? { who: g.who } : {}) }); }
    return out;
  }
  const n = 9, part = (sum: number) => { const w = Array.from({ length: n }, () => 0.35 + rng.next()), all = w.reduce((x, y) => x + y, 0); let run = 0; return w.map((v, i) => { run += v; return i === n - 1 ? sum : Math.round((sum * run) / all); }); }, a = part(us), b = part(them);
  for (let i = 0; i < n; i++) out.push({ at: from + Math.round(((i + 1) * M) / n), us: startUs + a[i]!, them: startThem + b[i]! });
  return out;
}
/** Who scores: mostly the ones in front. */
function scorers(s: GameState, c: Club, rng: Rng, first?: Player): () => string | undefined {
  const team = firstTeam(s, c), all = team.flatMap((line, i) => line.flatMap((p) => (p && i > 0 ? Array.from({ length: [0, 1, 3, 7][i] ?? 1 }, () => p) : [])));
  let used = false;
  return () => { if (first && !used) { used = true; return first.name; } return all.length ? rng.pick(all).name : undefined; };
}

const kidOf = (s: GameState, c: Club): Player | undefined => {
  const on = new Set(firstTeam(s, c).flat().map((p) => p?.id)), young = (c.squad ?? []).filter((p) => p.age <= 21 && !isHurt(s, p) && p.pot - p.lvl >= 3 && !(c.sport === "football" && p.line === 0)).sort((a, b) => b.pot - a.pot || a.id.localeCompare(b.id));
  return young.find((p) => !on.has(p.id)) ?? young[0];
};
const JOBS: Record<SportId, readonly string[]> = {
  football: ["goalkeeper", "defender", "midfielder", "attacker"], basketball: ["center", "forward", "guard"], gridiron: ["defender", "attacker", "quarterback"], baseball: ["pitcher", "catcher", "infielder", "outfielder"],
  rugby: ["prop", "forward", "half", "back"], cricket: ["bowler", "keeper", "all-rounder", "batter"], aussie: ["back", "midfielder", "forward"],
};

/** How much a final weighs: the cup of the champions before everything, and a big club before a small one. */
const weight = ({ c, x }: NightOf): number => (x.comp === "euro" ? (x.tier === 1 ? 6 : 4) : x.comp === "playoffs" ? 4 : 3) * c.size;
export interface NightOf { c: Club; x: BigNight }
/** All finals of your clubs in so many weeks that are not played yet, the biggest first. */
export const finalsOf = (s: GameState, ahead = 0): NightOf[] => myClubs(s).flatMap((c) => { const x = bigNight(s, c, ahead); return x ? [{ c, x }] : []; }).sort((a, b) => weight(b) - weight(a) || a.c.id.localeCompare(b.c.id));
/** The biggest one, ready for the whole screen. */
export function finalAhead(s: GameState, ahead = 1): FinalShow | null { const top = finalsOf(s, ahead)[0]; return top ? kickOff(s, top.c, top.x) : null; }
/** Is there one next week? Then the stage stays free. */
export const finalSoon = (s: GameState): boolean => myClubs(s).some((c) => !!bigNight(s, c, 1));
/** The first half. */
export function kickOff(s: GameState, c: Club, x: BigNight): FinalShow {
  const rng = Rng.fromSeed(s.seed, `final:${c.id}:${x.comp}:${s.week}${x.series ? `:${x.series.no}` : ""}`), note = rng.pick(["tired", "counter", "strong", "wall", "nervous"] as const), kid = kidOf(s, c), M = minutesOf(c.sport);
  let us = 0, them = 0;
  if (c.sport === "football") { const [a, b] = means(x.gap, c); us = poisson(rng, a * HALVES[0]); them = poisson(rng, b * HALVES[0]); }
  else {
    const S = POINTS[c.sport], d = (S.apart * edge(c.sport, x.gap)) / 2 + rng.normal(0, S.apart * Math.SQRT1_2), mean = S.half + rng.normal(0, S.half * 0.1);
    if (c.sport === "cricket") us = Math.max(60, Math.round(S.half + d)); else { us = fair(c.sport, mean + d / 2); them = fair(c.sport, mean - d / 2); }
  }
  const f: FinalShow = { ...x, club: c.id, name: c.name, color: c.color, sport: c.sport, us, them, first: ticks(c.sport, rng, 0, us, them, 0, 0, scorers(s, c, rng)), note, odds: 0, ...(kid ? { kid: { id: kid.id, name: kid.name, age: kid.age, job: JOBS[c.sport][kid.line] ?? "player" } } : {}) };
  f.odds = Math.round(chanceNow(f, c.shape, "keep", 0.5, s.seed) * 100) / 100;
  if (!f.first.length || f.first.at(-1)!.at < M) f.first.push({ at: M, us, them });
  return f;
}
/** Matches won in the series, with this one. */
export const seriesNow = (x: FinalShow): [number, number] => { const w: [number, number] = x.series ? [...x.series.won] : [0, 0]; if (x.end) w[(x.end.pens ?? x.end.us > x.end.them) ? 0 : 1]++; return w; };
/** Does this match end the final? */
export const decided = (x: FinalShow): boolean => !!x.end && (!x.series || Math.max(...seriesNow(x)) >= x.series.need);
/** The plans you can choose from at half time. */
export const nightPlans = (x: Pick<FinalShow, "kid">): NightPlan[] => ["keep", "attack", "guard", ...(x.kid ? ["kid" as const] : [])];

/** The second half, with what you said in the dressing room. Leaves the result on the club for the week to take over. */
export function playOn(s: GameState, x: FinalShow, pick: number, alone = false): Outcome | string {
  const c = s.clubs?.[x.club], plan = nightPlans(x)[pick];
  if (!plan) return "Choose what the team does now.";
  if (!c || c.since === undefined) return "This club is not yours any more.";
  if (x.end) return "The match is over.";
  const rng = Rng.fromSeed(s.seed, `second:${c.id}:${x.comp}:${s.week}:${x.series ? `${x.series.no}:` : ""}${plan}`), M = minutesOf(x.sport), p = plan === "kid" ? c.squad?.find((k) => k.id === x.kid!.id) : undefined, good = plan === "kid" && rng.chance(kidLuck(p)), g = secondHalf(x, c.shape, rng, plan, good), behind = x.us < x.them;
  let us = x.us + g.us, them = x.them + g.them, pens: boolean | undefined, extra = false;
  if (x.sport === "cricket") { if (them === us) them = us - (rng.chance(0.5) ? 1 : -1); if (them > us) them = us + rng.int(1, 4); }
  const rest = ticks(x.sport, rng, M, us - x.us, them - x.them, x.us, x.them, scorers(s, c, rng, good ? p : undefined));
  if (us === them) {
    const through = rng.chance(x.sport === "football" ? penalties(x.gap) : 0.5);
    if (x.sport === "football" && x.comp !== "playoffs") pens = through;
    else { extra = true; const n = x.sport === "football" ? 1 : x.sport === "gridiron" || x.sport === "rugby" ? 3 : rng.int(1, 6); if (through) us += n; else them += n; rest.push({ at: 2 * M, us: x.us + g.us, them: x.them + g.them }, { at: 2 * M + Math.round(M / 4), us, them }); }
  }
  if (rest.at(-1)?.at !== 2 * M && !extra) rest.push({ at: 2 * M, us, them });
  x.rest = rest; x.end = { us, them, ...(pens !== undefined ? { pens } : {}), ...(extra ? { extra } : {}) };
  // The match itself is part of the week that begins now.
  c.tonight = { week: s.week, comp: x.comp, vs: x.vs, us, them, ...(pens !== undefined ? { pens } : {}), ...(x.series ? { from: x.series.from, games: [...x.series.games, [us, them] as [number, number]] } : {}), ...(alone ? { alone } : {}) };
  // A night like this makes a young player.
  if (p) { p.lvl = Math.min(p.pot, p.lvl + (good ? 2 : 0.4)); }
  const won = pens ?? us > them, kid = x.kid?.name.split(" ")[0];
  const text = plan === "kid" ? (good ? (won ? `${kid} came on and turned it. Nobody will forget this name.` : `${kid} was the best on the field. It was not enough.`) : won ? `${kid} saw every colour of the rainbow. The others did it.` : `It was too big for ${kid} tonight. Next time.`)
    : won ? (pens ? "Nobody could look. Then the last one went in." : behind ? "Behind at half time. They will tell their children." : plan === "guard" ? "You shut the door, and nobody got in." : plan === "attack" ? "You wanted more, and you got it." : "Calm heads, all the way to the end.")
    : pens === false ? "Penalties are cruel." : plan === "attack" ? "You went for it. They found the gaps." : plan === "guard" ? "The door did not hold." : "They were better after the break.";
  if (x.series && !decided(x)) {
    const now = seriesNow(x), next = x.series.no + 1, all = 2 * x.series.need - 1;
    return { good: null, head: won ? "Still alive" : "Not yet", text: next === all ? `It is ${now[0]}–${now[1]}. Match ${next} is the last one, and it decides everything.` : won ? `It is ${now[0]}–${now[1]} now. One more loss and it is over, but not tonight.` : `It is ${now[0]}–${now[1]} now. You still need only one.` };
  }
  return { good: won, head: won ? "Champions!" : "So close", text };
}
/** Nobody said anything at half time: the team plays on as it did. Called when the week begins. */
export function finishNight(s: GameState): void { const x = s.shows?.open; if (x?.kind === "final" && !x.done && waits(s.shows!)) { const r = playOn(s, x.f, 0, true); if (typeof r === "string") delete s.shows!.open; else x.done = { ...r, pick: 0 }; } }
