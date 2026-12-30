import { useState } from "react";
import { SheetBar } from "./SheetBar";
import { START_YEAR, weekToDate, yearTotals, type StatPoint } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { Sparkline } from "./Sparkline";
import { IconTile } from "../ui/Icon";

const SERIES: { id: keyof StatPoint; label: string; money: boolean }[] = [
  { id: "revenue", label: "Sales a week", money: true },
  { id: "profit", label: "Profit a week", money: true },
  { id: "netWorth", label: "Net worth", money: true },
  { id: "cafes", label: "Cafés", money: false },
  { id: "staff", label: "Staff", money: false },
  { id: "cash", label: "Company cash", money: true },
];

/** Statistics and timeline: opened from Net worth. */
export function StatsSheet() {
  const game = useApp((s) => s.game)!;
  const close = () => useApp.getState().setSheet({ kind: "networth" });
  const [range, setRange] = useState<52 | 520>(52);
  const pts = (game.stats ?? []).slice(-range);
  const years = yearTotals(game).reverse();
  const timeline = [...(game.timeline ?? [])].reverse();
  return (
    <div className="sheet-backdrop" onClick={() => useApp.getState().setSheet(null)}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Statistics" subtitle={game.companyName} onBack={close} onClose={() => useApp.getState().setSheet(null)} />
        <div className="seg small">
          <button className={range === 52 ? "on" : ""} onClick={() => setRange(52)}>Last year</button>
          <button className={range === 520 ? "on" : ""} onClick={() => setRange(520)}>All time</button>
        </div>
        {pts.length < 2 ? <p className="small muted">Play a few weeks to see your charts.</p> : SERIES.map((s) => {
          const vals = pts.map((p) => p[s.id] as number);
          const now = vals.at(-1)!;
          const first = vals[0]!;
          const ch = first ? now / first - 1 : 0;
          return (
            <div className="card" key={s.id}>
              <div className="row between"><span className="small muted">{s.label}</span><span className="right"><b>{s.money ? usdShort(now) : now}</b> {first > 0 && Math.abs(ch) < 10 && <small className={ch >= 0 ? "pos" : "neg"}>{ch >= 0 ? "+" : ""}{Math.round(ch * 100)}%</small>}</span></div>
              <Sparkline values={vals} height={44} />
            </div>
          );
        })}

        <h3>By year</h3>
        <div className="card">
          <table className="year-table">
            <thead><tr><th>Year</th><th>Sales</th><th>Profit</th><th>Cafés</th><th>Net worth</th></tr></thead>
            <tbody>{years.map((y) => <tr key={y.year}><td><b>{START_YEAR + y.year}</b>{y.weeks < 52 && <small className="muted"> {y.weeks} wk</small>}</td><td>{usdShort(y.revenue)}</td><td className={y.profit >= 0 ? "pos" : "neg"}>{usdShort(y.profit)}</td><td>{y.cafes}</td><td>{usdShort(y.netWorth)}</td></tr>)}</tbody>
          </table>
        </div>

        <h3>Timeline</h3>
        <div className="card timeline">
          {timeline.length ? timeline.slice(0, 60).map((m, i) => <div key={i}><IconTile name={m.icon} size={34} /><span className="grow">{m.text}<small>{weekToDate(m.week)}</small></span></div>) : <p className="small muted">Your big moments show up here.</p>}
        </div>
      </div>
    </div>
  );
}
