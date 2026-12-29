import { netWorth } from "./boards";
import { trailing, RATINGS } from "./credit";
import { equityOf } from "./finance";
import { partnerCafes } from "./franchise";
import type { Cents } from "./money";
import { ownedIds } from "./monuments";
import { rankOn, richList } from "./richlist";
import type { GameState, NewsItem, Story } from "./types";

export type Chapter = 1 | 2 | 3 | 4 | 5 | 6;
/** Where in the app you work on a goal. */
export type GoalLink = { kind: "office"; dept: "today" | "growth" | "market" | "csuite" | "supply" | "franchise" | "finance" } | { kind: "bank" | "dining" | "property" | "ai" | "exchange" | "networth" | "rich" | "rivals" };

export interface GoalDef {
  id: string;
  chapter: Chapter;
  title: string;
  hint: string;
  /** Current progress and target (shown as a bar). */
  progress: (s: GameState) => [number, number];
  go?: GoalLink;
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
const upTo = (n: number, max: number): [number, number] => [Math.min(max, Math.max(0, n)), max];
const yes = (b: boolean): [number, number] => [b ? 1 : 0, 1];
const worth = (s: GameState, dollars: number) => upTo(netWorth(s) / 100, dollars);
/** Companies next to your cafés. */
const sisters = (s: GameState) => [s.dining, s.property, s.hotelGroup, s.ai, s.storeGroup, s.sportGroup, s.air, s.energy, s.mega, s.industry].filter(Boolean).length;
const rank = (s: GameState) => rankOn(richList(s), netWorth(s)) ?? 501;

export const CHAPTERS: Record<Chapter, { title: string; blurb: string }> = {
  1: { title: "Chapter 1 · The Founder", blurb: "One café, your own hands behind the bar." },
  2: { title: "Chapter 2 · The Chain", blurb: "Managers, more cafés, more cities." },
  3: { title: "Chapter 3 · The Group", blurb: "Chiefs who run things, and more than coffee alone." },
  4: { title: "Chapter 4 · The Name", blurb: "People know you, also where you have never been." },
  5: { title: "Chapter 5 · The Billion", blurb: "From one cup of coffee to a billion dollars." },
  6: { title: "Chapter 6 · The Legend", blurb: "There are only a few people left above you." },
};
export const CHAPTER_IDS = [1, 2, 3, 4, 5, 6] as const;

export const GOALS: GoalDef[] = [
  { id: "first_cafe", chapter: 1, title: "Open your first café", hint: "Sign a lease on the map.", progress: (s) => upTo(openShops(s), 1) },
  { id: "first_profit", chapter: 1, title: "Make a profit in a week", hint: "Awareness takes a few months to build.", progress: (s) => upTo(profitStreak(s), 1) },
  { id: "profit_streak", chapter: 1, title: "Profitable 8 weeks in a row", hint: "Steady beats spectacular.", progress: (s) => upTo(profitStreak(s), 8) },
  { id: "cash_100k", chapter: 1, title: "$100k in the bank", hint: "Cash on hand of the company.", progress: (s) => upTo(co(s).ledger.cash / 100, 100_000) },
  { id: "rating_bb", chapter: 1, title: "Credit rating BB", hint: "See the bank's scorecard.", progress: (s) => yes(ratingAtLeast(s, "BB")), go: { kind: "bank" } },
  { id: "two_cafes", chapter: 2, title: "Run 2 cafés", hint: "Keep a cash buffer for the fit-out weeks.", progress: (s) => upTo(anyShops(s), 2) },
  { id: "manager", chapter: 2, title: "Hire a store manager", hint: "Managers run a café for you.", progress: (s) => yes(Object.values(s.shops).some((x) => x.manager)) },
  { id: "second_city", chapter: 2, title: "Enter a second city", hint: "Tap the city pill at the bottom.", progress: (s) => upTo(s.cities.length, 2) },
  { id: "share_5", chapter: 2, title: "5% market share in a city", hint: "Rivals tab in the office.", progress: (s) => upTo(Math.round(bestShare(s) * 1000) / 10, 5), go: { kind: "office", dept: "market" } },
  { id: "five_cafes", chapter: 2, title: "Run 5 cafés", hint: "A Growth Officer finds locations for you.", progress: (s) => upTo(anyShops(s), 5), go: { kind: "office", dept: "growth" } },
  { id: "revenue_1m", chapter: 2, title: "$1M revenue a year", hint: "Trailing 52 weeks.", progress: (s) => upTo(trailing(co(s)).revenue / 100, 1_000_000), go: { kind: "office", dept: "finance" } },
  { id: "net_worth_500k", chapter: 2, title: "$500k company equity", hint: "What the company owns minus what it owes.", progress: (s) => upTo(equityOf(co(s)) / 100, 500_000), go: { kind: "office", dept: "finance" } },

  { id: "chief", chapter: 3, title: "Hire your first chief", hint: "Someone who takes a whole part off your hands.", progress: (s) => yes(Object.keys(s.executives ?? {}).length > 0), go: { kind: "office", dept: "csuite" } },
  { id: "ten_cafes", chapter: 3, title: "Run 10 cafés", hint: "Your advisor finds the best places.", progress: (s) => upTo(anyShops(s), 10), go: { kind: "office", dept: "growth" } },
  { id: "roastery", chapter: 3, title: "Build your own roastery", hint: "Cheaper beans, and something to sell.", progress: (s) => yes(!!s.supply?.roastery), go: { kind: "office", dept: "supply" } },
  { id: "second_company", chapter: 3, title: "Start a second company", hint: "Restaurants, property or hotels.", progress: (s) => upTo(sisters(s), 1), go: { kind: "dining" } },
  { id: "worth_5m", chapter: 3, title: "$5M net worth", hint: "Everything you own, minus your debts.", progress: (s) => worth(s, 5_000_000), go: { kind: "networth" } },

  { id: "cafes_25", chapter: 4, title: "Run 25 cafés", hint: "Give them the same rules, so they run themselves.", progress: (s) => upTo(anyShops(s), 25), go: { kind: "office", dept: "growth" } },
  { id: "five_cities", chapter: 4, title: "Be in 5 cities", hint: "Tap the city pill at the bottom.", progress: (s) => upTo(s.cities.length, 5) },
  { id: "shelf", chapter: 4, title: "Your coffee in a supermarket", hint: "Your roastery needs a packing line for it.", progress: (s) => yes(Object.keys(s.supply?.shelves ?? {}).length > 0), go: { kind: "office", dept: "supply" } },
  { id: "partners_10", chapter: 4, title: "10 cafés of partners", hint: "Others open cafés under your name.", progress: (s) => upTo(partnerCafes(s), 10), go: { kind: "office", dept: "franchise" } },
  { id: "shares", chapter: 4, title: "Own a part of a listed company", hint: "Buy shares on the exchange.", progress: (s) => yes(Object.values(s.exchange?.companies ?? {}).some((c) => (c.holders[s.holdingId] ?? 0) > 0) || Object.keys(s.group ?? {}).length > 0), go: { kind: "exchange" } },
  { id: "worth_50m", chapter: 4, title: "$50M net worth", hint: "Everything you own, minus your debts.", progress: (s) => worth(s, 50_000_000), go: { kind: "networth" } },

  { id: "profit_1m", chapter: 5, title: "$1M profit in a week", hint: "All your companies together.", progress: (s) => upTo((s.stats?.at(-1)?.profit ?? 0) / 100, 1_000_000), go: { kind: "office", dept: "finance" } },
  { id: "three_companies", chapter: 5, title: "3 companies next to your cafés", hint: "Restaurants, property, hotels or AI.", progress: (s) => upTo(sisters(s), 3), go: { kind: "property" } },
  { id: "monument", chapter: 5, title: "Own a monument", hint: "Look for the ones for sale on the map.", progress: (s) => yes(ownedIds(s).length > 0) },
  { id: "rich_100", chapter: 5, title: "One of the 100 richest", hint: "The paper prints the list every month.", progress: (s) => yes(rank(s) <= 100), go: { kind: "rich" } },
  { id: "billion", chapter: 5, title: "$1 billion net worth", hint: "This is what it was all for.", progress: (s) => worth(s, 1_000_000_000), go: { kind: "networth" } },

  { id: "partners_100", chapter: 6, title: "100 cafés of partners", hint: "Happy partners open more.", progress: (s) => upTo(partnerCafes(s), 100), go: { kind: "office", dept: "franchise" } },
  { id: "rich_10", chapter: 6, title: "One of the 10 richest", hint: "The paper prints the list every month.", progress: (s) => yes(rank(s) <= 10), go: { kind: "rich" } },
  { id: "worth_10b", chapter: 6, title: "$10 billion net worth", hint: "Ten times the dream.", progress: (s) => worth(s, 10_000_000_000), go: { kind: "networth" } },
  { id: "rivals_3", chapter: 6, title: "Beat three rivals", hint: "They get richer when you do.", progress: (s) => upTo(s.moguls?.beaten.length ?? 0, 3), go: { kind: "rivals" } },
  { id: "rich_1", chapter: 6, title: "The richest person in the world", hint: "Nobody above you.", progress: (s) => yes(rank(s) === 1), go: { kind: "rich" } },
];

export const goalDone = (s: GameState, g: GoalDef) => { const [a, b] = g.progress(s); return a >= b; };
const chapterDone = (s: GameState, ch: Chapter) => GOALS.every((g) => g.chapter !== ch || g.id in s.goals);

/** The chapter you're in: the first with open goals. */
export function currentChapter(s: GameState): Chapter | null {
  return CHAPTER_IDS.find((ch) => GOALS.some((g) => g.chapter === ch && !(g.id in (s.goals ?? {})))) ?? null;
}

/** Marks newly reached goals (any chapter) and announces them. */
export function tickGoals(s: GameState, say: (t: string, tone: NewsItem["tone"]) => void): void {
  s.goals ??= {};
  const before = CHAPTER_IDS.filter((ch) => chapterDone(s, ch));
  for (const g of GOALS) {
    if (g.id in s.goals || !goalDone(s, g)) continue;
    s.goals[g.id] = s.week;
    say(`🏆 Goal reached: ${g.title}.`, "good");
  }
  for (const ch of CHAPTER_IDS) {
    if (before.includes(ch) || !chapterDone(s, ch)) continue;
    const next = currentChapter(s);
    say(`📖 ${CHAPTERS[ch].title} complete! ${next ? `On to ${CHAPTERS[next].title}.` : "You have done it all."}`, "good");
  }
}

// ───────────────────────── Milestones worth a party ─────────────────────────

/** Net worth that is worth stopping for. */
export const PARTY_MARKS: Cents[] = [1e6, 1e7, 1e8, 1e9, 1e10].map((d) => d * 100);
export type PartyDecision = { type: "partySeen" };

export function tickParty(s: GameState, say: (t: string, tone: NewsItem["tone"], story?: Story) => void): void {
  const now = netWorth(s), mark = [...PARTY_MARKS].reverse().find((m) => now >= m);
  if (!mark || mark <= (s.topMark ?? 0)) return;
  s.topMark = mark;
  s.party = { mark, week: s.week };
  if (mark < PARTY_MARKS[3]!) return;
  const years = Math.max(1, Math.round(s.week / 52)), who = s.playerName || "The founder";
  say(`🏆 You are worth ${mark >= 1e12 ? "$10 billion" : "$1 billion"}.`, "good", {
    headline: mark >= 1e12 ? `${who} is worth ten billion` : `From one café to a billion: ${who} did it`, body: `It started ${years} years ago with a single café. Today ${s.companyName} is known all over the world. "I just like good coffee," says ${who}.`,
    section: "world", kind: "market", company: s.companyName, tag: "Special edition", badge: "you", importance: 100, logo: { icon: "🏆", color: "#c8873a" }, chip: { label: "Net worth", amount: now },
  });
}
export function applyParty(s: GameState): string | null { delete s.party; return null; }

/** A game from before these goals: what is already done counts at once, without a week full of news. The billion always gets its party. */
export function ensureGoals(s: GameState): void {
  if (s.topMark !== undefined) return;
  s.goals ??= {};
  if (Object.keys(s.goals).length) for (const g of GOALS) if (g.chapter > 2 && g.id !== "billion" && !(g.id in s.goals) && goalDone(s, g)) s.goals[g.id] = -1;
  const now = netWorth(s);
  s.topMark = [...PARTY_MARKS].reverse().find((m) => now >= m && m < PARTY_MARKS[3]!) ?? 0;
}
