import { useState } from "react";
import {
  AIRPORTS, AIRPORT_FEES, AIRPORT_TAX, AIR_WORKS, CITIES, airCo, airWorks, airportLast, airportName, airportPull, airportWeek, airportWorth, airportYear, auctionOpen, firstDay, groupMoney, nextBid, routeName, slotPrice, slotsUsed, stillIn,
  type AirWork, type AirportFee, type Auction, type CityId,
} from "@b2b/engine";
import { useApp } from "../store";
import { Confetti } from "../components/Confetti";
import { PlaceFrame } from "../components/PlaceFrame";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { emptySky, people } from "./AirPlace";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, Picks, SureButton, Works, goodBad, plural, signed, usdShort, yearsBack } from "./parts";
import "../css/air.css";

const WORK: Record<AirWork, { icon: string; tone: "blue" | "green" | "gold" | "accent" | "violet" }> = { hall: { icon: "building", tone: "blue" }, runway: { icon: "plane", tone: "green" }, tower: { icon: "tower", tone: "gold" }, shops: { icon: "cup", tone: "accent" }, train: { icon: "train", tone: "violet" } };
const SHORT: Record<AirWork, string> = { hall: "a new hall", runway: "a new runway", tower: "a new tower", shops: "your cafés and stores", train: "the train" };
/** The picture of an airport as the city built it. */
export const airportPic = (city: CityId) => `airport-${city.replace(/_/g, "-")}`;
/** Small signs that say what stands there: halls, runways, tower, train, your shops. */
export function AirportSize({ city }: { city: CityId }) {
  const p = useApp((s) => s.game)!.air?.airports[city], f = p ?? firstDay(city);
  return (
    <div className="ap-size">
      <span><Icon name="building" size={20} /><b>{f.halls}</b><small>{f.halls === 1 ? "hall" : "halls"}</small></span>
      <span><Icon name="plane" size={20} /><b>{f.runways}</b><small>{f.runways === 1 ? "runway" : "runways"}</small></span>
      <span><Icon name="tower" size={20} /><b>{f.tower ? "New" : "Old"}</b><small>tower</small></span>
      <span className={f.train ? "" : "off"}><Icon name="train" size={20} /><b>{f.train ? "Yes" : "No"}</b><small>train</small></span>
      {p && <span className={p.shops ? "" : "off"}><Icon name="cup" size={20} /><b>{p.shops ? "Yes" : "No"}</b><small>shops</small></span>}
    </div>
  );
}

/** One airport: yours, up for sale, or just a place you fly to. */
export function AirportPlace({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.air, back = () => open({ kind: "air", tab: "airports" }), [won, setWon] = useState<string | null>(null), money = groupMoney(game), art = airportPic(city);
  if (!a || !airCo(game)) return <PlaceFrame title={airportName(city)} art={art} onBack={() => open({ kind: "air" })}><Empty icon="tower" title="Start an airline first" /></PlaceFrame>;
  const p = a.airports[city], sale = a.auction?.city === city ? a.auction : undefined, y = airportYear(game, city, {}, true), week = airportWeek(game, city), worth = airportWorth(game, city), routes = a.routes.filter((r) => r.a === city || r.b === city), used = slotsUsed(a, city), have = a.slots[city] ?? 0;
  const flights = (
    <div className="card lines">
      {routes.map((r) => <Item key={r.id} icon="plane" tone="blue" title={routeName(r)} right={r.last ? <span className={goodBad(r.last.profit)}>{signed(r.last.profit)}</span> : "Soon"} note={r.last ? "a week" : undefined} onClick={() => open({ kind: "airRoute", routeId: r.id })} />)}
      {!routes.length && <Item icon="plane" tone="muted" title="You don't fly here yet" onClick={() => open({ kind: "newRoute", ...(game.cities.includes(city) ? { a: city } : { b: city }) })} />}
      <Item icon="clock" tone="muted" title="Your take-offs" sub={have ? `${used} of ${have} a week in use` : "You buy them with a route"} right={plural(Math.floor(a.free[city] ?? 0), "free place", "free places")} note={`${usdShort(slotPrice(game, city))} each`} />
    </div>);
  if (sale) return <Room x={sale} art={art} back={back} worthNow={worth} yearly={week * 52} flights={flights} onWon={() => setWon(city)} />;
  if (!p) return (
    <PlaceFrame title={airportName(city)} subtitle={a.taken[city] ? `Owned by ${a.taken[city]!.by}` : "Owned by the city"} icon="tower" onBack={back} art={art}>
      <Glance tone="gold" items={[{ label: "Passengers", value: `${AIRPORTS[city].pax}M`, sub: "a year" }, { label: "Worth about", value: usdShort(worth), sub: "to a buyer" }, { label: "Earns", value: usdShort(week), tone: "pos", sub: "a week" }]} />
      <section className="stack"><AirportSize city={city} />{flights}<p className="small muted">{game.cities.includes(city) ? "Not for sale now. When it is, you hear it weeks ahead, and who bids the most gets it." : `A city only talks about its airport with somebody who has a business there. Start something in ${CITIES[city].name} first.`}</p></section>
    </PlaceFrame>
  );
  const empty = emptySky(game), plans = airWorks(game, city), last = p.history.at(-1), word = (x: number) => (x > 1.02 ? "Too small" : x > 0.93 ? "Full" : `${Math.round(x * 100)}% full`), tone = (x: number) => (x > 1.02 ? "neg" : x > 0.93 ? "warn-text" : "pos"), H = y.want / y.halls, R = y.want / y.runways;
  return (
    <PlaceFrame title={airportName(city)} subtitle={`Yours since ${Math.max(0, game.week - p.since) < 52 ? plural(Math.max(1, game.week - p.since), "week") : plural(Math.floor((game.week - p.since) / 52), "year")}`} icon="tower" onBack={back} art={art}>
      {won === city && <Confetti count={90} />}
      <Glance tone="gold" items={[{ label: "Earns", value: signed(airportLast(game, city)), tone: goodBad(airportLast(game, city)), sub: "a week" }, { label: "Passengers", value: people(last?.pax ?? (y.pax * 1e6) / 52), sub: "a week" }, { label: "Worth", value: usdShort(worth), sub: `you paid ${usdShort(p.paid)}` }]} />
      <section className="stack">
        <Alerts list={[empty]} />
        <AirportSize city={city} />
        <div className="card"><Head icon="suitcase" tone="blue">Is there room?</Head>
          <Bar label="Halls" value={Math.min(1, H)} word={word(H)} tone={tone(H)} />
          <Bar label="Runways" value={Math.min(1, R)} word={word(R)} tone={tone(R)} /></div>
        {p.works && <div className="card"><Works word={`Being built: ${SHORT[p.works.what]}`} weeksLeft={p.works.weeksLeft} /></div>}
        {plans.length > 0 ? <><h3>Make it bigger</h3><div className="card lines">{plans.map((w) => <Item key={w.what} icon={WORK[w.what].icon} tone={WORK[w.what].tone} title={AIR_WORKS[w.what].name}
          sub={w.after ? `Only helps after ${SHORT[w.after]}` : w.gain > 0 && w.years < 60 ? <><span className="pos">{signed(w.gain)} a week</span>, {yearsBack(w.years)}. {plural(AIR_WORKS[w.what].weeks, "week")} of work</> : "Not needed yet"}>
          <button className="btn small" disabled={!!p.works || w.cost > money} onClick={() => act({ type: "growAirport", city, what: w.what })}>{usdShort(w.cost)}</button></Item>)}</div>{(p.works || empty) && <p className="tiny muted">{[p.works && "One building site at a time.", empty && "The amounts are for an ordinary week."].filter(Boolean).join(" ")}</p>}</> : !p.works && <div className="card lines"><Item icon="check" tone="green" title="Everything is built" sub="One of the great airports of the world" /></div>}
        <div className="card"><Head icon="price" tone="gold">What airlines pay here</Head>
          <Picks<AirportFee> value={p.fee} onPick={(fee) => act({ type: "setAirport", city, fee })} options={(Object.keys(AIRPORT_FEES) as AirportFee[]).map((id) => { const w = airportWeek(game, city, { fee: id }); return { id, label: AIRPORT_FEES[id].label, sub: signed(w), subTone: goodBad(w) }; })} />
          <p className="tiny muted">{AIRPORT_FEES[p.fee].text}.{empty && " The amounts are for an ordinary week."}</p></div>
        <h3>Your flights here</h3>{flights}
        <div className="card"><Head icon="star" tone="gold">What it does for you</Head><Facts rows={[["Landing your own planes", "−60%", "pos"], ["New take-off places", "−60%", "pos"], ["Visitors for your cafés and hotels", `+${(airportPull(p) * 100).toFixed(1)}%`, "pos"]]} /></div>
        <div className="row between"><small className="muted">A buyer pays {usdShort(Math.round(worth * 0.95))} today.</small><SureButton yes="Yes, sell it" onYes={() => { act({ type: "sellAirport", city }); back(); }}>Sell the airport</SureButton></div>
      </section>
    </PlaceFrame>
  );
}

/** Who sits in the room, what was said last, where that stands against what the experts say, and your two ways to go higher. */
export function BidRoom({ x, onWon, onLeave }: { x: Auction; onWon: () => void; onLeave: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), on = !!auctionOpen(game), money = groupMoney(game), last = x.log.at(-1), me = last?.by === -1, now = x.log.length ? x.bid : 0, name = airportName(x.city), left = x.until - game.week, inn = stillIn(x), steps = ([0, 1] as const).map((step) => ({ step, sum: nextBid(x, step) }));
  const at = (v: number) => `${Math.max(3, Math.min(97, ((v - x.start * 0.95) / (x.high * 1.12 - x.start * 0.95)) * 100))}%`, dear = now > x.high;
  const bid = (step: 0 | 1) => { if (act({ type: "bidAirport", step }) && useApp.getState().game!.air?.airports[x.city]) onWon(); };
  return (
    <>
          <div className="air-seats">
            <span className={me ? "high" : ""}><You size={54} /><b>You</b></span>
            {x.others.map((o, i) => <span key={o.name} className={o.out ? "out" : last?.by === i ? "high" : ""}><Portrait name={o.name} role="investor" size={54} /><b>{o.mogul ? o.name.split(" ")[0] : o.name.split(" ").slice(0, 2).join(" ")}</b>{o.out && <small>is out</small>}</span>)}
          </div>
          <div className="air-now"><small>{!on ? "It starts at" : last ? `${me ? "Your bid" : `${x.others[last.by]!.name} bids`}` : "Nobody has bid yet. It starts at"}</small><strong className={dear ? "neg" : ""}>{usdShort(now || x.start)}</strong></div>
          <div className="air-line" role="img" aria-label={`Experts say ${usdShort(x.low)} to ${usdShort(x.high)}`}><i style={{ left: at(x.low), right: `calc(100% - ${at(x.high)})` }} />{(now || on) && <b style={{ left: at(now || x.start) }} className={dear ? "dear" : ""} />}<small style={{ left: at((x.low + x.high) / 2) }}>Experts: {usdShort(x.low)} to {usdShort(x.high)}</small></div>
          {on && <div className="air-bids">{steps.map(({ step, sum }) => { const total = Math.round(sum * (1 + AIRPORT_TAX)); return <button key={step} className={`btn ${step ? "" : "primary"}`} disabled={total > money} onClick={() => bid(step)}>{usdShort(sum)}<span className="btn-sub">{total > money ? `${usdShort(total - money)} short` : step ? "Scare them" : x.log.length ? "A little more" : "The first bid"}</span></button>; })}</div>}
          {on && x.log.length > 0 && <SureButton className="btn ghost" yes={`Yes, let ${inn[0]?.name ?? "them"} have it`} onYes={() => { act({ type: "leaveAuction" }); onLeave(); }}>Stop bidding</SureButton>}
          <p className="tiny muted">{on ? `Who is left at the end gets it, and pays ${Math.round(AIRPORT_TAX * 100)}% costs on top.` : `Put money aside: about ${usdShort(Math.round(((x.low + x.high) / 2) * (1 + AIRPORT_TAX)))}. You have ${usdShort(money)}.`}</p>
    </>
  );
}

/** The page of an airport that is up for sale. */
function Room({ x, art, back, worthNow, yearly, flights, onWon }: { x: Auction; art: string; back: () => void; worthNow: number; yearly: number; flights: React.ReactNode; onWon: () => void }) {
  const game = useApp((s) => s.game)!, on = !!auctionOpen(game), now = x.log.length ? x.bid : 0, name = airportName(x.city), left = x.until - game.week;
  return (
    <PlaceFrame title={name} subtitle={on ? (left <= 1 ? "For sale: the last week to bid" : `For sale: ${left} weeks left to bid`) : `The bidding starts in ${plural(x.opens - game.week, "week")}`} icon="gavel" onBack={back} art={art}>
      <section className="stack">
        <div className="card air-room"><BidRoom x={x} onWon={onWon} onLeave={back} /></div>
        <AirportSize city={x.city} />
        <div className="card"><Head icon="chart" tone="green">What it brings</Head><Facts rows={[["Passengers a year", `${AIRPORTS[x.city].pax}M`], ["Earns now", `${usdShort(Math.round(yearly / 52))} a week`], ["At this price", `${(((yearly * 0.79) / Math.max(1, now || x.start)) * 100).toFixed(1)}% a year`], ["A buyer pays normally", usdShort(worthNow)]]} />
          <p className="tiny muted">Slow, but sure: an airport earns in every week of the year. Your own planes land cheaper, get more room, and bring visitors to your cafés and hotels.</p></div>
        <h3>Your flights here</h3>{flights}
        {x.log.length > 1 && <div className="card lines">{x.log.slice(-6).reverse().map((l, i) => <div key={i} className="line"><Icon name={l.by === -1 ? "person" : "gavel"} size={18} /><span className="grow">{l.by === -1 ? "You" : x.others[l.by]!.name}</span><b>{usdShort(l.bid)}</b></div>)}</div>}
      </section>
    </PlaceFrame>
  );
}
