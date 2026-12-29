import { groupMoney, type Cents, type GameState, type WeekReport } from "@b2b/engine";

/** Short enough for a marker: "$195", "$1.9K", "$48K", "$2.4M". */
export function money(c: Cents): string {
  const d = Math.abs(c) / 100, sign = c < 0 ? "−" : "";
  for (const [div, unit] of [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]] as const) if (d >= div * 0.9995) {
    const v = d / div;
    return `${sign}$${v < 9.95 ? v.toFixed(1).replace(/\.0$/, "") : Math.round(v)}${unit}`;
  }
  return `${sign}$${Math.round(d)}`;
}

/** The same with a plus for good weeks. */
export const signed = (c: Cents) => (c > 0 ? `+${money(c)}` : money(c));

/** Cash of the coffee company and all companies it owns, and how much it changed last week (null = no week played yet). */
export function groupCash(game: GameState, report: WeekReport | null): { cash: Cents; change: Cents | null; group: boolean } {
  const all = [game.mainCompanyId, game.dining?.companyId, game.property?.companyId, game.hotelGroup?.companyId, game.ai?.companyId, game.storeGroup?.companyId, game.sportGroup?.companyId, game.air?.companyId, game.energy?.companyId, game.mega?.companyId, game.industry?.companyId].flatMap((id) => (id && game.entities[id] ? [game.entities[id]] : []));
  const cash = groupMoney(game), group = all.length > 1;
  // The report of the week just played knows it exactly. After loading a save the results of that week have to do.
  const r = report?.group ?? report;
  if (r) return { cash, group, change: r.cashEnd - r.cashStart };
  const last = game.money?.weeks.at(-1);
  if (last) return { cash, group, change: last.end - last.mid };
  const results = all.flatMap((e) => e.credit?.weekly.at(-1)?.profit ?? []);
  return { cash, group, change: results.length ? results.reduce((a, x) => a + x, 0) : null };
}
