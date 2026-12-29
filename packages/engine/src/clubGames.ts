import { ABROAD, CONTINENT, LEAGUES, type League, type SportId, type Team } from "./data/clubs";
import type { Tonight } from "./bigmatch";
import { endOrder, firstRound, playOffWeek, roundAt, sideOf, tablesOf, weeksOf, winnerOf, yourTie, type PlayMatch, type PlayOffEvent, type PlayOffs, type Tie } from "./playoffs";
import { NORMAL, SHAPES } from "./squad";
import { SPORTS, clubs, strength, type Club, type Match } from "./clubs";
import { Rng } from "./rng";
import type { GameState } from "./types";

/**
 * The matches: a whole competition where everybody plays everybody at home and away, the national cup, and the cup for the best clubs of a continent.
 * Outside football the best teams go on to the play-offs (`playoffs.ts`), and those decide who is the champion.
 * Every result is drawn from how strong both teams are, so the table is a real one.
 */
export interface Row { name: string; won: number; drawn: number; lost: number; for: number; against: number; you?: boolean }
/** A cup you are in: the round you play next, or where it ended. */
export interface CupRun { round: number; out?: boolean; won?: boolean; games: Match[] }
export interface EuroRun extends CupRun { /** 1 is the cup of the champions, 2 the one for who came behind them. */ tier: 1 | 2; /** You and three others; the best two go on. */ group: (Row & { rating: number })[] }
export interface Season { no: number; rows: Row[]; last: Match[]; cup?: CupRun; euro?: EuroRun; playOffs?: PlayOffs; /** Finals you saw on the big screen. */ watched?: ("cup" | "euro" | "playoffs")[] }
/** The season that ended: kept until the next one has ended, so that you can look back at every final. */
export interface Past extends Season { /** Its last week. */ week: number; league: string; place: number; champion: string; /** How far it came in the play-offs. */ reach?: string }

export const CUP_ROUNDS = ["First round", "Last 16", "Quarter-final", "Semi-final", "Final"], CUP_WEEKS = [5, 12, 20, 29, 38];
export const EURO_ROUNDS = ["Last 16", "Quarter-final", "Semi-final", "Final"], EURO_WEEKS = [24, 27, 33, 39], GROUP_WEEKS = [2, 4, 7, 9, 14, 17];
/** Weeks of a football season in which the competition is played; the last ones are for the finals. */
const LEAGUE_WEEKS = 38;
const EDGE = 2.5;

const leagueOf = (c: Pick<Club, "league">): League => LEAGUES[c.league]!;
/** Nobody likes to lose every year: the best of the others spend more after titles of yours. */
const chase = (s: GameState, c: Club, plus: number): number => Math.min(4, 0.8 * c.titles.filter((t) => t.name === leagueOf(c).name && s.week - t.week < 270).length) * Math.max(0, Math.min(1, plus / 7));
/** The country of a competition, and its divisions with the best on top. Other sports have one competition and nobody goes up or down. */
export const landOf = (league: string): string => league.split(":").slice(0, 2).join(":");
export const divisions = (league: string): League[] => ["", ":2", ":3"].map((x) => LEAGUES[landOf(league) + x]).filter((x): x is League => !!x);
/** The first division of the country: it has the national cup and the places for the cups between countries. */
export const topOf = (c: Pick<Club, "league">): League => LEAGUES[landOf(c.league)]!;
/** The teams nobody can buy that play in this competition now, with how good they are here. A team that came up is weaker than most, and one that came down better. */
export function teamsOf(s: GameState, L: League): { name: string; level: number }[] {
  const moves = s.clubMoves?.[landOf(L.id)];
  return divisions(L.id).flatMap((D) => D.teams.filter((t) => (moves?.[t.name] ?? D.div ?? 1) === (L.div ?? 1)).map((t) => ({ name: t.name, level: NORMAL + (D === L ? t.plus * 0.95 : Math.max(-6.5, Math.min(8, D.norm + t.plus * 0.95 - L.norm))) })));
}
/** The other teams this season: clubs you could own, and the rest. Without a season: how good they usually are. */
export function others(s: GameState, c: Club, no: number | null): { name: string; level: number }[] {
  const mates = clubs(s).filter((x) => x.league === c.league && x.id !== c.id).map((x) => { const level = strength(s, x); return { name: x.name, level: level + chase(s, c, level - NORMAL) }; });
  return [...mates, ...teamsOf(s, leagueOf(c)).map((t) => ({ name: t.name, level: t.level + chase(s, c, t.level - NORMAL) + (no === null ? 0 : Rng.fromSeed(s.seed, `team:${c.league}:${t.name}:${no}`).normal(0, 1.7)) }))];
}
/** How many teams play in the competition. */
export const teamsIn = (c: Pick<Club, "league">): number => leagueOf(c).n;
/** Matches of one team in the competition in a season, without the play-offs. */
export const roundsIn = (c: Pick<Club, "league" | "sport">): number => leagueOf(c).games ?? 2 * (teamsIn(c) - 1);
/** Weeks before the play-offs. */
export const leagueWeeks = (c: Pick<Club, "league" | "sport">): number => { const P = leagueOf(c).playOffs; return P ? SPORTS[c.sport].weeks - weeksOf(P) : LEAGUE_WEEKS; };
/** Rounds played after this week of the season. */
const roundsBy = (c: Club, w: number) => Math.min(roundsIn(c), Math.floor(((w + 1) * roundsIn(c)) / leagueWeeks(c)));

/** Who plays whom in a round, by index: everybody meets everybody once, and then again the other way round. */
function pairs(n: number, round: number): [home: number, away: number][] {
  const r = round % (n - 1), back = Math.floor(round / (n - 1)) % 2 === 1, at = (i: number) => (i === 0 ? 0 : ((i - 1 + r) % (n - 1)) + 1);
  return Array.from({ length: n / 2 }, (_, i) => { const a = at(i), b = at(n - 1 - i), flip = (i === 0 ? r % 2 === 1 : i % 2 === 1) !== back; return flip ? [b, a] : [a, b]; });
}

const goals = (rng: Rng, mean: number): number => { let n = 0, p = Math.exp(-mean), x = rng.next(), sum = p; while (x > sum && n < 9) { n++; p *= mean / n; sum += p; } return n; };
/** One match between two teams, `gap` better or worse, with the home edge in it. */
function game(sport: SportId, rng: Rng, gap: number, us = 1, them = 1): [number, number] {
  if (sport === "football") return [goals(rng, 1.36 * Math.exp(gap / 23) * us), goals(rng, 1.36 * Math.exp(-gap / 23) * them)];
  // In baseball even the best lose four out of ten.
  const p = 1 / (1 + Math.exp(-gap / (sport === "baseball" ? 16 : 8))), draws = SPORTS[sport].draw ? 0.24 * (1 - Math.abs(2 * p - 1)) + 0.03 : 0, win = p * (1 - draws), roll = rng.next(), result = roll < win ? "W" : roll < win + draws ? "D" : "L";
  const few = () => (rng.chance(0.5) ? 1 : rng.chance(0.6) ? 2 : 3), [a, b] = sport === "basketball" ? [84, 118] : sport === "gridiron" ? [10, 27] : sport === "cricket" ? [138, 190] : sport === "aussie" ? [58, 96] : sport === "baseball" ? [0, 4] : [9, 27];
  const lo = rng.int(a!, b!), hi = lo + (SPORTS[sport].low ? few() : rng.int(1, sport === "cricket" || sport === "aussie" ? 34 : 17));
  return result === "D" ? [lo, lo] : result === "W" ? [hi, lo] : [lo, hi];
}
const add = (r: Row, us: number, them: number): void => { r.for += us; r.against += them; if (us > them) r.won++; else if (us < them) r.lost++; else r.drawn++; };
export const pointsOf = (r: Pick<Row, "won" | "drawn">): number => r.won * 3 + r.drawn;
export const playedOf = (r: Pick<Row, "won" | "drawn" | "lost">): number => r.won + r.drawn + r.lost;
const order = <T extends Row>(rows: readonly T[]): T[] => [...rows].sort((a, b) => pointsOf(b) - pointsOf(a) || b.for - b.against - a.for + a.against || b.for - a.for || a.name.localeCompare(b.name));
const empty = (name: string): Row => ({ name, won: 0, drawn: 0, lost: 0, for: 0, against: 0 });
/** The table of the competition, the best on top. */
export const leagueTable = (s: GameState, c: Club): Row[] => (c.season ? order(c.season.rows) : [{ ...empty(c.name), you: true }, ...others(s, c, 0).map((t) => empty(t.name))]);
export const yourRow = (c: Club): Row | undefined => c.season?.rows.find((r) => r.you);
export const groupTable = (x: EuroRun) => order(x.group);

/** Where a club stands in the table people look at: that of its own half of the competition, or of all of it. */
export function seat(c: Pick<Club, "name" | "league" | "place">, x?: Pick<Season, "rows">, league = c.league): { place: number; of: number; name: string } {
  const L = LEAGUES[league]!, T = x && tablesOf(L, order(x.rows)), h = T?.findIndex((t) => t.some((r) => r.name === c.name)) ?? -1;
  return T && h >= 0 ? { place: T[h]!.findIndex((r) => r.name === c.name) + 1, of: T[h]!.length, name: L.halves?.[h] ?? L.name } : { place: c.place, of: L.n, name: L.name };
}
/** The tables of a season: one, or one for the East and one for the West. */
export const tables = (league: string, x: Pick<Season, "rows">): { name: string; rows: Row[] }[] => { const L = LEAGUES[league]!; return tablesOf(L, order(x.rows)).map((rows, i) => ({ name: L.halves?.[i] ?? L.name, rows })); };
/** The first round of the play-offs if the competition ended today. */
export const asItStands = (league: string, x: Pick<Season, "rows">): Tie[] => firstRound(LEAGUES[league]!, order(x.rows));
/** How far the club came, or where it is now, in a few words. */
export function reachOf(league: string, x: Season, you: string): string {
  const L = LEAGUES[league]!, y = x.playOffs && yourTie(L, x.playOffs, you), last = L.playOffs!.rounds.length - 1;
  return !y ? "Missed the play-offs" : y.round < 0 ? (y.in ? "Won the play-in" : "Lost the play-in") : y.round === last ? (y.tie.won[y.tie.a === you ? 0 : 1] * 2 > y.best ? "Champions" : y.in ? "In the final" : "Lost the final") : `${y.in ? "In" : "Out in"} the ${y.name.toLowerCase()}`;
}
/** Puts the season away once it is over. */
export function closeSeason(s: GameState, c: Club): Past {
  const x = c.season!, L = leagueOf(c), sorted = order(x.rows), end = L.playOffs && x.playOffs ? endOrder(L, x.playOffs, sorted) : sorted.map((r) => r.name);
  return { ...x, week: s.week, league: c.league, place: end.indexOf(c.name) + 1, champion: end[0]!, ...(L.playOffs ? { reach: reachOf(c.league, x, c.name) } : {}) };
}

/** How much more this team scores and lets in with the way it stands on the pitch. */
const style = (c: Club): [number, number] => { const x = c.sport === "football" ? SHAPES[c.shape ?? "4-4-2"] : null; return x ? [x.us, x.them] : [1, 1]; };
const rng = (s: GameState, c: Club, no: number, what: string) => Rng.fromSeed(s.seed, `match:${c.league}:${no}:${what}`);

/** One round of the competition: all matches, yours too. */
function playRound(s: GameState, c: Club, x: Season, round: number, levels: Map<string, number>, week: number): Match | null {
  let mine: Match | null = null;
  // The own club plays as strong as it is now.
  const mix = Rng.fromSeed(s.seed, `plan:${c.league}:${x.no}`), order = x.rows.map((r) => r).sort((a, b) => a.name.localeCompare(b.name));
  for (let i = order.length - 1; i > 0; i--) { const j = mix.int(0, i); [order[i], order[j]] = [order[j]!, order[i]!]; }
  const [up, down] = style(c);
  for (const [h, a] of pairs(order.length, round)) {
    const H = order[h]!, A = order[a]!, gap = (levels.get(H.name) ?? 62) - (levels.get(A.name) ?? 62) + EDGE, [x1, x2] = game(c.sport, rng(s, c, x.no, `${round}:${H.name}`), gap, H.you ? up : A.you ? down : 1, H.you ? down : A.you ? up : 1);
    add(H, x1, x2); add(A, x2, x1);
    if (H.you || A.you) mine = { week, vs: H.you ? A.name : H.name, home: !!H.you, us: H.you ? x1 : x2, them: H.you ? x2 : x1 };
  }
  return mine;
}
const levelsOf = (s: GameState, c: Club, no: number) => new Map([[c.name, strength(s, c)], ...others(s, c, no).map((t) => [t.name, t.level] as const)]);

export const seasonNo = (c: Pick<Club, "sport">, week: number): number => Math.floor((week - SPORTS[c.sport].start) / 52);
/** Weeks of the season that have been played, or null when there is no football (or basketball) now. */
export const seasonWeek = (c: Pick<Club, "sport">, week: number): number | null => { const S = SPORTS[c.sport], w = (((week - S.start) % 52) + 52) % 52; return w < S.weeks ? w : null; };
export const weeksToStart = (c: Pick<Club, "sport">, week: number): number => (((SPORTS[c.sport].start - week) % 52) + 52) % 52;

/** A new season. Taken over halfway: the matches so far went as this team plays, and the cups wait until next year. */
export function newSeason(s: GameState, c: Club): void {
  const w = seasonWeek(c, s.week), no = seasonNo(c, s.week);
  if (w === null) { delete c.season; return; }
  const x: Season = { no, rows: [{ ...empty(c.name), you: true }, ...others(s, c, no).map((t) => empty(t.name))], last: [] };
  c.season = x;
  if (w > 0) { const L = levelsOf(s, c, no); for (let i = 0; i < roundsBy(c, w - 1); i++) { const m = playRound(s, c, x, i, L, s.week - w + Math.ceil(((i + 1) * leagueWeeks(c)) / roundsIn(c)) - 1); if (m) x.last = [...x.last, m].slice(-8); } for (let i = leagueWeeks(c); i < w; i++) playOffs(s, c, x, i, s.week - w + i, L); }
  const league = topOf(c);
  if (league.cup && w <= CUP_WEEKS[0]!) x.cup = { round: 0, games: [] };
  if (league.region && c.euro && w <= GROUP_WEEKS[0]! + 1) {
    // Clubs of yours in the same cup are kept apart in the groups.
    const r = Rng.fromSeed(s.seed, `draw:${c.id}:${no}`), all = abroad(c, c.euro), taken = new Set(sameCup(s, c, c.euro, no).flatMap((o) => o.season!.euro!.group.map((t) => t.name))), open = all.filter((t) => !taken.has(t.name)), pool = open.length >= 6 ? open : all, third = Math.ceil(pool.length / 3), three = [0, 1, 2].map((k) => r.pick(pool.slice(k * third, (k + 1) * third)));
    x.euro = { round: 0, games: [], tier: c.euro, group: [{ ...empty(c.name), you: true, rating: 0 }, ...three.map((t) => ({ ...empty(t.name), rating: t.rating }))] };
  }
}
/** Your other clubs in the same cup between countries. There is only one such cup, so they play in one and the same. */
const sameCup = (s: GameState, c: Club, tier: 1 | 2, no: number): Club[] => clubs(s).filter((o) => o.id !== c.id && o.since !== undefined && o.sport === c.sport && o.season?.no === no && o.season.euro?.tier === tier && topOf(o).region === topOf(c).region);
/** Still in when this knock-out round began, also when it has played already this week. */
const inRound = (s: GameState, x: EuroRun, late: number): boolean => { const n = x.games.length - GROUP_WEEKS.length; return n === late ? !x.out && !x.won : n === late + 1 && x.games.at(-1)!.week === s.week; };
/** Everybody who is left gets a place in the draw, and neighbours play each other: is that another club of yours? In the final there is nobody else left. */
function drawnFoe(s: GameState, c: Club, eu: EuroRun, no: number, late: number): Club | undefined {
  const mine = [c, ...sameCup(s, c, eu.tier, no).filter((o) => inRound(s, o.season!.euro!, late))].sort((a, b) => a.id.localeCompare(b.id));
  if (mine.length < 2) return undefined;
  const r = Rng.fromSeed(s.seed, `eurodraw:${topOf(c).region}:${eu.tier}:${no}:${late}`), places = Array.from({ length: 2 ** (EURO_ROUNDS.length - late) }, (_, i) => i), at = new Map(mine.map((o) => [o.id, places.splice(r.int(0, places.length - 1), 1)[0]!]));
  return mine.find((o) => o.id !== c.id && at.get(o.id)! >> 1 === at.get(c.id)! >> 1);
}
/** Teams that can't be the next one: out through another club of yours, or playing against it this week. */
const notFree = (s: GameState, c: Club, eu: EuroRun, no: number): Set<string> => new Set(sameCup(s, c, eu.tier, no).flatMap((o) => { const x = o.season!.euro!; return [...groupTable(x).slice(2).map((t) => t.name), ...x.games.slice(GROUP_WEEKS.length).filter((m) => m.week === s.week || (m.pens ?? m.us > m.them)).map((m) => m.vs)]; }));
/** In the final: who beat another club of yours in the other semi-final is there too. */
function winnerOfOther(s: GameState, c: Club, eu: EuroRun, no: number, late: number): { name: string; rating: number } | undefined {
  if (late !== EURO_ROUNDS.length - 1) return undefined;
  const o = sameCup(s, c, eu.tier, no).find((k) => k.season!.euro!.out && k.season!.euro!.games.length === GROUP_WEEKS.length + late), by = o?.season!.euro!.games.at(-1)!.vs;
  return o && by !== c.name ? abroad(o, eu.tier).find((k) => k.name === by) : undefined;
}
/** How good a club is next to those of other countries. */
const abroadLevel = (s: GameState, c: Club): number => strength(s, c) + leagueOf(c).norm - 62;
/** Puts a knock-out match in the run of a club, and says what it means. */
function goOn(eu: EuroRun, x: Season, m: Match, late: number): void {
  eu.games.push(m); x.last = [...x.last, m].slice(-8);
  if (!(m.pens ?? m.us > m.them)) eu.out = true; else if (late === EURO_ROUNDS.length - 1) eu.won = true; else eu.round++;
}

/** The clubs of the other countries in this cup, strongest first. */
function abroad(c: Club, tier: 1 | 2): { name: string; rating: number }[] {
  const L = topOf(c), all = [...ABROAD[L.region!]].sort((a, b) => b.rating - a.rating), half = Math.ceil(all.length * 0.6), far: { name: string; rating: number }[] = tier === 1 ? all.slice(0, half) : all.slice(half - 3);
  for (const o of Object.values(LEAGUES)) if (o.region === L.region && o.id !== L.id) far.push(...[...o.teams].sort((a: Team, b: Team) => b.plus - a.plus).slice(tier === 1 ? 0 : o.spots![0], o.spots![0] + (tier === 1 ? 0 : o.spots![1])).map((t) => ({ name: t.name, rating: o.norm + t.plus })));
  return far.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
}

/** Every team of the country plays for the national cup, weakest first, with how good they are next to this club's competition. Later rounds are for the better ones. */
const inCup = (s: GameState, c: Club, no: number): { name: string; level: number }[] => { const L = leagueOf(c); return divisions(c.league).flatMap((D) => (D === L ? others(s, c, no) : [...teamsOf(s, D), ...clubs(s).filter((x) => x.league === D.id)].map((t) => ({ name: t.name, level: t.level + D.norm - L.norm })))).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)); };
const CUP_DRAW = [[0, 0.5], [0.3, 0.75], [0.6, 0.92], [0.78, 1], [0.85, 1]] as const;
/** A cup match has a winner: after a draw the penalties decide, and they are nearly a coin toss. */
function knock(c: Club, r: Rng, gap: number, vs: string, home: boolean, week: number, comp: "cup" | "euro", foe?: Club): Match & { through: boolean } {
  const [up, down] = style(c), [up2, down2] = foe ? style(foe) : [1, 1], [us, them] = game(c.sport, r, gap, up * down2, down * up2), pens = us === them, through = pens ? r.chance(0.5 + Math.max(-0.12, Math.min(0.12, gap / 100))) : us > them;
  return { week, vs, home, us, them, comp, ...(pens ? { pens: through } : {}), through };
}

/** This week of the play-offs, once the competition is over. */
function playOffs(s: GameState, c: Club, x: Season, w: number, week: number, levels = levelsOf(s, c, x.no)): PlayOffEvent[] {
  const L = leagueOf(c), k = w - leagueWeeks(c);
  if (!L.playOffs || k < 0) return [];
  const t = c.tonight?.week === s.week && c.tonight.comp === "playoffs" ? c.tonight : undefined;
  if (t) delete c.tonight;
  const out = playOffWeek(L, (x.playOffs ??= { rounds: [] }), order(x.rows), k, c.name, matchOf(s, c, x, levels, t),
    (h, a, x1, x2, label) => { const home = h === c.name; x.last = [...x.last, { week, vs: home ? a : h, home, us: home ? x1 : x2, them: home ? x2 : x1, comp: "playoffs" as const, round: label }].slice(-8); });
  // You saw how it ended, unless the series went on without you.
  const tie = t && x.playOffs.rounds.at(-1)?.[0];
  if (t && !t.alone && (!t.games || (tie && tie.won[0] + tie.won[1] <= t.from! + t.games.length))) (x.watched ??= []).push("playoffs");
  return out;
}
/** How a match of the play-offs ends; `t` = what you saw of it yourself. */
const matchOf = (s: GameState, c: Club, x: Season, levels: Map<string, number>, t?: Tonight): PlayMatch => (h, a, key, neutral) => {
  const you = h === c.name ? 0 : a === c.name ? 1 : -1, seen = !t || you < 0 ? undefined : t.games ? t.games[Number(key.split(":")[2]) - t.from!] : neutral ? [t.us, t.them] as const : undefined;
  if (seen) return you ? [seen[1], seen[0]] : [seen[0], seen[1]];
  return game(c.sport, rng(s, c, x.no, `po:${key}`), (levels.get(h) ?? 62) - (levels.get(a) ?? 62) + (neutral ? 0 : EDGE));
};

/** Whom a club meets in a round of the national cup: the same draw every time you ask. */
function cupFoe(s: GameState, c: Club, x: Season, at: number) {
  const r = rng(s, c, x.no, `cup:${at}`), all = inCup(s, c, x.no), n = all.length, [lo, hi] = CUP_DRAW[at]!, foe = r.pick(all.slice(Math.floor(n * lo), Math.ceil(n * hi)));
  return { r, foe, home: at < 4 && r.chance(0.5) };
}
/** And in a knock-out round of the cup between countries, when it is no other club of yours. */
function euroFoe(s: GameState, c: Club, eu: EuroRun, no: number, late: number) {
  const r = rng(s, c, no, `euro:${late}`), met = new Set([...eu.games.map((m) => m.vs), ...notFree(s, c, eu, no)]), pool = abroad(c, eu.tier).filter((t) => !met.has(t.name)), foe = winnerOfOther(s, c, eu, no, late) ?? r.pick(pool.slice(0, Math.max(5, 16 - 4 * late)));
  return { r, foe, home: late < 3 && r.chance(0.5) };
}
/** A final that was played on the big screen already. */
function playedTonight(s: GameState, c: Club, comp: "cup" | "euro"): (Match & { through: boolean }) | null {
  const t = c.tonight;
  if (t?.week !== s.week || t.comp !== comp) return null;
  delete c.tonight; if (!t.alone) ((c.season!.watched) ??= []).push(comp);
  return { week: s.week, vs: t.vs, home: false, us: t.us, them: t.them, comp, ...(t.pens !== undefined ? { pens: t.pens } : {}), through: t.pens ?? t.us > t.them };
}
/** One match for a cup, on neutral ground. */
export interface BigNight { comp: "cup" | "euro" | "playoffs"; cup: string; vs: string; /** How much better your team is. */ gap: number; tier?: 1 | 2; /** One match of a series. */ series?: SeriesNight }
/** The match of a final in more matches in which somebody can win the cup. */
export interface SeriesNight { /** Which match it is, from 1. */ no: number; /** Matches won before it, yours first. */ won: [number, number]; /** Matches that win the cup. */ need: number; home: boolean; /** Matches of the weeks before this one, and the points of the ones earlier this week. */ from: number; games: [number, number][] }
/** The final this club plays in so many weeks, when the other team is not yours too. Of a series it is the first match that can decide it, or the next one after the match you saw. */
export function bigNight(s: GameState, c: Club, ahead: number): BigNight | null {
  const x = c.season, w = seasonWeek(c, s.week + ahead), mine = (name: string) => clubs(s).some((o) => o.since !== undefined && o.name === name), L = leagueOf(c), T = topOf(c);
  if (!x || !w || seasonNo(c, s.week + ahead) !== x.no) return null;
  const t = c.tonight?.week === s.week + ahead ? c.tonight : undefined;
  if (t && !t.games) return null;
  const eu = x.euro, last = EURO_ROUNDS.length - 1;
  if (eu && !eu.out && !eu.won && eu.round === last && w === EURO_WEEKS[last] && !drawnFoe(s, c, eu, x.no, last)) { const { foe } = euroFoe(s, c, eu, x.no, last); return mine(foe.name) ? null : { comp: "euro", cup: CONTINENT[T.region!][eu.tier - 1]!, vs: foe.name, gap: abroadLevel(s, c) - foe.rating, tier: eu.tier }; }
  if (x.cup && !x.cup.out && !x.cup.won && x.cup.round === 4 && w === CUP_WEEKS[4]) { const { foe } = cupFoe(s, c, x, 4); return mine(foe.name) ? null : { comp: "cup", cup: T.cup!, vs: foe.name, gap: strength(s, c) - foe.level }; }
  const k = w - leagueWeeks(c), P = L.playOffs;
  if (!P || k < 0) return null;
  const { round } = roundAt(P, k), R = P.rounds[round];
  if (round !== P.rounds.length - 1 || !R) return null;
  // The round before it has to be played first: until then nobody knows who meets whom.
  if (round > 0 && !x.playOffs?.rounds[round - 1]?.every((t) => winnerOf(t, P.rounds[round - 1]!.best))) return null;
  let hit: BigNight | null = null;
  const levels = levelsOf(s, c, x.no), of = (n: string) => levels.get(n) ?? 62;
  if (R.best > 1) {
    const po = structuredClone(x.playOffs ?? { rounds: [] }), was = po.rounds[round]?.[0], me = was ? sideOf(was, c.name) : -1, won: [number, number] = me < 0 ? [0, 0] : [was!.won[me as 0 | 1], was!.won[1 - me]!], from = won[0] + won[1], need = (R.best + 1) / 2, list: { vs: string; home: boolean; us: number; them: number }[] = [];
    playOffWeek(L, po, order(x.rows), k, c.name, matchOf(s, c, x, levels, t), (h, a, p, q) => list.push(h === c.name ? { vs: a, home: true, us: p, them: q } : { vs: h, home: false, us: q, them: p }));
    for (const [i, g] of list.entries()) {
      if (i >= (t?.games!.length ?? 0) && Math.max(...won) === need - 1) return mine(g.vs) ? null : { comp: "playoffs", cup: L.name, vs: g.vs, gap: of(c.name) - of(g.vs) + (g.home ? EDGE : -EDGE), series: { no: from + i + 1, won, need, home: g.home, from, games: list.slice(0, i).map((y) => [y.us, y.them]) } };
      won[g.us > g.them ? 0 : 1]++;
    }
    return null;
  }
  playOffWeek(L, structuredClone(x.playOffs ?? { rounds: [] }), order(x.rows), k, c.name, (h, a) => { if (h === c.name || a === c.name) { const vs = h === c.name ? a : h; hit = { comp: "playoffs", cup: L.name, vs, gap: of(c.name) - of(vs) }; } return [1, 0]; }, () => {});
  return hit && !mine((hit as BigNight).vs) ? hit : null;
}

export type GameEvent = { kind: "cup" | "euro"; what: "through" | "out" | "won" | "group"; round: string; vs?: string; match?: Match; place?: number; /** How many rounds were won before this one. */ step: number } | (PlayOffEvent & { kind: "playoffs" });
/** The matches of this week, in the competition and in the cups. Tells what happened in the cups. */
export function playWeek(s: GameState, c: Club, w: number): GameEvent[] {
  const x = c.season!, out: GameEvent[] = [], me = strength(s, c), L = leagueOf(c), done = roundsBy(c, w - 1), now = roundsBy(c, w), keep = (m: Match) => { x.last = [...x.last, m].slice(-8); };
  if (now > done) { const levels = levelsOf(s, c, x.no); for (let i = done; i < now; i++) { const m = playRound(s, c, x, i, levels, s.week); if (m) keep(m); } }
  playOffs(s, c, x, w, s.week).forEach((ev) => out.push({ ...ev, kind: "playoffs" }));
  const cup = x.cup, at = CUP_WEEKS.indexOf(w);
  if (cup && !cup.out && !cup.won && at === cup.round) {
    const { r, foe, home } = cupFoe(s, c, x, at), m = playedTonight(s, c, "cup") ?? knock(c, r, me - foe.level + (at === 4 ? 0 : home ? EDGE : -EDGE), foe.name, home, s.week, "cup"), { through, ...match } = m;
    cup.games.push(match); keep(match);
    if (!through) cup.out = true; else if (at === 4) cup.won = true; else cup.round++;
    out.push({ kind: "cup", what: !through ? "out" : cup.won ? "won" : "through", round: CUP_ROUNDS[at]!, vs: match.vs, match, step: at });
  }
  const eu = x.euro, day = GROUP_WEEKS.indexOf(w), late = EURO_WEEKS.indexOf(w), mine = abroadLevel(s, c);
  if (eu && day >= 0) {
    const g = eu.group.map((t) => ({ t, level: t.you ? mine : t.rating })), [up, down] = style(c);
    for (const [h, a] of pairs(4, day)) {
      const H = g[h]!, A = g[a]!, [x1, x2] = game(c.sport, rng(s, c, x.no, `group:${day}:${h}`), H.level - A.level + EDGE, H.t.you ? up : A.t.you ? down : 1, H.t.you ? down : A.t.you ? up : 1);
      add(H.t, x1, x2); add(A.t, x2, x1);
      if (H.t.you || A.t.you) { const m: Match = { week: s.week, vs: H.t.you ? A.t.name : H.t.name, home: !!H.t.you, us: H.t.you ? x1 : x2, them: H.t.you ? x2 : x1, comp: "euro" }; eu.games.push(m); keep(m); }
    }
    if (day === 5) { const place = groupTable(eu).findIndex((t) => t.you) + 1; if (place > 2) eu.out = true; out.push({ kind: "euro", what: place > 2 ? "out" : "group", round: "the group", place, step: 0 }); }
  }
  if (eu && late >= 0 && inRound(s, eu, late)) {
    // Two clubs of yours against each other play once: whoever is first here plays it for both.
    const own = eu.games.length === GROUP_WEEKS.length + late ? drawnFoe(s, c, eu, x.no, late) : undefined;
    if (own) {
      const r = rng(s, c, x.no, `euro:${late}`), home = late < 3 && r.chance(0.5), y = own.season!, { through: _, ...m } = knock(c, r, mine - abroadLevel(s, own) + (late === 3 ? 0 : home ? 1 : -1), own.name, home, s.week, "euro", own);
      goOn(eu, x, m, late);
      goOn(y.euro!, y, { ...m, vs: c.name, home: !home && late < 3, us: m.them, them: m.us, ...(m.pens !== undefined ? { pens: !m.pens } : {}) }, late);
    } else if (eu.games.length === GROUP_WEEKS.length + late) {
      const { r, foe, home } = euroFoe(s, c, eu, x.no, late), { through: _, ...match } = playedTonight(s, c, "euro") ?? knock(c, r, mine - foe.rating + (late === 3 ? 0 : home ? 1 : -1), foe.name, home, s.week, "euro");
      goOn(eu, x, match, late);
    }
    const match = eu.games.at(-1)!;
    out.push({ kind: "euro", what: eu.out ? "out" : eu.won ? "won" : "through", round: EURO_ROUNDS[late]!, vs: match.vs, match, step: late + 1 });
  }
  return out;
}
/** The next cup match: which cup, which round, and in how many weeks. */
export function nextCup(s: GameState, c: Club): { cup: string; round: string; weeks: number }[] {
  const x = c.season, w = seasonWeek(c, s.week), L = topOf(c);
  if (!x || w === null) return [];
  const list: { cup: string; round: string; weeks: number }[] = [], mine = x.playOffs && yourTie(L, x.playOffs, c.name);
  if (mine?.in && w < SPORTS[c.sport].weeks) { const at = roundAt(L.playOffs!, w - leagueWeeks(c)), over = winnerOf(mine.tie, mine.best); list.push({ cup: "play-offs", round: over ? L.playOffs!.rounds[at.round]?.name ?? "" : mine.name, weeks: 0 }); }
  if (x.cup && !x.cup.out && !x.cup.won) list.push({ cup: L.cup!, round: CUP_ROUNDS[x.cup.round]!, weeks: CUP_WEEKS[x.cup.round]! - w });
  if (x.euro && !x.euro.out && !x.euro.won) { const g = GROUP_WEEKS.find((k) => k >= w); list.push({ cup: CONTINENT[L.region!][x.euro.tier - 1]!, round: g === undefined ? EURO_ROUNDS[x.euro.round]! : "Group", weeks: (g ?? EURO_WEEKS[x.euro.round]!) - w }); }
  return list.sort((a, b) => a.weeks - b.weeks);
}
