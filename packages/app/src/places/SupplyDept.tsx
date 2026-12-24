import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  BEAN_TIERS, CITIES, FARM_HA, ORIGINS, ORIGIN_IDS, bottledRevenueWeek, farmOpexWeek, farmPrice, greenPrice, researched,
  roastCostPerKg, roasteryBuildCost, roasteryDemandKg, roasteryFixedWeek, ROASTERY_CAPACITY, type CityId, type Origin,
} from "@b2b/engine";
import { useApp } from "../store";
import { Toggle } from "../components/ShopCards";
import { Icon, IconTile } from "../ui/Icon";
import { usd, usd0, usdShort } from "../lib/format";
import { CityButton } from "./office/CityButton";
import { Bar, KV, Locked, Section, Setting } from "./office/parts";

const kg = (n: number) => `${Math.round(n).toLocaleString("en-US")} kg`, tons = (n: number) => `${(n / 1000).toFixed(1)} t`, perKg = (c: number) => usd(Math.round(c * 100));

/** Supply: your coffee from the farm to the cup, and which steps are your own. */
export function SupplyDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), viewCity = useApp((s) => s.viewCity);
  const [city, setCity] = useState<CityId>(viewCity && game.cities.includes(viewCity) ? viewCity : game.startCity);
  const sup = game.supply, r = sup?.roastery, farms = sup?.farms ?? [], cash = groupMoney(game), demand = roasteryDemandKg(game), cafes = Object.values(game.shops).length;
  const green = greenPrice(game, "specialty"), index = sup?.greenIndex ?? 1, bought = BEAN_TIERS.specialty.costPerKg * CITIES[game.startCity].ingredientIndex, roast = r ? roastCostPerKg(game, "specialty", r.city) : green * 1.18 + 1.2;
  const canRoast = researched(game, "roasting"), canFarm = researched(game, "direct_trade"), lab = () => open({ kind: "office", dept: "rnd" }), build = roasteryBuildCost(city);

  return (
    <section className="stack">
      <div className="of-line" aria-label="From farm to cup">
        <div className={farms.length ? "own" : ""}><IconTile name="farm" tone="green" size={50} /><b>Farm</b><small>{farms.length ? `${farms.length} of your own` : "other growers"}</small></div>
        <div><IconTile name="beans" tone="green" size={50} /><b>Beans</b><small>{perKg(green)} a kilo</small></div>
        <div className={r ? "own" : ""}><IconTile name="roastery" tone="gold" size={50} /><b>Roastery</b><small>{r ? `yours, ${CITIES[r.city].name}` : "a supplier"}</small></div>
        <div className={cafes ? "own" : ""}><IconTile name="cup" tone="accent" size={50} /><b>Cup</b><small>{cafes ? `${kg(demand)} a week` : "no café yet"}</small></div>
      </div>

      <Section title="A kilo of roasted beans" note={`market ${index < 0.98 ? "is cheap" : index > 1.05 ? "is dear" : "is normal"} (${index.toFixed(2)})`} i={0}>
        <div className="wr-card"><div className="of-cost">
          <div className="of-share own"><span>Bought from a supplier</span><b>{perKg(bought)}</b><i style={{ width: "100%", background: "var(--caramel)" }} /></div>
          <div className="of-share own"><span>{r ? "From your roastery" : "Roasted by yourself"}</span><b className="pos">{perKg(roast)}</b><i style={{ width: `${Math.min(100, (roast / bought) * 100)}%` }} /></div>
        </div></div>
      </Section>

      <Section title="Roastery" note={r ? `${CITIES[r.city].flag} ${CITIES[r.city].name}` : undefined} i={1}>
        {!canRoast && <Locked text={<>Learn <b>Roasting know-how</b> in the lab first.</>} action="Go to R&D" onClick={lab} />}
        {canRoast && !r && <div className="wr-card of-detail">
          <div className="wr-row"><IconTile name="roastery" tone="gold" size={48} /><span className="wr-mid"><b>Build your own</b><small>One drum roaster and one roaster on staff supply all your cafés, up to {kg(ROASTERY_CAPACITY)} a week.</small></span></div>
          <CityButton cities={game.cities} city={city} onPick={setCity} line={(c) => `${usdShort(roasteryBuildCost(c))} to build`} />
          <div><KV k="Building and equipment" v={usd0(build)} /><KV k="To run it" v={`${usd0(roasteryFixedWeek(city))} a week`} /><KV k="Your cafés need" v={`${kg(demand)} a week`} /></div>
          <p className="small muted">It pays off from about 8 to 10 cafés, sooner if you sell what is left. Other cities cost a little shipping.</p>
          <button className="btn primary" disabled={cash < build} onClick={() => act({ type: "buildRoastery", city })}>Build in {CITIES[city].name}<span className="btn-sub">{cash < build ? `You need ${usd0(build - cash)} more` : `${usd0(build)} now`}</span></button>
        </div>}
        {r && <div className="wr-card">
          <div className="of-cost"><div className="wr-top"><span className="small muted">Roasted last week</span><b className="wr-num">{kg(r.roastedKg)}</b></div><Bar v={r.roastedKg / r.capacityKg} tone="var(--caramel)" /><small className="muted">{r.roastedKg > r.capacityKg ? sup.coverage ? `Flat out: it is made for ${kg(r.capacityKg)}` : "Your bottled cold brew takes all of it, so your cafés still buy their beans." : `It can do ${kg(r.capacityKg)}`}</small></div>
          <Setting name="Sell what is left" note={r.wholesaleKg > 0 ? `${kg(r.wholesaleKg)} to other cafés last week` : "to other cafés and restaurants"}><Toggle on={r.sellSurplus} onChange={(on) => act({ type: "setRoasterySurplus", on })} /></Setting>
          <KV k="Covers your cafés" v={`${Math.round((sup.coverage ?? 0) * 100)}%`} /><KV k="Saved on beans" v={<span className={r.savings > 0 ? "pos" : ""}>{usd0(r.savings)} a week</span>} /><KV k="To run it" v={`${usd0(roasteryFixedWeek(r.city))} a week`} />
          {bottledRevenueWeek(game) > 0 && <KV k="Bottled cold brew" v={<span className="pos">{usd0(bottledRevenueWeek(game))} a week</span>} />}
          {sup.greenKg > 0 && <KV k="Own green beans in stock" v={tons(sup.greenKg)} />}
        </div>}
      </Section>

      <Section title="Coffee farms" note={farms.length ? `${farms.length * FARM_HA} hectares` : undefined} i={2}>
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
