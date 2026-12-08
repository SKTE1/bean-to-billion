import { CITY_ORDER, formatUSD, newGame, type CityId } from "@b2b/engine";
import { STRATEGIES, run } from "./strategies";

(globalThis as any).__newGame = newGame;

const [mode = "matrix", a1, a2] = process.argv.slice(2);

if (mode === "trace") {
  const city = (a1 ?? "lisbon") as CityId;
  const { state, reports } = run(20270104, city, STRATEGIES[a2 ?? "sensible"]!, 104);
  for (const r of reports) {
    if (r.week % 4 !== 0 && r.week > 8) continue;
    const k = r.shops[0]?.kpis;
    console.log(
      `w${String(r.week).padStart(3)} cash ${formatUSD(r.cashEnd).padStart(12)} profit ${formatUSD(r.netProfit).padStart(10)}` +
      (k ? ` visits/d ${(k.visits / 7).toFixed(0).padStart(4)} ticket ${formatUSD(k.avgTicket)} util ${k.utilization} stars ${k.stars} stockout ${k.stockoutRate}` : ""),
    );
  }
  const shop = Object.values(state.shops)[0];
  if (shop) console.log(`awareness ${shop.awareness.toFixed(2)} rating ${shop.rating.toFixed(2)} staff ${shop.staff.length} gameOver ${JSON.stringify(state.gameOver)}`);
  const last = reports[reports.length - 1]!;
  console.log("last week P&L:", last.pnl.map((l) => `${l.label} ${formatUSD(l.amount)}`).join(" | "));
} else {
  const runs = Number(a1 ?? 30);
  const strat = a2 ?? "sensible";
  console.log(`strategy=${strat} runs=${runs} weeks=104`);
  console.log("city          bankrupt  break-even wk(med)  cash@52(med)   cash@104(med)");
  for (const city of CITY_ORDER) {
    let bankrupt = 0;
    const be: number[] = [], c52: number[] = [], c104: number[] = [];
    for (let i = 0; i < runs; i++) {
      const { state, reports } = run(1000 + i, city, STRATEGIES[strat]!, 104);
      if (state.gameOver) bankrupt++;
      const firstProfit = reports.findIndex((r, idx) => idx > 3 && r.netProfit > 0 && (reports[idx + 1]?.netProfit ?? 1) > 0);
      be.push(firstProfit < 0 ? 999 : firstProfit);
      c52.push(reports[51]?.cashEnd ?? -1e9);
      c104.push(reports[103]?.cashEnd ?? -1e9);
    }
    const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    console.log(
      `${city.padEnd(13)} ${String(Math.round((bankrupt / runs) * 100)).padStart(5)}%  ${String(med(be)).padStart(12)}        ${formatUSD(med(c52), { compact: true }).padStart(10)}   ${formatUSD(med(c104), { compact: true }).padStart(10)}`,
    );
  }
}
