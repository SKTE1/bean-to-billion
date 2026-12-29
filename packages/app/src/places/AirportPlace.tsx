import { useState } from "react";
import {
  AIRPORTS, AIRPORT_FEES, AIRPORT_TAX, CITIES, MAX_TERMINALS, airCo, airportName, airportWeek, airportWorth, airportYear, auctionOpen, groupMoney, liveryOf, nextBid, routeName, shopsCost, slotPrice, slotsUsed, stillIn, terminalPlan,
  type AirportFee, type Auction, type CityId,
} from "@b2b/engine";
import { useApp } from "../store";
import { Confetti } from "../components/Confetti";
import { PlaceFrame } from "../components/PlaceFrame";
import { AirportArt } from "../ui/AirportArt";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { people } from "./AirPlace";
import { Bar, Empty, Facts, Glance, Head, Item, Picks, SureButton, Works, goodBad, plural, signed, usdShort, yearsBack } from "./parts";
import "../css/air.css";

/** One airport: yours, up for sale, or just a place you fly to. */
export function AirportPlace({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.air, back = () => open({ kind: "air", tab: "airports" }), [won, setWon] = useState<string | null>(null), money = groupMoney(game);
  if (!a || !airCo(game)) return <PlaceFrame title={airportName(city)} onBack={() => open({ kind: "air" })}><Empty icon="tower" title="Start an airline first" /></PlaceFrame>;
  const p = a.airports[city], sale = a.auction?.city === city ? a.auction : undefined, y = airportYear(game, city), week = airportWeek(game, city), worth = airportWorth(game, city), routes = a.routes.filter((r) => r.a === city || r.b === city), used = slotsUsed(a, city), have = a.slots[city] ?? 0, c = liveryOf(a);
  const hero = <AirportArt city={city} level={p?.level ?? 0} shops={!!p?.shops} color={p ? c.a : "#6f7f96"} second={p ? c.b : "#f2d48a"} livery={a.livery} own={!!p} works={p?.works?.what === "terminal"} />;
  const flights = (
    <div className="card lines">
      {routes.map((r) => <Item key={r.id} icon="plane" tone="blue" title={routeName(r)} right={r.last ? <span className={goodBad(r.last.profit)}>{signed(r.last.profit)}</span> : "Soon"} note={r.last ? "a week" : undefined} onClick={() => open({ kind: "airRoute", routeId: r.id })} />)}
      {!routes.length && <Item icon="plane" tone="muted" title="You don't fly here yet" onClick={() => open({ kind: "newRoute", ...(game.cities.includes(city) ? { a: city } : { b: city }) })} />}
      <Item icon="clock" tone="muted" title="Your take-offs" sub={have ? `${used} of ${have} a week in use` : "You buy them with a route"} right={plural(Math.floor(a.free[city] ?? 0), "free place", "free places")} note={`${usdShort(slotPrice(game, city))} each`} />
    </div>);
  if (sale) return <Room x={sale} hero={hero} back={back} worthNow={worth} yearly={week * 52} flights={flights} onWon={() => setWon(city)} />;
  if (!p) return (
    <PlaceFrame title={airportName(city)} subtitle={a.taken[city] ? `Owned by ${a.taken[city]!.by}` : "Owned by the city"} icon="tower" onBack={back} hero={hero}>
      <Glance tone="gold" items={[{ label: "Passengers", value: `${AIRPORTS[city].pax}M`, sub: "a year" }, { label: "Worth about", value: usdShort(worth), sub: "to a buyer" }, { label: "Earns", value: usdShort(week), tone: "pos", sub: "a week" }]} />
      <section className="stack">{flights}<p className="small muted">{game.cities.includes(city) ? "Not for sale now. When it is, you hear it weeks ahead, and who bids the most gets it." : `A city only talks about its airport with somebody who has a business there. Start something in ${CITIES[city].name} first.`}</p></section>
    </PlaceFrame>
  );
  const plan = terminalPlan(game, city), shopCost = shopsCost(city), shopGain = airportWeek(game, city, { shops: true }) - week, last = p.history.at(-1), full = y.want / y.room;
  return (
    <PlaceFrame title={airportName(city)} subtitle={`Yours, ${p.level ? `with ${plural(p.level, "extra terminal")}` : "with one terminal"}`} icon="tower" onBack={back} hero={hero}>
      {won === city && <Confetti count={90} />}
      <Glance tone="gold" items={[{ label: "Earns", value: signed(last?.profit ?? week), tone: goodBad(last?.profit ?? week), sub: "a week" }, { label: "Passengers", value: people(last?.pax ?? (y.pax * 1e6) / 52), sub: "a week" }, { label: "Worth", value: usdShort(worth), sub: `you paid ${usdShort(p.paid)}` }]} />
      <section className="stack">
        <div className="card"><Head icon="price" tone="gold">What airlines pay here</Head>
          <Picks<AirportFee> value={p.fee} onPick={(fee) => act({ type: "setAirport", city, fee })} options={(Object.keys(AIRPORT_FEES) as AirportFee[]).map((id) => { const w = airportWeek(game, city, { fee: id }); return { id, label: AIRPORT_FEES[id].label, sub: signed(w), subTone: goodBad(w) }; })} />
          <Bar label="How full it is" value={Math.min(1, full)} word={full >= 1 ? "Full" : `${Math.round(full * 100)}%`} tone={full >= 1 ? "neg" : full > 0.85 ? "warn-text" : "pos"} />
          <p className="tiny muted">{AIRPORT_FEES[p.fee].text}.{full >= 1 && " More people want to fly than fit in: a new terminal, or higher prices."}</p></div>
        {p.works ? <div className="card"><Works word={p.works.what === "terminal" ? "The new terminal is being built" : "Your cafés and stores are being built"} weeksLeft={p.works.weeksLeft} /></div> : <div className="card lines">
          {!p.shops && <Item icon="cup" tone="accent" title="Your own cafés and stores" sub={`${signed(shopGain)} a week, ${yearsBack(shopCost / Math.max(1, shopGain * 52))}`}><button className="btn small" disabled={shopCost > money} onClick={() => act({ type: "openAirShops", city })}>{usdShort(shopCost)}</button></Item>}
          {p.level < MAX_TERMINALS && <Item icon="crane" tone="blue" title="A new terminal" sub={`${plan.gain > 0 ? `${signed(plan.gain)} a week, ${yearsBack(plan.years)}` : "Not needed yet"}. Room for more of your own planes`}><button className="btn small" disabled={plan.cost > money} onClick={() => act({ type: "buildTerminal", city })}>{usdShort(plan.cost)}</button></Item>}
          {p.shops && p.level >= MAX_TERMINALS && <Item icon="check" tone="green" title="Nothing left to build" />}</div>}
        <h3>Your flights here</h3>{flights}
        <div className="card"><Head icon="star" tone="gold">What it does for you</Head><Facts rows={[["Landing your own planes", "−60%", "pos"], ["New take-off places", "−60%", "pos"], ["Visitors for your cafés and hotels", `+${2 + p.level}%`, "pos"]]} /></div>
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
function Room({ x, hero, back, worthNow, yearly, flights, onWon }: { x: Auction; hero: React.ReactNode; back: () => void; worthNow: number; yearly: number; flights: React.ReactNode; onWon: () => void }) {
  const game = useApp((s) => s.game)!, on = !!auctionOpen(game), now = x.log.length ? x.bid : 0, name = airportName(x.city), left = x.until - game.week;
  return (
    <PlaceFrame title={name} subtitle={on ? (left <= 1 ? "For sale: the last week to bid" : `For sale: ${left} weeks left to bid`) : `The bidding starts in ${plural(x.opens - game.week, "week")}`} icon="gavel" onBack={back} hero={hero}>
      <section className="stack">
        <div className="card air-room"><BidRoom x={x} onWon={onWon} onLeave={back} /></div>
        <div className="card"><Head icon="chart" tone="green">What it brings</Head><Facts rows={[["Passengers a year", `${AIRPORTS[x.city].pax}M`], ["Earns now", `${usdShort(Math.round(yearly / 52))} a week`], ["At this price", `${(((yearly * 0.79) / Math.max(1, now || x.start)) * 100).toFixed(1)}% a year`], ["A buyer pays normally", usdShort(worthNow)]]} />
          <p className="tiny muted">Slow, but sure: an airport earns in every week of the year. Your own planes land cheaper, get more room, and bring visitors to your cafés and hotels.</p></div>
        <h3>Your flights here</h3>{flights}
        {x.log.length > 1 && <div className="card lines">{x.log.slice(-6).reverse().map((l, i) => <div key={i} className="line"><Icon name={l.by === -1 ? "person" : "gavel"} size={18} /><span className="grow">{l.by === -1 ? "You" : x.others[l.by]!.name}</span><b>{usdShort(l.bid)}</b></div>)}</div>}
      </section>
    </PlaceFrame>
  );
}
