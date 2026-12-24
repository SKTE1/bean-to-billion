import { equityOf } from "./finance";
import { trailing } from "./credit";
import { RATINGS } from "./credit";
import type { GameState, NewsItem } from "./types";

export interface GoalDef {
  id: string;
  chapter: 1 | 2;
  title: string;
  hint: string;
  /** Current progress and target (shown as a bar). */
  progress: (s: GameState) => [number, number];
}

const co = (s: GameState) => s.entities[s.mainCompanyId]!;
const openShops = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open").length;
const anyShops = (s: GameState) => Object.values(s.shops).filter((x) => x.status !== "closed").length;
const profitStreak = (s: GameState) => {
  const w = co(s).credit?.weekly ?? [];
  let n = 0;
  for (let i = w.length - 1; i >= 0 && (w[i]!.profit ?? 0) > 0; i--) n++;
  return n;
};
const ratingAtLeast = (s: GameState, g: string) => RATINGS.indexOf(co(s).credit?.rating ?? "B") <= RATINGS.indexOf(g as never);
const bestShare = (s: GameState) => Math.max(0, ...Object.values(s.market ?? {}).map((m) => (m && m.totalPerDay > 0 ? m.playerPerDay / m.totalPerDay : 0)));

export const CHAPTERS: Record<1 | 2, { title: string; blurb: string }> = {
  1: { title: "Chapter 1 · The Founder", blurb: "One café, your own hands behind the bar." },
  2: { title: "Chapter 2 · The Chain", blurb: "Managers, more cafés, more cities." },
};

export const GOALS: GoalDef[] = [
  { id: "first_cafe", chapter: 1, title: "Open your first café", hint: "Sign a lease on the map.", progress: (s) => [Math.min(1, openShops(s)), 1] },
  { id: "first_profit", chapter: 1, title: "Make a profit in a week", hint: "Awareness takes a few months to build.", progress: (s) => [Math.min(1, profitStreak(s)), 1] },
  { id: "profit_streak", chapter: 1, title: "Profitable 8 weeks in a row", hint: "Steady beats spectacular.", progress: (s) => [Math.min(8, profitStreak(s)), 8] },
  { id: "cash_100k", chapter: 1, title: "$100k in the bank", hint: "Cash on hand of the company.", progress: (s) => [Math.min(100_000, Math.max(0, co(s).ledger.cash / 100)), 100_000] },
  { id: "rating_bb", chapter: 1, title: "Credit rating BB", hint: "See the bank's scorecard.", progress: (s) => [ratingAtLeast(s, "BB") ? 1 : 0, 1] },
  { id: "two_cafes", chapter: 2, title: "Run 2 cafés", hint: "Keep a cash buffer for the fit-out weeks.", progress: (s) => [Math.min(2, anyShops(s)), 2] },
  { id: "manager", chapter: 2, title: "Hire a store manager", hint: "Managers run a café for you.", progress: (s) => [Object.values(s.shops).some((x) => x.manager) ? 1 : 0, 1] },
  { id: "second_city", chapter: 2, title: "Enter a second city", hint: "Tap the city pill at the bottom.", progress: (s) => [Math.min(2, s.cities.length), 2] },
  { id: "share_5", chapter: 2, title: "5% market share in a city", hint: "Rivals tab in the office.", progress: (s) => [Math.min(5, Math.round(bestShare(s) * 1000) / 10), 5] },
  { id: "five_cafes", chapter: 2, title: "Run 5 cafés", hint: "A Growth Officer finds locations for you.", progress: (s) => [Math.min(5, anyShops(s)), 5] },
  { id: "revenue_1m", chapter: 2, title: "$1M revenue a year", hint: "Trailing 52 weeks.", progress: (s) => [Math.min(1_000_000, Math.max(0, trailing(co(s)).revenue / 100)), 1_000_000] },
  { id: "net_worth_500k", chapter: 2, title: "$500k company equity", hint: "What the company owns minus what it owes.", progress: (s) => [Math.min(500_000, Math.max(0, equityOf(co(s)) / 100)), 500_000] },
];

export const goalDone = (s: GameState, g: GoalDef) => { const [a, b] = g.progress(s); return a >= b; };

/** The chapter you're in: the first with open goals. */
export function currentChapter(s: GameState): 1 | 2 | null {
  for (const ch of [1, 2] as const) if (GOALS.some((g) => g.chapter === ch && !(g.id in (s.goals ?? {})))) return ch;
  return null;
}

/** Marks newly reached goals (any chapter) and announces them. */
export function tickGoals(s: GameState, say: (t: string, tone: NewsItem["tone"]) => void): void {
  s.goals ??= {};
  const chapterDone = (ch: 1 | 2) => GOALS.every((g) => g.chapter !== ch || g.id in s.goals);
  const before = [chapterDone(1), chapterDone(2)];
  for (const g of GOALS) {
    if (g.id in s.goals || !goalDone(s, g)) continue;
    s.goals[g.id] = s.week;
    say(`🏆 Goal reached: ${g.title}.`, "good");
  }
  if (!before[0] && chapterDone(1)) say(`📖 ${CHAPTERS[1].title} complete! On to ${CHAPTERS[2].title}.`, "good");
  if (!before[1] && chapterDone(2)) say(`📖 ${CHAPTERS[2].title} complete! Next: a head office, your own executives and more companies.`, "good");
}
