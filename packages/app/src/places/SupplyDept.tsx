import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  CITIES, FARM_HA, FIRST_LEVELS, ORIGINS, ORIGIN_IDS, ROAST_SIZE, farmOpexWeek, farmOutlook, farmPrice, greenPrice, monthOf, nextHarvestWeek, researched,
  roasteryBuildCost, roasteryDemandKg, roasteryWeek, type CityId, type GameState, type Origin,
} from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { usd0, usdShort } from "../lib/format";
import { CityButton } from "./office/CityButton";
import { KV, Locked, Section, weeks } from "./office/parts";
import { RoasteryCards, kg, perKg } from "./office/RoasteryCards";

const tons = (n: number) => `${(n / 1000).toFixed(1)} t`;
const wholeTons = (n: number) => `${Math.round(n / 1000).toLocaleString("en-US")} t`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (week: number) => MONTHS[monthOf(week)]!;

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
          <small className="muted">Every kilo for your cafés saves you about {perKg(Math.max(0, would.buyPerKg - would.roastPerKg))}.</small>
        </div></div>
      </Section>

      <Section title="Coffee farms" note={farms.length ? `${farms.length * FARM_HA} hectares` : undefined} i={4}>
        {!canFarm && <Locked text={<>Learn <b>Direct trade</b> in the lab first.</>} action="Go to R&D" onClick={lab} />}
        {farms.length > 0 && <OwnBeans game={game} />}
        {farms.length > 0 && <div className="wr-card">{farms.map((f) => { const o = ORIGINS[f.origin]; return (
          <div key={f.id} className="wr-row"><span className="wr-flag">{o.flag}</span><span className="wr-mid"><b>{o.label}, {f.hectares} ha</b><small>{f.lastHarvestWeek === null ? `First harvest in ${monthName(nextHarvestWeek(f, game.week))}` : `Last harvest ${tons(f.lastHarvestKg)}`}, {usd0(farmOpexWeek(f.origin))} a week</small></span>
            <button className="mini" onClick={() => { if (confirm(`Sell the ${o.label} farm for 85% of what you paid?`)) act({ type: "sellPlantation", farmId: f.id }); }}>Sell</button></div>
        ); })}</div>}
        {canFarm && <BuyFarm roastery={!!r} cash={cash} />}
      </Section>
    </section>
  );
}

/** Do your farms bring enough, what is left of the last harvest, and when does the next one come? */
function OwnBeans({ game }: { game: GameState }) {
  const o = farmOutlook(game), r = !!game.supply.roastery && o.needKg > 0, buy = Math.max(0, o.needKg - o.growKg), wait = o.next ? o.next.week - game.week : 0;
  const pct = o.share >= 1 ? 100 : Math.min(99, Math.round(o.share * 100));
  return (
    <div className="wr-card ro-beans fa-own">
      {r && <>
        <div className="fa-head"><b>{pct}%</b><span>{pct >= 100 ? "of your roast can come from your own farms" : "of your roast can come from your own farms. The rest is bought."}</span></div>
        <div className="ro-bar" role="img" aria-label={`Your farms ${wholeTons(Math.min(o.growKg, o.needKg))}, bought ${wholeTons(buy)}`}><i className="c-own" style={{ flexGrow: o.share }} />{buy > o.needKg * 0.005 && <i className="c-buy" style={{ flexGrow: 1 - o.share }} />}</div>
        <div className="ro-row"><i className="ro-dot c-own" /><span className="wr-mid"><b>Your farms</b><small>in a year with normal weather</small></span><b>{wholeTons(o.growKg)}</b></div>
        {buy > o.needKg * 0.005 ? <div className="ro-row"><i className="ro-dot c-buy" /><span className="wr-mid"><b>Bought</b><small>your roastery uses {wholeTons(o.needKg)} a year</small></span><b>{wholeTons(buy)}</b></div>
          : <div className="ro-row"><Icon name="roastery" size={18} /><span className="wr-mid"><b>Your roastery uses</b><small>what it can't store is sold at the farm</small></span><b>{wholeTons(o.needKg)}</b></div>}
        <div className="ro-row"><Icon name="beans" size={18} /><span className="wr-mid"><b>In stock now</b><small>{o.stockKg < 1 ? "used up, so you buy all your beans" : o.stockWeeks < 1 ? "enough for less than a week" : `enough for about ${weeks(o.stockWeeks)}`}</small></span><b>{o.stockKg < 1 ? "0 t" : tons(o.stockKg)}</b></div>
      </>}
      {o.next && <div className="ro-row"><Icon name="farm" size={18} /><span className="wr-mid"><b>Next harvest</b><small>{o.next.origins.map((x) => ORIGINS[x].label).join(" and ")}, about {wholeTons(o.next.kg)}</small></span><b>{wait < 1 ? "this week" : <>{monthName(o.next.week)}<small className="fa-wait">in {weeks(wait)}</small></>}</b></div>}
    </div>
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
