import type { Cents } from "./money";
import type { Entity, GameState } from "./types";

/** How big a company is right now: what comes in and what it earns in a normal week, over the last month. */
export function lately(e: Entity | undefined, weeks = 4): { sales: Cents; profit: Cents } {
  const w = (e?.credit?.weekly ?? []).slice(-weeks), n = Math.max(1, w.length);
  return { sales: Math.round(w.reduce((a, x) => a + x.revenue, 0) / n), profit: Math.round(w.reduce((a, x) => a + x.ebitda, 0) / n) };
}
/** What a week is worth to it: its profit, and never less than a thin slice of the sales. */
export const weekWorth = (e: Entity | undefined): Cents => { const x = lately(e); return Math.max(x.profit, Math.round(x.sales * 0.08), 0); };
const companies = (s: GameState) => Object.values(s.entities).filter((e) => e.kind === "company");
export const groupSales = (s: GameState): Cents => companies(s).reduce((a, e) => a + lately(e).sales, 0);
/** A good week of the whole group: the measure for everything that has to stay big when you are big. */
export const groupWeek = (s: GameState): Cents => companies(s).reduce((a, e) => a + weekWorth(e), 0);
