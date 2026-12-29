import { LEAGUES, type SportId } from "./data/clubs";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import type { Club } from "./clubs";
import type { GameState } from "./types";

/**
 * The players of a club you own. Everybody has a rating on one scale for the whole world, a wage, an age and a price. Inside the engine a rating is kept as
 * `lvl`: 62 is a normal player in this competition, so all competitions can use the same sums.
 */
export interface Player {
  id: string; name: string; /** Index in the lines of the sport. */ line: number; age: number;
  lvl: number; /** How good this player can get. */ pot: number;
  /** A week. */ wage: Cents; paid: Cents; since: number; /** Hurt until this week. */ hurt?: number;
  /** Signed by you. */ mine?: boolean; /** A chair who runs the team never sells this player. */ keep?: boolean; /** From your own academy. */ own?: boolean;
}
export interface Line { label: string; one: string; short: string; need: number; squad: number }
const line = (label: string, one: string, short: string, need: number, squad: number): Line => ({ label, one, short, need, squad });
/** Who plays in a sport, from the back to the front. */
export const LINES: Record<SportId, readonly Line[]> = {
  football: [line("Goalkeeper", "goalkeeper", "GK", 1, 2), line("Defenders", "defender", "DEF", 4, 7), line("Midfielders", "midfielder", "MID", 4, 7), line("Attackers", "attacker", "ATT", 2, 4)],
  basketball: [line("Centers", "center", "C", 1, 2), line("Forwards", "forward", "F", 2, 4), line("Guards", "guard", "G", 2, 4)],
  gridiron: [line("Defence", "defender", "DEF", 5, 8), line("Attack", "attacker", "OFF", 5, 8), line("Quarterback", "quarterback", "QB", 1, 2)],
  baseball: [line("Pitchers", "pitcher", "P", 3, 5), line("Catcher", "catcher", "C", 1, 2), line("Infield", "infielder", "IF", 4, 6), line("Outfield", "outfielder", "OF", 3, 5)],
  rugby: [line("Front row", "prop", "FR", 3, 5), line("Forwards", "forward", "FW", 5, 7), line("Halves", "half", "HB", 2, 3), line("Backs", "back", "BK", 5, 7)],
  cricket: [line("Bowlers", "bowler", "BWL", 4, 6), line("Keeper", "keeper", "WK", 1, 2), line("All-rounders", "all-rounder", "ALL", 2, 4), line("Batters", "batter", "BAT", 4, 6)],
  aussie: [line("Backs", "back", "BCK", 4, 6), line("Midfield", "midfielder", "MID", 5, 8), line("Forwards", "forward", "FWD", 4, 6)],
};
/** How a football team stands on the pitch, what it scores more and what it lets in more. */
export type Shape = "4-4-2" | "4-3-3" | "3-5-2" | "5-3-2";
export const SHAPES: Record<Shape, { need: readonly number[]; us: number; them: number; text: string }> = {
  "4-3-3": { need: [1, 4, 3, 3], us: 1.07, them: 1.07, text: "Attack" }, "4-4-2": { need: [1, 4, 4, 2], us: 1, them: 1, text: "Balance" },
  "3-5-2": { need: [1, 3, 5, 2], us: 1.02, them: 1.03, text: "Midfield" }, "5-3-2": { need: [1, 5, 3, 2], us: 0.93, them: 0.92, text: "Defend" },
};
export const needs = (c: Pick<Club, "sport" | "shape">): readonly number[] => (c.sport === "football" ? SHAPES[c.shape ?? "4-4-2"].need : LINES[c.sport].map((l) => l.need));

export const NORMAL = 62, STAR = 74, SETTLE = 12, MAX_SQUAD: Record<SportId, number> = { football: 25, basketball: 13, gridiron: 22, baseball: 22, rugby: 26, cricket: 22, aussie: 24 };
/** Wages rise steeply with quality: ten points better costs two and a half times as much. */
export const STEEP = 0.092;
const BILL = 0.55, BENCH = 6;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** What players are paid follows what a club takes in: a giant pays more for the same player. */
const money = (c: Pick<Club, "league" | "size">) => { const L = LEAGUES[c.league]!; return L.money * 1e6 * c.size ** (L.pay.gap - 1); };
/** What players of a sport weigh together: the first team, and a cheaper bench. */
const heads = (sport: SportId) => { const L = LINES[sport], first = L.reduce((a, l) => a + l.need, 0), all = L.reduce((a, l) => a + l.squad, 0); return first + (all - first) * Math.exp(-STEEP * BENCH); };
/** What a whole squad costs a year in dollars when its first team is this good, and the other way round. */
export const billFor = (c: Pick<Club, "league" | "size">, lvl: number): number => BILL * money(c) * Math.exp(STEEP * (lvl - NORMAL));
export const levelFor = (c: Pick<Club, "league" | "size">, bill: number): number => NORMAL + Math.log(Math.max(bill, 1) / (BILL * money(c))) / STEEP;
/** What a player of this quality is paid a week here. */
export const wageOf = (c: Pick<Club, "league" | "sport" | "size">, lvl: number): Cents => Math.round(cents((BILL * money(c) * Math.exp(STEEP * (lvl - NORMAL))) / heads(c.sport) / 52) / 100_00) * 100_00;
export const rating = (c: Pick<Club, "league">, lvl: number): number => Math.min(97, Math.round(lvl + LEAGUES[c.league]!.norm - NORMAL));
const YEARS = (age: number) => (age <= 21 ? 1.7 : age <= 24 ? 1.55 : age <= 27 ? 1.3 : age <= 29 ? 0.95 : age <= 31 ? 0.6 : age <= 33 ? 0.28 : 0.05);
/** What another club pays: years of wages, more for who is young and still gets better. */
export const priceOf = (c: Pick<Club, "league" | "sport" | "size">, p: Pick<Player, "lvl" | "pot" | "age">): Cents => Math.max(50_000_00, Math.round((wageOf(c, p.age <= 23 ? p.lvl + (p.pot - p.lvl) * 0.6 : p.lvl) * 52 * YEARS(p.age)) / 50_000_00) * 50_000_00);
/** What you get when you sell: the agent and the league take a part. */
export const SELL_PART = 0.9;
export const sellPrice = (c: Pick<Club, "league" | "sport" | "size">, p: Pick<Player, "lvl" | "pot" | "age">): Cents => Math.round(priceOf(c, p) * SELL_PART);
export const squadValue = (c: Pick<Club, "league" | "sport" | "squad" | "size">): Cents => (c.squad ?? []).reduce((a, p) => a + sellPrice(c, p), 0);
/** Dollars a year for all players. */
export const wagesYear = (c: Pick<Club, "squad">): number => ((c.squad ?? []).reduce((a, p) => a + p.wage, 0) / 100) * 52;
export const starsOf = (c: Pick<Club, "squad">): Player[] => (c.squad ?? []).filter((p) => p.lvl >= STAR);

/** Weeks until a new player knows the team. */
export const settling = (s: Pick<GameState, "week">, p: Player): number => (p.own ? 0 : Math.max(0, p.since + SETTLE - s.week));
/** How good a player is this week: new ones still learn how the team plays. */
export const formOf = (s: Pick<GameState, "week">, p: Player): number => p.lvl - (4 * settling(s, p)) / SETTLE;
export const isHurt = (s: Pick<GameState, "week">, p: Player): boolean => (p.hurt ?? 0) > s.week;
/** The first team this week: the best fit players of every line. A gap is filled by a boy from the second team. */
export function firstTeam(s: Pick<GameState, "week">, c: Pick<Club, "squad" | "sport" | "shape">): (Player | null)[][] {
  return needs(c).map((n, i) => { const all = (c.squad ?? []).filter((p) => p.line === i && !isHurt(s, p)).sort((a, b) => formOf(s, b) - formOf(s, a) || a.id.localeCompare(b.id)); return Array.from({ length: n }, (_, k) => all[k] ?? null); });
}
export function teamLevel(s: Pick<GameState, "week">, c: Pick<Club, "squad" | "sport" | "shape">): number {
  const all = firstTeam(s, c).flat();
  return all.reduce((a, p) => a + (p ? formOf(s, p) : NORMAL - 14), 0) / all.length;
}
/** The shape that fits these players best. */
export const bestShape = (s: Pick<GameState, "week">, c: Pick<Club, "squad" | "sport">): Shape => (Object.keys(SHAPES) as Shape[]).map((shape) => ({ shape, x: teamLevel(s, { ...c, shape }) })).reduce((a, b) => (b.x > a.x + 0.05 ? b : a)).shape;

const FIRST = ["Tiago", "Ruben", "Mateo", "Iker", "Jonas", "Lucas", "Moussa", "Karim", "Theo", "Callum", "Declan", "Marcus", "Darius", "Trey", "Kenji", "Haruto", "Sota", "Omar", "Yusuf", "Lachlan", "Cooper", "Milan", "Emil", "Nico", "Andre", "Leon", "Rafa", "Hugo", "Sven", "Ivan", "Amadou", "Diego", "Paulo", "Niels", "Jordan", "Eli"];
const LAST = ["Vidal", "Sorrento", "Okafor", "Lindqvist", "Marchetti", "Duarte", "Verhaegen", "Castro", "Mbaye", "Whitlock", "Rhodes", "Carver", "Hollis", "Tanabe", "Morishita", "Haddad", "Farouk", "Brennan", "Kowalski", "Petrov", "Navarro", "Lemaire", "Osei", "Bergman", "Silva", "Novak", "Almeida", "Janssens", "Keita", "Romero", "Dubois", "Hartley", "Ferrante", "Aydin", "Sakura", "Pereira", "Nilsen", "Diallo"];
export const newName = (rng: Rng, taken: Set<string>): string => { let n = ""; for (let i = 0; i < 20; i++) { n = `${rng.pick(FIRST)} ${rng.pick(LAST)}`; if (!taken.has(n)) break; } taken.add(n); return n; };
const round1 = (x: number) => Math.round(x * 10) / 10;
export const makePlayer = (c: Pick<Club, "league" | "sport" | "size">, id: string, name: string, ln: number, age: number, lvl: number, pot: number, since: number): Player => ({ id, name, line: ln, age, lvl: round1(lvl), pot: round1(Math.max(pot, lvl)), wage: wageOf(c, lvl), paid: 0, since });

/** The squad a club of this strength has: a first team, a bench a little less good, some young and some old. */
export function makeSquad(s: Pick<GameState, "seed" | "week">, c: Pick<Club, "id" | "sport" | "league" | "shape" | "size">, lvl: number, tag = "squad"): Player[] {
  const rng = Rng.fromSeed(s.seed, `${tag}:${c.id}:${s.week}`), names = new Set<string>(), out: Player[] = [], need = needs(c);
  LINES[c.sport].forEach((l, i) => { for (let k = 0; k < l.squad; k++) {
    const first = k < need[i]!, age = first ? rng.int(21, 31) : rng.chance(0.55) ? rng.int(18, 22) : rng.int(24, 33), at = lvl + (first ? rng.range(-3.5, 3.5) : -BENCH + rng.range(-2.5, 2));
    out.push(makePlayer(c, `${c.id}-s${s.week}-${i}${k}`, newName(rng, names), i, age, at, at + (age <= 20 ? rng.range(4, 14) : age <= 23 ? rng.range(1, 8) : 0), s.week - SETTLE));
  } });
  // The first team is as good as asked for.
  const off = lvl - teamLevel(s, { ...c, squad: out });
  for (const p of out) { p.lvl = round1(p.lvl + off); p.pot = round1(Math.max(p.lvl, p.pot + off)); p.wage = wageOf(c, p.lvl); }
  return out;
}

// ───────────────────────── Who would come ─────────────────────────

/** How good the players are who like to come here: more for a big club with fans, a good place and football against the best of other countries. */
export function clubPull(c: Club, teamsIn: number): number {
  return NORMAL + 11 * Math.log(Math.max(0.4, c.size)) + 12 * (c.fans - 0.5) + 6 * (0.5 - (c.place - 1) / Math.max(1, teamsIn - 1)) + (c.euro === 1 ? 3.5 : c.euro ? 2 : 0);
}
const looksAt = (p: Pick<Player, "lvl" | "pot" | "age">) => (p.age <= 21 ? p.lvl + (p.pot - p.lvl) * 0.5 : p.lvl);
export interface Target extends Player { price: Cents; /** Why this player stays away, or null. */ no: string | null; /** Asks more than the usual wage to come. */ more: number }
export const MARKET_WEEKS = 4;
/** Three players for every line who look for a new club: a talent, one in the best years, and one better than you are used to. Others every month. */
export function market(s: GameState, c: Club, teamsIn: number): Target[] {
  const round = Math.floor(s.week / MARKET_WEEKS), rng = Rng.fromSeed(s.seed, `market:${c.id}:${round}`), names = new Set((c.squad ?? []).map((p) => p.name)), pull = clubPull(c, teamsIn), out: Target[] = [];
  LINES[c.sport].forEach((_, i) => ([["talent", 17, 20], ["prime", 22, 27], ["star", 23, 29], ["old", 29, 32]] as const).forEach(([kind, a, b], k) => {
    const skip = rng.next() < (kind === "old" ? 0.55 : kind === "star" ? 0.3 : 0.15), age = rng.int(a, b), lvl = clamp(pull + (kind === "talent" ? rng.range(-13, -5) : kind === "prime" ? rng.range(-3, 3) : kind === "star" ? rng.range(2, 11) : rng.range(-1, 5)), 40, 90), pot = kind === "talent" ? lvl + rng.range(6, 20) : lvl + (age <= 23 ? rng.range(1, 6) : 0), name = newName(rng, names), extra = rng.range(1.02, 1.18);
    if (skip) return;
    const p = makePlayer(c, `${c.id}-${round}-${i}${k}`, name, i, age, lvl, Math.min(pot, 92), s.week);
    if ((c.squad ?? []).some((q) => q.id === p.id) || (c.spent ?? []).some((q) => q.star === p.id)) return;
    const gap = looksAt(p) - pull, more = gap > 2 ? Math.min(1, (gap - 2) * 0.09) : 0, no = gap <= 7 ? null : (LEAGUES[c.league]!.div ?? 1) > 1 && gap <= 11 ? "Wants to play in a higher division" : c.euro !== 1 && gap <= 10.5 && LEAGUES[c.league]!.spots ? "Only wants a club that plays the best of other countries" : c.fans < 0.55 && gap <= 11 ? "Wants a club with more fans" : "Looks for a bigger club";
    out.push({ ...p, wage: Math.round((p.wage * (1 + more)) / 100_00) * 100_00, price: Math.round((priceOf(c, p) * extra) / 50_000_00) * 50_000_00, no, more });
  }));
  return out;
}

// ───────────────────────── A year older ─────────────────────────

/** What a year does to a player of this age, without luck. */
export const yearOf = (p: Pick<Player, "lvl" | "pot">, age: number): number => (age <= 21 ? (p.pot - p.lvl) * 0.36 : age <= 24 ? (p.pot - p.lvl) * 0.32 : age <= 29 ? (p.pot - p.lvl) * 0.15 : age <= 31 ? -1.2 : age <= 33 ? -2.4 : -3.6);
/** The same with a training ground: the young learn faster, the old stay good longer. */
export const trained = (year: number, ground: number): number => year * (year > 0 ? 1 + 0.12 * ground : 1 - 0.12 * ground);
/** The same player some years later. */
export const later = (p: Player, years: number): Player => { let x = p; for (let i = 1; i <= years; i++) x = { ...x, lvl: x.lvl + yearOf(x, p.age + i), age: p.age + i }; return x; };
/** After the season: the young get better, the old get slower, wages follow, and the academy sends its best. Returns who stopped and who came. */
export function nextYear(s: GameState, c: Club): { stopped: Player[]; came: Player[] } {
  const rng = Rng.fromSeed(s.seed, `year:${c.id}:${s.week}`), stopped: Player[] = [], came: Player[] = [];
  for (const p of c.squad ?? []) {
    p.age++;
    p.lvl = round1(clamp(p.lvl + trained(yearOf(p, p.age), c.ground ?? 0) + rng.normal(0, 0.7), 36, 93)); p.pot = Math.max(p.pot, p.lvl);
    p.wage = Math.round((p.wage + wageOf(c, p.lvl)) / 2 / 100_00) * 100_00;
  }
  c.squad = (c.squad ?? []).filter((p) => { if (p.age < 34 || (p.age < 38 && rng.chance(0.55) && p.lvl > NORMAL - 6)) return true; stopped.push(p); return false; });
  const names = new Set(c.squad.map((p) => p.name)), L = LINES[c.sport], count = c.academy >= 2 ? 3 : c.academy === 1 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const short = L.map((l, k) => c.squad!.filter((p) => p.line === k).length / l.squad), ln = short.indexOf(Math.min(...short)), lvl = NORMAL - 12 + 2 * c.academy + rng.range(-2, 4);
    const p = { ...makePlayer(c, `${c.id}-a${s.week}-${i}`, newName(rng, names), ln, rng.int(17, 19), lvl, lvl + rng.range(4, 11) + 2.5 * c.academy, s.week), own: true };
    c.squad.push(p); came.push(p);
  }
  return { stopped, came };
}
