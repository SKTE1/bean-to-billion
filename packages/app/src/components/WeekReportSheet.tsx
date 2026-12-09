import { useState } from "react";
import { START_YEAR } from "@b2b/engine";
import { useApp } from "../store";
import { stars, usd0 } from "../lib/format";
import { CountUp } from "./CountUp";

export function WeekReportSheet() {
  const report = useApp((s) => s.lastReport);
  const game = useApp((s) => s.game)!;
  const close = useApp((s) => s.closeWeekReport);
  const [open, setOpen] = useState<string | null>(null);
  if (!report) return null;

  const income = report.pnl.filter((l) => l.amount > 0).reduce((a, l) => a + l.amount, 0);
  const costs = report.pnl.filter((l) => l.amount < 0).reduce((a, l) => a + l.amount, 0);
  const mine = report.news.filter((n) => n.scope !== "world");
  const world = report.news.filter((n) => n.scope === "world");
  const wk = (report.week % 52) + 1;
  const yr = START_YEAR + Math.floor(report.week / 52);

  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet report" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="row between">
          <h2>Week {wk}, {yr}</h2>
          <button className="link" onClick={close}>Done</button>
        </div>

        {report.warnings.map((w, i) => <div key={i} className="warn small">⚠ {w}</div>)}

        <div className="summary">
          <div className="stagger" style={{ animationDelay: "80ms" }}><small>Income</small><b><CountUp value={income} format={usd0} delay={150} /></b></div>
          <div className="stagger" style={{ animationDelay: "140ms" }}><small>Expenses</small><b><CountUp value={costs} format={usd0} delay={250} /></b></div>
          <div className="stagger" style={{ animationDelay: "200ms" }}><small>Net</small><b className={report.netProfit >= 0 ? "pos" : "neg"}><CountUp value={report.netProfit} format={(v) => `${v >= 0 ? "+" : ""}${usd0(v)}`} delay={400} duration={1100} /></b></div>
          <div className="stagger" style={{ animationDelay: "260ms" }}><small>Cash</small><b><CountUp value={report.cashEnd} format={usd0} delay={350} /></b></div>
        </div>

        {report.cashFlow && report.cashFlow.length > 1 && (
          <details className="block">
            <summary>Why cash moved {report.cashEnd - report.cashStart >= 0 ? "+" : ""}{usd0(report.cashEnd - report.cashStart)}</summary>
            {report.cashFlow.map((l) => (
              <div key={l.label} className="row between small"><span className="muted">{l.label}</span><span className={l.amount >= 0 ? "pos" : "neg"}>{l.amount >= 0 ? "+" : ""}{usd0(l.amount)}</span></div>
            ))}
            {(report.vatOwed ?? 0) > 0 && <p className="tiny muted">{usd0(report.vatOwed!)} of your cash is sales tax you owe. It goes to the tax office at the end of the quarter, so don't count on it.</p>}
          </details>
        )}

        {report.pnl.length > 0 && (
          <details className="block">
            <summary>All income & expenses</summary>
            {report.pnl.map((l) => (
              <div key={l.label} className="row between small"><span className="muted">{l.label}</span><span>{usd0(l.amount)}</span></div>
            ))}
          </details>
        )}

        {report.shops.length > 0 && (
          <div className="block">
            <h3>Your shops</h3>
            {report.shops.map(({ shopId, kpis }) => {
              const shop = game.shops[shopId];
              const isOpen = open === shopId;
              return (
                <div key={shopId} className="shoprow">
                  <button className="shoprow-head" onClick={() => setOpen(isOpen ? null : shopId)}>
                    <span className="grow left">
                      <b>{shop?.name ?? shopId}</b>
                      <small className="muted">{shop ? game.districts[shop.districtId]?.name : ""}</small>
                    </span>
                    <span className={kpis.profit >= 0 ? "pos" : "neg"}><CountUp value={kpis.profit} format={(v) => `${v >= 0 ? "+" : ""}${usd0(v)}`} delay={500} /></span>
                    <span className="chev">{isOpen ? "▾" : "▸"}</span>
                  </button>
                  {isOpen && (
                    <div className="kpi-grid">
                      <div><span>{usd0(kpis.revenueNet)}</span><small>sales</small></div>
                      <div><span>{Math.round(kpis.visits / 7)}</span><small>guests/day</small></div>
                      <div><span>{kpis.stars.toFixed(1)}</span><small>{stars(kpis.stars)}</small></div>
                      <div><span>{Math.round(kpis.lostCustomers / 7)}</span><small>lost/day</small></div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {mine.length > 0 && (
          <div className="block">
            <h3>Your business</h3>
            {mine.map((n, i) => <p key={i} className={`small news ${n.tone}`}>{n.text}</p>)}
          </div>
        )}
        <div className="block">
          <h3>Around the world</h3>
          {world.length > 0
            ? world.map((n, i) => <p key={i} className={`small news ${n.tone}`}>{n.text}</p>)
            : <p className="small muted">A quiet week in the coffee world.</p>}
        </div>

        <div className="sheet-foot"><button className="btn primary" onClick={close}>Continue</button></div>
      </div>
    </div>
  );
}
