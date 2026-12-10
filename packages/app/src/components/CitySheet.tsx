import { CITIES, CITY_ORDER, cityEntryCost, economyMood, gapOf } from "@b2b/engine";
import { SheetBar } from "./SheetBar";
import { useApp } from "../store";
import { usd0 } from "../lib/format";

const DIFF = ["", "Easy", "Moderate", "Challenging", "Hard", "Brutal"];

export function CitySheet() {
  const game = useApp((s) => s.game)!;
  const view = useApp((s) => s.viewCity) ?? game.startCity;
  const setView = useApp((s) => s.setViewCity);
  const close = useApp((s) => s.setCitySheet);
  const act = useApp((s) => s.act);
  const cash = game.entities[game.mainCompanyId]!.ledger.cash;
  const active = CITY_ORDER.filter((c) => game.cities.includes(c));
  const others = CITY_ORDER.filter((c) => !game.cities.includes(c));

  return (
    <div className="sheet-backdrop" onClick={() => close(false)}>
      <div className="sheet menu" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Your cities" onClose={() => close(false)} />
        {active.map((c) => {
          const shops = Object.values(game.shops).filter((s) => s.city === c).length;
          return (
            <button key={c} className={`menu-item ${c === view ? "current" : ""}`} onClick={() => setView(c)}>
              <span className="menu-icon">{CITIES[c].flag}</span>
              <span className="grow left"><b>{CITIES[c].name}</b><small className="muted"> · {shops} café{shops === 1 ? "" : "s"}{c === (game.hqCity ?? game.startCity) ? " · HQ" : game.offices?.[c] ? " · office" : ""} · economy {economyMood(gapOf(game, c)).label.toLowerCase()}</small></span>
              <span className="chev">{c === view ? "●" : "›"}</span>
            </button>
          );
        })}
        <h3>Expand to a new city</h3>
        <p className="tiny muted">Entering a market costs permits, lawyers and scouting. Prices, wages, rents and taxes follow the local market.</p>
        {others.map((c) => {
          const fee = cityEntryCost(c);
          const d = CITIES[c];
          return (
            <div key={c} className="menu-item static">
              <span className="menu-icon">{d.flag}</span>
              <span className="grow left">
                <b>{d.name}</b> <small className={`diff d${d.difficulty}`}>{DIFF[d.difficulty]}</small>
                <small className="muted block">☕ ${d.cappuccinoPrice.toFixed(2)} · wage ${d.baristaWageHourly}/h · tax {Math.round(d.corporateTax * 100)}% · {economyMood(gapOf(game, c)).label.toLowerCase()}</small>
              </span>
              <button className="mini dark" disabled={cash < fee} onClick={() => { if (act({ type: "enterCity", city: c })) setView(c); }}>Enter · {usd0(fee)}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
