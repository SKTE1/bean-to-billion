import { bestModel } from "./ai";
import { groupParts, netWorth } from "./boards";
import { START_YEAR, weekToDate } from "./calendar";
import { allDebts } from "./debts";
import type { Cents } from "./money";
import { MONUMENTS, ownedIds } from "./monuments";
import type { Outcome } from "./phone";
import { Rng } from "./rng";
import type { StatPoint } from "./stats";
import { remember, trophies } from "./trophies";
import type { GameState } from "./types";

/**
 * Your year: at New Year you look back at the last 52 weeks, and say what you want from the next ones.
 * Amounts are always for one week, as everywhere in the game: a year is the average of its weeks.
 */
export type GoalKind = "worth" | "profit" | "cup" | "debt" | "rich" | "model" | "monument" | "rival" | "cafes";
export interface YearGoal { kind: GoalKind; label: string; sub: string; /** What has to be reached, and where it stood. */ target: number; from: number; /** The rival it is about. */ ref?: string }
export interface YearCup { cup: string; club: string; color: string }
export interface YearPage {
  year: number; week: number; id: string; head: string; sub: string;
  /** A normal week of this year, and of the year before. */ profit: Cents; before?: Cents;
  /** Net worth at the end, a year ago, and on the way (about 26 points). */ worth: Cents; was?: Cents; path: Cents[];
  best?: { week: number; profit: Cents }; worst?: { week: number; profit: Cents };
  /** What the group is made of now, and a year ago. */ parts: { id: string; value: Cents }[]; then?: { id: string; value: Cents }[];
  cups: YearCup[]; /** What else is worth telling. */ told: { kind: string; head: string; sub: string }[];
  /** What you wanted, and whether it came true. */ kept?: { label: string; done: boolean };
  goals: YearGoal[]; goal?: YearGoal;
}

const YEAR = 52;
const mean = (p: StatPoint[]): Cents => Math.round(p.reduce((a, x) => a + x.profit, 0) / Math.max(1, p.length));
const debtsOf = (s: GameState): Cents => allDebts(s).reduce((a, x) => a + x.balance, 0);
const ahead = (s: GameState): boolean => { const m = bestModel(s); return !!m && !!s.ai && s.ai.rivals.every((r) => r.score < m.score); };
/** A round number that is easy to remember. */
const nice = (c: Cents): Cents => { const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, c))) - 1); return Math.round(c / step) * step; };
const usd = (c: Cents) => { const d = c / 100, [v, u] = d >= 1e9 ? [d / 1e9, "B"] : d >= 1e6 ? [d / 1e6, "M"] : d >= 1e3 ? [d / 1e3, "K"] : [d, ""]; return `$${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10}${u}`; };
const cupsSince = (s: GameState, week: number) => trophies(s).filter((t) => t.kind === "cup" && t.week > week);

/** Where a wish stands now. */
export function goalNow(s: GameState, g: YearGoal, start: number): { now: number; done: boolean; text: string } {
  switch (g.kind) {
    case "worth": { const now = netWorth(s); return { now, done: now >= g.target, text: `${usd(now)} of ${usd(g.target)}` }; }
    case "profit": { const now = mean((s.stats ?? []).filter((p) => p.week > start).slice(-13)); return { now, done: now >= g.target, text: `${usd(Math.max(0, now))} of ${usd(g.target)} a week` }; }
    case "cup": { const now = cupsSince(s, start).length; return { now, done: now >= g.target, text: `${now} of ${g.target}` }; }
    case "debt": { const now = debtsOf(s); return { now, done: now <= g.target, text: `${usd(now)} to go to ${usd(g.target)}` }; }
    case "rich": { const now = s.rich?.rank ?? 999; return { now, done: now <= g.target, text: s.rich?.rank ? `Number ${now} now` : "Not on the list" }; }
    case "model": { const done = ahead(s); return { now: done ? 1 : 0, done, text: done ? "You have it" : "Not yet" }; }
    case "monument": { const now = ownedIds(s).length; return { now, done: now >= g.target, text: `${now} of ${g.target}` }; }
    case "cafes": { const now = cafes(s); return { now, done: now >= g.target, text: `${now} of ${g.target}` }; }
    case "rival": { const done = !!s.moguls?.beaten.some((b) => b.name === g.ref); return { now: done ? 1 : 0, done, text: done ? "Beaten" : "Still there" }; }
  }
}

const cafes = (s: GameState): number => Object.values(s.shops).filter((x) => x.status === "open").length;
/** Three wishes that fit you: always one about money. */
function wishes(s: GameState, rng: Rng, profit: Cents, was: Cents | undefined, lastCups: number): YearGoal[] {
  const worth = netWorth(s), owes = debtsOf(s), rank = s.rich?.rank, grew = was && was > 0 ? worth / was : 1.4, clubs = Object.values(s.clubs ?? {}).filter((c) => c.since !== undefined).length, rival = s.moguls?.list[0], mons = ownedIds(s).length;
  const up = Math.max(1.2, Math.min(2, 1 + (grew - 1) * 0.9)), money: YearGoal[] = [{ kind: "worth", label: `Be worth ${usd(nice(worth * up))}`, sub: `Now ${usd(worth)}`, target: nice(worth * up), from: worth }];
  if (profit > 0) { const t = nice(profit * Math.max(1.2, Math.min(1.8, 1 + (grew - 1) * 0.8))); money.push({ kind: "profit", label: `Earn ${usd(t)} a week`, sub: `This year ${usd(profit)} a week`, target: t, from: profit }); }
  else money.push({ kind: "profit", label: "Stop losing money", sub: `This year ${usd(-profit)} a week went out`, target: 1, from: profit });
  const other: YearGoal[] = [];
  if (clubs) other.push({ kind: "cup", label: lastCups ? `Win ${lastCups + 1} cups` : "Win a cup", sub: lastCups ? `This year ${lastCups}` : "The shelf is waiting", target: lastCups + 1, from: lastCups });
  if (owes > worth * 0.12) other.push({ kind: "debt", label: "Owe the banks half", sub: `Now ${usd(owes)}`, target: Math.round(owes / 2), from: owes });
  if (rank && rank > 1) { const t = Math.max(1, Math.floor(rank * 0.6)); other.push({ kind: "rich", label: t === 1 ? "Be the richest of all" : `Be in the top ${t}`, sub: `Now number ${rank}`, target: t, from: rank }); }
  if (s.ai && bestModel(s) && !ahead(s)) other.push({ kind: "model", label: "Make the best AI of all", sub: "Another lab is ahead", target: 1, from: 0 });
  if (rival) other.push({ kind: "rival", label: `Beat ${rival.name}`, sub: "For good", target: 1, from: 0, ref: rival.name });
  if (mons && mons < Object.keys(MONUMENTS).length) other.push({ kind: "monument", label: "Run one more monument", sub: `Now ${mons}`, target: mons + 1, from: mons });
  for (let i = other.length - 1; i > 0; i--) { const j = rng.int(0, i); [other[i], other[j]] = [other[j]!, other[i]!]; }
  const first = rng.pick(money), shops = cafes(s), more = shops + Math.max(1, Math.ceil(shops * 0.3));
  return [first, ...other.slice(0, 2), ...money.filter((g) => g !== first), { kind: "cafes" as const, label: more === 1 ? "Open a café" : `Have ${more} cafés`, sub: `Now ${shops}`, target: more, from: shops }].slice(0, 3);
}

const TITLES: Record<string, [string, string]> = {
  coffee: ["The year of the cup", "Of coffee, that is."], dining: ["The year of full plates", "Nobody went home hungry."], hotels: ["The year of the beds", "And hardly any time to sleep."], property: ["The year of the bricks", "One on top of the other."],
  ai: ["The year of the machine", "It learns fast. So do you."], stores: ["The year of full bags", "Everybody carried one of yours."], sports: ["The year of the ball", "Your voice will come back."],
};
/** What people will call this year. */
function named(s: GameState, y: Omit<YearPage, "id" | "head" | "sub" | "goals">, first: boolean): { id: string; head: string; sub: string } {
  const grew = y.was && y.was > 0 ? y.worth / y.was : 1, last = (s.years ?? []).slice(-2).map((p) => p.id), beaten = y.told.find((t) => t.kind === "rival"), list: ({ id: string; fit: number; head: string; sub: string } | false)[] = [
    first && { id: "first", fit: 3, head: "The first year", sub: "It started with one machine." },
    grew < 0.8 && { id: "hard", fit: 2.5, head: "A year to learn from", sub: "Next one, better." },
    grew > 1.9 && { id: "double", fit: 2 + grew / 10, head: "The year it all doubled", sub: "Do that again if you dare." },
    y.cups.length >= 2 && { id: "cups", fit: 1.2 + 0.25 * y.cups.length, head: `The year of ${y.cups.length} cups`, sub: "Somebody has to polish them." },
    !!beaten && { id: "rival", fit: 2.1, head: "The year of the big fight", sub: `${beaten!.head} doesn't call any more.` },
    (y.before ?? 0) > 0 && y.profit > y.before! * 1.5 && { id: "money", fit: 1.7, head: "The year of the money", sub: "The bank smiles. That says enough." },
    grew < 1.05 && grew >= 0.8 && { id: "quiet", fit: 1, head: "A quiet year", sub: "Nobody ever died of one." },
    ...y.parts.filter((p) => TITLES[p.id]).map((p) => { const before = y.then?.find((t) => t.id === p.id)?.value, up = before === undefined ? p.value * 0.2 : p.value - before; return { id: p.id, fit: 1 + Math.max(0, up) / Math.max(1, y.worth), head: TITLES[p.id]![0], sub: TITLES[p.id]![1] }; }),
  ];
  const all = list.flatMap((x) => (x ? [x] : [])).sort((a, b) => b.fit - a.fit), pick = all.find((x) => !last.includes(x.id)) ?? all[0];
  return pick ?? { id: "quiet", head: "A quiet year", sub: "Nobody ever died of one." };
}

/** Is it time to look back? In the last week of the year, or a few weeks later when something else was on. */
export function yearDue(s: GameState): boolean {
  const last = Math.floor((s.week + 1) / YEAR), late = (s.week + 1) % YEAR;
  return last >= 1 && late < 5 && !(s.years ?? []).some((y) => y.year === START_YEAR + last - 1) && (s.stats?.filter((p) => p.week > s.week - YEAR).length ?? 0) >= 20;
}
/** Writes the page of the year that ended. */
export function writeYear(s: GameState): YearPage {
  const year = START_YEAR + Math.floor((s.week + 1) / YEAR) - 1, end = Math.floor((s.week + 1) / YEAR) * YEAR - 1, start = end - YEAR, st = s.stats ?? [], now = st.filter((p) => p.week > start && p.week <= end), prev = st.filter((p) => p.week > start - YEAR && p.week <= start);
  const last = s.years?.at(-1), old = last?.year === year - 1 ? last : undefined, all = trophies(s).filter((t) => t.week > start), cups: YearCup[] = all.filter((t) => t.kind === "cup").map((t) => ({ cup: t.head, club: t.club ?? t.sub, color: t.color ?? "#888888" }));
  const by = [...now].sort((a, b) => b.profit - a.profit), step = Math.max(1, Math.ceil(now.length / 26)), worth = netWorth(s), order = ["rival", "monument", "model", "worth", "cover", "verdict", "exit", "ribbon", "bell"];
  const seen = new Set<string>(), told = all.filter((t) => t.kind !== "cup" && t.kind !== "year" && t.kind !== "rich").sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).filter((t) => !seen.has(t.kind) && !!seen.add(t.kind)).slice(0, 4).map((t) => ({ kind: t.kind as string, head: t.head, sub: t.sub }));
  // A quiet year still had its small moments.
  if (told.length < 3) told.push(...(s.timeline ?? []).filter((m) => m.week > start && !/^Your net worth|shuts down|A buyer wants|sued|loses|tops the AI/.test(m.text)).slice(-(3 - told.length)).map((m) => ({ kind: "moment", head: m.text, sub: weekToDate(m.week) })));
  const base = { year, week: s.week, profit: mean(now), ...(prev.length >= 20 ? { before: mean(prev) } : {}), worth, ...(prev.length ? { was: prev.at(-1)!.netWorth } : now[0] ? { was: now[0].netWorth } : {}), path: [...now.filter((_, i) => i % step === 0).map((p) => p.netWorth), worth],
    ...(by.length > 8 ? { best: { week: by[0]!.week, profit: by[0]!.profit }, worst: { week: by.at(-1)!.week, profit: by.at(-1)!.profit } } : {}),
    parts: groupParts(s).filter((p) => p.id !== "cash" && p.value > 0).map((p) => ({ id: p.id, value: p.value })).sort((a, b) => b.value - a.value), ...(old ? { then: old.parts } : {}), cups, told, ...(old?.goal ? { kept: { label: old.goal.label, done: goalNow(s, old.goal, old.week).done } } : {}) };
  const page: YearPage = { ...base, ...named(s, base, year === START_YEAR), goals: wishes(s, Rng.fromSeed(s.seed, `newyear:${year}`), base.profit, base.was, cups.length) };
  if (page.kept?.done) {
    for (const c of s.cities) s.brand[c] = Math.round(Math.min(0.95, (s.brand[c] ?? 0) + 0.02) * 1000) / 1000;
    remember(s, { kind: "year", head: page.kept.label, sub: `Promised, and done in ${year}` });
  }
  s.years = [...(s.years ?? []), page].slice(-40);
  return page;
}
/** What you want from the new year. */
export function promise(s: GameState, year: number, pick: number): Outcome | string {
  const y = s.years?.find((p) => p.year === year), g = y?.goals[pick];
  if (!y || !g) return "Choose one of the three.";
  y.goal = g;
  return { good: true, head: "Happy New Year!", text: "It hangs in your trophy room now. In a year we look again." };
}
/** The wish of this year, with where it stands. */
export function wishNow(s: GameState): { goal: YearGoal; year: number; now: number; done: boolean; text: string } | null {
  const y = s.years?.at(-1);
  return y?.goal && s.week - y.week < YEAR + 5 ? { goal: y.goal, year: y.year + 1, ...goalNow(s, y.goal, y.week) } : null;
}
