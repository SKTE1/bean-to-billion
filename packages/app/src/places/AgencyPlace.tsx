import { useMemo, useState } from "react";
import { groupMoney } from "@b2b/engine";
import { CITIES, forecastShop, openingCost } from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { pct, usd0 } from "../lib/format";
import { standardFit } from "../lib/guide";
import { Icon } from "../ui/Icon";
import { Rosa, useStep } from "../components/Coach";
import { Empty, Seg, goodBad, plural, usdShort } from "./parts";

type Sort = "profit" | "rent" | "people";

/** Empty shop units: compare them quickly and go and look. */
export function AgencyPlace() {
  const game = useApp((s) => s.game)!, city = useApp((s) => s.viewCity) ?? game.startCity, open = useApp((s) => s.open), pending = useApp((s) => s.pending);
  const [sort, setSort] = useState<Sort>("profit"), [only, setOnly] = useState<"all" | "prime" | "cash">("all");
  const cash = groupMoney(game), queued = new Set(pending.flatMap((d) => (d.type === "openShop" ? [d.listingId] : [])));
  const all = useMemo(() => game.listings.filter((l) => l.city === city).map((l) => ({ l, d: game.districts[l.districtId]!, start: openingCost(l, standardFit(l)).grandTotal, profit: forecastShop(game, l, standardFit(l)).steadyProfit })), [game, city]);
  const list = all.filter((x) => only === "all" || (only === "prime" ? x.l.prime : x.start <= cash)).sort((a, b) => (sort === "profit" ? b.profit - a.profit : sort === "rent" ? a.l.rentPerWeek - b.l.rentPerWeek : b.d.footfall * b.l.visibility - a.d.footfall * a.l.visibility));
  const best = [...all].sort((a, b) => b.profit - a.profit)[0], most = Math.max(...all.map((x) => x.d.footfall), 1);
  return (
    <PlaceFrame title="Places for a café" subtitle={`${plural(all.length, "shop unit")} for rent in ${CITIES[city].name}`} icon="key">
      <section className="stack">
        {useStep()?.id === "rent" && <Rosa>The best ones are on top. Choose one that leaves you some money: a new café loses a bit in its first weeks.</Rosa>}
        {all.length > 1 && <><Seg<Sort> value={sort} onPick={setSort} options={[["profit", "Best profit"], ["rent", "Lowest rent"], ["people", "Busiest"]]} />
          <div className="chips"><button className={only === "all" ? "on" : ""} onClick={() => setOnly("all")}>All</button><button className={only === "cash" ? "on" : ""} onClick={() => setOnly("cash")}><Icon name="wallet" size={16} /> I can pay it</button>{all.some((x) => x.l.prime) && <button className={only === "prime" ? "on" : ""} onClick={() => setOnly("prime")}><Icon name="star" size={16} /> Top spots</button>}</div></>}
        {list.map(({ l, d, start, profit }) => (
          <button key={l.id} className={`card listing tap ${l.prime ? "prime" : ""}`} onClick={() => open({ kind: "lease", listingId: l.id })}>
            <div className="line"><span className="grow"><b>{l.address}</b><small className="muted">{d.name} · {l.sizeM2} m² · {l.weeksLeft <= 1 ? "last week" : `${l.weeksLeft} weeks left`}</small></span>
              {queued.has(l.id) ? <span className="badge good">Yours soon</span> : l.prime ? <span className="badge gold"><Icon name="star" size={12} /> Top spot</span> : l.id === best?.l.id && profit > 0 ? <span className="badge good">Best profit</span> : null}<Icon name="next" size={16} className="chev" /></div>
            <div className="facts pg-three"><div className="fact"><small>Profit a week</small><b className={goodBad(profit)}>{usd0(profit)}</b></div><div className="fact"><small>Rent a week</small><b>{usd0(l.rentPerWeek)}</b></div><div className="fact"><small>To open</small><b className={start > cash ? "warn" : ""}>{usdShort(start)}</b></div></div>
            <div className="pg-walk"><Icon name="walk" size={17} /><i><u style={{ width: `${(d.footfall / most) * 100}%` }}><s style={{ width: pct(l.visibility) }} /></u></i><small>{(d.footfall / 1000).toFixed(1)}k pass a day, {pct(l.visibility)} see it</small></div>
          </button>))}
        {!list.length && <Empty icon="key" title={all.length ? "None like that now" : "Nothing for rent here"}>New places come every week.</Empty>}
        <p className="tiny muted">Profit is a guess for a normal café with 20 seats. Places go after a few weeks, top spots faster.</p>
      </section>
    </PlaceFrame>
  );
}
