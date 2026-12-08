import { CITIES, formatUSD, weekToDate } from "@b2b/engine";
import { IsoShop } from "@b2b/art";
import { useApp, type Tab } from "../store";
import { TabBar } from "../components/TabBar";

export function GameShell() {
  const game = useApp((s) => s.game)!;
  const tab = useApp((s) => s.tab);
  const holding = game.entities[game.holdingId]!;
  const city = CITIES[game.startCity];

  return (
    <div className="shell">
      <header className="topbar safe-top">
        <div>
          <div className="tiny muted">{game.companyName}</div>
          <div className="cash">{formatUSD(holding.cash, { compact: true })}</div>
        </div>
        <div className="right">
          <div className="tiny muted">{city.flag} {city.name}</div>
          <div className="small">Week {game.week + 1} · {weekToDate(game.week)}</div>
        </div>
      </header>

      <main className="content">
        <TabContent tab={tab} />
      </main>

      <NextWeekBar />
      <TabBar />
    </div>
  );
}

function TabContent({ tab }: { tab: Tab }) {
  const report = useApp((s) => s.lastReport);
  switch (tab) {
    case "desk":
      return (
        <section className="stack">
          <h2>CEO Desk</h2>
          <div className="card">
            <strong>Welcome, founder.</strong>
            <p className="muted small">
              You have $60K, a dream and a lease to sign. The coffee simulation arrives in M1 — for now you can
              tick through weeks and test saving.
            </p>
          </div>
          {report && (
            <div className="card">
              <strong>Week {report.week} report</strong>
              <p className="muted small">Nothing happened yet. Quiet week.</p>
            </div>
          )}
        </section>
      );
    case "shop":
      return (
        <section className="stack center">
          <h2>Your Shop</h2>
          <IsoShop width={240} />
          <p className="muted small">Interior view, menu, staff and inventory land in M2.</p>
        </section>
      );
    case "city":
      return (
        <section className="stack center">
          <h2>City</h2>
          <p className="muted small">The isometric city map with weekly property listings lands in M2.</p>
        </section>
      );
    case "finance":
      return (
        <section className="stack">
          <h2>Finance</h2>
          <p className="muted small">P&amp;L, balance sheet, cash flow and loans land in M1–M2.</p>
        </section>
      );
  }
}

function NextWeekBar() {
  const busy = useApp((s) => s.busy);
  const nextWeek = useApp((s) => s.nextWeek);
  return (
    <div className="nextweek">
      <button className="btn ghost" disabled={busy} onClick={() => nextWeek(4)}>Skip 4 wks</button>
      <button className="btn primary grow" disabled={busy} onClick={() => nextWeek(1)}>Next Week ›</button>
    </div>
  );
}
