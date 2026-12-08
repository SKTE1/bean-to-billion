import { CITIES, START_YEAR } from "@b2b/engine";
import { useApp } from "../store";
import { TabBar } from "../components/TabBar";
import { WeekReportSheet } from "../components/WeekReportSheet";
import { usdShort } from "../lib/format";
import { DeskTab } from "../tabs/DeskTab";
import { ShopTab } from "../tabs/ShopTab";
import { CityTab } from "../tabs/CityTab";
import { FinanceTab } from "../tabs/FinanceTab";

export function GameShell() {
  const game = useApp((s) => s.game)!;
  const tab = useApp((s) => s.tab);
  const showReport = useApp((s) => s.showWeekReport);
  const company = game.entities[game.mainCompanyId]!;
  const city = CITIES[game.startCity];

  return (
    <div className="shell">
      <header className="topbar safe-top">
        <div>
          <div className="tiny muted">{game.companyName} · {city.flag} {city.name}</div>
          <div className={`cash ${company.ledger.cash < 0 ? "neg" : ""}`}>{usdShort(company.ledger.cash)}</div>
        </div>
        <WeekButton />
      </header>

      <main className="content">
        {tab === "desk" && <DeskTab />}
        {tab === "shop" && <ShopTab />}
        {tab === "city" && <CityTab />}
        {tab === "finance" && <FinanceTab />}
      </main>

      <TabBar />
      {showReport && <WeekReportSheet />}
    </div>
  );
}

/** Shows the current week; tapping it plays the week. */
function WeekButton() {
  const game = useApp((s) => s.game)!;
  const busy = useApp((s) => s.busy);
  const pending = useApp((s) => s.pending.length);
  const nextWeek = useApp((s) => s.nextWeek);
  const go = useApp((s) => s.go);
  const weekOfYear = (game.week % 52) + 1;
  const year = START_YEAR + Math.floor(game.week / 52);
  if (game.gameOver) return <button className="weekbtn over" onClick={() => go("title")}>Game over</button>;
  return (
    <button className="weekbtn" disabled={busy} onClick={() => nextWeek()} aria-label="Play this week">
      <span className="wk">W{weekOfYear} <small>{year}</small></span>
      <span className="go">{pending > 0 ? `${pending} queued` : "play"} ›</span>
    </button>
  );
}
