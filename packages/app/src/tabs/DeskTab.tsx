import { useApp } from "../store";
import { usd, usd0, stars } from "../lib/format";
import { ActiveEffects } from "../components/EventCards";
import { Mentor } from "../components/Mentor";
import { BackupCard } from "../components/BackupCard";
import { Inbox } from "../components/Inbox";
import { GoalsCard } from "../components/GoalsCard";

export function DeskTab() {
  const game = useApp((s) => s.game)!;
  const report = useApp((s) => s.lastReport);
  const setTab = useApp((s) => s.setTab);
  const shops = Object.values(game.shops);
  const recentNews = game.news.slice(-8).reverse();

  return (
    <section className="stack">


      {game.gameOver && (
        <div className="card alert">
          <strong>Game over</strong>
          <p className="small">{game.gameOver.reason} The bank closed your accounts in week {game.gameOver.week + 1}.</p>
        </div>
      )}

      {shops.length === 0 && !game.gameOver && (
        <div className="card highlight">
          <strong>Step 1: find a location</strong>
          <p className="small muted">You have savings and a dream. Pick a property in the City tab — busy streets cost more rent but bring more customers.</p>
          <button className="btn primary" onClick={() => setTab("city")}>Browse properties</button>
        </div>
      )}

      {shops.length > 0 && <Inbox />}
      <Mentor />
      <GoalsCard />
      <ActiveEffects />

      {report && (
        <div className="card">
          <div className="row between">
            <strong>Week {report.week + 1} report</strong>
            <span className={(report.group?.netProfit ?? report.netProfit) >= 0 ? "pos" : "neg"}>{(report.group?.netProfit ?? report.netProfit) >= 0 ? "+" : ""}{usd0((report.group?.netProfit ?? report.netProfit))}</span>
          </div>
          {report.warnings.map((w, i) => <p key={i} className="small neg">⚠ {w}</p>)}
          <button className="btn small" onClick={() => useApp.setState({ showWeekReport: true })}>Read the whole report</button>
          {report.shops.map(({ shopId, name, kpis }) => (
            <div key={shopId} className="kpis">
              <span className="small"><b>{name}</b></span>
              <div className="kpi-grid">
                <div><span>{Math.round(kpis.visits / 7)}</span><small>guests/day</small></div>
                <div><span>{usd(kpis.avgTicket)}</span><small>avg ticket</small></div>
                <div><span>{kpis.stars.toFixed(1)}</span><small>{stars(kpis.stars)}</small></div>
                <div><span>{Math.round(kpis.lostCustomers / 7)}</span><small>lost/day</small></div>
              </div>
            </div>
          ))}
          {(report.group?.pnl ?? report.pnl).length > 0 && (
            <details>
              <summary className="small">Profit & loss</summary>
              {(report.group?.pnl ?? report.pnl).map((l) => (
                <div key={l.label} className="row between small"><span className="muted">{l.label}</span><span>{usd(l.amount)}</span></div>
              ))}
            </details>
          )}
        </div>
      )}

      {recentNews.length > 0 && (
        <div className="card">
          <strong>News</strong>
          {recentNews.map((n, i) => (
            <p key={i} className={`small news ${n.tone}`}><span className="muted">W{n.week + 1}</span> {n.text}</p>
          ))}
        </div>
      )}
      <BackupCard />
    </section>
  );
}
