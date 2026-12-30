import { myClubs } from "./clubs";
import { CITIES } from "./data/cities";
import type { SportId } from "./data/clubs";
import type { Cents } from "./money";
import { MONUMENTS, ownedIds } from "./monuments";
import type { LandmarkId } from "./monuments";
import type { GameState } from "./types";

/**
 * The trophy room: what you won, bought and lived through, on shelves at the head office.
 * Most of it can be read from the game itself; what is gone the next week is written down here when it happens.
 */
export type TrophyKind = "cup" | "cover" | "verdict" | "exit" | "bell" | "ribbon" | "model" | "year" | "rival" | "monument" | "worth" | "rich" | "crisis" | "crown";
export interface Trophy {
  kind: TrophyKind; week: number; head: string; sub: string;
  /** A cup: the club, its colour and its sport. */ club?: string; color?: string; sport?: SportId; /** The cup between the best clubs of all. */ big?: boolean;
  /** A monument. */ ref?: LandmarkId; amount?: Cents;
}
const MOST = 160;
/** Puts something on the shelf. */
export function remember(s: GameState, t: Omit<Trophy, "week">): void { s.shelf = [...(s.shelf ?? []), { ...t, week: s.week }].slice(-MOST); }

const WORTH = [1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12].map((d) => d * 100);
const short = (c: Cents) => { const d = c / 100; return d >= 1e12 ? `$${d / 1e12} trillion` : d >= 1e9 ? `$${d / 1e9} billion` : `$${d / 1e6} million`; };
/** Week in which you first had this much, as far as the charts go back. */
const whenWorth = (s: GameState, mark: Cents): number => (s.stats ?? []).find((p) => p.netWorth >= mark)?.week ?? s.week;

/** Everything in the room, the newest first. */
export function trophies(s: GameState): Trophy[] {
  const out: Trophy[] = [...(s.shelf ?? [])], has = new Set(out.filter((t) => t.kind === "cup").map((t) => `${t.club}:${t.week}:${t.head}`));
  // Cups from before there was a room. A club you sold keeps its own.
  for (const c of myClubs(s)) for (const t of c.titles) if (t.week >= (c.since ?? 0) && !has.has(`${c.name}:${t.week}:${t.name}`)) out.push({ kind: "cup", week: t.week, head: t.name, sub: c.name, club: c.name, color: c.color, sport: c.sport });
  for (const r of s.moguls?.beaten ?? []) out.push({ kind: "rival", week: r.week, head: r.name, sub: r.friend ? "Gave up, and became a friend" : "Tried to beat you, and lost" });
  for (const id of ownedIds(s)) { const m = MONUMENTS[id], c = s.monuments!.owned[id]!; out.push({ kind: "monument", week: c.since, head: m.name, sub: CITIES[m.city].name, ref: id }); }
  const top = Math.max(s.topMark ?? 0, ...(s.stats ?? []).map((p) => p.netWorth));
  for (const m of WORTH) if (top >= m) out.push({ kind: "worth", week: whenWorth(s, m), head: short(m), sub: "Your net worth", amount: m });
  if (s.rich?.best) out.push({ kind: "rich", week: s.rich.week, head: `Number ${s.rich.best}`, sub: "Your best place on the rich list" });
  return out.sort((a, b) => b.week - a.week || (b.amount ?? 0) - (a.amount ?? 0));
}
