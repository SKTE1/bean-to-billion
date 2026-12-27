import { WEST, type League, type PlayOffRules } from "./data/clubs";

/**
 * The play-offs: after the competition the best teams of every table play each other in rounds, until one is left. Most rounds are a series: who first wins
 * more than half of the matches goes on. In a big competition the East and the West each find their best team, and those two play the final.
 */
export interface Tie {
  /** `a` ended higher in the table and starts at home. */ a: string; b: string; /** Their places in their own table. */ seeds: [number, number];
  won: [number, number]; /** Points of every match, `a` first. Only of your own ties. */ games?: [number, number][];
}
export interface PlayOffs { /** The matches for the last two places of every table: 7th against 8th, 9th against 10th, and who lost against who won. */ playIn?: Tie[]; rounds: Tie[][] }
/** What happened to your club this week. */
export interface PlayOffEvent { what: "in" | "through" | "out" | "won"; round: string; vs: string; won: [number, number]; /** Rounds won before this one; −1 is the play-in. */ step: number; final: boolean }
/** Plays one match: who wins and the points, the first team at home (or on neutral ground). */
export type PlayMatch = (home: string, away: string, key: string, neutral: boolean) => [number, number];

export const PLAY_IN = "Play-in";
export const weeksOf = (P: PlayOffRules): number => (P.playIn ? 1 : 0) + P.rounds.reduce((a, r) => a + r.weeks, 0);
/** Teams of one table that play in the first round. */
const places = (P: PlayOffRules): number => P.direct + (P.playIn ? 2 : 0);
const need = (best: number): number => (best + 1) / 2;
export const sideOf = (t: Tie, name: string): 0 | 1 | -1 => (t.a === name ? 0 : t.b === name ? 1 : -1);
export const winnerOf = (t: Tie, best: number): string | null => (t.won[0] >= need(best) ? t.a : t.won[1] >= need(best) ? t.b : null);

/** The tables people look at: one, or one for the East and one for the West. */
export const tablesOf = <T extends { name: string }>(L: League, rows: readonly T[]): T[][] => (L.halves ? [rows.filter((r) => !WEST.has(r.name)), rows.filter((r) => WEST.has(r.name))] : [[...rows]]);

/** First against last, second against last but one: so that the best two of a table only meet at the end. */
const slots = (n: number): number[] => (n === 2 ? [1, 2] : slots(n / 2).flatMap((x) => [x, n + 1 - x]));
const tie = (a: string, sa: number, b: string, sb: number): Tie => ({ a, b, seeds: [sa, sb], won: [0, 0] });
/** Who would play whom in the first round with the table like this. `order`: all teams, the best first. */
export function firstRound(L: League, order: readonly { name: string }[], last?: (string | undefined)[][]): Tie[] {
  const P = L.playOffs!, n = places(P);
  return tablesOf(L, order).flatMap((T, h) => { const seed = (k: number) => last?.[h]?.[k - P.direct - 1] ?? T[k - 1]!.name, s = slots(n); return Array.from({ length: n / 2 }, (_, i) => tie(seed(s[2 * i]!), s[2 * i]!, seed(s[2 * i + 1]!), s[2 * i + 1]!)); });
}
/** Which round is played in this week of the play-offs, counted from 0; −1 is the play-in. */
export function roundAt(P: PlayOffRules, k: number): { round: number; /** Week of that round. */ week: number } {
  if (P.playIn) { if (k === 0) return { round: -1, week: 0 }; k--; }
  let i = 0; while (i < P.rounds.length - 1 && k >= P.rounds[i]!.weeks) k -= P.rounds[i++]!.weeks;
  return { round: i, week: k };
}
/** The best team is at home in the first two matches, the fifth and the last. */
const HOME = [true, true, false, false, true, false, true];

/** One week of the play-offs, for everybody. Changes `x`, and tells what it meant for `you`. */
export function playOffWeek(L: League, x: PlayOffs, order: readonly { name: string }[], k: number, you: string, play: PlayMatch, seen: (home: string, away: string, a: number, b: number, label: string) => void): PlayOffEvent[] {
  const P = L.playOffs!, { round, week } = roundAt(P, k), out: PlayOffEvent[] = [], rank = new Map(order.map((t, i) => [t.name, i])), seedOf = new Map(tablesOf(L, order).flatMap((T) => T.map((t, i) => [t.name, i + 1] as const)));
  /** A match with a winner: after a draw they play on. */
  const match = (t: Tie, key: string, home: boolean, neutral: boolean, label: string) => {
    const [h, a] = home ? [t.a, t.b] : [t.b, t.a]; let r: [number, number] = [1, 0];
    for (let i = 0; i < 9; i++) { r = play(h, a, `${key}:${i}`, neutral); if (r[0] !== r[1]) break; }
    if (r[0] === r[1]) r = [r[0] + 1, r[1]];
    const [x1, x2] = home ? r : [r[1], r[0]]; t.won[x1 > x2 ? 0 : 1]++;
    if (sideOf(t, you) >= 0) { (t.games ??= []).push([x1, x2]); seen(h, a, r[0], r[1], label); }
  };
  if (round < 0) {
    x.playIn = tablesOf(L, order).flatMap((T, h) => {
      const at = (i: number) => T[P.direct + i]!.name, s = P.direct + 1, one = tie(at(0), s, at(1), s + 1), two = tie(at(2), s + 2, at(3), s + 3);
      match(one, `in:${h}:0`, true, false, PLAY_IN); match(two, `in:${h}:1`, true, false, PLAY_IN);
      const lost = one.won[0] ? one.b : one.a, won = two.won[0] ? two.a : two.b, three = tie(lost, seedOf.get(lost)!, won, seedOf.get(won)!); match(three, `in:${h}:2`, true, false, PLAY_IN);
      return [one, two, three];
    });
    const mine = x.playIn.filter((t) => sideOf(t, you) >= 0).at(-1);
    if (mine) { const me = sideOf(mine, you) as 0 | 1, ok = mine.won[me] > 0; out.push({ what: ok ? "in" : "out", round: PLAY_IN, vs: me ? mine.a : mine.b, won: [mine.won[me], mine.won[1 - me]!], step: -1, final: false }); }
    return out;
  }
  const R = P.rounds[round]!, final = round === P.rounds.length - 1;
  if (!x.rounds[round]) {
    if (round === 0) x.rounds.push(firstRound(L, order, x.playIn && tablesOf(L, order).map((_, h) => { const [one, , three] = x.playIn!.slice(h * 3, h * 3 + 3); return [one!.won[0] ? one!.a : one!.b, three!.won[0] ? three!.a : three!.b]; })));
    else { const went = x.rounds[round - 1]!.map((t) => { const w = winnerOf(t, P.rounds[round - 1]!.best)!; return { w, seed: t.seeds[w === t.a ? 0 : 1] }; }); x.rounds.push(Array.from({ length: went.length / 2 }, (_, i) => { const [a, b] = [went[2 * i]!, went[2 * i + 1]!].sort((p, q) => rank.get(p.w)! - rank.get(q.w)!) as [typeof went[0], typeof went[0]]; return tie(a.w, a.seed, b.w, b.seed); })); }
  }
  const a = Math.ceil(R.best / R.weeks), upTo = week >= R.weeks - 1 ? R.best : (week + 1) * a;
  x.rounds[round]!.forEach((t, i) => {
    const before = !!winnerOf(t, R.best);
    for (let n = t.won[0] + t.won[1]; n < upTo && !winnerOf(t, R.best); n++) match(t, `${round}:${i}:${n}`, HOME[n]!, final && R.best === 1, R.name);
    const me = sideOf(t, you), who = winnerOf(t, R.best);
    if (me >= 0 && who && !before) out.push({ what: who !== you ? "out" : final ? "won" : "through", round: R.name, vs: me ? t.a : t.b, won: [t.won[me as 0 | 1], t.won[1 - me]!], step: round, final });
  });
  return out;
}

/** Everybody in the order in which they ended: the champion, who lost the final, and so on; who did not get there by their place in the table. */
export function endOrder(L: League, x: PlayOffs, order: readonly { name: string }[]): string[] {
  const P = L.playOffs!, rank = new Map(order.map((t, i) => [t.name, i])), out: string[] = [], add = (all: string[]) => { for (const n of all.sort((a, b) => rank.get(a)! - rank.get(b)!)) if (!out.includes(n)) out.push(n); };
  const champion = x.rounds[P.rounds.length - 1]?.[0] && winnerOf(x.rounds[P.rounds.length - 1]![0]!, P.rounds.at(-1)!.best);
  if (champion) out.push(champion);
  for (const r of [...x.rounds].reverse()) add(r.flatMap((t) => [t.a, t.b]));
  add(order.map((t) => t.name));
  return out;
}
/** The tie this club plays now or played last, and whether it is still in. */
export function yourTie(L: League, x: PlayOffs, you: string): { tie: Tie; round: number; best: number; name: string; in: boolean } | null {
  const P = L.playOffs!;
  for (let r = x.rounds.length - 1; r >= 0; r--) { const t = x.rounds[r]!.find((y) => sideOf(y, you) >= 0); if (t) { const w = winnerOf(t, P.rounds[r]!.best); return { tie: t, round: r, best: P.rounds[r]!.best, name: P.rounds[r]!.name, in: !w || w === you }; } }
  const t = x.playIn?.filter((y) => sideOf(y, you) >= 0).at(-1);
  return t ? { tie: t, round: -1, best: 1, name: PLAY_IN, in: winnerOf(t, 1) === you } : null;
}
