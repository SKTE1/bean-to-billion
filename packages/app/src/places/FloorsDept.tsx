import { CITIES, DEPARTMENTS, DEPARTMENT_IDS, departmentStaffCost, floorDeposit, floorRent, hqCity, officeCities, officeIn, type CityId } from "@b2b/engine";
import { useApp, type Department } from "../store";
import { usd0 } from "../lib/format";

/** Office floors of a city: which departments have one, and what they cost. */
export function FloorsDept({ city, highlight }: { city: CityId; highlight?: Department }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const rent = floorRent(game, city);
  const deposit = floorDeposit(game, city);
  const here = officeIn(game, city);
  const hq = hqCity(game);
  const others = officeCities(game).filter((c) => c !== city);
  return (
    <section className="stack">
      <div className="card">
        <div className="row between"><strong>Office space in {CITIES[city].name}</strong>{here && <span className="badge">{hq === city ? "HEAD OFFICE" : "REGIONAL"}</span>}</div>
        <p className="tiny muted">You can open an office in every city you're in. Each department needs its own floor (150 m²) and a specialist. Marketing and HR help the cafés of their own city; one Finance team serves the whole company. Your first office becomes the head office. The deposit comes back when you give a floor up.</p>
        <div className="row between small"><span className="muted">Rent per floor</span><span>{usd0(rent)}/wk</span></div>
        <div className="row between small"><span className="muted">Deposit per floor</span><span>{usd0(deposit)}</span></div>
      </div>
      {here && hq !== city && <button className="mini" onClick={() => act({ type: "moveHq", city })}>Make {CITIES[city].name} the head office</button>}
      {DEPARTMENT_IDS.map((d) => {
        const rented = !!here?.floors.some((f) => f.dept === d);
        const elsewhere = !rented && DEPARTMENTS[d].scope === "company" ? officeCities(game).find((c) => officeIn(game, c)!.floors.some((f) => f.dept === d)) : undefined;
        const staff = departmentStaffCost(game, d, city);
        return (
          <div key={d} className={`card ${highlight === d ? "highlight" : ""}`}>
            <div className="row between"><strong>{DEPARTMENTS[d].icon} {DEPARTMENTS[d].label}</strong>{rented ? <span className="badge">RENTED</span> : elsewhere ? <span className="tiny muted">in {CITIES[elsewhere].name}</span> : <span className="tiny muted">{usd0(rent + staff)}/wk</span>}</div>
            <p className="small muted">{DEPARTMENTS[d].perk}</p>
            <div className="row between tiny muted"><span>Floor rent {usd0(rent)} + specialist {usd0(staff)} per week</span></div>
            {rented
              ? <button className="mini" onClick={() => { if (confirm(`Give up the ${DEPARTMENTS[d].label} floor in ${CITIES[city].name}? You lose its perks.`)) act({ type: "closeOfficeFloor", dept: d, city }); }}>Give up floor</button>
              : elsewhere ? <p className="tiny muted">Your {DEPARTMENTS[d].label} team in {CITIES[elsewhere].name} already covers every city.</p>
              : <button className="btn primary" onClick={() => act({ type: "rentOfficeFloor", dept: d, city })}>Rent a floor for {DEPARTMENTS[d].label}<span className="btn-sub">{usd0(deposit)} deposit now · {usd0(rent + staff)} per week</span></button>}
          </div>
        );
      })}
      {others.length > 0 && (
        <div className="card">
          <strong>Your other offices</strong>
          {others.map((c) => (
            <div key={c} className="row between small"><span>{CITIES[c].flag} {CITIES[c].name}{c === hq ? " · HQ" : ""}</span><span className="muted">{officeIn(game, c)!.floors.map((f) => DEPARTMENTS[f.dept].icon).join(" ")}</span></div>
          ))}
          <p className="tiny muted">Switch city with the pill at the bottom of the map to manage them.</p>
        </div>
      )}
    </section>
  );
}
