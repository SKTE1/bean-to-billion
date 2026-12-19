import { CITIES, CITY_ORDER, cityEntryCost, economyMood, gapOf, type CityId, type GameState } from "@b2b/engine";
import { SheetBar } from "./SheetBar";
import { useApp } from "../store";
import { usd0, usdShort } from "../lib/format";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** What you run in a city and what it earned last week (cafés, restaurants and hotels, before head-office costs). */
function cityStats(game: GameState, c: CityId) {
  const cafes = Object.values(game.shops).filter((s) => s.city === c && s.status !== "closed");
  const rest = Object.values(game.restaurants ?? {}).filter((r) => r.city === c && r.status !== "closed");
  const hot = Object.values(game.hotels ?? {}).filter((h) => h.city === c && h.status !== "closed");
  const last = (h: { week: number; profit: number }[]) => { const k = h.at(-1); return k && k.week >= game.week - 1 ? k.profit : 0; };
  const profit = cafes.reduce((a, s) => a + last(s.history), 0) + rest.reduce((a, r) => a + last(r.history), 0) + hot.reduce((a, h) => a + last(h.history), 0);
  const any = [...cafes, ...rest, ...hot].some((x) => x.history.length > 0);
  return { cafes: cafes.length, restaurants: rest.length, hotels: hot.filter((h) => h.status === "open").length, profit, any };
}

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
          const st = cityStats(game, c);
          const parts = [
            plural(st.cafes, "café"), st.restaurants ? plural(st.restaurants, "restaurant") : null, st.hotels ? plural(st.hotels, "hotel") : null,
            c === (game.hqCity ?? game.startCity) ? "HQ" : game.offices?.[c] ? "office" : null,
          ].filter(Boolean).join(" · ");
          return (
            <button key={c} className={`menu-item ${c === view ? "current" : ""}`} onClick={() => setView(c)}>
              <span className="menu-icon">{CITIES[c].flag}</span>
              <span className="grow left">
                <b>{CITIES[c].name}</b>
                <small className="muted block">{parts}</small>
                <small className="muted block">economy {economyMood(gapOf(game, c)).label.toLowerCase()}</small>
              </span>
              <span className="city-profit">
                <b className={st.profit >= 0 ? "pos" : "neg"}>{st.any ? usdShort(st.profit) : "—"}</b>
                <small className="muted">last week</small>
              </span>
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
