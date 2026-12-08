import { useState } from "react";
import { CITIES, CITY_ORDER, type CityId } from "@b2b/engine";
import { useApp } from "../store";

const DIFF_LABEL = ["", "Easy", "Moderate", "Challenging", "Hard", "Brutal"];

export function NewGameScreen() {
  const go = useApp((s) => s.go);
  const start = useApp((s) => s.start);
  const [city, setCity] = useState<CityId>("lisbon");
  const [companyName, setCompanyName] = useState("Bean & Co.");
  const [playerName, setPlayerName] = useState("");

  const c = CITIES[city];
  return (
    <main className="newgame safe">
      <header className="row between">
        <button className="link" onClick={() => go("title")}>‹ Back</button>
        <h2>New Game</h2>
        <span style={{ width: 48 }} />
      </header>

      <label className="field">
        <span>Your name</span>
        <input value={playerName} maxLength={24} placeholder="Founder" onChange={(e) => setPlayerName(e.target.value)} />
      </label>
      <label className="field">
        <span>Company name</span>
        <input value={companyName} maxLength={28} onChange={(e) => setCompanyName(e.target.value)} />
      </label>

      <h3>Starting city</h3>
      <p className="tiny muted">Cheap cities are forgiving. Expensive cities pay more — and punish mistakes harder.</p>
      <div className="city-list">
        {CITY_ORDER.map((id) => {
          const d = CITIES[id];
          return (
            <button key={id} className={`city-card ${id === city ? "selected" : ""}`} onClick={() => setCity(id)}>
              <span className="flag">{d.flag}</span>
              <span className="city-name">{d.name}</span>
              <span className={`diff d${d.difficulty}`}>{DIFF_LABEL[d.difficulty]}</span>
            </button>
          );
        })}
      </div>

      <section className="card">
        <div className="row between"><strong>{c.flag} {c.name}, {c.country}</strong><span className={`diff d${c.difficulty}`}>{DIFF_LABEL[c.difficulty]}</span></div>
        <p className="muted small">{c.blurb}</p>
        <dl className="stats">
          <div><dt>Cappuccino</dt><dd>${c.cappuccinoPrice.toFixed(2)}</dd></div>
          <div><dt>Barista wage</dt><dd>${c.baristaWageHourly}/h</dd></div>
          <div><dt>Rent</dt><dd>${c.retailRentM2Month}/m²/mo</dd></div>
          <div><dt>Sales tax</dt><dd>{(c.salesTaxFoodService * 100).toFixed(1)}%</dd></div>
          <div><dt>Corporate tax</dt><dd>{Math.round(c.corporateTax * 100)}%</dd></div>
          <div><dt>Employer charges</dt><dd>{Math.round(c.employerPayrollTax * 100)}%</dd></div>
        </dl>
      </section>

      <button
        className="btn primary sticky-cta"
        onClick={() => start({ city, companyName: companyName.trim() || "Bean & Co.", playerName: playerName.trim() || "Founder" })}
      >
        Start in {c.name}
      </button>
    </main>
  );
}
