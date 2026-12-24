import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  CITIES, FARM_HA, FIRST_LEVELS, ORIGINS, ORIGIN_IDS, ROAST_SIZE, farmOpexWeek, farmPrice, greenPrice, researched,
  roasteryBuildCost, roasteryDemandKg, roasteryWeek, type CityId, type Origin,
} from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { usd0, usdShort } from "../lib/format";
import { CityButton } from "./office/CityButton";
import { KV, Locked, Section, weeks } from "./office/parts";
import { RoasteryCards, kg, perKg } from "./office/RoasteryCards";

const tons = (n: number) => `${(n / 1000).toFixed(1)} t`;

/** Supply: your coffee from the farm to the cup, and which steps are your own. */
export function SupplyDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), viewCity = useApp((s) => s.viewCity);
  const [city, setCity] = useState<CityId>(viewCity && game.cities.includes(viewCity) ? viewCity : game.startCity);
  const sup = game.supply, r = sup?.roastery, farms = sup?.farms ?? [], cash = groupMoney(game), demand = roasteryDemandKg(game), cafes = Object.values(game.shops).length;
  const green = greenPrice(game, "specialty"), index = sup?.greenIndex ?? 1, would = roasteryWeek(game, r ?? { ...FIRST_LEVELS, city });
  const canRoast = researched(game, "roasting"), canFarm = researched(game, "direct_trade"), lab = () => open({ kind: "office", dept: "rnd" }), build = roasteryBuildCost(city);

  return (
    <section className="stack">
      <div className="of-line" aria-label="From farm to cup">
        <div className={farms.length ? "own" : ""}><IconTile name="farm" tone="green" size={50} /><b>Farm</b><small>{farms.length ? `${farms.length} of your own` : "other growers"}</small></div>
        <div><IconTile name="beans" tone="green" size={50} /><b>Beans</b><small>{perKg(green)} a kilo</small></div>
        <div className={r ? "own" : ""}><IconTile name="roastery" tone="gold" size={50} /><b>Roastery</b><small>{r ? `yours, ${CITIES[r.city].name}` : "a supplier"}</small></div>
        <div className={cafes ? "own" : ""}><IconTile name="cup" tone="accent" size={50} /><b>Cup</b><small>{cafes ? `${kg(demand)} a week` : "no café yet"}</small></div>
      </div>

      {r && <RoasteryCards />}

      {!r && <Section title="Roastery" i={1}>
        {!canRoast && <Locked text={<>Learn <b>Roasting know-how</b> in the lab first.</>} action="Go to R&D" onClick={lab} />}
        {canRoast && <div className="wr-card of-detail">
          <div className="wr-row"><IconTile name="roastery" tone="gold" size={48} /><span className="wr-mid"><b>Build your own</b><small>It roasts {kg(ROAST_SIZE[0]!.kg)} a week: first for your cafés, the rest you sell. You can make it bigger and better later.</small></span></div>
          <CityButton cities={game.cities} city={city} onPick={setCity} line={(c) => `${usdShort(roasteryBuildCost(c))} to build`} />
          <div><KV k="Your cafés need" v={`${kg(demand)} a week`} /><KV k="To run it" v={`${usd0(would.run)} a week`} /><KV k="It would bring you" v={<span className={would.net < 0 ? "neg" : "pos"}>{would.net < 0 ? "−" : "+"}{usd0(Math.abs(would.net))} a week</span>} /></div>
          <p className="small muted">{would.net > 0 ? <>That is after all costs. It pays itself back in about {weeks(Math.ceil(build / would.net))}, sooner with more cafés.</> : "It costs more than it brings now. Open more cafés first."}</p>
          <button className="btn primary" disabled={cash < build} onClick={() => act({ type: "buildRoastery", city })}>Build in {CITIES[city].name}<span className="btn-sub">{cash < build ? `You need ${usd0(build - cash)} more` : `${usd0(build)} now`}</span></button>
        </div>}
      </Section>}

      <Section title="Why roast yourself" note={`green beans ${index < 0.98 ? "are cheap" : index > 1.05 ? "are dear" : "cost what they should"}`} i={3}>
        <div className="wr-card"><div className="of-cost">
          <div className="of-share own"><span>A kilo from a supplier</span><b>{perKg(would.buyPerKg)}</b><i style={{ width: "100%", background: "var(--caramel)" }} /></div>
          <div className="of-share own"><span>{r ? "A kilo from your roastery" : "A kilo you roast yourself"}</span><b className="pos">{perKg(would.roastPerKg)}</b><i style={{ width: `${Math.min(100, (would.roastPerKg / would.buyPerKg) * 100)}%` }} /></div>
          <small className="muted">Every kilo for your cafés saves you about {perKg(Math.max(0, would.buyPerKg - would.roastPerKg))}.{!!sup?.greenKg && <> You have {tons(sup.greenKg)} of green beans from your own farms.</>}</small>
        </div></div>
      </Section>

      <Section title="Coffee farms" note={farms.length ? `${farms.length * FARM_HA} hectares` : undefined} i={4}>
        {!canFarm && <Locked text={<>Learn <b>Direct trade</b> in the lab first.</>} action="Go to R&D" onClick={lab} />}
        {farms.length > 0 && <div className="wr-card">{farms.map((f) => { const o = ORIGINS[f.origin]; return (
          <div key={f.id} className="wr-row"><span className="wr-flag">{o.flag}</span><span className="wr-mid"><b>{o.label}, {f.hectares} ha</b><small>{f.lastHarvestWeek === null ? `First harvest in month ${o.harvestMonth + 1}` : `Last harvest ${tons(f.lastHarvestKg)}`}, {usd0(farmOpexWeek(f.origin))} a week</small></span>
            <button className="mini" onClick={() => { if (confirm(`Sell the ${o.label} farm for 85% of what you paid?`)) act({ type: "sellPlantation", farmId: f.id }); }}>Sell</button></div>
        ); })}</div>}
        {canFarm && <BuyFarm roastery={!!r} cash={cash} />}
      </Section>
    </section>
  );
}

/** Four countries to compare; the details and the button are for the chosen one. */
function BuyFarm({ roastery, cash }: { roastery: boolean; cash: number }) {
  const act = useApp((s) => s.act), [id, setId] = useState<Origin>(ORIGIN_IDS[0]!), o = ORIGINS[id], price = farmPrice(id);
  return (
    <div className="wr-card of-detail">
      <div className="of-farms">{ORIGIN_IDS.map((x) => <button key={x} className={`offer ${x === id ? "on" : ""}`} aria-pressed={x === id} onClick={() => setId(x)}><span className="flag">{ORIGINS[x].flag}</span><b>{ORIGINS[x].label}</b><small>{usdShort(farmPrice(x))}, {tons(ORIGINS[x].yieldKgHa * FARM_HA)} a year</small></button>)}</div>
      <p>{o.note}</p>
      <div><KV k="Size" v={`${FARM_HA} hectares`} /><KV k="Normal harvest" v={`${tons(o.yieldKgHa * FARM_HA)} a year`} /><KV k="To run it" v={`${usd0(farmOpexWeek(id))} a week`} /></div>
      <p className="small muted"><Icon name="info" size={15} /> {roastery ? "The harvest goes to your roastery first. The rest is sold at the farm." : "Without a roastery you sell the harvest at the farm, for about 60% of the market price."}</p>
      <button className="btn primary" disabled={cash < price} onClick={() => act({ type: "buyPlantation", origin: id })}>Buy a farm in {o.label}<span className="btn-sub">{cash < price ? `You need ${usd0(price - cash)} more` : `${usd0(price)} now`}</span></button>
    </div>
  );
}
