import { useEffect, useMemo, useRef, useState } from "react";
import {
  AIRPORTS, USUAL_OIL, usualFuel, AIR_STYLES, AIRLINES, CITIES, PLANES, PLANE_IDS, airCo, bestPrice, buildWeeks, flies, foeName, foeOn, fuelNow, groupMoney, hoursFor, kmBetween, leaseWeek, liveryOf, morePlanes, newRouteAhead, planePrice, planesFit, planesFor, planesOn, routeAhead, routeBlocked, routeCost, routeIdea, slotsFor, usedLeft, faresX, usualFare, isFlown,
  type Cents, type CityId, type PlaneHow, type PlaneId, type RouteWeek,
} from "@b2b/engine";
import { OwnLine } from "./OwnParts";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Sparkline } from "../components/Sparkline";
import { pct } from "../lib/format";
import { AirMap } from "../ui/AirMap";
import { PlaneArt } from "../ui/PlaneArt";
import { Step } from "../ui/Step";
import { IdeaLine, paidBack, people, planeCount, sky } from "./AirPlace";
import { Alerts, Bar, Empty, Facts, Glance, Head, Picks, Seg, SureButton, goodBad, plural, signed, usdShort } from "./parts";
import "../css/air.css";

const YEAR = 52 * 0.79;
const hours = (km: number) => { const m = Math.round((hoursFor(km) * 60) / 5) * 5; return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}`; };
const trip = (a: CityId, b: CityId) => { const km = kmBetween(a, b); return `${km.toLocaleString("en-US")} km, ${hours(km)}`; };
const dollars = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const HOWS: [PlaneHow, string][] = [["new", "New"], ["used", "Second-hand"], ["lease", "Rented"]];

/** The price of a ticket, from far under to far above what is usual. */
function Ticket({ price, km, style, onPick }: { price: number; km: number; style: keyof typeof AIR_STYLES; onPick: (p: number) => void }) {
  const game = useApp((s) => s.game)!, others = usualFare(km) * faresX(game), usual = others * AIR_STYLES[style].fare, d = Math.round((usual * price / others - 1) * 100);
  return (
    <div className="air-ticket">
      <div className="row between"><span className="air-fare">{dollars(usual * price)}</span><small className="muted air-others">{Math.abs(d) < 2 ? "As much as others" : `${Math.abs(d)}% ${d > 0 ? "more" : "less"} than others`}<br />They ask {dollars(others)}</small></div>
      <div className="move"><div className="move-track"><div className="move-fill" style={{ left: 0, width: `${((price - 0.6) / 1.1) * 100}%` }} />
        <input type="range" min={60} max={170} step={5} value={Math.round(price * 100)} aria-label="Price of a ticket" aria-valuetext={dollars(usual * price)} onChange={(e) => onPick(Number(e.target.value) / 100)} /></div></div>
      <div className="row between tiny muted"><span>Full planes</span>{style !== "normal" && <span>{AIR_STYLES[style].label}: about {dollars(usual)}</span>}<span>Dear tickets</span></div>
    </div>
  );
}
/** Where the money of the tickets goes. */
function Spent({ w }: { w: RouteWeek }) {
  const rows: [string, Cents][] = [["Fuel", w.fuel], ["Crew", w.crew], ["The planes", w.upkeep + w.lease + w.wear], ["Airports", w.airports], ["Selling tickets", w.selling], ["Food and care", w.care]], top = Math.max(1, ...rows.map((r) => r[1]), Math.abs(w.profit));
  return <>{rows.map(([label, v]) => <Bar key={label} label={label} value={v / top} word={usdShort(v)} />)}<Bar label="Left for you" value={Math.max(0, w.profit) / top} word={usdShort(w.profit)} tone={goodBad(w.profit)} color="var(--pos)" /></>;
}
/** Who flies there too, and how strong they are. */
function Others({ foe, x, war, known }: { foe: string; x: number; war?: number; known?: number }) {
  const line = AIRLINES.find((l) => l.id === foe);
  return <div className="card"><Head icon="swords" tone="accent">Who else flies here</Head>
    <Bar label={<><i className="air-foe" style={{ background: line?.color }} />{foeName(foe)}</>} value={(x - 0.6) / 0.85} word={x > 1.12 ? "Strong" : x > 0.92 ? "Fair" : "Weak"} tone={x > 1.12 ? "neg" : x > 0.92 ? "warn-text" : "pos"} />
    {known !== undefined && <Bar label="They know you" value={known} word={pct(known)} tone={known > 0.85 ? "pos" : "warn-text"} />}
    {war !== undefined && <p className="small neg">They fly for next to nothing now. That can't last.</p>}</div>;
}

/** What an order of planes takes and brings, in one line. */
const orderText = (type: PlaneId, how: PlaneHow, get: number, have: number, weeks: [number, number]) => [have && `${have} from the ground`, get && (how === "new" ? `ready in ${weeks[0] === weeks[1] ? weeks[0] : `${weeks[0]} to ${weeks[1]}`} weeks` : how === "used" ? "here right away" : `here right away, ${usdShort(leaseWeek(type))} a week each`)].filter(Boolean).join(", ");

/** One route: the ticket, the planes, where the money goes and who else flies there. */
export function AirRoutePlace({ routeId }: { routeId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.air, r = a?.routes.find((x) => x.id === routeId), back = () => open({ kind: "air" });
  const all = r ? planesOn(a!, r.id) : [], [n, setN] = useState(all.length), [how, setHow] = useState<PlaneHow>("new"), [price, setPrice] = useState<number | null>(null), map = useMemo(() => sky(game), [game]);
  if (!a || !r) return <PlaceFrame title="A route" onBack={back}><Empty icon="plane" title="Not found">You don't fly here any more.</Empty></PlaceFrame>;
  const c = liveryOf(a), km = kmBetween(r.a, r.b), up = all.filter((p) => flies(game, p)).length, soon = all.length - up, T = PLANES[r.plane], now = routeAhead(game, r), w = r.last, p = price ?? r.price, tried = price !== null && price !== r.price ? routeAhead(game, r, { price: p }) : null;
  const more = n - all.length, slots = more > 0 ? slotsFor(game, r.a, r.b, more) : null, buy = more > 0 ? planesFor(game, r.plane, more, how) : null, cost = (slots?.cost ?? 0) + (buy?.cost ?? 0), then = more !== 0 && n > 0 ? routeAhead(game, r, { n, how }) : null, gain = then ? then.profit - now.profit : 0, money = groupMoney(game), left = usedLeft(game, r.plane), wise = morePlanes(game, r);
  const why = slots?.full ? `${CITIES[slots.full.city].name} has room for only ${plural(slots.full.free, "more take-off")} a week` : buy && how === "used" && buy.get > left ? `Only ${left} second-hand ${T.name}${left === 1 ? " is" : "s are"} for sale` : cost > money ? `You are ${usdShort(cost - money)} short` : null;
  const line = map.lines.filter((l) => l.id === r.id);
  return (
    <PlaceFrame title={`${CITIES[r.a].name} – ${CITIES[r.b].name}`} subtitle={trip(r.a, r.b)} icon="plane" onBack={back} hero={<AirMap lines={line} spots={map.spots} view={{ a: r.a, b: r.b }} color={c.a} second={c.b} label="Your route" />}>
      <Glance tone="blue" items={w && up ? [{ label: "Profit", value: signed(w.profit), tone: goodBad(w.profit), sub: "a week" }, { label: "Seats taken", value: pct(w.full), tone: w.full > 0.85 ? "pos" : w.full > 0.7 ? "warn-text" : "neg", sub: `${people(w.pax)} people` }, { label: "A ticket", value: dollars(w.fare), sub: `${Math.round(w.flights)} flights a week` }]
        : [{ label: "Can become", value: signed(now.profit), tone: goodBad(now.profit), sub: "a week" }, { label: "First plane", value: all.length ? plural(Math.max(0, Math.min(...all.map((x) => x.since)) - game.week), "week") : "–", sub: "to wait" }, { label: "A ticket", value: dollars(now.fare), sub: "one way" }]} />
      <section className="stack">
        <Alerts list={[r.part !== undefined && { icon: "pause", tone: "accent", title: `Only ${Math.round(r.part * 100)}% of the flights leave`, sub: "The others wait until people fly again", go: () => open({ kind: "air" }) }]} />
        <div className="card"><Head icon="ticket" tone="gold" end={a.boss && (r.mine ? <button className="btn small ghost" onClick={() => { setPrice(null); act({ type: "setRoute", routeId: r.id, price: null }); }}>Leave it to {a.boss.name.split(" ")[0]}</button> : <small className="muted">{a.boss.name.split(" ")[0]} sets it</small>)}>The ticket</Head>
          <Ticket price={p} km={km} style={a.style} onPick={setPrice} />
          {tried ? <><p className="small">{pct(tried.full)} of the seats taken, and <b className={goodBad(tried.profit)}>{signed(tried.profit)}</b> a week instead of <span className={goodBad(now.profit)}>{signed(now.profit)}</span>.</p><button className="btn primary" onClick={() => { act({ type: "setRoute", routeId: r.id, price: p }); setPrice(null); }}>Ask {dollars(usualFare(km) * AIR_STYLES[a.style].fare * p)}</button></> : !a.boss && <button className="btn small ghost" onClick={() => setPrice(bestPrice((x) => routeAhead(game, r, { price: x })))}>Try the price that brings most</button>}
        </div>
        <div className="card"><div className="air-pic"><PlaneArt type={r.plane} livery={a.livery} name={T.name} /><span><b>{planeCount(all.length, r.plane)}</b><small>{soon ? `${up} flying, ${soon} being built` : `${T.text}`}</small></span></div>
          <div className="air-count"><Step label="One plane less" disabled={n <= 1} onStep={() => setN((x) => Math.max(1, x - 1))}>−</Step><b>{n}</b><Step label="One plane more" disabled={n >= 80} onStep={() => setN((x) => Math.min(80, x + 1))}>+</Step></div>
          {more > 0 && <><Seg<PlaneHow> value={how} onPick={setHow} options={HOWS} />
            <Facts rows={[["Planes", buy!.get ? (how === "lease" ? `${usdShort(buy!.week)} a week` : usdShort(buy!.cost)) : "From the ground"], [`Room at the airports`, slots!.cost ? usdShort(slots!.cost) : "Enough"], ["It brings", <span key="g" className={goodBad(gain)}>{signed(gain)} a week</span>], cost > 0 && ["Paid back", paidBack((gain * YEAR) / cost).replace("back ", "")]]} />
            <OwnLine deal={buy!.own} />
            <p className="tiny muted">{orderText(r.plane, how, buy!.get, buy!.have, buildWeeks(game, r.plane, buy!.get)).replace(/^./, (x) => x.toUpperCase())}.{how === "used" && " Second-hand planes drink more and wear out sooner."}</p>
            <button className="btn primary" disabled={!!why} onClick={() => { if (act({ type: "setRoute", routeId: r.id, n, how })) setHow("new"); }}>{why ?? `Add ${planeCount(more, r.plane)}${cost ? ` for ${usdShort(cost)}` : ""}`}</button></>}
          {more < 0 && <><p className="small">{planeCount(-more, r.plane)} will stand on the ground until you use or sell {more === -1 ? "it" : "them"}. The route then brings <b className={goodBad(then!.profit)}>{signed(then!.profit)}</b> a week.</p><button className="btn" onClick={() => act({ type: "setRoute", routeId: r.id, n })}>Take {-more} off this route</button></>}
          {more === 0 && wise && <button className="btn small ghost" onClick={() => setN(all.length + wise.n)}>{planeCount(wise.n, r.plane)} more would bring {signed(wise.week)} a week{Math.abs(fuelNow(game) / USUAL_OIL - 1) > 0.1 ? " with fuel as usual" : ""}</button>}
        </div>
        <div className="card"><Head icon="receipt" tone="blue" end={<small className="muted">{w && up ? "last week" : "expected"}</small>}>Where the money goes</Head><Spent w={w && up ? w : now} /></div>
        <Others foe={r.foe} x={r.foeX} war={r.war} known={r.known} />
        {r.history.length > 3 && <div className="card"><Head icon="chart" tone="green">Profit, week by week</Head><Sparkline values={r.history.slice(-52).map((h) => h.profit)} height={70} /></div>}
        <div className="row between"><small className="muted">The planes and the room at the airports stay yours.</small><SureButton yes="Yes, stop" onYes={() => { act({ type: "closeRoute", routeId: r.id }); back(); }}>Stop this route</SureButton></div>
      </section>
    </PlaceFrame>
  );
}

/** Draw a line between two cities: from, to, with what and for how much. */
export function NewRoutePlace({ a: from, b: to }: { a?: CityId; b?: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), x = game.air, money = groupMoney(game), mine = game.cities.filter((c) => AIRPORTS[c]), [a, setA] = useState<CityId>(() => { const free = (c: CityId) => (Object.keys(AIRPORTS) as CityId[]).some((d) => d !== c && !isFlown(game, c, d)), hq = game.hqCity ?? game.startCity; return from ?? (free(hq) ? hq : mine.find(free) ?? hq); }), [b, setB] = useState<CityId | undefined>(to), map = useMemo(() => sky(game), [game]);
  const all = useMemo(() => (Object.keys(AIRPORTS) as CityId[]).filter((c) => c !== a && !isFlown(game, a, c)).map((c) => ({ c, idea: x ? routeIdea(game, a, c, Math.max(money, 0)) : null })).sort((p, q) => (q.idea?.back ?? -1) - (p.idea?.back ?? -1)), [game, a, x, money]), idea = all.find((o) => o.c === b)?.idea;
  const [plane, setPlane] = useState<PlaneId | null>(null), [n, setN] = useState<number | null>(null), [how, setHow] = useState<PlaneHow>("new"), [price, setPrice] = useState<number | null>(null);
  const chip = useRef<HTMLButtonElement>(null);
  useEffect(() => { chip.current?.scrollIntoView({ block: "nearest", inline: "center" }); }, [a, b]);
  const back = () => (b ? setB(undefined) : open({ kind: "air" })), clear = () => { setPlane(null); setN(null); setPrice(null); setHow("new"); };
  if (!x || !airCo(game)) return <PlaceFrame title="A new route" onBack={() => open({ kind: "air" })}><Empty icon="plane" title="Start an airline first" /></PlaceFrame>;
  const c = liveryOf(x), hero = <AirMap lines={[...map.lines, ...(b ? [{ id: "new", a, b, planes: 1, tone: "idea" as const }] : [])]} spots={map.spots} view={b ? { a, b } : "world"} color={c.a} second={c.b} label="Your new route" onCity={b ? undefined : (city) => { if (city !== a && !isFlown(game, a, city)) { clear(); setB(city); } }} />;
  if (!b) return (
    <PlaceFrame title="A new route" subtitle="Where to?" icon="plane" onBack={back} hero={hero}>
      <section className="stack">
        {mine.length > 1 && <><h3>From</h3><div className="chips pg-chips">{mine.map((m) => <button key={m} ref={m === a ? chip : undefined} className={m === a ? "on" : ""} aria-pressed={m === a} onClick={() => { clear(); setA(m); }}>{CITIES[m].flag} {CITIES[m].name}</button>)}</div></>}
        <h3>To</h3>
        {!all.length && <Empty icon="plane" title={`You fly everywhere from ${CITIES[a].name}`} />}
        {all.length > 0 && <div className="card lines">{all.map(({ c: city, idea: i }) => i ? <IdeaLine key={city} x={i} onClick={() => { clear(); setB(city); }} /> : <button key={city} className="plain line" onClick={() => { clear(); setB(city); }}><span className="air-ends" aria-hidden><i>{CITIES[a].flag}</i><i>{CITIES[city].flag}</i></span><span className="grow"><b>{CITIES[a].name} – {CITIES[city].name}</b><small className="muted">Doesn't pay now</small></span></button>)}</div>}
      </section>
    </PlaceFrame>
  );
  const km = kmBetween(a, b), fits = PLANE_IDS.filter((t) => PLANES[t].range >= km), P = plane ?? idea?.plane ?? fits[0]!, N = n ?? idea?.n ?? 1, base = { a, b, plane: P, n: N, how }, best = bestPrice((p) => newRouteAhead(game, { ...base, price: p })), $ = price ?? best, w = newRouteAhead(game, { ...base, price: $ }), cost = routeCost(game, base), foe = foeOn(game, a, b), room = planesFit(game, a, b), why = routeBlocked(game, base) ?? (cost.total > money ? `You are ${usdShort(cost.total - money)} short` : null), yearly = (w.profit * YEAR) / Math.max(1, cost.total);
  // Fuel is cheap or dear now: what it would be at the usual price.
  const plain = Math.abs(fuelNow(game) / USUAL_OIL - 1) > 0.1 ? (newRouteAhead(usualFuel(game), { ...base, price: $ }).profit * YEAR) / Math.max(1, cost.total) : null, later = plain === null ? "if all goes well" : plain > 0.02 ? `${Math.max(1, Math.round(1 / plain))} at the usual fuel price` : "never at the usual fuel price";
  return (
    <PlaceFrame title={`${CITIES[a].name} – ${CITIES[b].name}`} subtitle={trip(a, b)} icon="plane" onBack={back} hero={hero}
      footer={<button className="btn primary" disabled={!!why} onClick={() => { if (act({ type: "openRoute", ...base, ...(price !== null || !x.boss ? { price: $ } : {}) })) open({ kind: "air" }); }}>{why ?? `Open this route for ${usdShort(cost.total)}`}{!why && <span className="btn-sub">{how === "new" && cost.planes.get ? `First plane in ${buildWeeks(game, P, 1)[0]} weeks` : "The first plane leaves this week"}</span>}</button>}>
      <Glance tone="blue" items={[{ label: "Can become", value: signed(w.profit), tone: goodBad(w.profit), sub: "a week" }, { label: "Paid back", value: yearly > 0 && 1 / yearly < 50 ? plural(Math.max(1, Math.round(1 / yearly)), "year") : "never", tone: yearly >= 0.08 ? "pos" : yearly > 0.04 ? "warn-text" : "neg", sub: later }, { label: "Seats taken", value: pct(w.full), tone: w.full > 0.85 ? "pos" : w.full > 0.7 ? "warn-text" : "neg", sub: `${people(w.pax)} people` }]} />
      <section className="stack">
        <div className="card"><Head icon="plane" tone="blue">Which plane</Head>
          <Picks<PlaneId> cols={2} value={P} onPick={(t) => { setPlane(t); setPrice(null); }} options={PLANE_IDS.map((t) => ({ id: t, label: PLANES[t].name, off: PLANES[t].range < km, sub: PLANES[t].range < km ? "Can't fly that far" : `${Math.round(PLANES[t].seats * AIR_STYLES[x.style].seats)} seats, ${usdShort(planePrice(t, how === "used" ? "used" : "new"))}` }))} />
          <div className="air-pic"><PlaneArt type={P} livery={x.livery} name={PLANES[P].name} /></div>
          <div className="air-count"><Step label="One plane less" disabled={N <= 1} onStep={() => { setN(Math.max(1, N - 1)); setPrice(null); }}>−</Step><b>{N}</b><Step label="One plane more" disabled={N >= Math.max(1, Math.min(60, room))} onStep={() => { setN(Math.min(Math.max(1, room), N + 1)); setPrice(null); }}>+</Step></div>
          <Seg<PlaneHow> value={how} onPick={setHow} options={HOWS} />
          <p className="tiny muted">{how === "new" ? "Fresh from the factory, and it takes a while." : how === "used" ? `Half the price, but they drink more and wear out sooner. ${plural(usedLeft(game, P), PLANES[P].name)} for sale now.` : `${usdShort(leaseWeek(P))} a week each, and you can give them back.`}</p>
        </div>
        <div className="card"><Head icon="ticket" tone="gold" end={price !== null && Math.abs(price - best) > 0.01 ? <button className="btn small ghost" onClick={() => setPrice(null)}>Best price</button> : undefined}>The ticket</Head><Ticket price={$} km={km} style={x.style} onPick={setPrice} /></div>
        <div className="card"><Head icon="wallet" tone="gold">What it costs</Head><Facts rows={[["Planes", how === "lease" ? `${usdShort(cost.planes.week)} a week` : cost.planes.cost ? usdShort(cost.planes.cost) : "You have them"], [`Room in ${CITIES[a].name} and ${CITIES[b].name}`, cost.slots.cost ? usdShort(cost.slots.cost) : "Enough"], cost.planes.own?.save ? ["From your own factory", `−${usdShort(cost.planes.own.save)} already`, "pos"] : false, ["Telling everybody", usdShort(cost.ads)], ["Together", <b key="t">{usdShort(cost.total)}</b>]]} /></div>
        <div className="card"><Head icon="receipt" tone="blue" end={<small className="muted">expected</small>}>Where the money goes</Head><Spent w={w} /></div>
        <Others foe={foe.id} x={foe.x} />
      </section>
    </PlaceFrame>
  );
}
