import { useState } from "react";
import {
  BEAN_TIERS, CITIES, FARM_HA, ORIGINS, ORIGIN_IDS, bottledRevenueWeek, farmOpexWeek, farmPrice, greenPrice, researched,
  roastCostPerKg, roasteryBuildCost, roasteryDemandKg, roasteryFixedWeek, ROASTERY_CAPACITY, type CityId,
} from "@b2b/engine";
import { useApp } from "../store";
import { Toggle } from "../components/ShopCards";
import { usd, usd0 } from "../lib/format";

/** Bean-to-cup: your own roastery and coffee farms. */
export function SupplyDept() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const viewCity = useApp((s) => s.viewCity);
  const [city, setCity] = useState<CityId>(viewCity && game.cities.includes(viewCity) ? viewCity : game.startCity);
  const sup = game.supply;
  const r = sup?.roastery;
  const cash = game.entities[game.mainCompanyId]!.ledger.cash;
  const demand = roasteryDemandKg(game);
  const dollars = (c: number) => usd(Math.round(c * 100));

  return (
    <section className="stack">
      <div className="card">
        <div className="row between"><strong>Green coffee market</strong><span className="tiny muted">index {(sup?.greenIndex ?? 1).toFixed(2)}</span></div>
        <div className="row between small"><span className="muted">Specialty green</span><span>{dollars(greenPrice(game, "specialty"))}/kg</span></div>
        <div className="row between small"><span className="muted">Your cafés use</span><span>{Math.round(demand)} kg roasted / week</span></div>
        <p className="tiny muted">Buying roasted specialty beans costs about {dollars(BEAN_TIERS.specialty.costPerKg * CITIES[game.startCity].ingredientIndex)}/kg. Roasting yourself cuts that — once you have the volume.</p>
      </div>

      <h3>🔥 Roastery</h3>
      {!researched(game, "roasting") && <p className="small muted">🔒 Research <b>Roasting know-how</b> first (R&D tab).</p>}
      {researched(game, "roasting") && !r && (
        <div className="card">
          <p className="tiny muted">A {ROASTERY_CAPACITY} kg/week roastery: one drum roaster, one roaster on staff, 150 m² of workshop. It supplies all your cafés (shipping to other cities costs a little extra).</p>
          <div className="row between small"><span>City</span>
            <select value={city} onChange={(e) => setCity(e.target.value as CityId)}>{game.cities.map((c) => <option key={c} value={c}>{CITIES[c].name}</option>)}</select>
          </div>
          <div className="row between small"><span className="muted">Build & equipment</span><span>{usd0(roasteryBuildCost(city))}</span></div>
          <div className="row between small"><span className="muted">Running cost</span><span>{usd0(roasteryFixedWeek(city))}/wk</span></div>
          <div className="row between small"><span className="muted">Your roast costs</span><span>{dollars(greenPrice(game, "specialty") * 1.18 + 1.2)}/kg</span></div>
          <p className="tiny muted">Pays off from roughly 8–10 cafés, sooner if you sell spare capacity wholesale.</p>
          <button className="btn primary" disabled={cash < roasteryBuildCost(city)} onClick={() => act({ type: "buildRoastery", city })}>Build roastery in {CITIES[city].name}</button>
        </div>
      )}
      {r && (
        <div className="card highlight">
          <div className="row between"><strong>{CITIES[r.city].flag} {CITIES[r.city].name} roastery</strong><span className="tiny muted">{r.capacityKg} kg/wk</span></div>
          <div className="row between small"><span className="muted">Roasted last week</span><span>{r.roastedKg} kg ({Math.round((r.roastedKg / r.capacityKg) * 100)}%)</span></div>
          <div className="row between small"><span className="muted">Covers your cafés</span><span>{Math.round((sup.coverage ?? 0) * 100)}%</span></div>
          <div className="row between small"><span className="muted">Your roast</span><span>{dollars(roastCostPerKg(game, "specialty", r.city))}/kg</span></div>
          <div className="row between small"><span className="muted">Saved on beans</span><span className="pos">{usd0(r.savings)}/wk</span></div>
          <div className="row between small"><span className="muted">Running cost</span><span>{usd0(roasteryFixedWeek(r.city))}/wk</span></div>
          {bottledRevenueWeek(game) > 0 && <div className="row between small"><span className="muted">Bottled cold brew sales</span><span className="pos">{usd0(bottledRevenueWeek(game))}/wk</span></div>}
          {sup.greenKg > 0 && <div className="row between small"><span className="muted">Own green beans in stock</span><span>{(sup.greenKg / 1000).toFixed(1)} t</span></div>}
          <div className="row between small"><span>Sell spare capacity wholesale {r.wholesaleKg > 0 && <small className="muted">({r.wholesaleKg} kg last week)</small>}</span>
            <Toggle on={r.sellSurplus} onChange={(on) => act({ type: "setRoasterySurplus", on })} />
          </div>
        </div>
      )}

      <h3>🌱 Coffee farms</h3>
      {!researched(game, "direct_trade") && <p className="small muted">🔒 Research <b>Direct trade</b> first (R&D tab).</p>}
      {sup?.farms.map((f) => {
        const o = ORIGINS[f.origin];
        return (
          <div key={f.id} className="card highlight">
            <div className="row between"><strong>{o.flag} {o.label}</strong><span className="tiny muted">{f.hectares} ha</span></div>
            <div className="row between small"><span className="muted">Running cost</span><span>{usd0(farmOpexWeek(f.origin))}/wk</span></div>
            <div className="row between small"><span className="muted">Last harvest</span><span>{f.lastHarvestWeek === null ? `first one in month ${o.harvestMonth + 1}` : `${(f.lastHarvestKg / 1000).toFixed(1)} t`}</span></div>
            <button className="mini" onClick={() => { if (confirm(`Sell the ${o.label} farm for 85% of what you paid?`)) act({ type: "sellPlantation", farmId: f.id }); }}>Sell farm</button>
          </div>
        );
      })}
      {researched(game, "direct_trade") && ORIGIN_IDS.map((id) => {
        const o = ORIGINS[id];
        return (
          <div key={id} className="card">
            <div className="row between"><strong>{o.flag} {o.label}</strong><span>{usd0(farmPrice(id))}</span></div>
            <p className="tiny muted">{o.note}</p>
            <div className="row between small"><span className="muted">Normal harvest</span><span>{((o.yieldKgHa * FARM_HA) / 1000).toFixed(1)} t green / year</span></div>
            <div className="row between small"><span className="muted">Running cost</span><span>{usd0(farmOpexWeek(id))}/wk</span></div>
            <p className="tiny muted">{r ? "Harvest goes to your roastery first; the rest is sold at the farm gate." : "Without a roastery the harvest is sold at the farm gate (about 60% of market)."}</p>
            <button className="btn primary" disabled={cash < farmPrice(id)} onClick={() => act({ type: "buyPlantation", origin: id })}>Buy {FARM_HA} ha farm</button>
          </div>
        );
      })}
    </section>
  );
}
