import { it } from "vitest";
import { forecastShop, newGame, maxSeats } from "../src";

const env = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const out = (x: string) => (globalThis as unknown as { console: { log: (x: string) => void } }).console.log(x);

it.skipIf(!env.BALANCE)("probe café economics", () => {
  for (const city of ["lisbon", "paris", "new_york"] as const) {
    const s = newGame({ seed: 4242, startCity: city, playerName: "B", companyName: "B" });
    const rows = s.listings.filter((l) => l.city === city).map((l) => {
      const fit = { machine: 2 as const, decor: 1 as const, seats: Math.min(maxSeats(l.sizeM2), 24), beanTier: "specialty" as const };
      const f = forecastShop(s, l, fit, 52);
      return { up: f.upfront, p: f.steadyProfit, rent: l.rentPerWeek, m2: l.sizeM2, v: f.steadyVisitsPerDay };
    }).sort((a, b) => b.p / b.up - a.p / a.up);
    for (const r of rows.slice(0, 3)) out(`${city} upfront $${Math.round(r.up / 100)} profit/wk $${Math.round(r.p / 100)} payback ${Math.round(r.up / Math.max(1, r.p))} wk · rent $${r.rent / 100}/wk · ${r.m2}m² · visits/d ${r.v}`);
    out(`${city} listings ${rows.length}, positive ${rows.filter((r) => r.p > 0).length}, start cash $${s.entities[s.mainCompanyId]!.ledger.cash / 100}`);
  }
});
