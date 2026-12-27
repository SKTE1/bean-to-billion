import { useState } from "react";
import { CITIES, PACKS, PACK_IDS, ROAST_SIZE, SHELF_PATIENCE, SUPERMARKETS, bestPack, groupMoney, packFit, roastTop, roastUpgrade, roasteryWeek, shelfPlan, shelvesShort, ownFood, shelfBlocked, shelfFee, shelfGrown, shelfOffer, type CityId, type PackId } from "@b2b/engine";
import { useApp } from "../../store";
import { usd0, usdShort } from "../../lib/format";
import { Icon, IconTile } from "../../ui/Icon";
import { kg } from "./RoasteryCards";
import { Bar, Locked, Section, brief, signed, weeks } from "./parts";

const BAG: Record<PackId, string> = { house: "var(--accent)", fine: "var(--teal)", farm: "var(--violet)" };
/** A bag of your coffee in its own colour. */
export const Bag = ({ pack, size = 40 }: { pack: PackId; size?: number }) => (
  <svg className="sh-bag" viewBox="0 0 32 40" width={size * 0.8} height={size} aria-hidden><path d="M6 6h20l2 30q0 2-2 2H6q-2 0-2-2z" fill={BAG[pack]} /><path d="M6 6l2-4h16l2 4z" fill={`color-mix(in srgb, ${BAG[pack]} 70%, #000)`} /><rect x={8} y={14} width={16} height={15} rx={3} fill="#fffaf0" /><path d="M16 17c3.400 0 4.500 2.400 4.500 4.700S19 26.300 16 26.300s-4.500-2.300-4.500-4.600S12.600 17 16 17z" fill="#8a5a3c" /><path d="M17.500 17.500c-3 2.500.5 5-2 8.500" fill="none" stroke="#fffaf0" strokeWidth={1.200} /></svg>
);

/** Too little coffee for some of them: make the roastery bigger, or stop there. The others stay full. */
function ShortShelves({ cities, weeksLeft, total }: { cities: CityId[]; weeksLeft: number; total: number }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cash = groupMoney(game), u = roastUpgrade(game, "size"), grow = u && u.gain > 0 ? u : null, n = cities.length, plan = shelfPlan(game), leave = plan?.leave.length ?? 0;
  return (
    <div className="sh-short">
      <p className="ro-short"><Icon name="warning" size={17} /><span>Too little coffee for {n === 1 ? SUPERMARKETS[cities[0]!].name : `${n} supermarkets`}. {n === 1 ? "It stops" : "The first stop"} in {weeks(weeksLeft)}; the ones that pay best are filled first.</span></p>
      {grow && <button className="btn primary" disabled={cash < grow.cost} onClick={() => act({ type: "upgradeRoastery", track: "size" })}>Bigger roastery for {usdShort(grow.cost)}<span className="btn-sub">{cash < grow.cost ? `You need ${usd0(grow.cost - cash)} more` : `${kg(ROAST_SIZE[grow.level]!.kg)} a week, about ${signed(grow.gain)} a week`}</span></button>}
      {plan && <button className={`btn ${grow ? "ghost" : "primary"}`} onClick={() => act(...plan.leave.map((city) => ({ type: "leaveShelf" as const, city })))}>{leave === total ? "Stop at all supermarkets" : leave === 1 ? `Stop at ${SUPERMARKETS[plan.leave[0]!].name}` : `Stop at ${leave}, keep the best ${total - leave}`}<span className="btn-sub">{leave > 1 && leave < total && `${plan.leave.map((c) => SUPERMARKETS[c].name).join(", ")}. `}You earn {usd0(Math.abs(plan.gain))} a week {plan.gain < 0 ? "less" : "more"}</span></button>}
    </div>
  );
}

/** Your coffee in the supermarket: one chain in every city, for the kilos the roastery has left. */
export function ShelfCards() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), r = game.supply.roastery!, shelves = game.supply.shelves ?? {}, cash = groupMoney(game), [openCity, setOpenCity] = useState<CityId | null>(null);
  const on = game.cities.filter((c) => shelves[c]), w = roasteryWeek(game, r), short = shelvesShort(game), free = Math.max(0, w.canKg - w.bottlesKg - w.cafesKg - w.soldKg - w.shelfKg);
  if (r.sales < 1) return <Section title="In the supermarket" i={2}><Locked text={<>Your coffee can also go to supermarkets. For that your roastery needs a <b>packing line</b>: the first step under “Sacks”, just below.</>} /></Section>;
  const can = game.cities.filter((c) => !shelves[c] && !shelfBlocked(game, c)).map((c) => { const pack = bestPack(game, c); return { c, pack, o: shelfOffer(game, c, pack)! }; }).filter((x) => x.o.gain > 0 && x.o.payback! <= 104);
  // All at once only while there is coffee for all of them.
  const mine = (c: CityId) => ownFood(game, c).filter((x) => x.id !== `${c}-food`).reduce((a, x) => a + x.stores, 0);
  let left = free;
  const all = can.sort((a, b) => a.o.payback! - b.o.payback!).filter((x) => (left >= x.o.wants * 0.7 ? ((left -= x.o.wants), true) : false)), fee = all.reduce((a, x) => a + x.o.fee, 0);
  return (
    <Section title="In the supermarket" note={on.length ? `${on.length} of ${game.cities.length} cities` : undefined} i={2}>
      <div className="wr-card">
        <div className="sh-row"><span className="wr-mid"><small>{on.length ? "They bring you" : "Left over in your roastery"}</small><b>{on.length ? `${signed(w.shelf)} a week` : `${kg(free)} a week`}</b></span>{on.length > 0 && <span className="right"><small>Still left</small><b>{kg(free)}</b></span>}</div>
        {short ? <ShortShelves cities={short.cities} weeksLeft={short.weeks} total={on.length} /> : free < 200 && <p className="ro-short"><Icon name="warning" size={17} /><span>Almost nothing is left for more shelves.{r.size < roastTop("size") && " Make the roastery bigger first."}</span></p>}
        {game.cities.map((c) => {
          const x = shelves[c], m = SUPERMARKETS[c], why = x ? null : shelfBlocked(game, c), open = openCity === c, got = w.shelves[c];
          return (
            <div key={c} className="sh-city">
              <button className="wr-row" aria-expanded={open} disabled={!!why} onClick={() => setOpenCity(open ? null : c)}>
                {x ? <Bag pack={x.pack} /> : <IconTile name="cart" tone="muted" size={40} />}
                <span className="wr-mid"><b>{m.name}</b><small>{CITIES[c].flag} {CITIES[c].name}, {why ? "too few people know you here" : x ? (short?.cities.includes(c) ? <span className="neg">half empty, stops in {weeks(SHELF_PATIENCE - x.short)}</span> : `${PACKS[x.pack].label.toLowerCase()}${mine(c) ? `, also in ${mine(c)} of your own` : ""}`) : `${m.stores} shops`}</small></span>
                {x ? <span className="right"><b className="pos">{signed(got?.net ?? 0)}</b><small>{shelfGrown(game, x) < 0.98 ? "still growing" : "a week"}</small></span> : !why && <Icon name={open ? "minus" : "plus"} size={18} className="chev" />}
              </button>
              {open && <ShelfPick key={c} city={c} />}
            </div>
          );
        })}
      </div>
      {all.length > 1 && <button className="btn primary" disabled={cash < fee} onClick={() => act(...all.map((x) => ({ type: "fillShelf" as const, city: x.c, pack: x.pack })))}>Go to {all.length} supermarkets at once<span className="btn-sub">{cash < fee ? `You need ${usd0(fee - cash)} more` : `${usdShort(fee)} now, about ${signed(all.reduce((a, x) => a + x.o.gain, 0))} a week later`}</span></button>}
    </Section>
  );
}

/** Which of your coffees fits the people who shop here? */
function ShelfPick({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cash = groupMoney(game), x = game.supply.shelves?.[city], [pack, setPack] = useState<PackId>(x?.pack ?? bestPack(game, city)), o = shelfOffer(game, city, pack)!, m = SUPERMARKETS[city];
  return (
    <div className="sh-pick">
      <div className="pg-picks" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>{PACK_IDS.map((id) => { const g = shelfOffer(game, city, id)!, fit = packFit(city, id); return (
        <button key={id} className={pack === id ? "on" : ""} aria-pressed={pack === id} onClick={() => setPack(id)}><Bag pack={id} size={44} /><b>{PACKS[id].label}</b><small className={fit > 1.1 ? "pos" : fit < 0.8 ? "warn-text" : ""}>{fit > 1.1 ? "they love it" : fit < 0.8 ? "not their taste" : "they like it"}</small><small>{g.gain ? `${g.gain > 0 ? "+" : "−"}${brief(Math.abs(g.gain))}` : "$0"} a week</small></button>
      ); })}</div>
      <p className="small muted">{PACKS[pack].text}. {o.kg < 1 ? "But your roastery has nothing left to send." : <>Once people have found it, about {kg(o.kg)} a week.{o.short ? " That is not enough to keep all shelves full." : ""}</>}</p>
      {o.kg >= 1 && o.wants > 0 && o.kg < o.wants * 0.98 && <Bar v={o.kg / o.wants} tone="var(--gold)" />}
      {!x ? <button className="btn primary" disabled={cash < o.fee || o.gain <= 0} onClick={() => act({ type: "fillShelf", city, pack })}>Put it in {m.stores} shops<span className="btn-sub">{cash < o.fee ? `You need ${usd0(o.fee - cash)} more` : o.gain <= 0 ? "It would bring nothing now" : `${usd0(shelfFee(city))} now, back in about ${weeks(o.payback!)}`}</span></button>
        : <div className="row">{pack !== x.pack && <button className="btn primary grow" onClick={() => act({ type: "fillShelf", city, pack })}>Change to this one</button>}<button className="btn ghost grow" onClick={() => act({ type: "leaveShelf", city })}>Stop here</button></div>}
    </div>
  );
}
