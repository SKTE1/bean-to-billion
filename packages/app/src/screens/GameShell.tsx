import { CITIES, weekToDate } from "@b2b/engine";
import { useApp } from "../store";
import { TabBar } from "../components/TabBar";
import { usdShort } from "../lib/format";
import { DeskTab } from "../tabs/DeskTab";
import { ShopTab } from "../tabs/ShopTab";
import { CityTab } from "../tabs/CityTab";
import { FinanceTab } from "../tabs/FinanceTab";

export function GameShell() {
  const game = useApp((s) => s.game)!;
  const tab = useApp((s) => s.tab);
  const company = game.entities[game.mainCompanyId]!;
  const city = CITIES[game.startCity];

  return (
    <div className="shell">
      <header className="topbar safe-top">
        <div>
          <div className="tiny muted">{game.companyName}</div>
          <div className={`cash ${company.ledger.cash < 0 ? "neg" : ""}`}>{usdShort(company.ledger.cash)}</div>
        </div>
        <div className="right">
          <div className="tiny muted">{city.flag} {city.name}</div>
          <div className="small">Week {game.week + 1} · {weekToDate(game.week)}</div>
        </div>
      </header>

      <main className="content">
        {tab === "desk" && <DeskTab />}
        {tab === "shop" && <ShopTab />}
        {tab === "city" && <CityTab />}
        {tab === "finance" && <FinanceTab />}
      </main>

      <NextWeekBar />
      <TabBar />
    </div>
  );
}

function NextWeekBar() {
  const busy = useApp((s) => s.busy);
  const pending = useApp((s) => s.pending.length);
  const over = useApp((s) => !!s.game?.gameOver);
  const nextWeek = useApp((s) => s.nextWeek);
  const go = useApp((s) => s.go);
  if (over) {
    return (
      <div className="nextweek">
        <button className="btn primary grow" onClick={() => go("title")}>Back to title</button>
      </div>
    );
  }
  return (
    <div className="nextweek">
      <button className="btn ghost" disabled={busy} onClick={() => nextWeek(4)}>Skip 4 wks</button>
      <button className="btn primary grow" disabled={busy} onClick={() => nextWeek(1)}>
        Next Week ›{pending > 0 && <span className="btn-sub">{pending} change{pending > 1 ? "s" : ""} queued</span>}
      </button>
    </div>
  );
}
