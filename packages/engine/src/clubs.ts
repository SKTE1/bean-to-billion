import { Rng } from "./rng";
import { cents, type Cents } from "./money";
import { expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { gapOf } from "./economy";
import { groupMoney } from "./groupCash";
import { payTaxNow } from "./finance";
import { bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, type Boss, type MakeEntity } from "./sisters";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Sports clubs. Every city has three, in the sports people love there. You take over a whole club, and a chair runs it day to day.
 * A club earns less every week than a hotel; what makes it worth it are full stands, a title now and then, and a name everybody in town knows.
 */
export type SportId = "football" | "basketball" | "gridiron" | "baseball" | "rugby" | "cricket" | "aussie";
export type ClubBudget = "low" | "fair" | "big" | "top";
export type TicketPrice = "low" | "fair" | "high";
export type ChairStyle = "winner" | "builder" | "saver";
type Pnl = Partial<Record<Account, Cents>>;

export const SPORTS: Record<SportId, {
  label: string; /** Points or goals. */ low: boolean; draw: boolean; indoor: boolean;
  /** First week of the season in the year, and how many weeks it takes. */ start: number; weeks: number;
  /** Where the money comes from: tickets, television, sponsors, shirts and drinks. */ from: readonly [number, number, number, number];
  /** Home games in a season and what a ticket costs in a normal city, in dollars. */ home: number; ticket: number;
}> = {
  football: { label: "Football", low: true, draw: true, indoor: false, start: 32, weeks: 40, from: [0.27, 0.38, 0.25, 0.1], home: 24, ticket: 52 },
  basketball: { label: "Basketball", low: false, draw: false, indoor: true, start: 41, weeks: 34, from: [0.3, 0.34, 0.26, 0.1], home: 40, ticket: 78 },
  gridiron: { label: "American football", low: false, draw: false, indoor: false, start: 35, weeks: 22, from: [0.23, 0.52, 0.18, 0.07], home: 11, ticket: 112 },
  baseball: { label: "Baseball", low: true, draw: false, indoor: false, start: 13, weeks: 28, from: [0.38, 0.3, 0.22, 0.1], home: 80, ticket: 34 },
  rugby: { label: "Rugby", low: false, draw: true, indoor: false, start: 35, weeks: 36, from: [0.36, 0.2, 0.33, 0.11], home: 16, ticket: 46 },
  cricket: { label: "Cricket", low: false, draw: true, indoor: false, start: 38, weeks: 26, from: [0.24, 0.38, 0.28, 0.1], home: 14, ticket: 46 },
  aussie: { label: "Australian football", low: false, draw: true, indoor: false, start: 11, weeks: 28, from: [0.32, 0.33, 0.25, 0.1], home: 13, ticket: 40 },
};

/** The competition of a sport in a part of the world: what a normal club there takes in a year, in millions of dollars, and the teams you play against. */
export interface League { id: string; name: string; money: number; teams: readonly string[] }
const LEAGUES: Record<string, League> = Object.fromEntries(([
  ["football:lisbon", "Liga Atlântica", 80, ["Atlético Douro", "SC Minho", "Algarve FC", "Mondego Unidos", "CF Serra Alta", "Pescadores do Sado", "FC Estrela Norte", "Tejo Futebol", "Beira Rovers", "Ilhas FC"]],
  ["football:madrid", "Liga Meseta", 210, ["CF Costa Azul", "Atlético Guadiana", "Deportivo Sierra", "Unión Ribera", "CD Mar Norte", "Racing Alcor", "FC Las Dunas", "CF Mesta", "Club Almenara", "Levante Costero"]],
  ["football:brussels", "Lion League", 60, ["KV Leieland", "RC Ardennes", "Scheldt SK", "Union Haspengouw", "KFC Polder", "RFC Meuse", "SK Kempen", "Royal Dyle", "KV Westhoek", "Sambre FC"]],
  ["football:paris", "Ligue Tricolore", 160, ["FC Garonne", "Olympique Calanques", "Stade du Nord", "AS Loire", "RC Vosges", "US Bretagne", "FC Dauphiné", "Étoile du Rhône", "AC Picardie", "Stade Azur"]],
  ["football:london", "Crown League", 270, ["Merseyvale", "Pennine Rovers", "Tyneholm FC", "Severn Athletic", "Blackmoor Town", "Kingsferry", "Dalesborough", "Solent Wanderers", "Oakhampton Albion", "Trentside FC"]],
  ["football:osaka", "Rising League", 65, ["Tokai Swordfish", "SC Hokuto", "Setouchi FC", "Musashi Eleven", "Aso Volcanics", "Shinano FC", "Nagara SC", "Hyuga Waves", "Tohoku Stars", "Izumo FC", "Kiso Rangers"]],
  ["football:dubai", "Gulf Stars League", 60, ["Al Bahar Club", "Oasis FC", "Al Noor Sporting", "Palm Coast SC", "Falaj United", "Hajar Mountains FC", "Al Reem Club", "Liwa FC", "Pearl Divers", "Al Sahra SC", "Wadi Rovers"]],
  ["basketball:eu", "Continental Hoops League", 70, ["Aegean Tritons", "Bosphorus Lions", "Adriatic Sharks", "Baltic Amber", "Danube Giants", "Rhine Towers", "Milano Navigli", "Vistula Bears", "Cretan Bulls", "Marmara Stars"]],
  ["basketball:us", "National Hoops League", 290, ["Chicago Gales", "Boston Harbors", "Miami Tropics", "Seattle Orcas", "Denver Summits", "Dallas Mustards", "Atlanta Peaches", "Portland Pines", "Detroit Gears", "Phoenix Embers"]],
  ["basketball:asia", "Pacific Hoops League", 55, ["Manila Jeepneys", "Seoul Tigersharks", "Taipei Lanterns", "Bangkok Garudas", "Riyadh Sands", "Doha Pearls", "Nagoya Shachi", "Jakarta Komodos", "Kobe Steamers", "Mumbai Kites", "Hanoi Dragonflies"]],
  ["gridiron:us", "American Gridiron League", 420, ["Chicago Foundry", "Dallas Wranglers", "Seattle Tides", "Denver Peaks", "Miami Mangroves", "Boston Minutes", "Kansas Prairie", "Atlanta Embers", "Detroit Pistonworks", "New Orleans Krewe"]],
  ["baseball:us", "Grand Baseball League", 260, ["Chicago Windmills", "Boston Clippers", "St. Louis Arches", "Houston Orbits", "Seattle Ferries", "Cleveland Foghorns", "Detroit Motors", "Atlanta Oaks", "Denver Altitude", "Miami Flamingos"]],
  ["baseball:osaka", "Sakura Baseball League", 120, ["Tokyo Cormorants", "Yokohama Anchors", "Nagoya Koi", "Sapporo Snowcats", "Fukuoka Kites", "Hiroshima Maples", "Sendai Falcons", "Chiba Surf", "Saitama Herons", "Kyoto Monks", "Okayama Peaches"]],
  ["rugby:eu", "Channel Rugby League", 65, ["Munster Glens", "Leicester Vale", "Basque Rams", "Toulouse Bricks", "Cardiff Slates", "Edinburgh Thistles", "Catalan Suns", "Bath Romans", "Dublin Harps", "Bordeaux Vignes"]],
  ["rugby:sydney", "Southern Rugby League", 50, ["Auckland Sails", "Brisbane River", "Canberra Hills", "Wellington Winds", "Fiji Drums", "Perth Sandgropers", "Melbourne Trams", "Otago Peaks", "Suva Reefs", "Newcastle Colliers", "Tonga Tides"]],
  ["cricket:dubai", "Desert Cricket League", 85, ["Karachi Corals", "Mumbai Monsoons", "Colombo Cinnamons", "Dhaka Rivers", "Doha Dhows", "Muscat Mariners", "Lahore Kites", "Delhi Peacocks", "Kabul Passes", "Jaipur Rubies", "Chittagong Harbours"]],
  ["cricket:sydney", "Summer Cricket League", 60, ["Melbourne Tramways", "Brisbane Jacarandas", "Perth Quokkas", "Adelaide Vines", "Hobart Lighthouses", "Canberra Gumtrees", "Darwin Crocs", "Geelong Bay", "Newcastle Coals", "Gold Coast Boards", "Launceston Mills"]],
  ["aussie:sydney", "Southern Footy League", 75, ["Melbourne Tramcars", "Geelong Woolsheds", "Adelaide Hills", "Perth Sandpipers", "Hobart Harbours", "Brisbane Floodplains", "Ballarat Diggers", "Fremantle Ropes", "Darwin Buffalo", "Bendigo Goldies", "Cairns Reefs"]],
] as const).map(([id, name, money, teams]) => [id, { id, name, money, teams }]));

/** The clubs of every city: name, sport, competition and size (1 = a normal club). */
const CLUBS: Record<CityId, readonly (readonly [name: string, sport: SportId, league: string, size: number, color: string])[]> = {
  lisbon: [["CD Alfama", "football", "football:lisbon", 1.3, "#b5382f"], ["Navegantes Lisboa", "football", "football:lisbon", 0.8, "#2f7f6f"], ["Lisboa Caravels", "basketball", "basketball:eu", 0.75, "#2f6f9f"]],
  madrid: [["CF Castellana", "football", "football:madrid", 1.45, "#6a4fa0"], ["Unión Retiro", "football", "football:madrid", 0.75, "#3d8a4e"], ["Madrid Toros", "basketball", "basketball:eu", 1.2, "#c9762b"]],
  brussels: [["RFC Zenne", "football", "football:brussels", 1.25, "#5a3f9a"], ["Sablon United", "football", "football:brussels", 0.8, "#c2992a"], ["Team Kassei", "basketball", "basketball:eu", 0.7, "#3b6f8f"]],
  paris: [["AS Belleville", "football", "football:paris", 1.4, "#27457f"], ["Olympique Seine", "football", "football:paris", 0.75, "#b0395a"], ["Rugby Montmartre", "rugby", "rugby:eu", 1.2, "#3f8060"]],
  london: [["Camden Rovers", "football", "football:london", 1.25, "#b5382f"], ["Southwark City", "football", "football:london", 0.75, "#35659f"], ["Highbridge Stags", "rugby", "rugby:eu", 1.05, "#7a4a2b"]],
  new_york: [["Harlem Comets", "basketball", "basketball:us", 1.25, "#d9762b"], ["Brooklyn Ironclads", "gridiron", "gridiron:us", 1.1, "#46505f"], ["Queens Lanterns", "baseball", "baseball:us", 1.2, "#2f6f9f"]],
  los_angeles: [["Los Angeles Waves", "basketball", "basketball:us", 1.2, "#2b7fae"], ["Hollywood Coyotes", "gridiron", "gridiron:us", 1, "#b98a2a"], ["Santa Monica Tides", "baseball", "baseball:us", 1, "#2f8f86"]],
  osaka: [["Naniwa Foxes", "baseball", "baseball:osaka", 1.25, "#d0702b"], ["Kansai Lanterns", "football", "football:osaka", 1.1, "#b5382f"], ["Umeda Cranes", "basketball", "basketball:asia", 1, "#4a5f9f"]],
  dubai: [["Marina Falcons", "cricket", "cricket:dubai", 1.2, "#2b7f8f"], ["Creek United", "football", "football:dubai", 1.2, "#7f3f8f"], ["Dune Riders", "basketball", "basketball:asia", 1.1, "#c08a35"]],
  sydney: [["Bondi Breakers", "aussie", "aussie:sydney", 1.2, "#2b86b0"], ["Harbour Kelpies", "rugby", "rugby:sydney", 1.1, "#3f7f4f"], ["Paddington Drakes", "cricket", "cricket:sydney", 1, "#8f3f4f"]],
};

export const CLUB_BUDGETS: Record<ClubBudget, { label: string; x: number }> = { low: { label: "Careful", x: 0.75 }, fair: { label: "Normal", x: 1 }, big: { label: "Big", x: 1.3 }, top: { label: "All in", x: 1.55 } };
export const CLUB_TICKETS: Record<TicketPrice, { label: string; x: number; crowd: number; fans: number }> = { low: { label: "Low", x: 0.8, crowd: 1.16, fans: 0.06 }, fair: { label: "Normal", x: 1, crowd: 1, fans: 0 }, high: { label: "High", x: 1.25, crowd: 0.86, fans: -0.08 } };
export const CHAIR_STYLES: Record<ChairStyle, { label: string; text: string }> = {
  winner: { label: "Wants trophies", text: "Big players' budget and stars. Titles and fans, less profit." },
  builder: { label: "Builds for later", text: "Own talent, a bigger stadium. Slow, but the club grows most." },
  saver: { label: "Watches the money", text: "Small budget, sells stars at their best. Most profit, fewer titles." },
};

export interface Star { id: string; name: string; age: number; /** Levels of strength for the team. */ plus: number; paid: Cents; since: number; /** Hurt until this week. */ hurt?: number; /** Signed by the chair, who may sell again. A star you signed yourself stays. */ byChair?: boolean }
/** A star who left, and would still come back for the same money. */
export interface Gone { star: Star; price: Cents; week: number }
export interface Match { week: number; vs: string; home: boolean; us: number; them: number }
export interface Season { no: number; played: number; won: number; drawn: number; lost: number; last: Match[] }
export interface ClubWeek { week: number; sales: Cents; profit: Cents; fans: number; place: number }
export interface Chair extends Boss { style: ChairStyle }
export interface Club {
  id: string; city: CityId; sport: SportId; league: string; name: string; size: number; color: string;
  /** Strength of the team without stars; 62 is a normal team. */ level: number;
  /** 0..1: how much the city loves the club. */ fans: number;
  seats: number; /** 0..3 */ academy: number; /** Where the last season ended, 1 = champion. */ place: number;
  /** What the owners ask above the normal price, and whether they look for a buyer. */ mark: number; eager?: number;
  since?: number; paid?: Cents;
  budget: ClubBudget; tickets: TicketPrice; /** The name of your own company on the shirts instead of a sponsor's. */ ownShirt?: boolean;
  stars: Star[]; chair?: Chair | null; /** May the chair spend what the club earns? */ purse: boolean; /** Spent and got back by the chair in the past year. */ spent?: { week: number; cost: Cents; star?: string; /** Paid by you: not from what the chair may spend. */ mine?: boolean }[];
  gone?: Gone[]; /** You set these yourself, also when there is a chair. */ myBudget?: boolean; myTickets?: boolean;
  works?: { what: "seats" | "academy"; weeksLeft: number };
  season?: Season; titles: { week: number; name: string }[];
  history: ClubWeek[]; districtId: string; lot?: string;
}
export interface SportGroup { companyId: string; founded: number }

export type ClubDecision =
  | { type: "foundSports"; name: string } | { type: "buyClub"; clubId: string } | { type: "sellClub"; clubId: string }
  | { type: "setClub"; clubId: string; budget?: ClubBudget; tickets?: TicketPrice; ownShirt?: boolean; purse?: boolean; /** Give this back to the chair. */ chairSets?: "budget" | "tickets" }
  | { type: "buildClub"; clubId: string; what: "seats" | "academy" } | { type: "buyStar"; clubId: string; starId: string } | { type: "sellStar"; clubId: string; starId: string } | { type: "returnStar"; clubId: string; starId: string }
  | { type: "hireChair"; clubId: string; bossId: string } | { type: "fireChair"; clubId: string };

export const SPORTS_MIN_VALUE: Cents = cents(100_000_000);
export const CLUB_TAX = 0.02, TEAMS = 12, NORMAL = 62, MAX_STARS = 3, MAX_ACADEMY = 3, SEAT_WEEKS = 24, ACADEMY_WEEKS = 16, SEAT_STEP = 0.2;
const SPREAD = 18, PLAYERS = 0.62, STAFF = 0.16, STADIUM = 0.09;

export const leagueOf = (c: Pick<Club, "league">): League => LEAGUES[c.league]!;
export const clubs = (s: GameState): Club[] => Object.values(s.clubs ?? {});
export const myClubs = (s: GameState): Club[] => clubs(s).filter((c) => c.since !== undefined);
export const sportCo = (s: GameState): Entity | undefined => (s.sportGroup ? s.entities[s.sportGroup.companyId] : undefined);
/** Your club in the same competition: nobody may own two that play each other. */
export const sameLeague = (s: GameState, c: Club): Club | undefined => myClubs(s).find((x) => x.league === c.league && x.id !== c.id);

/** What a club of this size takes in a normal year, in dollars. */
const yearly = (c: Pick<Club, "league" | "size">) => leagueOf(c).money * 1e6 * c.size;
/** What a normal ticket costs at this club: more in a rich competition. */
export const clubTicket = (c: Pick<Club, "league" | "sport">): number => Math.round(SPORTS[c.sport].ticket * clamp((leagueOf(c).money / 90) ** 0.45, 0.8, 1.8));
/** Seats of a normal stadium for this club: full, they bring the tickets' part of a normal year. */
export const normalSeats = (c: Pick<Club, "league" | "size" | "sport">): number => { const S = SPORTS[c.sport]; return Math.max(3000, Math.round((yearly(c) * S.from[0]) / (S.home * clubTicket(c) * 0.86) / 500) * 500); };

/** The three clubs of every city, the same for the same game. */
export function ensureClubs(s: GameState): void {
  if (s.clubs) return;
  s.clubs = {};
  for (const city of Object.keys(CITIES) as CityId[]) CLUBS[city].forEach(([name, sport, league, size, color], i) => {
    const id = `${city}-club${i + 1}`, rng = Rng.fromSeed(s.seed, `club:${id}`), level = Math.round(clamp(NORMAL + (size - 1) * 8 + rng.range(-6, 5), 50, 74) * 10) / 10, base = { league, size, sport };
    s.clubs![id] = {
      id, city, sport, league, name, size, color, level, fans: Math.round(rng.range(0.36, 0.56) * 100) / 100, seats: Math.round((normalSeats(base) * rng.range(0.85, 1.05)) / 500) * 500, academy: rng.chance(0.35) ? 1 : 0, place: placeFor(level),
      mark: Math.round(rng.range(0.92, 1.1) * 100) / 100, ...(rng.chance(0.3) ? { eager: s.week + rng.int(12, 40) } : {}), budget: "fair", tickets: "fair", stars: [], purse: true, titles: [], history: [], districtId: `${city}:${i === 1 ? "university" : "residential"}`,
    };
  });
}

// ───────────────────────── The competition ─────────────────────────

const placeFor = (level: number) => Math.round(usualPlace(level));
export const seasonNo = (c: Pick<Club, "sport">, week: number): number => Math.floor((week - SPORTS[c.sport].start) / 52);
/** Weeks of the season that have been played, or null when there is no football (or basketball) now. */
export const seasonWeek = (c: Pick<Club, "sport">, week: number): number | null => { const S = SPORTS[c.sport], w = (((week - S.start) % 52) + 52) % 52; return w < S.weeks ? w : null; };
export const weeksToStart = (c: Pick<Club, "sport">, week: number): number => (((SPORTS[c.sport].start - week) % 52) + 52) % 52;

/** The team as it plays now: the squad, the stars who are fit, and who leads the club. */
export const strength = (s: GameState, c: Club): number => c.level + c.stars.reduce((a, x) => a + ((x.hurt ?? 0) > s.week ? 0 : x.plus), 0);
const others = (s: GameState, c: Club, no: number): { name: string; level: number }[] => {
  const mates = clubs(s).filter((x) => x.league === c.league && x.id !== c.id).map((x) => ({ name: x.name, level: strength(s, x) })), names = leagueOf(c).teams.slice(0, TEAMS - 1 - mates.length);
  return [...mates, ...names.map((name, i) => { const r = Rng.fromSeed(s.seed, `team:${c.league}:${name}:${no}`); return { name, level: clamp(NORMAL - 7.5 + (17 * i) / Math.max(1, names.length - 1) + r.normal(0, 3.4), 50, 80) }; })];
};
const winChance = (gap: number) => 1 / (1 + Math.exp(-gap / 8));
/** Points another team has after this many games: its strength, and luck that stays with it all season. */
const pointsOf = (s: GameState, c: Club, no: number, t: { name: string; level: number }, n: number) => {
  const p = winChance(t.level - NORMAL), luck = Rng.fromSeed(s.seed, `luck:${c.league}:${t.name}:${no}`).normal(0, 0.9);
  return Math.max(0, Math.round(n * (0.25 + 2.35 * p) + luck * Math.sqrt(n)));
};
export interface Row { name: string; played: number; points: number; you?: boolean }
export const pointsNow = (x: Season | undefined): number => (x ? x.won * 3 + x.drawn : 0);
/** The table of the competition of one of your clubs. */
export function leagueTable(s: GameState, c: Club): Row[] {
  const n = c.season?.played ?? 0, no = c.season?.no ?? seasonNo(c, s.week);
  const rows: Row[] = [{ name: c.name, played: n, points: pointsNow(c.season), you: true }, ...others(s, c, no).map((t) => ({ name: t.name, played: n, points: pointsOf(s, c, no, t, n) }))];
  return rows.sort((a, b) => b.points - a.points || (a.you ? -1 : b.you ? 1 : a.name.localeCompare(b.name)));
}
/** Where it stands now: in the table, or where the last season ended. */
export const placeNow = (s: GameState, c: Club): number => (c.since !== undefined && c.season && c.season.played >= 4 ? leagueTable(s, c).findIndex((r) => r.you) + 1 : c.place);

function score(sport: SportId, rng: Rng, result: "W" | "D" | "L"): [number, number] {
  const few = () => (rng.chance(0.5) ? 1 : rng.chance(0.6) ? 2 : 3);
  if (SPORTS[sport].low) { const lo = rng.int(0, sport === "baseball" ? 4 : 2), hi = lo + few(); return result === "D" ? [lo, lo] : result === "W" ? [hi, lo] : [lo, hi]; }
  const [a, b] = sport === "basketball" ? [84, 118] : sport === "gridiron" ? [10, 27] : sport === "cricket" ? [138, 190] : sport === "aussie" ? [58, 96] : [9, 27], lo = rng.int(a!, b!), hi = lo + rng.int(1, sport === "cricket" || sport === "aussie" ? 34 : 17);
  return result === "D" ? [lo, lo] : result === "W" ? [hi, lo] : [lo, hi];
}

function play(s: GameState, c: Club, rng: Rng): Match {
  const x = c.season!, list = others(s, c, x.no), foe = list[(x.played * 5 + x.no * 3) % list.length]!, home = x.played % 2 === 0, p = winChance(strength(s, c) - foe.level + (home ? 2.5 : -2.5)), roll = rng.next();
  const draws = SPORTS[c.sport].draw ? 0.24 * (1 - Math.abs(2 * p - 1)) + 0.03 : 0, win = p * (1 - draws), result = roll < win ? "W" : roll < win + draws ? "D" : "L", [us, them] = score(c.sport, rng, result);
  x.played++; if (result === "W") x.won++; else if (result === "D") x.drawn++; else x.lost++;
  const m = { week: s.week, vs: foe.name, home, us, them };
  x.last = [...x.last, m].slice(-6);
  return m;
}

// ───────────────────────── What a club earns ─────────────────────────

/** Players of a club everybody loves want to be paid like it. */
const famous = (fans: number) => 0.72 + 0.56 * fans;
type Try = Partial<Pick<Club, "level" | "fans" | "budget" | "tickets" | "seats" | "academy" | "place" | "ownShirt">> & { skill?: number; strength?: number };
/** Part of the seats that would be taken if there were enough of them. */
export function crowd(s: GameState, c: Club, t: Try = {}): number {
  const fans = t.fans ?? c.fans, st = t.strength ?? strength(s, c), T = CLUB_TICKETS[t.tickets ?? c.tickets];
  return (0.46 + 0.7 * fans + 0.012 * (st - NORMAL)) * T.crowd * clamp(1 + 0.03 * gapOf(s, c.city), 0.93, 1.05) * (normalSeats(c) / (t.seats ?? c.seats));
}
const starWages = (c: Club) => c.stars.reduce((a, x) => a + starWage(c, x), 0);
/** What a star is paid a week. */
export const starWage = (c: Club, x: Pick<Star, "plus">): Cents => cents((yearly(c) * 0.014 * x.plus) / 52);
/** A whole year of the club, week by week the same: what comes in, what goes out, before tax. */
export function clubYear(s: GameState, c: Club, t: Try = {}) {
  const S = SPORTS[c.sport], Y = yearly(c), fans = t.fans ?? c.fans, place = t.place ?? c.place, skill = t.skill ?? (c.since !== undefined ? c.chair?.skill ?? 0 : 0.5), seats = t.seats ?? c.seats, own = t.ownShirt ?? c.ownShirt;
  const full = Math.min(0.99, crowd(s, c, t)), tickets = seats * full * S.home * clubTicket(c) * CLUB_TICKETS[t.tickets ?? c.tickets].x;
  const tv = Y * S.from[1] * (1.3 - (0.6 * (place - 1)) / (TEAMS - 1)), sponsors = Y * S.from[2] * (0.45 + 1.1 * fans) * (0.88 + 0.24 * skill) * (own ? 0.55 : 1), shirts = Y * S.from[3] * (0.3 + 1.4 * fans) * (1 + 0.07 * c.stars.length);
  const players = Y * PLAYERS * CLUB_BUDGETS[t.budget ?? c.budget].x * famous(fans) + (starWages(c) / 100) * 52, staff = Y * STAFF, stadium = Y * STADIUM * (0.4 + 0.6 * (seats / normalSeats(c))), academy = Y * 0.012 * (t.academy ?? c.academy);
  return { tickets, tv, sponsors, shirts, players, staff, stadium, academy, sales: tickets + tv + sponsors + shirts, costs: players + staff + stadium + academy, full };
}
/** Prize money at the end of a season. */
export const prizeFor = (c: Club, place: number): Cents => cents(yearly(c) * (place === 1 ? 0.12 : place === 2 ? 0.07 : place === 3 ? 0.045 : place <= 5 ? 0.02 : 0));
/** The place a team of this strength usually ends in, not rounded. */
const usualPlace = (level: number) => clamp(6.5 - (level - NORMAL) / 2.1, 1, TEAMS);

/** Where the strength of the team goes with this budget, academy and chair. */
export const levelGoal = (c: Club, t: Try = {}): number => NORMAL - 1 + SPREAD * Math.log(CLUB_BUDGETS[t.budget ?? c.budget].x) + 1.4 * (t.academy ?? c.academy) + 4 * (t.skill ?? c.chair?.skill ?? 0);
/** Where the love of the city goes with these results, prices and people. */
export function fansGoal(s: GameState, c: Club, t: Try = {}): number {
  const place = t.place ?? placeNow(s, c), lately = c.titles.filter((x) => s.week - x.week < 104).length;
  return clamp(0.2 + 0.44 * (1 - (place - 1) / (TEAMS - 1)) + CLUB_TICKETS[t.tickets ?? c.tickets].fans + 0.07 * (t.skill ?? c.chair?.skill ?? 0) + 0.025 * c.stars.length + 0.015 * (t.academy ?? c.academy) + 0.05 * Math.min(2, lately), 0.08, 0.96);
}

/** Where the club stands after a year or two with this budget for players, as it runs now: its strength with the stars, the usual place, and what a week brings after tax. */
export function budgetAhead(s: GameState, c: Club, budget: ClubBudget): { strength: number; place: number; week: Cents } {
  const level = levelGoal(c, { budget }) + c.stars.reduce((a, x) => a + x.plus, 0), place = usualPlace(level), fans = fansGoal(s, c, { place }), y = clubYear(s, c, { budget, place, fans, strength: level });
  return { strength: Math.round(level), place: Math.round(place), week: Math.round(cents(afterTax(c.city, y.sales - y.costs - ((c.chair?.salaryWeek ?? 0) * 52) / 100 + prizeFor(c, Math.round(place)) / 100) / 52)) };
}
const afterTax = (city: CityId, x: number) => x - Math.max(0, x) * CITIES[city].corporateTax;
/** Per week, after tax: as it runs today, and after about two seasons with a good chair and an academy. */
export function clubForecast(s: GameState, c: Club) {
  const now = clubYear(s, c), today = Math.round(cents(afterTax(c.city, now.sales - now.costs + prizeFor(c, c.place) / 100) / 52)), skill = Math.max(0.7, c.chair?.skill ?? 0), academy = Math.max(2, c.academy);
  const later = (["low", "fair", "big"] as const).flatMap((budget) => (["fair", "high"] as const).map((tickets) => ({ budget, tickets }))).map((t) => {
    const level = levelGoal(c, { ...t, academy, skill }), place = usualPlace(level), fans = fansGoal(s, c, { ...t, place, academy, skill }), y = clubYear(s, c, { ...t, academy, skill, place, fans, strength: level }), year = y.sales - y.costs + prizeFor(c, Math.round(place)) / 100;
    return { week: Math.round(cents(afterTax(c.city, year) / 52)), worth: worthOf(y.sales, fans), place: Math.round(place) };
  });
  const best = later.reduce((a, x) => (x.week * 52 * 10 + x.worth > a.week * 52 * 10 + a.worth ? x : a)), ask = clubAsk(s, c);
  let fix = 0; for (let a = c.academy; a < academy; a++) fix += buildCost(c, "academy", a);
  return { today, later: best.week, worthLater: best.worth, placeLater: best.place, total: ask + Math.round(ask * CLUB_TAX), fix };
}
/** Buyers pay for what a club takes in, not for what it earns: more for one the whole city loves. */
const worthOf = (sales: number, fans: number): Cents => Math.round(cents(sales * (1.05 + 1.5 * fans)) / 100_000_00) * 100_000_00;
export const clubWorth = (s: GameState, c: Club): Cents => worthOf(clubYear(s, c).sales, c.fans) + c.stars.reduce((a, x) => a + starValue(c, x), 0);
export const clubAsk = (s: GameState, c: Club): Cents => Math.round((clubWorth(s, c) * c.mark * (c.eager !== undefined ? 1 : 1.18)) / 100_000_00) * 100_000_00;

/** The next step of the stadium or the academy. */
export const buildCost = (c: Club, what: "seats" | "academy", academy = c.academy): Cents => Math.round(cents(what === "seats" ? normalSeats(c) * SEAT_STEP * clubTicket(c) * SPORTS[c.sport].home * 5.2 * Math.sqrt(CITIES[c.city].constructionIndex) : yearly(c) * (0.05 + 0.03 * academy)) / 10_000_00) * 10_000_00;
/** What a bigger stadium adds a week after tax: nothing as long as there are empty seats. */
export const seatsGain = (s: GameState, c: Club): Cents => { const a = clubYear(s, c), b = clubYear(s, c, { seats: nextSeats(c) }); return Math.round(cents(afterTax(c.city, b.sales - b.costs - a.sales + a.costs) / 52)); };
export const nextSeats = (c: Club): number => c.seats + Math.round((normalSeats(c) * SEAT_STEP) / 500) * 500;

// ───────────────────────── Stars ─────────────────────────

const AGE = (age: number) => (age <= 22 ? 1.3 : age <= 26 ? 1.12 : age <= 29 ? 0.8 : age <= 31 ? 0.45 : 0.2);
export const starValue = (c: Club, x: Pick<Star, "plus" | "age">): Cents => Math.round(cents(yearly(c) * 0.045 * x.plus * AGE(x.age)) / 10_000_00) * 10_000_00;
const FIRST = ["Tiago", "Ruben", "Mateo", "Iker", "Jonas", "Lucas", "Moussa", "Karim", "Theo", "Callum", "Declan", "Marcus", "Darius", "Trey", "Kenji", "Haruto", "Sota", "Omar", "Yusuf", "Lachlan", "Cooper", "Milan", "Emil", "Nico", "Andre", "Leon"];
const LAST = ["Vidal", "Sorrento", "Okafor", "Lindqvist", "Marchetti", "Duarte", "Verhaegen", "Castro", "Mbaye", "Whitlock", "Rhodes", "Carver", "Hollis", "Tanabe", "Morishita", "Haddad", "Farouk", "Brennan", "Kowalski", "Petrov", "Navarro", "Lemaire", "Osei", "Bergman", "Silva", "Novak"];
const MARKET_WEEKS = 8;
/** Three players who would come: a talent, one in his best years, and an old hand. They change every two months. */
export const starsForSale = (s: GameState, c: Club): (Star & { price: Cents })[] => starsAt(s, c, Math.floor(s.week / MARKET_WEEKS)).filter((x) => !c.stars.some((y) => y.id === x.id) && !(c.spent ?? []).some((y) => y.star === x.id));
function starsAt(s: GameState, c: Club, round: number): (Star & { price: Cents })[] {
  const rng = Rng.fromSeed(s.seed, `stars:${c.id}:${round}`);
  return ([[18, 21, 1.8, 3.2], [23, 27, 3, 5.6], [29, 32, 3, 5]] as const).map(([a, b, lo, hi], i) => {
    const x: Star = { id: `${c.id}-${round}-${i}`, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, age: rng.int(a, b), plus: Math.round(rng.range(lo, hi) * 10) / 10, paid: 0, since: s.week };
    return { ...x, price: Math.round((starValue(c, x) * rng.range(1, 1.15)) / 10_000_00) * 10_000_00 };
  });
}
/** So long a star who left would still come back for the money you got; longer in a game from before the button asked first. */
export const BACK_WEEKS = 8, OLD_BACK_WEEKS = 40;
export const backWeeks = (s: GameState, c: Club, x: Gone): number => x.week + (c.gone ? BACK_WEEKS : OLD_BACK_WEEKS) - s.week;
/** Stars who left and would come back. Games from before this was kept look it up in what the club bought and sold. */
export function mayReturn(s: GameState, c: Club): Gone[] {
  const old = (): Gone[] => { const sold = (c.spent ?? []).filter((x) => x.cost < 0); return (c.spent ?? []).flatMap((b) => { const [round, i] = b.star?.startsWith(`${c.id}-`) ? b.star.slice(c.id.length + 1).split("-").map(Number) : [], x = round === undefined ? undefined : starsAt(s, c, round)[i!]; if (!x || c.stars.some((y) => y.id === x.id)) return []; const out = sold.find((y) => y.week >= b.week && y.cost === -starValue(c, x)); return out ? [{ star: { id: x.id, name: x.name, age: x.age, plus: x.plus, paid: b.cost, since: b.week }, price: -out.cost, week: out.week }] : []; }); };
  return (c.gone ?? old()).filter((x) => backWeeks(s, c, x) > 0);
}

// ───────────────────────── What you can do ─────────────────────────

export function sportsBlocked(s: GameState, coValue: Cents): string | null {
  if (s.sportGroup) return "You already have a sports company.";
  return coValue < SPORTS_MIN_VALUE ? `Your company needs to be worth ${fmtM(SPORTS_MIN_VALUE)} (now ${fmtM(coValue)}).` : null;
}
const STYLE_IDS = Object.keys(CHAIR_STYLES) as ChairStyle[];
/** Three who would like to chair this club, each with a way of their own. */
export const chairChoices = (s: GameState, c: Club): Chair[] => bossChoices(s, `chair:${c.id}`, (k) => (2_500 + 14_000 * k * k) * Math.sqrt(yearly(c) / 1e8), c.chair ? [c.chair.id] : []).map((b, i) => ({ ...b, style: STYLE_IDS[(i + Math.floor(s.week / 6)) % 3]! }));

const logo = (c?: Club) => ({ icon: "🏟️", color: c?.color ?? "#2f6f9f" });
const story = (c: Club, headline: string, body: string, importance: number) => ({ headline, body, company: c.name, logo: logo(c), tag: SPORTS[c.sport].label, badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });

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
  const e = sportCo(s), c = s.clubs![d.clubId];
  if (!e) return "Start a sports company first.";
  if (!c) return "Club not found.";
  if (d.type === "buyClub") {
    if (c.since !== undefined) return `${c.name} is already yours.`;
    if (!s.cities.includes(c.city)) return `Open a café in ${CITIES[c.city].name} first.`;
    const rival = sameLeague(s, c);
    if (rival) return `${c.name} plays against ${rival.name}: nobody may own two clubs in one competition.`;
    const ask = clubAsk(s, c), total = ask + Math.round(ask * CLUB_TAX);
    if (e.ledger.cash < total) return `${e.name} needs ${fmtM(total)}.`;
    post(e, [["fixed_assets", total], ["cash", -total]]);
    Object.assign(c, { since: s.week, paid: total, history: [], purse: true }); delete c.eager;
    startSeason(s, c, true);
    say(`🏟️ ${e.name} takes over ${c.name} for ${fmtM(ask)}.`, "good", story(c, `${c.name} has a new owner`, `${e.name} pays ${fmtM(ask)} for the club. The fans in ${CITIES[c.city].name} want to see trophies.`, 90));
    return null;
  }
  if (c.since === undefined) return `${c.name} is not yours.`;
  switch (d.type) {
    case "setClub":
      if (d.budget && CLUB_BUDGETS[d.budget]) { c.budget = d.budget; if (c.chair) c.myBudget = true; }
      if (d.tickets && CLUB_TICKETS[d.tickets]) { c.tickets = d.tickets; if (c.chair) c.myTickets = true; }
      if (d.chairSets === "budget") delete c.myBudget;
      if (d.chairSets === "tickets") delete c.myTickets;
      if (d.chairSets && c.chair) chairSets(s, c);
      if (d.ownShirt !== undefined) c.ownShirt = !!d.ownShirt;
      if (d.purse !== undefined) c.purse = !!d.purse;
      return null;
    case "fireChair":
      if (!c.chair) return "Nobody chairs this club.";
      say(`👋 ${c.chair.name} leaves ${c.name}.`, "neutral"); expense(e, "wages", c.chair.salaryWeek * 8); c.chair = null;
      return null;
    case "hireChair": {
      const b = chairChoices(s, c).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * 4) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * 4); c.chair = { ...b, since: s.week };
      say(`🤝 ${b.name} is the new chair of ${c.name}.`, "good");
      return null;
    }
    case "buildClub": return build(s, e, c, d.what, say);
    case "buyStar": return signStar(s, e, c, d.starId, say);
    case "sellStar": return letGo(s, e, c, d.starId, say);
    case "returnStar": {
      const x = mayReturn(s, c).find((y) => y.star.id === d.starId), rest = mayReturn(s, c).filter((y) => y !== x && y.star.id !== d.starId);
      if (!x) return "This player signed somewhere else.";
      if (c.stars.length >= MAX_STARS) return `${c.name} has ${MAX_STARS} stars. Sell one first.`;
      const no = pay(s, e, c, x.price, x.star.id);
      if (no) return no;
      c.stars.push({ ...x.star, paid: x.price, since: s.week }); c.gone = rest;
      say(`⭐ ${x.star.name} comes back to ${c.name} for ${fmtM(x.price)}.`, "good");
      return null;
    }
    case "sellClub": {
      const price = clubWorth(s, c), book = Math.min(c.paid ?? 0, Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
      post(e, [["cash", price], ["fixed_assets", -book], ["other_income", -(price - book)]]);
      const tax = payTaxNow(e);
      leave(c);
      say(`💰 ${e.name} sells ${c.name} for ${fmtM(price)}${tax ? `, with ${fmtM(tax)} of tax on the profit` : ""}.`, "neutral", story(c, `${c.name} sold`, `A new owner pays ${fmtM(price)}.`, 76));
      return null;
    }
  }
}
/** The club goes on without you. */
export function leave(c: Club): void {
  for (const k of ["since", "paid", "chair", "season", "works", "ownShirt", "spent", "gone", "myBudget", "myTickets"] as const) delete c[k];
  Object.assign(c, { budget: "fair", tickets: "fair", history: [], stars: [], mark: 1.05, purse: true });
}
const note = (s: GameState, c: Club, cost: Cents, star?: string, by?: string) => { c.spent = [...(c.spent ?? []).filter((x) => x.week > s.week - 52), { week: s.week, cost, ...(star ? { star } : {}), ...(by ? {} : { mine: true }) }]; };
function pay(s: GameState, e: Entity, c: Club, cost: Cents, star?: string, by?: string): string | null {
  if (e.ledger.cash < cost) return `${e.name} needs ${fmtM(cost)}.`;
  post(e, [["fixed_assets", cost], ["cash", -cost]]); c.paid = (c.paid ?? 0) + cost; note(s, c, cost, star, by);
  return null;
}
function build(s: GameState, e: Entity, c: Club, what: "seats" | "academy", say: Say, by?: string): string | null {
  if (c.works) return "The builders are already at work.";
  if (what === "academy" && c.academy >= MAX_ACADEMY) return "The academy can't get better.";
  if (what === "seats" && nextSeats(c) > normalSeats(c) * 2.05) return "The stadium can't get bigger here.";
  const cost = buildCost(c, what), no = pay(s, e, c, cost, undefined, by);
  if (no) return no;
  c.works = { what, weeksLeft: what === "seats" ? SEAT_WEEKS : ACADEMY_WEEKS };
  say(what === "seats" ? `🏗️ ${c.name} builds a bigger stadium for ${fmtM(cost)}.` : `🏗️ ${c.name} builds a better academy for ${fmtM(cost)}.`, "good");
  return null;
}
function signStar(s: GameState, e: Entity, c: Club, starId: string, say: Say, by?: string): string | null {
  const x = starsForSale(s, c).find((y) => y.id === starId);
  if (!x) return "This player signed somewhere else.";
  if (c.stars.length >= MAX_STARS) return `${c.name} has ${MAX_STARS} stars. Sell one first.`;
  const no = pay(s, e, c, x.price, x.id, by);
  if (no) return no;
  c.stars.push({ id: x.id, name: x.name, age: x.age, plus: x.plus, paid: x.price, since: s.week, ...(by ? { byChair: true } : {}) });
  say(`⭐ ${x.name} signs for ${c.name} for ${fmtM(x.price)}.`, "good", story(c, `${x.name} signs for ${c.name}`, `${fmtM(x.price)} for a player of ${x.age}. The fans line up for the new shirt.`, 72));
  return null;
}
function letGo(s: GameState, e: Entity, c: Club, starId: string, say: Say, by?: string): string | null {
  const x = c.stars.find((y) => y.id === starId);
  if (!x) return "This player is not at your club.";
  const price = starValue(c, x), before = mayReturn(s, c), book = Math.min(x.paid, Math.max(0, e.ledger.fixed_assets + e.ledger.accum_depreciation));
  post(e, [["cash", price], ["fixed_assets", -book], ["other_income", -(price - book)]]);
  c.paid = Math.max(0, (c.paid ?? 0) - x.paid); c.stars = c.stars.filter((y) => y !== x); note(s, c, -price, undefined, by); c.gone = [...before, { star: x, price, week: s.week }];
  say(by ? `👋 ${by} sells ${x.name} of ${c.name} for ${fmtM(price)}.` : `👋 ${x.name} leaves ${c.name} for ${fmtM(price)}.`, price >= x.paid ? "good" : "neutral");
  return null;
}

// ───────────────────────── The week ─────────────────────────

function startSeason(s: GameState, c: Club, joined = false): void {
  const w = seasonWeek(c, s.week), no = seasonNo(c, s.week);
  if (w === null) { delete c.season; return; }
  // Bought halfway: the games so far went as this team usually does.
  const n = joined ? w : 0, p = winChance(strength(s, c) - NORMAL), won = Math.round(n * p * 0.85), drawn = SPORTS[c.sport].draw ? Math.round(n * 0.18) : 0;
  c.season = { no, played: n, won: Math.min(won, n), drawn: Math.min(drawn, n - Math.min(won, n)), lost: 0, last: [] };
  c.season.lost = n - c.season.won - c.season.drawn;
}
function endSeason(s: GameState, e: Entity, c: Club, pnl: Pnl, say: Say): void {
  const place = leagueTable(s, c).findIndex((r) => r.you) + 1, prize = prizeFor(c, place), before = c.place, L = leagueOf(c);
  c.place = place;
  if (prize > 0) post(e, [["cash", prize], ["other_income", -prize]], pnl);
  if (place === 1) {
    c.titles.push({ week: s.week, name: L.name }); c.fans = clamp(c.fans + 0.06, 0, 0.97);
    if (s.brand[c.city] !== undefined) s.brand[c.city] = Math.min(0.95, Math.round((s.brand[c.city]! + 0.04) * 1000) / 1000);
    say(`🏆 ${c.name} wins the ${L.name}!`, "good", story(c, `${c.name} are the champions!`, `The whole of ${CITIES[c.city].name} is out on the street. The title brings ${fmtM(prize)}.`, 95));
  } else say(`🏁 ${c.name} ends the season in place ${place}${prize ? `, worth ${fmtM(prize)}` : ""}.`, place <= before ? "good" : "neutral", story(c, `${c.name}: place ${place}`, `${place < before ? "Better" : place > before ? "Lower" : "The same"}${place === before ? " as" : " than"} last season. ${place <= 5 ? `Good for ${fmtM(prize)}.` : "No prize money this time."}`, 60));
  // A year older: talent grows, old legs get slower.
  for (const x of [...c.stars, ...(c.gone ?? []).map((g) => g.star)]) { x.age++; x.plus = Math.round(clamp(x.plus + (x.age <= 23 ? 1.1 : x.age <= 28 ? 0.1 : -1.3), 0, 8) * 10) / 10; }
  c.stars = c.stars.filter((x) => { if (x.plus >= 0.5 && x.age < 36) return true; say(`👋 ${x.name} stops playing.`, "neutral"); return false; });
  delete c.season;
}

/** The chair sets the players' budget and the tickets, unless you do that yourself. */
function chairSets(s: GameState, c: Club): void {
  const b = c.chair!, y = clubYear(s, c);
  const plan = cents(y.sales - y.costs + CLUB_BUDGETS[c.budget].x * PLAYERS * famous(c.fans) * yearly(c)), room = (x: ClubBudget) => plan - cents(PLAYERS * famous(c.fans) * yearly(c) * CLUB_BUDGETS[x].x), least = cents(yearly(c) * (b.style === "winner" ? 0.02 : b.style === "builder" ? 0.07 : 0.1));
  // The most the club can pay for players while it still earns something.
  const most: ClubBudget[] = b.style === "winner" ? ["top", "big", "fair", "low"] : b.style === "builder" ? ["fair", "low"] : c.fans < 0.4 ? ["fair", "low"] : ["low"];
  if (!c.myBudget) c.budget = most.find((x) => room(x) >= least) ?? "low";
  if (!c.myTickets) c.tickets = y.full > 0.97 ? (b.style === "saver" || crowd(s, c, { tickets: "high" }) > 0.95 ? "high" : "fair") : y.full < 0.7 ? "low" : "fair";
}
/** The chair builds, and buys and sells stars, from what the club earned in the past year. A star you signed yourself stays. */
function chairWorks(s: GameState, e: Entity, c: Club, say: Say): void {
  chairSets(s, c);
  if (!c.purse) return;
  const b = c.chair!, y = clubYear(s, c), year = c.history.slice(-52).reduce((a, h) => a + h.profit, 0), spent = (c.spent ?? []).filter((x) => x.week > s.week - 52 && !x.mine).reduce((a, x) => a + x.cost, 0);
  let budget = Math.min((c.history.length < 26 ? year : year - spent), groupMoney(s) * 0.3);
  const pays = (cost: Cents) => cost <= budget && groupMoney(s) > cost;
  if (b.style !== "winner" || c.stars.length === MAX_STARS) for (const x of [...c.stars]) if (x.byChair && ((x.age === 28 && b.style !== "winner") || (x.plus < 2 && x.age > 29))) { budget += starValue(c, x); letGo(s, e, c, x.id, say, b.name); }
  const gain = seatsGain(s, c), seats = buildCost(c, "seats");
  if (!c.works && y.full > 0.985 && gain > 0 && seats / gain < 52 * 9 && pays(seats) && !build(s, e, c, "seats", say, b.name)) return;
  if (!c.works && c.academy < (b.style === "saver" ? 1 : b.style === "winner" ? 2 : MAX_ACADEMY) && pays(buildCost(c, "academy")) && !build(s, e, c, "academy", say, b.name)) return;
  if (c.stars.length < (b.style === "winner" ? MAX_STARS : b.style === "builder" ? 2 : 1)) {
    const x = starsForSale(s, c).filter((q) => pays(q.price) && (b.style === "winner" ? q.age < 31 : q.age < 23)).sort((p, q) => q.plus / q.price - p.plus / p.price)[0];
    if (x) signStar(s, e, c, x.id, say, b.name);
  }
}

export function runClubs(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, e = sportCo(s);
  if (!s.clubs) return pnl;
  const rng = Rng.fromSeed(s.seed, `clubs:${s.week}`);
  // The clubs of others live on.
  for (const c of clubs(s)) {
    if (c.since !== undefined) continue;
    c.level = clamp(c.level + (NORMAL + (c.size - 1) * 8 - c.level) * 0.01 + rng.normal(0, 0.35), 48, 76);
    if (seasonWeek(c, s.week) === SPORTS[c.sport].weeks - 1) c.place = clamp(placeFor(c.level) + rng.int(-2, 2), 1, TEAMS);
    c.fans = clamp(c.fans + (fansGoal(s, c, { place: c.place, skill: 0.5 }) - c.fans) * 0.012, 0.15, 0.85);
    if (c.eager !== undefined && s.week >= c.eager) delete c.eager;
    else if (c.eager === undefined && rng.chance(0.007)) c.eager = s.week + rng.int(16, 40);
  }
  if (!e || e.bankrupt) return pnl;
  for (const c of myClubs(s)) {
    const p: Pnl = {}, S = SPORTS[c.sport], w = seasonWeek(c, s.week), r = Rng.fromSeed(s.seed, `match:${c.id}:${s.week}`);
    if (c.chair) { expense(e, "wages", c.chair.salaryWeek, p); if (s.week % 4 === 0) chairWorks(s, e, c, say); }
    if (c.works && (c.works.weeksLeft -= 1) <= 0) { if (c.works.what === "seats") { c.seats = nextSeats(c); say(`🎉 The bigger stadium of ${c.name} is open: ${c.seats.toLocaleString("en-US")} seats.`, "good"); } else { c.academy++; say(`🎉 The new academy of ${c.name} is open.`, "good"); } delete c.works; }
    if (w === 0 || (w !== null && !c.season)) startSeason(s, c, w !== 0);
    for (const x of c.stars) if (w !== null && (x.hurt ?? 0) <= s.week && r.chance(0.009)) { x.hurt = s.week + r.int(6, 18); say(`🤕 ${x.name} of ${c.name} is hurt: out for ${x.hurt - s.week} weeks.`, "bad"); }
    // Tickets come in during the season, half of them on season cards; the rest is spread over the year.
    const y = clubYear(s, c), week = (v: number) => cents(v / 52), gate = w !== null ? cents((y.tickets / S.weeks) * clamp(r.normal(1, 0.05), 0.85, 1.15)) : 0;
    const other = week(y.tv + y.sponsors + y.shirts), sales = gate + other;
    post(e, [["cash", sales], ["revenue", -sales]], p);
    expense(e, "wages", week(y.players + y.staff), p); expense(e, "rent", week(y.stadium * 0.7), p); expense(e, "utilities", week(y.stadium * 0.3), p); if (y.academy) expense(e, "marketing", week(y.academy), p);
    if (w !== null && c.season) { play(s, c, r); if (w === S.weeks - 1) endSeason(s, e, c, p, say); }
    c.level = clamp(c.level + (levelGoal(c) - c.level) * 0.03, 40, 88);
    c.fans = clamp(c.fans + (fansGoal(s, c) - c.fans) * 0.013, 0.05, 0.97);
    const profit = -Object.values(p).reduce((a, v) => a + (v ?? 0), 0);
    for (const [k, v] of Object.entries(p)) pnl[k as Account] = (pnl[k as Account] ?? 0) + (v ?? 0);
    c.history = [...c.history, { week: s.week, sales, profit, fans: Math.round(c.fans * 100) / 100, place: placeNow(s, c) }].slice(-156);
  }
  return pnl;
}

/** What the company of your clubs is worth: a club is worth what a buyer pays for it. */
export const sportsValue = (s: GameState): Cents => sisterValue(sportCo(s), 0, 0, Math.round(myClubs(s).reduce((a, c) => a + clubWorth(s, c), 0)));
/** How much better a city knows your company because of its club there: more with your own name on the shirts. */
export const clubFame = (s: GameState, city: CityId): number => { const c = myClubs(s).filter((x) => x.city === city); return Math.min(0.2, c.reduce((a, x) => a + (0.03 + (x.ownShirt ? 0.12 : 0)) * (0.3 + 1.1 * x.fans), 0)); };
export const sportsUpstream = (s: GameState): Cents => sisterUpstream(s, sportCo(s), Math.max(1_000_000_00, myClubs(s).reduce((a, c) => a + cents(clubYear(s, c).costs / 52), 0) * 6));
