import { powerBill } from "./links";
import { cheap, hard } from "./crisisdata";
import { perkOf } from "./aiperks";
import { contestBlocked, takenBack } from "./contest";
import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { CLUBS, CONTINENT, CUP_MONEY, LEAGUES, OLD_MONEY, type ClubDef, type League, type SportId } from "./data/clubs";
import { CUP_ROUNDS, EURO_ROUNDS, closeSeason, landOf, leagueWeeks, seat, divisions, leagueTable, newSeason, others, playWeek, playedOf, roundsIn, seasonNo, seasonWeek, teamsIn, teamsOf, topOf, yourRow, type GameEvent, type Past, type Season } from "./clubGames";
import { MAX_SQUAD, NORMAL, SETTLE, SHAPES, STAR, STEEP, bestShape, billFor, levelFor, later, makeSquad, market, needs, nextYear, rating, sellPrice, squadValue, starsOf, teamLevel, wageOf, wagesYear, type Player, type Shape, type Target } from "./squad";
import { gapOf } from "./economy";
import { groupMoney, managersPay } from "./groupCash";
import { payTaxNow } from "./finance";
import { finishNight } from "./bigmatch";
import { cutRibbon } from "./stage";
import { remember } from "./trophies";
import { bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, FIND_WEEKS, type Boss, type MakeEntity } from "./sisters";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Sports clubs. Every city has three, in the sports people love there. You take over a whole club, with a real squad (`squad.ts`), and it plays a whole
 * competition and the cups (`clubGames.ts`). A chair runs it day to day, or you do it yourself.
 * Money alone does not win: wages may be a part of what the club takes in, great players only come to a great club, and new ones need time.
 */
export type ClubBudget = "low" | "fair" | "big" | "top";
export type TicketPrice = "low" | "fair" | "high";
export type ChairStyle = "winner" | "builder" | "saver";
type Pnl = Partial<Record<Account, Cents>>;

export const SPORTS: Record<SportId, {
  label: string; /** Points or goals. */ low: boolean; draw: boolean; indoor: boolean;
  /** First week of the season in the year, and how many weeks it takes. */ start: number; weeks: number;
  /** Home games in a season. */ home: number;
}> = {
  football: { label: "Football", low: true, draw: true, indoor: false, start: 32, weeks: 40, home: 24 },
  basketball: { label: "Basketball", low: false, draw: false, indoor: true, start: 41, weeks: 34, home: 40 },
  gridiron: { label: "American football", low: false, draw: false, indoor: false, start: 35, weeks: 22, home: 11 },
  baseball: { label: "Baseball", low: true, draw: false, indoor: false, start: 13, weeks: 28, home: 80 },
  rugby: { label: "Rugby", low: false, draw: true, indoor: false, start: 35, weeks: 36, home: 16 },
  cricket: { label: "Cricket", low: false, draw: true, indoor: false, start: 38, weeks: 26, home: 14 },
  aussie: { label: "Australian football", low: false, draw: true, indoor: false, start: 11, weeks: 28, home: 13 },
};

/** Wages may be this part of what the club takes in. Up to a quarter more is possible, but the league asks the same amount again as a fine. */
export const WAGE_CAP = 0.7, WAGE_OVER = 1.25;
/** A new owner gets half a year from the league to bring the wages down. */
export const NO_FINE_WEEKS = 26;
/** What the chair aims for: the part of the income that goes to players, and what you add yourself for new ones, as a part of a normal year. */
export const CLUB_BUDGETS: Record<ClubBudget, { label: string; share: number; gift: number }> = { low: { label: "Careful", share: 0.5, gift: 0 }, fair: { label: "Normal", share: 0.6, gift: 0 }, big: { label: "Big", share: WAGE_CAP, gift: 0.04 }, top: { label: "All in", share: 0.86, gift: 0.14 } };
export const CLUB_TICKETS: Record<TicketPrice, { label: string; x: number; crowd: number; fans: number }> = { low: { label: "Low", x: 0.8, crowd: 1.16, fans: 0.06 }, fair: { label: "Normal", x: 1, crowd: 1, fans: 0 }, high: { label: "High", x: 1.25, crowd: 0.86, fans: -0.08 } };
export const CHAIR_STYLES: Record<ChairStyle, { label: string; text: string }> = {
  winner: { label: "Wants trophies", text: "Pays players all the league allows. Titles and fans, less profit." },
  builder: { label: "Builds for later", text: "Young players, a better academy and a bigger stadium. Slow, but the club grows most." },
  saver: { label: "Watches the money", text: "Low wages, sells players at their best. Most profit, fewer titles." },
};

/** A player who left, and would still come back for the same money. */
export interface Gone { player: Player; price: Cents; week: number }
export interface Match { week: number; vs: string; home: boolean; us: number; them: number; /** Not in the competition but in a cup or the play-offs. */ comp?: "cup" | "euro" | "playoffs"; /** The round of the play-offs. */ round?: string; /** Won or lost on penalties. */ pens?: boolean }
export interface ClubMove { week: number; name: string; line: number; lvl: number; price: Cents; came: boolean }
export interface ClubWeek { week: number; sales: Cents; profit: Cents; fans: number; place: number }
export interface Chair extends Boss { style: ChairStyle }
export interface Club {
  id: string; city: CityId; sport: SportId; league: string; name: string; color: string;
  /** 1 is a normal club of its competition. A club that wins grows, season after season. */ size: number;
  /** Strength of a team that is not yours; 62 is a normal team. Yours has a squad. */ level: number;
  /** 0..1: how much the city loves the club. */ fans: number;
  seats: number; /** 0..3 */ academy: number; /** Training ground, 0..3. */ ground?: number; /** Where the last season ended, 1 = champion. */ place: number;
  /** Good enough last season to play clubs of other countries: 1 in the cup of the champions, 2 in the one behind it. */ euro?: 1 | 2;
  /** What the owners ask above the normal price, and whether they look for a buyer. */ mark: number; eager?: number; /** The rival it belongs to; and your price, while you win a bidding. */ mogul?: string; hammer?: Cents;
  since?: number; paid?: Cents; /** The rival you outbid for it. */ from?: string; /** No fine for the wages before this week. */ free?: number;
  budget: ClubBudget; tickets: TicketPrice; /** The name of your own company on the shirts instead of a sponsor's. */ ownShirt?: boolean;
  squad?: Player[]; /** What the players were worth when you came: only what you add makes the club worth more. */ base?: Cents;
  /** How a football team stands on the pitch. */ shape?: Shape;
  chair?: Chair | null; /** May the chair build with what the club earned? */ purse: boolean; /** The chair runs the team: buys, sells and picks how it stands. Else all of that is up to you. */ runs?: boolean; /** Who the chair bought and sold, newest first. */ moves?: ClubMove[]; /** Spent and got back in the past year. */ spent?: { week: number; cost: Cents; star?: string; /** Paid by you: not from what the chair may spend. */ mine?: boolean }[];
  gone?: Gone[]; /** You set these yourself, also when there is a chair. */ myBudget?: boolean; myTickets?: boolean; myShape?: boolean;
  works?: { what: ClubWorks; weeksLeft: number };
  season?: Season; /** The season before this one, with all its finals. */ past?: Past; titles: { week: number; name: string }[]; /** Prize money of the past year. */ prizes?: { week: number; what: PrizeFor; sum: Cents }[];
  history: ClubWeek[]; districtId: string; lot?: string;
  /** The final of this week, when you played it yourself. */ tonight?: import("./bigmatch").Tonight;
}
export interface SportGroup { companyId: string; founded: number; /** Money of the group goes into stadiums, academies and training grounds too, where a chair may build. */ helps?: boolean }

/** What the builders can make bigger or better. */
export type ClubWorks = "seats" | "academy" | "ground";
export type ClubDecision =
  | { type: "foundSports"; name: string } | { type: "buyClub"; clubId: string } | { type: "sellClub"; clubId: string }
  | { type: "setSports"; helps?: boolean; /** One aim for every club where the chair runs the team; or every chair picks for their own club again. */ budget?: ClubBudget | "chairs" }
  | { type: "setClub"; clubId: string; budget?: ClubBudget; tickets?: TicketPrice; shape?: Shape; ownShirt?: boolean; purse?: boolean; /** The chair takes over the team, or gives it back to you. */ runs?: boolean; /** The chair never sells this player. */ keep?: { id: string; on: boolean }; /** Give this back to the chair. */ chairSets?: "budget" | "tickets" | "shape" }
  | { type: "buildClub"; clubId: string; what: ClubWorks } | { type: "signPlayer"; clubId: string; playerId: string } | { type: "sellPlayer"; clubId: string; playerId: string } | { type: "returnPlayer"; clubId: string; playerId: string }
  | { type: "hireChair"; clubId: string; bossId: string } | { type: "fireChair"; clubId: string };

export const SPORTS_MIN_VALUE: Cents = cents(100_000_000);
export const CLUB_TAX = 0.02, MAX_ACADEMY = 3, SEAT_WEEKS = 24, ACADEMY_WEEKS = 16, MAX_GROUND = 3, GROUND_WEEKS = 10, SEAT_STEP = 0.2;
/** Every step of the training ground takes away this part of the injuries. */
export const FEWER_HURT = 0.2;
const STAFF = 0.16, STADIUM = 0.09, MOST_STARS = 4;

export const leagueOf = (c: Pick<Club, "league">): League => LEAGUES[c.league]!;
/** The chair buys and sells the players here; else nobody comes or goes without you. */
export const chairRuns = (c: Pick<Club, "chair" | "runs">): boolean => !!c.chair && !!c.runs;
export const clubs = (s: GameState): Club[] => Object.values(s.clubs ?? {});
export const myClubs = (s: GameState): Club[] => clubs(s).filter((c) => c.since !== undefined);
export const sportCo = (s: GameState): Entity | undefined => (s.sportGroup ? s.entities[s.sportGroup.companyId] : undefined);
/** Your club in the same country and sport: nobody may own two that can play each other, now or after one goes up. */
export const sameLeague = (s: GameState, c: Club): Club | undefined => myClubs(s).find((x) => landOf(x.league) === landOf(c.league) && x.id !== c.id);

/** What a normal club of the competition takes in a year, in dollars, and what a club of this size does. */
const leagueYear = (c: Pick<Club, "league">) => leagueOf(c).money * 1e6;
/** The national cup pays the same to everybody. */
const cupYear = (c: Pick<Club, "league">) => topOf(c).money * 1e6;
const yearly = (c: Pick<Club, "league" | "size">) => leagueYear(c) * c.size ** leagueOf(c).pay.gap;
/** What a normal ticket costs at this club: more in a rich competition. */
export const clubTicket = (c: Pick<Club, "league" | "sport" | "size">): number => Math.max(2, Math.round((yearly(c) * leagueOf(c).pay.from[0]) / (SPORTS[c.sport].home * leagueOf(c).pay.seats * c.size * 0.86)));
/** Seats of a normal stadium for this club: full, they bring the tickets' part of a normal year. */
export const normalSeats = (c: Pick<Club, "league" | "size" | "sport">): number => Math.max(2000, Math.round((leagueOf(c).pay.seats * c.size) / 500) * 500);

/** A white shirt does not show on the map: then the second colour. */
const mapColor = (kit: { a: string; b: string }) => (parseInt(kit.a.slice(1, 3), 16) + parseInt(kit.a.slice(3, 5), 16) + parseInt(kit.a.slice(5, 7), 16) > 640 ? kit.b : kit.a);
/** Strength a club of this size can pay for. */
const homeLevel = (c: Pick<Club, "size">) => clamp(NORMAL + 1 + Math.log(c.size) / STEEP, 50, 78);
/** The clubs of every city, the same for the same game. */
export function ensureClubs(s: GameState): void {
  if (s.clubs) return;
  s.clubs = {};
  addClubs(s);
  for (const c of clubs(s)) settle(c, Math.round(usualPlace(s, c, c.level)));
}
function addClubs(s: GameState): void {
  for (const city of Object.keys(CITIES) as CityId[]) CLUBS[city].forEach(({ name, sport, league, size, kit }, i) => {
    const id = `${city}-club${i + 1}`;
    if (s.clubs![id]) return;
    const rng = Rng.fromSeed(s.seed, `club:${id}`), level = Math.round(clamp(homeLevel({ size }) + rng.range(-3, 3), 50, 77) * 10) / 10, base = { league, size, sport };
    s.clubs![id] = {
      id, city, sport, league, name, size, color: mapColor(kit), level, fans: Math.round((rng.range(0.36, 0.56) + 0.1 * (size - 1)) * 100) / 100, seats: Math.round((normalSeats(base) * rng.range(0.85, 1.05)) / 500) * 500, academy: rng.chance(0.35) ? 1 : 0, place: 1,
      mark: Math.round(rng.range(0.92, 1.1) * 100) / 100, ...(rng.chance(0.3) ? { eager: s.week + rng.int(12, 40) } : {}), budget: "fair", tickets: "fair", purse: true, titles: [], history: [], districtId: `${city}:${i === 1 ? "university" : "residential"}`,
    };
  });
}
/** Which cup between countries this place is good for. */
export const euroFor = (c: Pick<Club, "league">, place: number): 1 | 2 | undefined => { const x = leagueOf(c).spots; return !x ? undefined : place <= x[0] ? 1 : place <= x[0] + x[1] ? 2 : undefined; };
/** How many go up and down at the end of a season in this competition. */
export const upFrom = (c: Pick<Club, "league">): number => { const all = divisions(c.league), i = all.indexOf(leagueOf(c)); return i > 0 ? all[i - 1]!.down ?? 0 : 0; };
export const downFrom = (c: Pick<Club, "league">): number => leagueOf(c).down ?? 0;
/** Where a season ended, and whether that is good enough for a cup between countries. */
function settle(c: Club, place: number): void { c.place = clamp(place, 1, teamsIn(c)); const euro = euroFor(c, c.place); if (euro) c.euro = euro; else delete c.euro; }

// ───────────────────────── The team ─────────────────────────

/** What the chair and the academy add to the players. */
const coaching = (skill: number, academy: number) => 4 * skill - 1 + 0.7 * academy;
/** The team as it plays now: its players who are fit, and who leads the club. */
export const strength = (s: GameState, c: Club): number => (c.squad ? teamLevel(s, c) + coaching(c.chair?.skill ?? 0, c.academy) + perkOf(s.ai, "coach") : c.level);
/** The same without new players who still have to learn, and with everybody fit. */
const LATER = { week: 1e9 };
const ideal = (c: Pick<Club, "squad" | "sport" | "shape">, squad: Player[]) => teamLevel(LATER, { ...c, squad });
/** Strength as people see it: a rating on the scale of the whole world. */
export const teamRating = (s: GameState, c: Club): number => rating(c, strength(s, c));
/** The place a team of this strength usually ends in, not rounded: one more for every team that is likely better. */
export function usualPlace(s: GameState, c: Club, level: number): number {
  return 1 + others(s, c, null).reduce((a, x) => a + 1 / (1 + Math.exp((level - x.level) / 2.1)), 0);
}
/** Where it stands now: in the table, or where the last season ended. */
export const placeNow = (s: GameState, c: Club): number => { const y = yourRow(c); return y && playedOf(y) ? leagueTable(s, c).findIndex((r) => r.you) + 1 : c.place; };
/** How the fans see it: the table after two matches says little, so last season counts until a quarter is played. */
const placeFelt = (s: GameState, c: Club): number => { const y = yourRow(c), part = y ? Math.min(1, (playedOf(y) / roundsIn(c)) * 4) : 0; return c.place + (placeNow(s, c) - c.place) * part; };

// ───────────────────────── What a club earns ─────────────────────────

type Try = Partial<Pick<Club, "fans" | "tickets" | "seats" | "academy" | "place" | "ownShirt" | "euro">> & { skill?: number; strength?: number; /** Dollars a year for players. */ wages?: number; stars?: number; /** The week as it really is: bad times in the world count. */ now?: boolean };
/** Part of the seats that would be taken if there were enough of them. */
export function crowd(s: GameState, c: Club, t: Try = {}): number {
  const fans = t.fans ?? c.fans, st = t.strength ?? strength(s, c), T = CLUB_TICKETS[t.tickets ?? c.tickets];
  return (0.46 + 0.7 * fans + 0.012 * (st - NORMAL)) * T.crowd * clamp(1 + 0.03 * gapOf(s, c.city), 0.93, 1.05) * (normalSeats(c) / (t.seats ?? c.seats));
}
/** What a cup between countries pays, in dollars. Every win in the group, every round, and more for a country with a big television market. */
const euroMoney = (c: Pick<Club, "league">, tier: 1 | 2) => { const L = topOf(c), M = CUP_MONEY[L.region!][tier - 1]!; return { start: (M.start + M.market * (L.pay.market ?? 0)) * 1e6, win: M.win * 1e6, rounds: M.rounds.map((x) => x * 1e6) }; };
/** How often a club gets that far. */
const FAR = [0.6, 0.3, 0.15, 0.07, 0.035];
/** What a season in a cup between countries usually brings, in dollars. */
const euroYear = (c: Pick<Club, "league">, euro: 1 | 2 | undefined): number => { if (!euro || !topOf(c).region) return 0; const M = euroMoney(c, euro); return M.start + 3 * M.win + M.rounds.reduce((a, x, i) => a + x * FAR[i]!, 0); };
/** Prize money at the end of a season, in dollars: the same for a big and a small club. */
const placePay = (c: Pick<Club, "league">, place: number): number => { const { first, slope, runs } = leagueOf(c).pay, n = teamsIn(c); return leagueYear(c) * (runs ? runs[place <= 2 ? place - 1 : place <= 4 ? 2 : place <= 8 ? 3 : place <= 16 ? 4 : 9] ?? 0 : first * ((n + 1 - place) / n) ** (slope ?? 2)); };
/** The part of the television money that is paid by place instead of every week. */
const byPlace = (c: Pick<Club, "league">): number => { const { first, slope, runs } = leagueOf(c).pay, n = teamsIn(c); return runs ? 0 : leagueYear(c) * first * (slope === 1 ? (n + 1) / (2 * n) : ((n + 1) * (2 * n + 1)) / (6 * n * n)); };
/** A whole year of the club, week by week the same: what comes in, what goes out, before tax. */
export function clubYear(s: GameState, c: Club, t: Try = {}) {
  const S = SPORTS[c.sport], Y = yearly(c), fans = t.fans ?? c.fans, place = t.place ?? c.place, skill = t.skill ?? (c.since !== undefined ? c.chair?.skill ?? 0 : 0.5), seats = t.seats ?? c.seats, own = t.ownShirt ?? c.ownShirt, n = teamsIn(c);
  const full = Math.min(0.99, crowd(s, c, t)), down = t.now ? hard(s, "sports") : 1, tickets = seats * full * S.home * clubTicket(c) * CLUB_TICKETS[t.tickets ?? c.tickets].x * down;
  // Television money is shared: a giant gets more, but not as much more as it is bigger. Sponsors make up the rest.
  const P = leagueOf(c).pay, [, fTv, fSp, fSh] = P.from, all = leagueYear(c) * fTv * c.size ** (P.gap / 2), rest = Math.max(0.2 * Y, Y * (fTv + fSp + fSh) - all) / (fSp + fSh);
  const tv = Math.max(0.3 * all, all - byPlace(c)) * (1.12 - (0.24 * (place - 1)) / (n - 1)), sponsors = rest * fSp * (1 + 0.08 * gapOf(s, c.city)) * (0.45 + 1.1 * fans) * (0.88 + 0.24 * skill) * (own ? 0.55 : 1) * (0.5 + 0.5 * down), shirts = rest * fSh * (0.3 + 1.4 * fans) * (1 + 0.05 * Math.min(MOST_STARS, t.stars ?? starsOf(c).length));
  const sales = tickets + tv + sponsors + shirts, prizes = placePay(c, Math.round(place)) + euroYear(c, "euro" in t ? t.euro : c.euro), /* The league looks at a normal year, so bad times alone never cost you a fine. */ cap = WAGE_CAP * (sales + (tickets * (1 - down)) / down + (sponsors * (0.5 - 0.5 * down)) / (0.5 + 0.5 * down) + prizes);
  const players = t.wages ?? (c.squad ? wagesYear(c) : Math.min(cap, billFor(c, c.level - coaching(0.5, c.academy)))), fine = t.wages === undefined && s.week < (c.free ?? 0) ? 0 : Math.max(0, players - cap), staff = STAFF * (0.35 * Y + 0.65 * sales), stadium = Y * STADIUM * (0.4 + 0.6 * (seats / normalSeats(c))), academy = Y * (0.012 * (t.academy ?? c.academy) + 0.006 * (c.ground ?? 0)), bonus = BONUS * prizes;
  return { tickets, tv, sponsors, shirts, players, fine, staff, stadium, academy, bonus, sales, prizes, cap, costs: players + fine + staff + stadium + academy + bonus, full };
}
export type PrizeFor = "league" | "cup" | "euro";
/** What the players get of all prize money, as a bonus. */
export const BONUS = 0.35;
/** Prize money at the end of a season. */
export const prizeFor = (c: Pick<Club, "league">, place: number): Cents => Math.round(cents(placePay(c, place)) / 100_00) * 100_00;
/** Prize money of the national cup, as a part of a normal year in this competition: it is about the honour. */
const CUP_PRIZE = [0.001, 0.0015, 0.003, 0.0045, 0.01];
const sumOf = (x: readonly number[]) => x.reduce((a, v) => a + v, 0);
/** What there is to win this season: for the first three places and the last, and for who wins every match of a cup. */
export function toWin(c: Club): { league: Cents[]; last: Cents; cup: Cents; /** Only for taking part, and for winning everything. */ euro: { start: Cents; most: Cents } | null } {
  const tier = c.season?.euro?.tier ?? c.euro, M = tier && topOf(c).region ? euroMoney(c, tier) : null;
  return { league: [1, 2, 3].map((p) => prizeFor(c, p)), last: prizeFor(c, teamsIn(c)), cup: topOf(c).cup ? cents(cupYear(c) * sumOf(CUP_PRIZE)) : 0, euro: M ? { start: cents(M.start), most: cents(M.start + 6 * M.win + sumOf(M.rounds)) } : null };
}
/** What the club won in the past year. */
export const wonLately = (s: GameState, c: Club, what?: PrizeFor): Cents => (c.prizes ?? []).filter((x) => x.week >= s.week - 52 && (!what || x.what === what)).reduce((a, x) => a + x.sum, 0);
const gotPrize = (s: GameState, c: Club, what: PrizeFor, sum: Cents) => { c.prizes = [...(c.prizes ?? []).filter((x) => x.week >= s.week - 52), { week: s.week, what, sum }]; };

/** Wages a week, the most the league allows without a fine, and the very most. */
export function wageRoom(s: GameState, c: Club): { now: Cents; cap: Cents; most: Cents; fine: Cents; /** Weeks without a fine for a new owner. */ free: number } {
  const y = clubYear(s, c, { now: true }), wk = (x: number) => cents(x / 52);
  return { now: wk(y.players), cap: wk(y.cap), most: wk(y.cap * WAGE_OVER), fine: wk(y.fine), free: Math.max(0, (c.free ?? 0) - s.week) };
}

/** Where the love of the city goes with these results, prices and people. */
export function fansGoal(s: GameState, c: Club, t: Try = {}): number {
  const place = t.place ?? placeFelt(s, c), lately = c.titles.filter((x) => s.week - x.week < 104).length;
  return clamp(0.2 + 0.41 * (1 - (place - 1) / (teamsIn(c) - 1)) + CLUB_TICKETS[t.tickets ?? c.tickets].fans + 0.07 * (t.skill ?? c.chair?.skill ?? 0) + 0.018 * Math.min(MOST_STARS, t.stars ?? starsOf(c).length) + 0.015 * (t.academy ?? c.academy) + 0.04 * (("euro" in t ? t.euro : c.euro) ? (t.euro ?? c.euro) === 1 ? 1 : 0.6 : 0) + 0.03 * Math.min(2, lately), 0.08, 0.95);
}

/** Where a club stands after a few years when this part of its income goes to players. Better players bring more income, and that pays for better players. */
function ahead(s: GameState, c: Club, share: number, t: { tickets?: TicketPrice; academy?: number; skill?: number } = {}) {
  const academy = t.academy ?? c.academy, skill = t.skill ?? c.chair?.skill ?? 0, tickets = t.tickets ?? c.tickets;
  let place = c.place, fans = c.fans, level = c.squad ? strength(s, c) : c.level, wages = 0;
  for (let i = 0; i < 8; i++) {
    const euro = euroFor(c, Math.round(place)), stars = clamp((level - 66) / 2, 0, MOST_STARS), y = clubYear(s, c, { tickets, academy, skill, place, fans, strength: level, euro, stars, wages: 0 });
    wages = (y.cap / WAGE_CAP) * share; level = (level + levelFor(c, wages) + coaching(skill, academy)) / 2; place = (place + usualPlace(s, c, level)) / 2; fans = fansGoal(s, c, { tickets, academy, skill, place, euro, stars });
  }
  const euro = euroFor(c, Math.round(place)), y = clubYear(s, c, { tickets, academy, skill, place, fans, strength: level, euro, stars: clamp((level - 66) / 2, 0, MOST_STARS), wages });
  return { level, place, fans, y, year: y.sales + y.prizes - y.costs };
}
/** What new players cost a year above what sold ones bring: they get older. */
const RENEW = 0.05;
/** The same for a club of yours, by its academy: the talents of a good one are sold for more than the new players cost. */
const RENEWS = [0.05, 0.035, -0.01, -0.06];
/** Where the club stands after a few years with this budget for players: strength, the usual place, and what a week brings after tax. */
export function budgetAhead(s: GameState, c: Club, budget: ClubBudget): { strength: number; place: number; week: Cents } {
  const B = CLUB_BUDGETS[budget], a = ahead(s, c, B.share), gift = c.chair && !c.myBudget && budget === c.budget ? 0 : B.gift;
  return { strength: rating(c, a.level), place: Math.round(a.place), week: Math.round(cents(afterTax(c.city, a.year - (RENEWS[c.academy]! + gift) * yearly(c) - ((c.chair?.salaryWeek ?? 0) * 52) / 100) / 52)) };
}
/** What all clubs with a chair who runs the team bring together after a few years with one aim, and how many of them usually end first. */
export function clubsAhead(s: GameState, budget: ClubBudget | "chairs" | "now"): { week: Cents; first: number; of: number } {
  const list = myClubs(s).filter(chairRuns).map((c) => {
    const t: Club = { ...c };
    if (budget === "chairs") { delete t.myBudget; chairSets(s, t); } else if (budget !== "now") { t.budget = budget; t.myBudget = true; }
    return budgetAhead(s, t, t.budget);
  });
  return { week: list.reduce((a, x) => a + x.week, 0), first: list.filter((x) => x.place === 1).length, of: list.length };
}
/** Weeks before the books of a club say what a year brings: until then it is what to expect. */
const A_YEAR = 52;
export interface ClubBooks { /** Everything that came in, prize money too. */ income: Cents; prizes: Cents; players: Cents; staff: Cents; stadium: Cents; left: Cents; /** Of a real year, not what to expect. */ real: boolean }
/** Where the money of a whole year goes: a year is the only fair measure, because tickets come in the season and prize money at the end of it. */
export function clubBooks(s: GameState, list: Club[]): ClubBooks {
  const T: ClubBooks = { income: 0, prizes: 0, players: 0, staff: 0, stadium: 0, left: 0, real: true };
  for (const c of list) {
    const y = clubYear(s, c), boss = ((c.chair?.salaryWeek ?? 0) * 52) / 100, h = c.history.slice(-A_YEAR), real = h.length >= A_YEAR;
    const prizes = real ? (c.prizes ?? []).filter((x) => x.week >= s.week - A_YEAR).reduce((a, x) => a + x.sum, 0) : cents(y.prizes), income = prizes + (real ? h.reduce((a, x) => a + x.sales, 0) : cents(y.sales)), left = real ? h.reduce((a, x) => a + x.profit, 0) : income - cents(y.costs + boss);
    const players = y.players + y.fine + y.bonus, staff = y.staff + boss, all = y.costs + boss, out = income - left;
    T.income += income; T.prizes += prizes; T.left += left; T.players += Math.round((out * players) / all); T.staff += Math.round((out * staff) / all); if (!real) T.real = false;
  }
  T.stadium = T.income - T.left - T.players - T.staff;
  return T;
}
/** What the club brings in an average week of the year, with its prize money. */
export const clubResult = (s: GameState, c: Club): Cents => Math.round(clubBooks(s, [c]).left / A_YEAR);
const afterTax = (city: CityId, x: number) => x - Math.max(0, x) * CITIES[city].corporateTax;
/** Per week, after tax: as it runs today, and after about two seasons with a good chair and an academy. */
export function clubForecast(s: GameState, c: Club) {
  // The day you take it over: with these players, and nobody in the chair yet.
  const day: Club = { ...c, chair: null, since: s.week, free: s.week + 1 }; if (!c.squad) takeSquad(s, day);
  const now = clubYear(s, day), today = Math.round(cents(afterTax(c.city, now.sales - now.costs + now.prizes) / 52)), academy = Math.max(2, c.academy);
  const best = laterOf(s, c), ask = clubAsk(s, c);
  let fix = 0; for (let a = c.academy; a < academy; a++) fix += buildCost(c, "academy", a);
  return { today, later: best.week, worthLater: best.worth, placeLater: best.place, total: ask + Math.round(ask * CLUB_TAX), fix };
}
/** What a club can bring after about two seasons with a good chair and an academy. */
function laterOf(s: GameState, c: Club): { week: Cents; worth: Cents; place: number } {
  const skill = Math.max(0.7, c.chair?.skill ?? 0), academy = Math.max(2, c.academy);
  const later = (["low", "fair", "big"] as const).flatMap((budget) => (["fair", "high"] as const).map((tickets) => { const a = ahead(s, c, CLUB_BUDGETS[budget].share, { tickets, academy, skill }); return { week: Math.round(cents(afterTax(c.city, a.year - RENEW * yearly(c)) / 52)), worth: worthOf(c, a.y.sales + 0.5 * a.y.prizes, a.fans), place: Math.round(a.place) }; }));
  return later.reduce((a, x) => (x.week * 52 * 10 + x.worth > a.week * 52 * 10 + a.worth ? x : a));
}
/** Buyers pay for what a club takes in, not for what it earns: more for one the whole city loves, and for a famous one. */
const worthOf = (c: Pick<Club, "size">, sales: number, fans: number): Cents => Math.round(cents(sales * (1.05 + 1.5 * fans + 0.4 * (c.size - 1))) / 100_000_00) * 100_000_00;
/** What a buyer pays: for the club, and for the players you added or took away. A buyer brings a chair of their own: who is in the chair today does not change the price. */
export const clubWorth = (s: GameState, c: Club): Cents => { const y = clubYear(s, c, { skill: 0.5 }), club = worthOf(c, y.sales + 0.5 * y.prizes, c.fans); return Math.max(Math.round(club * 0.3), club + (c.squad ? squadValue(c) - (c.base ?? 0) : 0)); };
export function clubAsk(s: GameState, c: Club): Cents {
  if (c.hammer !== undefined) return c.hammer;
  // Who sells a club that can play against the best of other countries knows what that brings.
  const least = c.since === undefined && leagueOf(c).spots ? laterOf(s, c).week * 52 * CLUB_YEARS : 0;
  return Math.round((Math.max(clubWorth(s, c) * (c.eager !== undefined || c.mogul ? 1 : 1.18), least) * c.mark * (c.mogul ? RIVAL_ASKS : 1) * cheap(s, "sports")) / 100_000_00) * 100_000_00;
}
/** The price of a club is at least this many years of what it can earn. */
const CLUB_YEARS = 7.5;
/** A rival only sells for far too much. */
const RIVAL_ASKS = 1.6;

/** The next step of the stadium, the academy or the training ground. */
export const buildCost = (c: Club, what: ClubWorks, academy = c.academy): Cents => Math.round(cents(what === "seats" ? normalSeats(c) * SEAT_STEP * clubTicket(c) * SPORTS[c.sport].home * 5.2 * Math.sqrt(CITIES[c.city].constructionIndex) : what === "ground" ? yearly(c) * (0.03 + 0.02 * (c.ground ?? 0)) : yearly(c) * (0.05 + 0.03 * academy)) / 10_000_00) * 10_000_00;
/** What a bigger stadium adds a week after tax: nothing as long as there are empty seats. */
export const seatsGain = (s: GameState, c: Club): Cents => { const a = clubYear(s, c), b = clubYear(s, c, { seats: nextSeats(c) }); return Math.round(cents(afterTax(c.city, b.sales - b.costs - a.sales + a.costs) / 52)); };
/** A chair builds a bigger stadium when it is earned back in this many years. */
export const STADIUM_YEARS = 12;
/** What it does in the long run. A club that takes in more is worth more too, and only the rest of the price has to be earned back. */
export function seatsPlan(s: GameState, c: Club): { cost: Cents; gain: Cents; worth: Cents; years: number } {
  const cost = buildCost(c, "seats"), gain = seatsGain(s, c), worth = Math.max(0, worthOf(c, clubYear(s, c, { seats: nextSeats(c) }).sales, c.fans) - worthOf(c, clubYear(s, c).sales, c.fans));
  return { cost, gain, worth, years: gain > 0 ? Math.max(0, cost - worth) / (gain * 52) : Infinity };
}
/** A full stadium of a club where a chair may build, that is worth making bigger. */
export const wantsSeats = (s: GameState, c: Club): boolean => !!c.chair && c.purse && !c.works && !biggest(c) && clubYear(s, c).full > 0.985 && seatsPlan(s, c).years <= STADIUM_YEARS;
export const biggest = (c: Club): boolean => nextSeats(c) > normalSeats(c) * 2.05;
/** Money of the group in one building of a club at most. */
export const groupHelp = (s: GameState): Cents => (s.sportGroup?.helps ? Math.max(0, Math.round(groupMoney(s) * 0.1)) : 0);
export const nextSeats = (c: Club): number => c.seats + Math.round((normalSeats(c) * SEAT_STEP) / 500) * 500;

// ───────────────────────── Players come and go ─────────────────────────

/** Who would like to come this month. */
export const playersForSale = (s: GameState, c: Club): Target[] => market(s, c, teamsIn(c));
/** What a player would add to the first team, once at home here. */
export const addsNow = (c: Club, p: Player): number => { const all = c.squad ?? [], rest = all.filter((x) => x.id !== p.id); return ideal(c, [...rest, p]) - ideal(c, rest); };
/** Why this player can't sign here now, or null. */
export function signBlocked(s: GameState, c: Club, p: Target): string | null {
  if (p.no) return p.no;
  if ((c.squad ?? []).length >= MAX_SQUAD[c.sport]) return `The squad is full: ${MAX_SQUAD[c.sport]} players. Sell one first.`;
  const w = wageRoom(s, c);
  return w.now + p.wage > w.most ? "Over the wage limit: sell someone, or let the club grow first" : null;
}
/** So long a player who left would still come back for the money you got. */
export const BACK_WEEKS = 8;
export const backWeeks = (s: GameState, x: Gone): number => x.week + BACK_WEEKS - s.week;
export const mayReturn = (s: GameState, c: Club): Gone[] => (c.gone ?? []).filter((x) => backWeeks(s, x) > 0);

// ───────────────────────── What you can do ─────────────────────────

export function sportsBlocked(s: GameState, coValue: Cents): string | null {
  if (s.sportGroup) return "You already have a sports company.";
  return coValue < SPORTS_MIN_VALUE ? `Your company needs to be worth ${fmtM(SPORTS_MIN_VALUE)} (now ${fmtM(coValue)}).` : null;
}
const STYLE_IDS = Object.keys(CHAIR_STYLES) as ChairStyle[];
/** Three who would like to chair this club, each with a way of their own. */
export const chairPay = (c: Club) => (k: number): number => (4_000 + 22_000 * k * k) * Math.sqrt(yearly(c) / 1e8);
export const chairChoices = (s: GameState, c: Club): Chair[] => bossChoices(s, `chair:${c.id}`, chairPay(c), c.chair ? [c.chair.id] : [], c.city).map((b, i) => ({ ...b, style: STYLE_IDS[(i + Math.floor(s.week / 6)) % 3]! }));

const logo = (c?: Club) => ({ icon: "🏟️", color: c?.color ?? "#2f6f9f" });
const story = (c: Club, headline: string, body: string, importance: number) => ({ headline, body, company: c.name, logo: logo(c), tag: SPORTS[c.sport].label, badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });

/** Your club from now on: with a real squad, as strong as the team was. */
function takeSquad(s: GameState, c: Club, level = c.level): void {
  c.squad = makeSquad(s, c, level - coaching(c.chair?.skill ?? 0, c.academy));
  c.base = squadValue(c);
}

export function applyClubs(s: GameState, d: ClubDecision, coValue: Cents, make: MakeEntity, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  ensureClubs(s);
  if (d.type === "foundSports") {
    const why = sportsBlocked(s, coValue);
    if (why) return why;
    const e = foundSister(s, "sports", d.name || `${co.name.replace(/[.\s]+$/, "")} Sports`, make);
    s.sportGroup = { companyId: e.id, founded: s.week };
    say(`🏟️ ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", { headline: `${co.name} goes into sports`, body: `${e.name} is looking for its first club.`, company: e.name, logo: logo(), tag: "Sports", badge: "you", section: "coffee", importance: 88, kind: "other" });
    return null;
  }
  if (d.type === "setSports") {
    if (d.helps) s.sportGroup!.helps = true; else if (d.helps === false) delete s.sportGroup!.helps;
    if (d.budget) for (const x of myClubs(s).filter(chairRuns)) { if (d.budget === "chairs") { delete x.myBudget; chairSets(s, x); } else if (CLUB_BUDGETS[d.budget]) { x.budget = d.budget; x.myBudget = true; } }
    return null;
  }
  const e = sportCo(s), c = s.clubs![d.clubId];
  if (!e) return "Start a sports company first.";
  if (!c) return "Club not found.";
  if (d.type === "buyClub") {
    if (c.since !== undefined) return `${c.name} is already yours.`;
    if (!s.cities.includes(c.city)) return `Open a café in ${CITIES[c.city].name} first.`;
    const rival = sameLeague(s, c);
    if (rival) return `${c.name} can meet ${rival.name}: nobody may own two clubs that can play each other.`;
    const no = contestBlocked(s, c);
    if (no) return no;
    const ask = clubAsk(s, c), total = ask + Math.round(ask * CLUB_TAX), from = c.mogul;
    if (e.ledger.cash < total) return `${e.name} needs ${fmtM(total)}.`;
    post(e, [["fixed_assets", total], ["cash", -total]]);
    Object.assign(c, { since: s.week, paid: total, history: [], purse: true, free: s.week + NO_FINE_WEEKS }); delete c.eager; delete c.mogul; takenBack(s, from, c.id, c.name);
    takeSquad(s, c); newSeason(s, c);
    say(`🏟️ ${e.name} takes over ${c.name} for ${fmtM(ask)}.`, "good", story(c, `${c.name} has a new owner`, `${e.name} pays ${fmtM(ask)} for the club. The fans in ${CITIES[c.city].name} want to see trophies.`, 90));
    return null;
  }
  if (c.since === undefined) return `${c.name} is not yours.`;
  switch (d.type) {
    case "setClub":
      if (d.runs !== undefined) {
        if (d.runs && !c.chair) return "Choose a Club Director first.";
        // Who takes over starts with a free hand.
        c.runs = d.runs; if (d.runs) { delete c.myBudget; delete c.myShape; chairSets(s, c); }
      }
      if (d.keep) { const p = c.squad!.find((x) => x.id === d.keep!.id); if (!p) return "This player is not at your club."; if (d.keep.on) p.keep = true; else delete p.keep; }
      if (d.budget && CLUB_BUDGETS[d.budget]) { c.budget = d.budget; if (c.chair) c.myBudget = true; }
      if (d.tickets && CLUB_TICKETS[d.tickets]) { c.tickets = d.tickets; if (c.chair) c.myTickets = true; }
      if (d.shape && SHAPES[d.shape] && c.sport === "football") { c.shape = d.shape; if (c.chair) c.myShape = true; }
      if (d.chairSets === "budget") delete c.myBudget;
      if (d.chairSets === "tickets") delete c.myTickets;
      if (d.chairSets === "shape") delete c.myShape;
      if (d.chairSets && c.chair) chairSets(s, c);
      if (d.ownShirt !== undefined) c.ownShirt = !!d.ownShirt;
      if (d.purse !== undefined) c.purse = !!d.purse;
      return null;
    case "fireChair":
      if (!c.chair) return "This club has no Club Director.";
      say(`👋 ${c.chair.name} leaves ${c.name}.`, "neutral"); expense(e, "wages", c.chair.salaryWeek * 8); c.chair = null;
      return null;
    case "hireChair": {
      const b = chairChoices(s, c).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * FIND_WEEKS); c.chair = { ...b, since: s.week };
      // Somebody new runs the team, unless you have been picking players here yourself.
      c.runs ??= !c.squad!.some((p) => p.mine);
      say(`🤝 ${b.name} is the new Club Director of ${c.name}.`, "good");
      return null;
    }
    case "buildClub": return build(s, e, c, d.what, say);
    case "signPlayer": return signPlayer(s, e, c, d.playerId, say);
    case "sellPlayer": return letGo(s, e, c, d.playerId, say);
    case "returnPlayer": {
      const back = mayReturn(s, c), x = back.find((y) => y.player.id === d.playerId);
      if (!x) return "This player signed somewhere else.";
      if (c.squad!.length >= MAX_SQUAD[c.sport]) return `The squad is full: ${MAX_SQUAD[c.sport]} players. Sell one first.`;
      const no = pay(s, e, c, x.price, x.player.id);
      if (no) return no;
      c.squad!.push({ ...x.player, paid: x.price, mine: true, ...(chairRuns(c) ? { keep: true } : {}) }); c.gone = back.filter((y) => y !== x);
      say(`⭐ ${x.player.name} comes back to ${c.name} for ${fmtM(x.price)}.`, "good");
      return null;
    }
    case "sellClub": {
      const price = clubWorth(s, c), book = Math.min(c.paid ?? 0, Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
      post(e, [["cash", price], ["fixed_assets", -book], ["other_income", -(price - book)]]);
      const tax = payTaxNow(e);
      c.level = clamp(strength(s, c), 50, 77); leave(c);
      say(`💰 ${e.name} sells ${c.name} for ${fmtM(price)}${tax ? `, with ${fmtM(tax)} of tax on the profit` : ""}.`, "neutral", story(c, `${c.name} sold`, `A new owner pays ${fmtM(price)}.`, 76));
      return null;
    }
  }
}
/** The club goes on without you. */
export function leave(c: Club): void {
  for (const k of ["since", "paid", "from", "chair", "season", "past", "works", "ownShirt", "spent", "gone", "myBudget", "myTickets", "myShape", "squad", "base", "shape", "runs", "moves", "prizes"] as const) delete c[k];
  Object.assign(c, { budget: "fair", tickets: "fair", history: [], mark: 1.05, purse: true });
}
/** A stadium is too much for the profit of one year, so a chair saves for it this long. */
const SAVE_YEARS = 3;
const note = (s: GameState, c: Club, cost: Cents, star?: string, by?: string) => { c.spent = [...(c.spent ?? []).filter((x) => x.week > s.week - SAVE_YEARS * 52), { week: s.week, cost, ...(star ? { star } : {}), ...(by ? {} : { mine: true }) }]; };
function pay(s: GameState, e: Entity, c: Club, cost: Cents, star?: string, by?: string): string | null {
  if (e.ledger.cash < cost) return `${e.name} needs ${fmtM(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]); c.paid = (c.paid ?? 0) + cost; note(s, c, cost, star, by);
  return null;
}
function build(s: GameState, e: Entity, c: Club, what: ClubWorks, say: Say, by?: string): string | null {
  if (c.works) return "The builders are already at work.";
  if (what === "academy" && c.academy >= MAX_ACADEMY) return "The academy can't get better.";
  if (what === "ground" && (c.ground ?? 0) >= MAX_GROUND) return "The training ground can't get better.";
  if (what === "seats" && biggest(c)) return "The stadium can't get bigger here.";
  const cost = buildCost(c, what), no = pay(s, e, c, cost, undefined, by);
  if (no) return no;
  c.works = { what, weeksLeft: { seats: SEAT_WEEKS, academy: ACADEMY_WEEKS, ground: GROUND_WEEKS }[what] };
  say(`🏗️ ${c.name} builds a ${{ seats: "bigger stadium", academy: "better academy", ground: "better training ground" }[what]} for ${fmtM(cost)}.`, "good");
  return null;
}
const moved = (s: GameState, c: Club, p: Player, price: Cents, came: boolean) => { c.moves = [{ week: s.week, name: p.name, line: p.line, lvl: p.lvl, price, came }, ...(c.moves ?? [])].slice(0, 8); };
function signPlayer(s: GameState, e: Entity, c: Club, id: string, say: Say, by?: string): string | null {
  const x = playersForSale(s, c).find((y) => y.id === id);
  if (!x) return "This player signed somewhere else.";
  const why = signBlocked(s, c, x);
  if (why) return `${why}.`;
  const no = pay(s, e, c, x.price, x.id, by);
  if (no) return no;
  const { price, no: _n, more: _m, ...p } = x, star = p.lvl >= STAR;
  c.squad!.push({ ...p, paid: price, since: s.week, ...(by ? {} : { mine: true, ...(chairRuns(c) ? { keep: true } : {}) }) });
  if (by) moved(s, c, x, price, true);
  if (!by || star) say(`⭐ ${x.name} signs for ${c.name} for ${fmtM(price)}.`, "good", star ? story(c, `${x.name} signs for ${c.name}`, `${fmtM(price)} for a player of ${x.age}. The fans line up for the new shirt.`, 72) : undefined);
  return null;
}
function letGo(s: GameState, e: Entity, c: Club, id: string, say: Say, by?: string): string | null {
  const x = c.squad!.find((y) => y.id === id);
  if (!x) return "This player is not at your club.";
  const price = sellPrice(c, x), before = mayReturn(s, c), book = Math.min(x.paid, Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
  post(e, [["cash", price], ["fixed_assets", -book], ["other_income", -(price - book)]]);
  c.paid = Math.max(0, (c.paid ?? 0) - x.paid); c.squad = c.squad!.filter((y) => y !== x); note(s, c, -price, undefined, by);
  if (by) moved(s, c, x, price, false);
  if (!by) c.gone = [...before, { player: x, price, week: s.week }];
  if (!by || x.lvl >= STAR) say(by ? `👋 ${by} sells ${x.name} of ${c.name} for ${fmtM(price)}.` : `👋 ${x.name} leaves ${c.name} for ${fmtM(price)}.`, price >= x.paid ? "good" : "neutral");
  return null;
}

// ───────────────────────── The week ─────────────────────────

/** Prize money, straight to the club. */
/** Prize money comes in, and the players get their part. */
function getPaid(s: GameState, e: Entity, c: Club, what: PrizeFor, x: Cents, pnl: Pnl): void { post(e, [["cash", x], ["other_income", -x]], pnl); expense(e, "wages", Math.round(x * BONUS), pnl); gotPrize(s, c, what, x); }
const prize = (s: GameState, e: Entity, dollars: number, c: Club, what: PrizeFor, pnl: Pnl): Cents => { const x = cents(dollars); if (x > 0) getPaid(s, e, c, what, x, pnl); return x; };
function title(s: GameState, c: Club, name: string, fans: number, brand: number): void {
  c.titles.push({ week: s.week, name }); remember(s, { kind: "cup", head: name, sub: c.name, club: c.name, color: c.color, sport: c.sport, ...(brand >= 0.06 ? { big: true } : {}) }); c.fans = clamp(c.fans + fans, 0, 0.97);
  if (s.brand[c.city] !== undefined) s.brand[c.city] = Math.min(0.95, Math.round((s.brand[c.city]! + brand) * 1000) / 1000);
}
/** What happened in the play-offs this week. Who wins the final is the champion: that news comes with the end of the season. */
function playOffNews(c: Club, ev: Extract<GameEvent, { kind: "playoffs" }>, say: Say): void {
  const L = leagueOf(c), R = L.playOffs!.rounds, m = c.season!.last.at(-1)!, score = (R[ev.step]?.best ?? 1) > 1 ? `${Math.max(...ev.won)}–${Math.min(...ev.won)}` : `${Math.max(m.us, m.them)}–${Math.min(m.us, m.them)}`, next = R[ev.step + 1]?.name.toLowerCase().replace(/^the /, ""), icon = c.color;
  if (ev.what === "in") say(`⭐ ${c.name} beats ${ev.vs} ${score} in the play-in and goes to the play-offs.`, "good");
  else if (ev.what === "through") say(`⭐ ${c.name} beats ${ev.vs} ${score} and goes on to the ${next}.`, "good", ev.step === R.length - 2 ? { ...story(c, `${c.name} in the final!`, `${ev.vs} loses ${score}. One more round to go for the ${L.name}.`, 88), logo: { icon: "🏟️", color: icon } } : undefined);
  else if (ev.what === "out") say(`🏁 ${ev.vs} beats ${c.name} ${score} in the ${ev.round.toLowerCase().replace(/^the /, "")}.`, ev.final ? "bad" : "neutral");
}
/** The end of the competition, for a club with play-offs: in, out, or one more chance. */
function tableDone(c: Club, say: Say): void {
  const P = leagueOf(c).playOffs!, at = seat(c, c.season), where = `${c.name} ends the competition in place ${at.place}${leagueOf(c).halves ? ` of the ${at.name}` : ""}`;
  if (at.place <= P.direct) say(`⭐ ${where}: on to the play-offs.`, "good");
  else if (P.playIn && at.place <= P.direct + 4) say(`🏁 ${where}: next week it plays for one of the last two places in the play-offs.`, "neutral");
  else say(`🏁 ${where}: no play-offs this year.`, "neutral");
}
/** What happened in the cups this week, with the money it brings. */
function cupNews(s: GameState, e: Entity, c: Club, ev: GameEvent, pnl: Pnl, say: Say): void {
  if (ev.kind === "playoffs") return playOffNews(c, ev, say);
  const L = topOf(c), tier = c.season!.euro?.tier ?? 1, cup = ev.kind === "cup" ? L.cup! : CONTINENT[L.region!][tier - 1]!, m = ev.match, how = m ? ` ${m.us}–${m.them}${m.pens !== undefined ? " after penalties" : ""}` : "", got = ev.what === "out" ? 0 : prize(s, e, ev.kind === "cup" ? cupYear(c) * CUP_PRIZE[ev.step]! : euroMoney(c, tier).rounds[ev.step]!, c, ev.kind, pnl);
  if (ev.what === "won") {
    title(s, c, cup, ev.kind === "cup" ? 0.03 : tier === 1 ? 0.08 : 0.05, ev.kind === "cup" ? 0.015 : tier === 1 ? 0.06 : 0.03);
    say(`🏆 ${c.name} wins the ${cup}!`, "good", story(c, ev.kind === "cup" ? `The ${cup} goes to ${CITIES[c.city].name}` : tier === 1 ? `${c.name} are the best of them all!` : `${c.name} win the ${cup}!`, `${ev.vs} loses the final${how}.${myClubs(s).some((o) => o.name === ev.vs) ? " Both clubs are yours, so the cup could only come home." : ""} It brings ${fmtM(got)}.`, ev.kind === "cup" ? 90 : 98));
  } else if (ev.what === "group") say(`⭐ ${c.name} goes on in the ${cup}: ${ev.place === 1 ? "first" : "second"} in the group, worth ${fmtM(got)}.`, "good");
  else if (ev.what === "out") say(ev.place ? `🏁 ${c.name} ends in place ${ev.place} of its group: out of the ${cup}.` : `🏁 ${ev.vs} knocks ${c.name} out of the ${cup}${how} (${ev.round.toLowerCase()}).`, "neutral", (ev.round === CUP_ROUNDS.at(-1) || ev.round === EURO_ROUNDS.at(-1)) && !myClubs(s).some((o) => o.name === ev.vs) ? story(c, `${c.name} loses the final`, `So close: ${ev.vs} takes the ${cup}${how.replace(/(\d+)–(\d+)/, (_, a: string, b: string) => `${b}–${a}`)}.`, 82) : undefined);
  else if (ev.kind === "euro" || ev.step >= 2) say(`⭐ ${c.name} beats ${ev.vs}${how} and goes on in the ${cup}.`, "good", ev.step >= 3 ? story(c, `${c.name} in the final!`, `${ev.vs} goes home. Only one match to go for the ${cup}.`, 84) : undefined);
}

function endSeason(s: GameState, e: Entity, c: Club, pnl: Pnl, say: Say): void {
  const past = closeSeason(s, c), { place } = past, won = prizeFor(c, place), before = c.place, L = leagueOf(c), final = c.season!.last.at(-1), n = teamsIn(c), best = !!c.season!.euro?.won, div = L.div ?? 1, cont = topOf(c).region;
  // Who wins a cup plays abroad too, also from a lower place or division.
  settle(c, place); if (best) c.euro = 1; else if (!c.euro && c.season!.cup?.won && cont) c.euro = 2;
  if (won > 0) getPaid(s, e, c, "league", won, pnl);
  const next = c.euro ? ` Next season it plays in the ${CONTINENT[cont!][c.euro - 1]}.` : "";
  if (place === 1) {
    title(s, c, L.name, 0.06, 0.04 / div);
    say(`🏆 ${c.name} wins the ${L.name}!`, "good", story(c, `${c.name} are the champions!`, `The whole of ${CITIES[c.city].name} is out on the street${past.reach && final ? ` after the final against ${final.vs}` : ""}. The title brings ${fmtM(won)}.${next}`, 95));
  } else if (past.reach) say(`🏁 ${past.champion} wins the ${L.name}. ${c.name}: ${past.reach.toLowerCase()}${won ? `, worth ${fmtM(won)}` : ""}.`, place <= before ? "good" : "neutral", story(c, past.reach === "Lost the final" ? `${c.name} loses the final` : `${past.champion} are the champions`, `${c.name}: ${past.reach.toLowerCase()}.${won ? ` Good for ${fmtM(won)}.` : ""}`, past.reach === "Lost the final" ? 82 : 60));
  else say(`🏁 ${c.name} ends the season in place ${place}${won ? `, worth ${fmtM(won)}` : ""}.${next}`, place <= before ? "good" : "neutral", story(c, `${c.name}: place ${place}`, `${place < before ? "Better" : place > before ? "Lower" : "The same"}${place === before ? " as" : " than"} last season.${won ? ` Good for ${fmtM(won)}.` : ""}${next}`, 60));
  // A club that wins gets bigger: more fans far away, better sponsors, a bigger part of the television money.
  const goal = 0.5 + 0.8 * (1 - (place - 1) / (n - 1)) + 0.7 * (c.fans - 0.5) + (c.euro === 1 ? 0.15 : c.euro ? 0.07 : 0) + (place === 1 ? 0.15 : 0) + (best ? 0.3 : 0);
  c.size = Math.round(clamp(c.size + clamp((goal - c.size) * 0.12, -0.03, best ? 0.09 : 0.05), 0.5, 2.6) * 1000) / 1000;
  // A year older: talent grows, old legs get slower.
  const { stopped, came } = nextYear(s, c), stars = stopped.filter((p) => p.lvl >= STAR - 4), good = came.reduce((a, p) => (p.pot > a.pot ? p : a));
  for (const p of stars) say(`👋 ${p.name} of ${c.name} stops playing.`, "neutral");
  if (good.pot >= STAR - 2) say(`🎓 The academy of ${c.name} brings a big talent: ${good.name}, ${good.age}.`, "good");
  // Too many for one squad: the least useful of the young ones go to a smaller club.
  while (c.squad!.length > MAX_SQUAD[c.sport]) { const p = c.squad!.filter((x) => !x.mine && !x.keep).sort((a, b) => a.pot - b.pot)[0]; if (!p) break; c.squad = c.squad!.filter((x) => x !== p); }
  c.past = past; delete c.season;
}

/** To another division of the same country. More money above, less below, and the same players among better or weaker ones. */
export function changeLeague(c: Club, to: League): void {
  const from = leagueOf(c), up = (to.div ?? 1) < (from.div ?? 1), shift = from.norm - to.norm, added = c.squad ? squadValue(c) - (c.base ?? 0) : 0;
  c.league = to.id; c.level += shift;
  c.size = Math.round((up ? clamp(0.6 + (c.size - 1) * 0.3, 0.5, 0.95) : clamp(1.2 + (c.size - 0.6) * 0.8, 1, 2.2)) * 1000) / 1000;
  c.fans = clamp(c.fans + (up ? 0.08 : -0.08), 0.1, 0.97); c.place = up ? teamsIn(c) - 1 : 3;
  // Wages follow: a contract has a part for a higher and one for a lower division.
  for (const p of c.squad ?? []) { p.lvl = Math.round((p.lvl + shift) * 10) / 10; p.pot = Math.round((p.pot + shift) * 10) / 10; p.wage = Math.round((p.wage * (up ? 0.35 : 0.3) + wageOf(c, p.lvl) * (up ? 0.65 : 0.7)) / 100_00) * 100_00; }
  // Players are worth more in a richer competition, but what you added yourself stays the same.
  if (c.squad) c.base = squadValue(c) - added;
}
/** The end of the football season in a country: the best of every lower division go up, and as many come down. */
function upAndDown(s: GameState, country: string, ended: Record<string, string[]>, say: Say): void {
  const all = divisions(country), rng = Rng.fromSeed(s.seed, `moves:${country}:${s.week}`), here = clubs(s).filter((c) => landOf(c.league) === country), byName = new Map(here.map((c) => [c.name, c]));
  const ranks = all.map((L) => ended[L.id] ?? [...teamsOf(s, L), ...here.filter((c) => c.league === L.id)].map((t) => ({ name: t.name, x: t.level + rng.normal(0, 2) })).sort((a, b) => b.x - a.x || a.name.localeCompare(b.name)).map((t) => t.name));
  ranks.forEach((r) => r.forEach((name, i) => { const c = byName.get(name); if (c && c.since === undefined) settle(c, i + 1); }));
  const go: [string, League, boolean][] = all.slice(0, -1).flatMap((L, i) => [...ranks[i]!.slice(-L.down!).map((n): [string, League, boolean] => [n, all[i + 1]!, false]), ...ranks[i + 1]!.slice(0, L.down!).map((n): [string, League, boolean] => [n, L, true])]);
  const moves = { ...s.clubMoves?.[country] };
  for (const [name, to, up] of go) {
    const c = byName.get(name);
    if (!c) { moves[name] = to.div!; continue; }
    changeLeague(c, to);
    if (c.since === undefined) continue;
    say(up ? `🎉 ${c.name} goes up to the ${to.name}!` : `⬇️ ${c.name} goes down to the ${to.name}.`, up ? "good" : "bad", story(c, up ? `${c.name} goes up!` : `${c.name} goes down`, up ? `Next season it plays in the ${to.name}: much more money, and much better teams.` : `Next season it plays in the ${to.name}. Less money comes in, so some players will have to leave.`, 96));
  }
  // Only who is not where they started has to be remembered.
  for (const L of all) for (const t of L.teams) if (moves[t.name] === L.div) delete moves[t.name];
  s.clubMoves = { ...s.clubMoves, [country]: moves };
}

/** The chair sets the tickets, and when they run the team its budget and how it stands, unless you do that yourself. */
function chairSets(s: GameState, c: Club): void {
  const b = c.chair!, y = clubYear(s, c), income = y.cap / WAGE_CAP, other = y.staff + y.stadium + y.academy, left = (x: ClubBudget) => income * (1 - CLUB_BUDGETS[x].share) - other, least = yearly(c) * (b.style === "winner" ? 0.02 : b.style === "builder" ? 0.07 : 0.1);
  // The most the club can pay for players while it still earns something.
  const most: ClubBudget[] = b.style === "winner" ? ["big", "fair", "low"] : b.style === "builder" ? ["fair", "low"] : c.fans < 0.4 ? ["fair", "low"] : ["low"];
  if (c.runs && !c.myBudget) c.budget = most.find((x) => left(x) >= least) ?? "low";
  if (!c.myTickets) c.tickets = y.full > 0.97 ? (b.style === "saver" || crowd(s, c, { tickets: "high" }) > 0.95 ? "high" : "fair") : y.full < 0.7 ? "low" : "fair";
  if (c.runs && !c.myShape && c.sport === "football") c.shape = bestShape(LATER, c);
}
/** The best swap to save wages: a player on a high wage out, somebody cheaper who is nearly as good in, with the least harm to the team for the money. */
function cheaper(s: GameState, c: Club, pays: (net: Cents) => boolean): { out: Player; p: Target; lost: number; saves: Cents } | undefined {
  const all = c.squad!, now = ideal(c, all), outs = all.filter((x) => !x.keep), dear = outs.filter((x) => x.mine || !x.paid || s.week - x.since >= 26), ins = playersForSale(s, c).filter((p) => !p.no && p.age <= 30);
  let best: { out: Player; p: Target; lost: number; saves: Cents } | undefined, top = Infinity;
  for (const out of dear.length ? dear : outs) for (const p of ins) {
    const saves = out.wage - p.wage;
    if (p.line !== out.line || p.lvl < out.lvl - 5 || saves < out.wage * 0.12 || !pays(p.price - sellPrice(c, out))) continue;
    const lost = now - ideal(c, [...all.filter((x) => x !== out), p]), per = (Math.max(0, lost) + 0.05) / saves;
    if (per < top) { top = per; best = { out, p, lost, saves }; }
  }
  return best;
}
/** The most a team may lose in a month to save wages. */
const MONTH_LOSS = 1;
/** The chair builds, and buys and sells players when they run the team, from what the club earned in the past year. Without that nobody comes or goes unless you say so. */
function chairWorks(s: GameState, e: Entity, c: Club, say: Say): void {
  const b = c.chair;
  if (!b) return;
  chairSets(s, c);
  const B = CLUB_BUDGETS[c.budget], y = clubYear(s, c), Y = cents(yearly(c)), gone = (weeks: number) => (c.spent ?? []).filter((x) => x.week > s.week - weeks && !x.mine).reduce((a, x) => a + x.cost, 0), spent = gone(52);
  const year = c.history.length < 26 ? cents(y.sales + y.prizes - y.costs) : c.history.slice(-52).reduce((a, h) => a + h.profit, 0);
  let budget = Math.min(year - spent + (c.runs && c.myBudget ? B.gift * Y : 0), groupMoney(s) * 0.3);
  const pays = (cost: Cents) => cost <= budget && groupMoney(s) > cost;
  const room = () => (y.cap / WAGE_CAP) * B.share - wagesYear(c), need = needs(c), many = (line: number) => c.squad!.filter((p) => p.line === line).length, loss = (p: Player) => ideal(c, c.squad!) - ideal(c, c.squad!.filter((x) => x !== p)), sell = (p: Player) => { budget += sellPrice(c, p); letGo(s, e, c, p.id, say, b.name); };
  // Nobody goes from a line that has nobody to spare, or in the year after the chair bought them.
  const mayGo = () => c.squad!.filter((p) => !p.keep && (p.mine || !p.paid || s.week - p.since >= 52) && many(p.line) > need[p.line]!), few = () => c.squad!.length <= need.reduce((a, x) => a + x, 0) + 4;
  if (c.runs) {
    // Too much in wages: who is missed least for the money goes first, up to three a month. When nobody can be spared, or when it helps more, a dear player makes place for a cheaper one.
    // Never all at once: the team loses a little in a month, not its place in the table.
    const strong = ideal(c, c.squad!), falls = (lost: number) => strong - ideal(c, c.squad!) + lost > MONTH_LOSS;
    for (let i = 0; i < 3 && room() < (c.budget !== "big" ? -0.03 : i ? 0.02 : 0) * y.cap; i++) {
      const all = few() ? [] : mayGo(), rich = all.filter((x) => many(x.line) > need[x.line]! + 1), per = (out: Player, lost: number, wage: number) => (Math.max(0, lost) + 0.05) / wage;
      const p = (rich.length ? rich : all).sort((x, z) => per(x, loss(x), x.wage) - per(z, loss(z), z.wage)).find((x) => !falls(loss(x))), swap = cheaper(s, c, (net) => net <= 0 || pays(net));
      if (swap && !falls(swap.lost) && (!p || per(swap.out, swap.lost, swap.saves) < per(p, loss(p), p.wage)) && managersPay(s, e, Math.max(0, swap.p.price - sellPrice(c, swap.out)))) { sell(swap.out); budget -= swap.p.price; signPlayer(s, e, c, swap.p.id, say, b.name); }
      else if (p) sell(p); else break;
    }
    if (!few() && b.style === "saver" && s.week % 24 === 0) { const p = mayGo().filter((x) => x.age >= 25 && x.age <= 28).sort((x, z) => sellPrice(c, z) - sellPrice(c, x))[0]; if (p && loss(p) < 0.9) sell(p); }
  }
  // Buildings: from what the club earned, a stadium also from what it saved, and from the group where you said so. Savers stop at the first step, unless the group pays.
  const may = c.purse && !c.works, help = groupHelp(s), saved = c.history.length < 52 ? budget : Math.min(c.history.reduce((a, h) => a + h.profit, 0) - gone(c.history.length), groupMoney(s) * 0.3);
  const builds = (what: ClubWorks, cost: Cents, own: Cents) => cost <= Math.max(own, help) && managersPay(s, e, cost) && !build(s, e, c, what, say, b.name);
  if (wantsSeats(s, c) && builds("seats", buildCost(c, "seats"), Math.max(budget, saved))) return;
  if (may && c.academy < (help ? MAX_ACADEMY : b.style === "saver" ? 1 : b.style === "winner" ? 2 : MAX_ACADEMY) && builds("academy", buildCost(c, "academy"), budget)) return;
  if (may && (c.ground ?? 0) < (help ? MAX_GROUND : b.style === "saver" ? 1 : MAX_GROUND) && builds("ground", buildCost(c, "ground"), budget)) return;
  if (!c.runs) return;
  // New players, sometimes in the place of another: who makes the team better for the money, now and in the years after.
  const years = b.style === "winner" ? 1 : 2, oldest = b.style === "winner" ? 30 : b.style === "builder" ? 26 : 28, value = (all: Player[]) => (ideal(c, all) + ideal(c, all.map((p) => later(p, years)))) / 2, now = value(c.squad!), full = c.squad!.length >= MAX_SQUAD[c.sport], free = room(), dear = (b.style === "winner" ? 0.3 : b.style === "builder" ? 0.6 : 1) * clamp(1.2 - (2.5 * free) / y.cap, 0.4, 1), yr = (x: Cents) => (x / 100) * 52;
  let best: { p: Target; out?: Player; score: number } | undefined;
  for (const p of playersForSale(s, c)) {
    if (p.no || p.age > oldest) continue;
    // A line without a spare player comes first: somebody is always hurt.
    const bare = many(p.line) <= need[p.line]! ? 0.4 : 0;
    const line = mayGo().filter((x) => x.line === p.line).sort((x, z) => x.lvl - z.lvl), old = [...line].sort((x, z) => z.age - x.age)[0], spare = full ? mayGo().sort((x, z) => loss(x) - loss(z) || x.pot - z.pot)[0] : undefined;
    for (const out of new Set([...(full ? [] : [undefined]), spare, line[0], line[1], old])) {
      if (!out && full) continue;
      const net = p.price - (out ? sellPrice(c, out) : 0), wages = yr(p.wage) - (out ? yr(out.wage) : 0);
      if (!pays(net) || (wages > 0 && wages > free + (B.share < WAGE_CAP ? 0.02 : 0) * y.cap && !((few() || bare) && !out && wages < 0.03 * y.cap))) continue;
      const score = value([...c.squad!.filter((x) => x !== out), p]) - now - (dear * 6 * net) / Y - (dear * 8 * wages) / yearly(c) + (!out ? (few() ? 0.4 : 0) + bare : 0);
      if (score > (best?.score ?? 0.12)) best = { p, score, ...(out ? { out } : {}) };
    }
  }
  if (best && managersPay(s, e, Math.max(0, best.p.price - (best.out ? sellPrice(c, best.out) : 0)))) { if (best.out) sell(best.out); signPlayer(s, e, c, best.p.id, say, b.name); }
}

export function runClubs(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, e = sportCo(s);
  if (!s.clubs) return pnl;
  const rng = Rng.fromSeed(s.seed, `clubs:${s.week}`);
  // The clubs of others live on.
  for (const c of clubs(s)) {
    if (c.since !== undefined) continue;
    c.level = clamp(c.level + (homeLevel(c) + (c.mogul ? 4 : 0) - c.level) * (c.mogul ? 0.03 : 0.01) + rng.normal(0, 0.3), 48, 79);
    if (!leagueOf(c).div && seasonWeek(c, s.week) === SPORTS[c.sport].weeks - 1) settle(c, Math.round(usualPlace(s, c, c.level)) + rng.int(-1, 1));
    c.fans = clamp(c.fans + (fansGoal(s, c, { place: c.place, skill: 0.5 }) - c.fans) * 0.012, 0.15, 0.85);
    if (c.eager !== undefined && s.week >= c.eager) delete c.eager;
    else if (c.eager === undefined && rng.chance(0.007) && !c.mogul) c.eager = s.week + rng.int(16, 40);
  }
  const ended: Record<string, string[]> = {}, move = () => { if (seasonWeek({ sport: "football" }, s.week) === SPORTS.football.weeks - 1) for (const L of Object.values(LEAGUES)) if (L.div === 1) upAndDown(s, L.id, ended, say); };
  if (!e || e.bankrupt) { move(); return pnl; }
  finishNight(s);
  for (const c of myClubs(s)) {
    const p: Pnl = {}, S = SPORTS[c.sport], w = seasonWeek(c, s.week), r = Rng.fromSeed(s.seed, `luck:${c.id}:${s.week}`);
    if (!c.squad) takeSquad(s, c);
    if (c.chair) expense(e, "wages", c.chair.salaryWeek, p);
    if (s.week % 4 === 0) chairWorks(s, e, c, say);
    if (c.works && (c.works.weeksLeft -= 1) <= 0) { if (c.works.what === "seats") { const cost = buildCost(c, "seats"); c.seats = nextSeats(c); cutRibbon(s, { what: "stadium", id: c.id, name: `${c.name} stadium`, city: c.city, size: c.seats, line: `${c.seats.toLocaleString("en-US")} seats`, cost, best: Math.max(0, ...myClubs(s).map((x) => (x.id === c.id ? 0 : x.seats))), companyId: e.id, look: { kind: "office", floors: 1, level: 1, extras: [], color: c.color, sport: c.sport } }); say(`🎉 The bigger stadium of ${c.name} is open: ${c.seats.toLocaleString("en-US")} seats.`, "good"); } else if (c.works.what === "ground") { c.ground = (c.ground ?? 0) + 1; say(`🎉 The new training ground of ${c.name} is open.`, "good"); } else { c.academy++; say(`🎉 The new academy of ${c.name} is open.`, "good"); } delete c.works; }
    if (w === 0 || (w !== null && !c.season)) newSeason(s, c);
    if (w !== null) for (const x of c.squad!) if ((x.hurt ?? 0) <= s.week && r.chance(0.006 * (1 - FEWER_HURT * (c.ground ?? 0)))) { x.hurt = s.week + r.int(3, 14); if (x.lvl >= STAR) say(`🤕 ${x.name} of ${c.name} is hurt: out for ${x.hurt - s.week} weeks.`, "bad"); }
    // Tickets come in during the season, half of them on season cards; the rest is spread over the year.
    const y = clubYear(s, c, { now: true }), week = (v: number) => cents(v / 52), gate = w !== null ? cents((y.tickets / S.weeks) * clamp(r.normal(1, 0.05), 0.85, 1.15)) : 0;
    const other = week(y.tv + y.sponsors + y.shirts), sales = gate + other;
    post(e, [["cash", sales], ["revenue", -sales]], p);
    expense(e, "wages", week(y.players + y.staff), p); if (y.fine > 0) expense(e, "fees", week(y.fine), p); expense(e, "rent", week(y.stadium * 0.7), p); expense(e, "utilities", powerBill(s, "sports", c.city, week(y.stadium * 0.3)), p); if (y.academy) expense(e, "marketing", week(y.academy), p);
    if (w !== null && c.season) {
      const eu = c.season.euro, wins = eu?.games.filter((m) => m.us > m.them).length ?? 0, first = eu && !eu.games.length;
      for (const ev of playWeek(s, c, w)) cupNews(s, e, c, ev, p, say);
      if (leagueOf(c).playOffs && w === leagueWeeks(c) - 1) tableDone(c, say);
      if (first && eu!.games.length) prize(s, e, euroMoney(c, eu!.tier).start, c, "euro", p);
      if (eu && w < 20) prize(s, e, euroMoney(c, eu.tier).win * (eu.games.filter((m) => m.us > m.them).length - wins), c, "euro", p);
      if (w === S.weeks - 1) { ended[c.league] = leagueTable(s, c).map((x) => x.name); endSeason(s, e, c, p, say); }
    }
    c.level = strength(s, c);
    c.fans = clamp(c.fans + (fansGoal(s, c) - c.fans) * 0.013, 0.05, 0.97);
    const profit = -Object.values(p).reduce((a, v) => a + (v ?? 0), 0);
    for (const [k, v] of Object.entries(p)) pnl[k as Account] = (pnl[k as Account] ?? 0) + (v ?? 0);
    c.history = [...c.history, { week: s.week, sales, profit, fans: Math.round(c.fans * 100) / 100, place: placeNow(s, c) }].slice(-156);
  }
  move();
  return pnl;
}
/** Weeks until the last match of the season. */
export const seasonLeft = (c: Club, week: number): number => { const w = seasonWeek(c, week); return w === null ? 0 : SPORTS[c.sport].weeks - w; };
/** Matches in the competition that are still to come. */
export const matchesLeft = (c: Club): number => { const y = yourRow(c); return y ? roundsIn(c) - playedOf(y) : 0; };
export { CUP_ROUNDS, others };

/** What the company of your clubs is worth: a club is worth what a buyer pays for it. */
export const sportsValue = (s: GameState): Cents => sisterValue(sportCo(s), 0, 0, Math.round(myClubs(s).reduce((a, c) => a + clubWorth(s, c), 0)));
/** How much better a city knows your company because of its club there: more with your own name on the shirts. */
export const clubFame = (s: GameState, city: CityId): number => { const c = myClubs(s).filter((x) => x.city === city); return Math.min(0.2, c.reduce((a, x) => a + ((0.03 + (x.ownShirt ? 0.12 : 0)) * (0.3 + 1.1 * x.fans)) / (leagueOf(x).div ?? 1), 0)); };
export const sportsUpstream = (s: GameState): Cents => sisterUpstream(s, sportCo(s), Math.max(1_000_000_00, myClubs(s).reduce((a, c) => a + cents(clubYear(s, c).costs / 52), 0) * 6));

// ───────────────────────── Games from before ─────────────────────────

/** Competitions that got more teams with the play-offs, and how many they had. */
const HAD: Record<string, number> = { "basketball:us": 12, "basketball:eu": 14, "gridiron:us": 12, "baseball:us": 12 };
/** The other sports get play-offs, and the big ones an East and a West. A season that is going on is played again up to today. */
export function withPlayOffs(s: GameState, say: (text: string) => void): void {
  for (const c of clubs(s)) {
    const L = leagueOf(c), had = HAD[c.league] ?? L.n, there = (place: number) => clamp(Math.round(1 + ((place - 1) * (L.n - 1)) / (had - 1)), 1, L.n);
    if (!L.playOffs) continue;
    const now = c.season ? there(placeNow(s, c)) : 0;
    c.place = there(c.place); if (had !== L.n) for (const h of c.history) h.place = there(h.place);
    if (!c.season) continue;
    newSeason(s, c);
    const me = yourRow(c), other = me && leagueTable(s, c)[now - 1];
    // Only if that place was better than what the new matches gave.
    if (me && other && now < placeNow(s, c) && playedOf(me) && !c.season.playOffs) for (const k of ["won", "drawn", "lost", "for", "against"] as const) [me[k], other[k]] = [other[k], me[k]];
  }
  const mine = myClubs(s).filter((c) => leagueOf(c).playOffs);
  if (mine.length) say(`🏟️ ${[...new Set(mine.map((c) => { const L = leagueOf(c); return `The ${L.name} now ${L.halves ? `has ${L.n} teams, an ${L.halves[0]} and a ${L.halves[1]}, and` : "ends with"} play-offs`; }))].join(". ")}.`);
}

/**
 * The money in sport went to the numbers of the real world. Wages, and what players cost, move along with what a club takes in: every
 * team stays as good as it was. Who is above the limit now gets the time of a new owner to bring it down.
 */
export function realMoney(s: GameState, say: (text: string) => void): void {
  const mine = myClubs(s);
  for (const c of clubs(s)) {
    if (!c.squad) continue;
    const L = leagueOf(c), x = (L.money * c.size ** (L.pay.gap - 1)) / OLD_MONEY[c.league]!, wage = (p: Player) => { p.wage = Math.max(100_00, Math.round((p.wage * x) / 100_00) * 100_00); };
    for (const p of c.squad) wage(p);
    for (const g of c.gone ?? []) { wage(g.player); g.price = Math.round((g.price * x) / 50_000_00) * 50_000_00; }
    if (c.base !== undefined) c.base = Math.round(c.base * x);
    if (c.since !== undefined && wageRoom(s, c).now > wageRoom(s, c).cap) c.free = Math.max(c.free ?? 0, s.week + NO_FINE_WEEKS);
  }
  if (mine.length) say("🏟️ The money in sport is now like in the real world: other television deals, sponsors and prizes in every competition, and a fortune in the Champions Cup. Wages moved along, so your teams are as strong as before.");
}

interface OldStar { id: string; name: string; age: number; plus: number; paid: Cents; since: number; hurt?: number; byChair?: boolean }
type OldClub = Omit<Club, "gone"> & { stars?: OldStar[]; gone?: { star: OldStar; price: Cents; week: number }[] };
/** Clubs with up to three stars become clubs with a real squad: a new name, the same place in the table, the same worth, and the stars are its best players. */
export function newClubs(s: GameState, say: (text: string) => void): void {
  // An older game without clubs gets them the first time they are needed.
  if (!s.clubs) return;
  const list = Object.values(s.clubs ?? {}) as unknown as OldClub[], names = new Map<string, string>();
  for (const o of list) {
    const c = o as unknown as Club, def = CLUBS[o.city][Number(o.id.slice(-1)) - 1]!, stars = o.stars ?? [], gone = o.gone ?? [], oldLevel = o.level, oldSize = o.size;
    names.set(c.id, o.name); delete o.stars; delete o.gone;
    if (c.since === undefined) { const seats = c.seats / normalSeats(c); Object.assign(c, { name: def.name, color: mapColor(def.kit), size: def.size, level: clamp(homeLevel(def) + (oldLevel - (NORMAL + (oldSize - 1) * 8)) * 0.5, 50, 77) }); c.seats = Math.round((normalSeats(c) * seats) / 500) * 500; delete c.season; continue; }
    // Yours: what it was worth, with the stars.
    const worth = clubWorth(s, { ...c, squad: undefined, level: oldLevel }) + stars.reduce((a, x) => a + cents(yearly(c) * 0.045 * x.plus * (x.age <= 22 ? 1.3 : x.age <= 26 ? 1.12 : x.age <= 29 ? 0.8 : 0.4)), 0), place = c.history.at(-1)?.place ?? c.place;
    Object.assign(c, { name: def.name, color: mapColor(def.kit), size: Math.max(def.size, oldSize), level: clamp(oldLevel + stars.reduce((a, x) => a + x.plus, 0), 52, 71.5) });
    takeSquad(s, c);
    const front = [...c.squad!.keys()].map((i) => c.squad![i]!), lines = Math.max(...front.map((p) => p.line)), become = (x: OldStar, line: number): Player => { const lvl = Math.round((66 + 2.2 * x.plus) * 10) / 10; return { id: x.id, name: x.name, line, age: x.age, lvl, pot: Math.round((lvl + (x.age <= 23 ? 5 : 0)) * 10) / 10, wage: wageOf(c, lvl), paid: x.paid, since: Math.min(x.since, s.week - SETTLE), ...(x.hurt ? { hurt: x.hurt } : {}), ...(x.byChair ? {} : { mine: true }) }; };
    stars.forEach((x, i) => { const line = Math.max(1, lines - (i % 3)), out = c.squad!.filter((p) => p.line === line && !stars.some((y) => y.id === p.id)).sort((a, b) => b.lvl - a.lvl)[0]; c.squad = [...c.squad!.filter((p) => p !== out), become(x, line)]; });
    const goal = c.level - coaching(c.chair?.skill ?? 0, c.academy), rest = c.squad!.filter((p) => !stars.some((x) => x.id === p.id));
    for (let i = 0; i < 6; i++) { const off = (goal - ideal(c, c.squad!)) * 1.25; for (const p of rest) { p.lvl = Math.round((p.lvl + off) * 10) / 10; p.pot = Math.max(p.lvl, p.pot); p.wage = wageOf(c, p.lvl); } }
    if (gone.length) c.gone = gone.map((g) => ({ player: become(g.star, Math.max(1, lines - 1)), price: g.price, week: g.week }));
    c.base = 0; c.base = clubWorth(s, c) - worth;
    c.free = s.week + NO_FINE_WEEKS; settle(c, c.place);
    const had = !!c.season; delete c.season;
    if (had) {
      newSeason(s, c);
      // The table goes on where the old one was: the team keeps its place.
      const t = leagueTable(s, c), me = c.season ? yourRow(c) : undefined, there = me && t[clamp(place, 1, t.length) - 1];
      if (me && there && there !== me) for (const k of ["won", "drawn", "lost", "for", "against"] as const) [me[k], there[k]] = [there[k], me[k]];
    }
  }
  addClubs(s);
  for (const c of clubs(s)) if (c.since === undefined) settle(c, Math.round(usualPlace(s, c, c.level)));
  const mine = myClubs(s);
  if (mine.length) say(`🏟️ The clubs have new names and real squads: ${mine.map((c) => `${names.get(c.id)} is now ${c.name}`).join(", ")}.`);
}
