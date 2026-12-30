import type { Cents } from "./money";
import { netWorth } from "./boards";
import { groupMoney } from "./groupCash";
import type { GameState, NewsItem } from "./types";

export interface StatPoint { week: number; revenue: Cents; profit: Cents; cafes: number; cities: number; staff: number; netWorth: Cents; cash: Cents }
export interface Moment { week: number; icon: string; text: string }

const MAX_POINTS = 520;
const CAFE_MARKS = [1, 5, 10, 25, 50, 100, 250, 500];
const WORTH_MARKS = [1e6, 1e7, 1e8, 1e9, 1e10].map((d) => d * 100);

function moment(s: GameState, icon: string, text: string): void {
  s.timeline = [...(s.timeline ?? []), { week: s.week, icon, text }].slice(-200);
}

/** Once a week, after the books close: one point for the charts, and the big moments for the timeline. */
export function recordStats(s: GameState, revenue: Cents, profit: Cents, weekNews: NewsItem[]): void {
  const co = s.entities[s.mainCompanyId]!;
  const open = Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === co.id);
  const prev = s.stats?.at(-1);
  const p: StatPoint = {
    week: s.week, revenue, profit, cafes: open.length, cities: new Set(open.map((x) => x.city)).size,
    staff: open.reduce((a, x) => a + x.staff.length, 0), netWorth: netWorth(s), cash: groupMoney(s),
  };
  s.stats = [...(s.stats ?? []), p].slice(-MAX_POINTS);
  for (const m of CAFE_MARKS) if (p.cafes >= m && (prev?.cafes ?? 0) < m) moment(s, "☕", m === 1 ? "Your first café opens." : `${m} cafés open.`);
  if (prev && p.cities > prev.cities && p.cities > 1) moment(s, "🌍", `You are now in ${p.cities} cities.`);
  for (const m of WORTH_MARKS) if (p.netWorth >= m && (prev?.netWorth ?? 0) < m) moment(s, "💰", `Your net worth passes ${usd(m)}.`);
  for (const n of weekNews) {
    const st = n.story;
    if (st && st.importance >= 85 && (st.badge === "you" || st.badge === "hold")) moment(s, st.logo?.icon ?? "📰", st.headline);
  }
}

/** Totals per game year (52 weeks). */
export function yearTotals(s: GameState) {
  const out: { year: number; revenue: Cents; profit: Cents; cafes: number; netWorth: Cents; weeks: number }[] = [];
  for (const p of s.stats ?? []) {
    const year = Math.floor(p.week / 52);
    let y = out.find((r) => r.year === year);
    if (!y) out.push((y = { year, revenue: 0, profit: 0, cafes: 0, netWorth: 0, weeks: 0 }));
    y.revenue += p.revenue;
    y.profit += p.profit;
    y.cafes = p.cafes;
    y.netWorth = p.netWorth;
    y.weeks += 1;
  }
  return out;
}

const usd = (c: Cents) => { const d = c / 100; return d >= 1e9 ? `$${d / 1e9}B` : `$${d / 1e6}M`; };
