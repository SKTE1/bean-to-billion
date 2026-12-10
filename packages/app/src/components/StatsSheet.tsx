import { useState } from "react";
import { yearTotals, type StatPoint } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { Sparkline } from "./Sparkline";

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
        <div className="sheet-grip" />
        <div className="row between"><div><h2>Statistics</h2><small className="muted">{game.companyName}</small></div><button className="link" onClick={close}>‹ Net worth</button></div>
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
              <div className="row between small"><span className="muted">{s.label}</span><span><b>{s.money ? usdShort(now) : now}</b> {first !== 0 && <small className={ch >= 0 ? "pos" : "neg"}>{ch >= 0 ? "+" : ""}{Math.round(ch * 100)}%</small>}</span></div>
              <Sparkline values={vals} height={44} />
            </div>
          );
        })}

        <h3>By year</h3>
        <div className="card">
          <div className="row between tiny muted"><span>Year</span><span>Sales · Profit · Cafés · Net worth</span></div>
          {years.map((y) => (
            <div key={y.year} className="row between small"><span>Year {y.year + 1}{y.weeks < 52 ? <small className="muted"> ({y.weeks} wk)</small> : ""}</span><span>{usdShort(y.revenue)} · <span className={y.profit >= 0 ? "pos" : "neg"}>{usdShort(y.profit)}</span> · {y.cafes} · {usdShort(y.netWorth)}</span></div>
          ))}
        </div>

        <h3>Timeline</h3>
        <div className="card">
          {timeline.length ? timeline.slice(0, 60).map((m, i) => <div key={i} className="row small"><span className="muted" style={{ minWidth: 44 }}>W{m.week}</span><span>{m.icon} {m.text}</span></div>) : <p className="small muted">Your big moments show up here.</p>}
        </div>
      </div>
    </div>
  );
}
