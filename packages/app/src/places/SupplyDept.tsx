import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  CITIES, FIRST_LEVELS, ROAST_SIZE, greenPrice, researched, roasteryBuildCost, roasteryDemandKg, roasteryWeek, type CityId,
} from "@b2b/engine";
import { useApp } from "../store";
import { IconTile } from "../ui/Icon";
import { usd0, usdShort } from "../lib/format";
import { CityButton } from "./office/CityButton";
import { KV, Locked, Section, weeks } from "./office/parts";
import { FarmCards } from "./office/FarmCards";
import { RoasteryCards, kg, perKg } from "./office/RoasteryCards";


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

      {canFarm ? <FarmCards /> : <Section title="Coffee farms" i={4}><Locked text={<>Learn <b>Direct trade</b> in the lab first.</>} action="Go to R&D" onClick={lab} /></Section>}
    </section>
  );
}
