import { useMemo, useState } from "react";
import {
  AIRLINES, BARREL, USUAL_OIL, AIRPORTS, AIR_MIN_VALUE, AIR_PAY, AIR_STYLES, CITIES, CRISES, LIVERIES, PLANES, PLANE_IDS, START_NEED, airBlocked, airBosses, airChoice, airCo, airMoment, airMoods, airValue, airportLast, airportName, airportWorth, auctionOpen, bidsFor, crisisNow, flies, flyLess, foeName, fuelFix, fuelNow, groupMoney, hangar, hard, kmBetween, liveryOf, noFlyers, onSale, planePrice, planeWorth, planesOn, routeIdeas, routeName, styleAhead, ticketNow, usedLeft, valuation, waiting, worldPax, worldRank, worthLess,
  type AirPay, type AirState, type AirStyle, type CityId, type GameState, type PlaneHow, type PlaneId, type Route, type RouteIdea,
} from "@b2b/engine";
import { oilWhy } from "./OilWhy";
import { useApp } from "../store";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { AirMap, type AirLine, type AirSpot } from "../ui/AirMap";
import { Art } from "../ui/Art";
import { Icon } from "../ui/Icon";
import { AirWishes } from "./AirWishes";
import { airportPic } from "./AirportPlace";
import { LineChart } from "../ui/LineChart";
import { PlaneArt } from "../ui/PlaneArt";
import { nth } from "./SportsPlace";
import { BossCard } from "./StoresPlace";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, Picks, Setting, StartCompany, SureButton, Tabs, goodBad, plural, signed, usdShort, yearsBack, type Alert } from "./parts";
import "../css/air.css";

export type AirTab = "routes" | "planes" | "airports" | "company";
export const people = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 10_000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : `${Math.round(n)}`);
export const planeCount = (n: number, type: PlaneId) => plural(n, PLANES[type].name);
/** The same yardstick for a plane as for a building: how long until it has paid itself. */
export const paidBack = (back: number) => (back === Infinity ? "costs nothing" : yearsBack(back > 0 ? 1 / back : Infinity));

/** What the map shows of an airline: a line per route, a dot per city. */
export function sky(s: GameState): { lines: AirLine[]; spots: AirSpot[] } {
  const a = s.air, home = s.hqCity ?? s.startCity, lines = (a?.routes ?? []).map((r): AirLine => { const n = planesOn(a!, r.id).filter((p) => flies(s, p)).length; return { id: r.id, a: r.a, b: r.b, planes: Math.min(n, Math.max(1, Math.round(n * (r.part ?? 1)))), tone: !n ? "soon" : (r.last?.profit ?? 0) < 0 && r.known > 0.8 ? "loss" : "good" }; });
  return { lines, spots: (Object.keys(AIRPORTS) as CityId[]).map((city) => ({ city, tone: a?.airports[city] ? "own" : a?.routes.some((r) => r.a === city || r.b === city) ? "flown" : city === home ? "home" : "other", ...(a?.auction?.city === city ? { sale: true } : {}) })) };
}
const EUROPEAN: CityId[] = ["lisbon", "madrid", "brussels", "paris", "london"];

/** Your airline: the world with your planes, the routes, the planes themselves, the airports and who runs it. */
export function AirPlace({ start }: { start?: AirTab }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.air, e = airCo(game), [tab, setTab] = useState<AirTab>(start ?? "routes"), map = useMemo(() => sky(game), [game]);
  const [near, setNear] = useState(() => !!a && a.routes.length > 0 && a.routes.every((r) => EUROPEAN.includes(r.a) && EUROPEAN.includes(r.b)));
  const c = a ? liveryOf(a) : LIVERIES[0]!, hero = (
    <AirMap {...map} view={near ? "europe" : "world"} color={c.a} second={c.b} label="The world with your routes" onCity={a ? (city) => open({ kind: "airport", city }) : undefined}>
      <div className="air-zoom" role="group" aria-label="Map">{([["World", false], ["Europe", true]] as const).map(([t, v]) => <button key={t} className={near === v ? "on" : ""} aria-pressed={near === v} onClick={() => setNear(v)}>{t}</button>)}</div>
    </AirMap>);
  if (!a || !e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="An airline" subtitle="Your name over the whole world" icon="plane" hero={hero}><SoldNote kind="air" />
        <StartCompany icon="plane" tone="blue" headline="Draw a line, and planes start to fly" why={airBlocked(game, value)} need={START_NEED.air} suffix="Air"
          promises={[["compass", "Routes of your own", "Choose the cities, the planes and the price of a ticket"], ["fire", "It can go wrong", "Dear fuel, empty seats, strikes, and others who want the same passengers"], ["flag", "Win a whole airport", "Cities sell one now and then, to who bids the most"]]}
          needs={[{ label: "Worth of your company", have: value, want: AIR_MIN_VALUE, show: usdShort }]}
          hint="A first route with one plane costs about $100M. Full planes bring some 9% a year. When fuel gets twice as dear, nothing is left." onStart={(name) => act({ type: "foundAir", name })} />
      </PlaceFrame>
    );
  }
  const last = a.history.at(-1), up = a.planes.filter((p) => p.route && flies(game, p)).length - waiting(game).still, rank = worldRank(a), pax = worldPax(a);
  return (
    <PlaceFrame title={e.name} subtitle={a.routes.length ? `${plural(a.routes.length, "route")}, ${plural(up, "plane")} in the air` : "Not in the air yet"} icon="plane" hero={hero}
      footer={tab === "routes" ? <button className="btn primary" onClick={() => open({ kind: "newRoute" })}>Draw a new route</button> : undefined}>
      <Glance tone="blue" items={[{ label: "Profit", value: last ? signed(last.profit) : "–", tone: goodBad(last?.profit ?? 0), sub: "a week" }, { label: "Passengers", value: people(pax), sub: "a week" }, { label: "In the world", value: pax ? nth(rank) : "–", sub: rank > 1 ? `behind ${AIRLINES[rank - 2]!.name}` : "nobody is bigger" }]} />
      <Tabs value={tab} onPick={setTab} options={[["routes", "Routes", a.routes.length], ["planes", "Planes", a.planes.length], ["airports", "Airports", Object.keys(a.airports).length], ["company", "Company", fuelWord(game)[2]]]} />
      {tab === "routes" && <Routes a={a} />}
      {tab === "planes" && <Fleet a={a} />}
      {tab === "airports" && <Ports a={a} />}
      {tab === "company" && <Company a={a} />}
    </PlaceFrame>
  );
}

/** What fuel does now: in words, with a tone, and short. */
export function fuelWord(s: GameState): [text: string, tone: string, short: string] {
  const x = fuelNow(s) / USUAL_OIL, d = Math.round(Math.abs(x - 1) * 100);
  return [d < 3 ? "The usual price" : `${d}% ${x > 1 ? "dearer" : "cheaper"} than usual`, x > 1.25 ? "neg" : x > 1.08 ? "warn-text" : x < 0.97 ? "pos" : "", d < 3 ? "Fuel as usual" : `Fuel ${x > 1 ? "+" : "−"}${d}%`];
}

/** In bad times for the whole world: why nobody comes, before anything else. */
export function emptySky(s: GameState): Alert | false {
  const c = crisisNow(s), left = hard(s, "air");
  return !!c && noFlyers(s) && { icon: CRISES[c.kind].icon, tone: "accent", title: `${CRISES[c.kind].name}: few people fly`, sub: `Only ${Math.round(left * 100)}% of the usual passengers. They come back when it is over`, go: () => useApp.getState().open({ kind: "world" }) };
}

/** In bad times: everything in the air, or only what still makes sense. Whoever runs the airline decides, unless you do. */
function HowMuch({ a }: { a: AirState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), empty = noFlyers(game), x = useMemo(() => airChoice(game), [game]), now = waiting(game), less = flyLess(game), boss = a.boss?.name.split(" ")[0];
  if (a.less === undefined && !a.fly && !(empty && worthLess(x))) return null;
  const fly = now.planes ? (now.planes - now.still) / now.planes : 1;
  return (
    <div className="card"><Head icon="plane" tone="blue" end={empty && boss && (a.fly ? <button className="btn small ghost" onClick={() => act({ type: "setAir", fly: null })}>Leave it to {boss}</button> : <small className="muted">{boss} decides</small>)}>{empty ? "Your flights" : "People fly again"}</Head>
      {empty && <Picks<"all" | "less"> value={less ? "less" : "all"} onPick={(fly) => act({ type: "setAir", fly })} options={[{ id: "all", label: "All flights", sub: signed(x.all), subTone: goodBad(x.all) }, { id: "less", label: "Fewer flights", sub: signed(x.less), subTone: goodBad(x.less) }]} />}
      <Bar label="In the air" value={fly} word={`${now.planes - now.still} of ${now.planes}`} tone={fly > 0.9 ? "pos" : "warn-text"} />
      <p className="tiny muted">{empty ? "What your flights bring next week. Crew that waits gets half its pay, and the longer planes wait, the longer it takes before everybody flies with you again." : "A few more planes leave every week. Not everybody knows you as well as before, but they come back."}</p>
    </div>);
}

function Routes({ a }: { a: AirState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), q = airMoment(game), sale = a.auction, idle = hangar(a).filter((p) => flies(game, p)).length;
  const list = [...a.routes].sort((x, y) => (y.last?.profit ?? -1) - (x.last?.profit ?? -1)), bad = list.find((r) => r.last && r.known > 0.8 && r.last.profit < 0), war = list.find((r) => r.war !== undefined);
  const empty = emptySky(game), alerts: (Alert | false)[] = [
    empty,
    !!sale && { icon: "gavel", tone: "gold", title: sale.opens <= game.week ? `Bid for ${airportName(sale.city)}` : `${airportName(sale.city)} is for sale`, sub: sale.opens <= game.week ? `${sale.until - game.week <= 1 ? "The last week" : `${sale.until - game.week} weeks left`}` : `The bidding starts in ${plural(sale.opens - game.week, "week")}`, go: () => open({ kind: "airport", city: sale.city }) },
    a.strike !== undefined && { icon: "megaphone", tone: "neg", title: "The crew is on strike", sub: `Nobody flies for ${plural(a.strike - game.week, "week")} more` },
    !!a.checked && { icon: "warning", tone: "neg", title: `Most ${PLANES[a.checked.type].name}s stay on the ground`, sub: `${plural(a.checked.until - game.week, "more week")} of checks` },
    !!war && { icon: "swords", tone: "accent", title: `${foeName(war.foe)} throws with prices`, sub: routeName(war), go: () => open({ kind: "airRoute", routeId: war.id }) },
    !!bad && !empty && { icon: "trend_down", tone: "neg", title: `${routeName(bad)} loses money`, sub: `${usdShort(-bad.last!.profit)} a week`, go: () => open({ kind: "airRoute", routeId: bad.id }) },
    idle > 0 && { icon: "pause", tone: "muted", title: `${plural(idle, "plane")} ${idle === 1 ? "stands" : "stand"} still`, sub: "Put them on a route, or sell them", go: undefined },
  ];
  return (
    <section className="stack">
      {(onSale(game, "air") || bidsFor(game, "air").length > 0) && <SaleCard kind="air" />}
      {q && <ChoiceCard ask={q} until={q.until} who={a.boss?.name} onPick={(pick) => act({ type: "answerAir", pick })} />}
      <Alerts list={alerts} /><HowMuch a={a} />
      <AirWishes a={a} />
      {list.length > 0 && <div className="card lines">{list.map((r) => <RouteLine key={r.id} r={r} />)}</div>}
      {!list.length && <Empty icon="plane" title="No route yet">Choose two cities. One of them must be a city where you have a business.</Empty>}
      <Ideas />
    </section>
  );
}
export const Ends = ({ a, b }: { a: CityId; b: CityId }) => <span className="air-ends" aria-hidden><i>{CITIES[a].flag}</i><i>{CITIES[b].flag}</i></span>;
function RouteLine({ r }: { r: Route }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), all = planesOn(game.air!, r.id), up = all.filter((p) => flies(game, p)), first = Math.min(...all.map((p) => p.since)) - game.week;
  return <Item pic={<Ends a={r.a} b={r.b} />} title={routeName(r)} onClick={() => open({ kind: "airRoute", routeId: r.id })}
    sub={!all.length ? <span className="neg">No planes</span> : !up.length ? `First plane in ${plural(first, "week")}` : `${r.part ? `${Math.round(r.part * 100)}% of the flights` : planeCount(up.length, r.plane)}, ${Math.round((r.last?.full ?? 0) * 100)}% full`}
    {...(r.last && up.length ? { right: <span className={goodBad(r.last.profit)}>{signed(r.last.profit)}</span>, note: "a week" } : {})} />;
}
/** Where to fly next, worked out for the money and the room there is. */
function Ideas() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), money = groupMoney(game), list = useMemo(() => routeIdeas(game, Math.max(money, 0)).filter((x) => x.back > 0.05).slice(0, 4), [game, money]);
  if (!list.length) return null;
  return <><h3>Good new routes</h3><div className="card lines">{list.map((x) => <IdeaLine key={x.a + x.b} x={x} onClick={() => open({ kind: "newRoute", a: x.a, b: x.b })} />)}</div><p className="tiny muted">With new planes, once people know the route, and with fuel at the price of today.</p></>;
}
export const IdeaLine = ({ x, onClick }: { x: RouteIdea; onClick: () => void }) => <Item pic={<Ends a={x.a} b={x.b} />} title={`${CITIES[x.a].name} – ${CITIES[x.b].name}`} sub={`${planeCount(x.n, x.plane)}, ${usdShort(x.cost)}`} right={<span className="pos">{signed(x.week)}</span>} note={paidBack(x.back)} noteTone={x.back >= 0.08 ? "pos" : "muted"} onClick={onClick} />;

// ───────────────────────── Planes ─────────────────────────

const HOW: Record<PlaneHow, string> = { new: "bought new", used: "second-hand", lease: "rented" };
function Fleet({ a }: { a: AirState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act);
  return (
    <section className="stack">
      {PLANE_IDS.map((t) => {
        const T = PLANES[t], all = a.planes.filter((p) => p.type === t), soon = all.filter((p) => !flies(game, p)).length, still = hangar(a, t).filter((p) => flies(game, p)), up = all.length - soon - still.length;
        return (
          <div key={t} className="card air-type">
            <div className="air-pic"><PlaneArt type={t} livery={a.livery} name={T.name} /><span><b>{T.name}</b><small>{T.text}</small></span></div>
            <div className="facts"><div className="fact"><small>Seats</small><b>{Math.round(T.seats * AIR_STYLES[a.style].seats)}</b></div><div className="fact"><small>Flies up to</small><b>{T.range.toLocaleString("en-US")} km</b></div><div className="fact"><small>New</small><b>{usdShort(planePrice(t, "new"))}</b></div></div>
            {all.length > 0 && <p className="small">{[up && `${up} in the air`, soon && `${soon} being built`, still.length && `${still.length} on the ground`].filter(Boolean).join(", ")}.{!all.some((p) => p.how !== "new") ? "" : ` ${(["used", "lease"] as const).flatMap((h) => { const n = all.filter((p) => p.how === h).length; return n ? [`${n} ${HOW[h]}`] : []; }).join(", ")}.`}</p>}
            {(["new", "used", "lease"] as const).map((how) => { const l = still.filter((p) => p.how === how); return l.length > 0 && (
              <div key={how} className="row between"><small className="muted">{l.length} {HOW[how]}, without a route</small><SureButton yes={how === "lease" ? "Yes, give back" : `Yes, sell for ${usdShort(l.reduce((x, p) => x + planeWorth(p), 0))}`} onYes={() => act({ type: "sellPlanes", plane: t, how, n: l.length })}>{how === "lease" ? "Give back" : "Sell"}</SureButton></div>); })}
          </div>);
      })}
      <p className="tiny muted">You buy planes on the page of a route. Second-hand ones come up now and then: today {PLANE_IDS.map((t) => `${usedLeft(game, t)} ${PLANES[t].name}`).join(", ")}.</p>
    </section>
  );
}

// ───────────────────────── Airports ─────────────────────────

function Ports({ a }: { a: AirState }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), mine = Object.keys(a.airports) as CityId[], sale = a.auction, rest = (Object.keys(AIRPORTS) as CityId[]).filter((c) => !a.airports[c]).sort((x, y) => AIRPORTS[y].pax - AIRPORTS[x].pax), on = auctionOpen(game);
  const flown = (c: CityId) => a.routes.filter((r) => r.a === c || r.b === c).length;
  return (
    <section className="stack">
      {sale && <button className="card air-sale" onClick={() => open({ kind: "airport", city: sale.city })}><i><Icon name="gavel" size={30} /></i><span className="grow"><b>{on ? `The bidding for ${airportName(sale.city)} is on` : `${airportName(sale.city)} is for sale`}</b><small>{on ? (sale.until - game.week <= 1 ? "This is the last week" : `${sale.until - game.week} weeks left`) : `It starts in ${plural(sale.opens - game.week, "week")}. Experts say ${usdShort(sale.low)} to ${usdShort(sale.high)}`}</small></span><Icon name="next" size={18} /></button>}
      {mine.length > 0 && <><Alerts list={[emptySky(game)]} /><h3>Your airports</h3><div className="card lines">{mine.map((c) => { const w = airportLast(game, c); return <Item key={c} pic={<Art name={airportPic(c)} className="ap-pic" />} title={airportName(c)} sub={a.airports[c]!.works ? `Building: ${plural(a.airports[c]!.works!.weeksLeft, "week")}` : `${flown(c)} of your routes`} right={<span className={goodBad(w)}>{signed(w)}</span>} note="a week" onClick={() => open({ kind: "airport", city: c })} />; })}</div></>}
      {!mine.length && !sale && <p className="small muted">Cities sell an airport only now and then, about once a year, to who bids the most. You hear it weeks ahead.</p>}
      <h3>{mine.length ? "The others" : "The airports of the world"}</h3>
      <div className="card lines">{rest.map((c) => <Item key={c} pic={<Art name={airportPic(c)} className="ap-pic" />} title={CITIES[c].name} sub={flown(c) ? `${plural(flown(c), "route")} of yours` : a.taken[c] ? `Owned by ${a.taken[c]!.by}` : "Owned by the city"} right={usdShort(airportWorth(game, c))} note={`${AIRPORTS[c].pax}M a year`} onClick={() => open({ kind: "airport", city: c })} />)}</div>
    </section>
  );
}

// ───────────────────────── The company ─────────────────────────

const liked = (x: number): [string, string] => (x > 0.75 ? ["Loved", "pos"] : x > 0.58 ? ["Liked", "pos"] : x > 0.42 ? ["Known", "warn-text"] : ["Unknown", "neg"]);
const crewSays = (x: number): [string, string] => (x > 0.7 ? ["Happy", "pos"] : x > 0.5 ? ["Fine", "warn-text"] : x > 0.35 ? ["Grumbling", "neg"] : ["Angry", "neg"]);
function Company({ a }: { a: AirState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [word, tone] = liked(a.name), [crew, ct] = crewSays(a.mood), moods = airMoods(game), refit = a.planes.length * 45_000_000, fixed = a.fixed && a.fixed.until > game.week ? a.fixed : undefined, [fw, ft] = fuelWord(game), past = a.fuelPast.slice(-104), $b = (x: number) => `$${Math.round(x * BARREL)}`, flown = a.routes.length > 0, ahead = useMemo(() => (Object.keys(AIR_STYLES) as AirStyle[]).map((id) => (flown ? styleAhead(game, id) : 0)), [game, flown]), now = ahead[(Object.keys(AIR_STYLES) as AirStyle[]).indexOf(a.style)]!, ticket = ticketNow(game);
  return (
    <section className="stack">
      <div className="card"><Head icon="fire" tone="rose" end={<b className={ft}>{fw}</b>}>Fuel</Head>
        <p className="small">It follows the price of oil: <b>{$b(a.fuel)} a barrel</b> now, usual is about {$b(USUAL_OIL)}.{a.ownFuel && <> Yours comes from your own fields, 15% cheaper.</>}</p>
        {past.length > 8 && <LineChart height={104} series={[{ name: "Price of a barrel", color: "var(--rose)", points: past.map((v, i) => [i - past.length + 1, v] as const) }]} format={$b} label={(x) => (x === 0 ? "now" : `${-x} weeks ago`)} from={0.32} />}
        {oilWhy(game) && <p className="small">{oilWhy(game)}</p>}
        {fixed ? <p className="small">You pay {$b(fixed.price)} a barrel for {plural(fixed.until - game.week, "more week")}, whatever happens.</p>
          : <><p className="small muted">A quarter of every ticket goes into the tanks. You can agree on a price for a year, so nothing surprises you. {fuelFix(game) > a.fuel ? "It is higher than today: the seller doesn't think this lasts." : "It is lower than today: the seller thinks fuel will get cheaper."}</p><button className="btn" onClick={() => act({ type: "fixFuel" })}>Agree on {$b(fuelFix(game))} for a year</button></>}
      </div>
      <div className="card"><Head icon="chair" tone="blue">Who you fly for</Head>
        <Picks<AirStyle> value={a.style} onPick={(style) => act({ type: "setAir", style })} options={(Object.keys(AIR_STYLES) as AirStyle[]).map((id, i) => ({ id, label: AIR_STYLES[id].label, sub: <span className="sp-aims"><i>{id === "normal" ? "Usual tickets" : `Tickets ${AIR_STYLES[id].fare > 1 ? "+" : "−"}${Math.round(Math.abs(AIR_STYLES[id].fare - 1) * 100)}%`}</i>{flown && <i className={id === a.style ? "muted" : goodBad(ahead[i]! - now)}>{id === a.style ? "as now" : signed(ahead[i]! - now)}</i>}</span>, icon: id === "budget" ? "coins" : id === "normal" ? "team" : "crown", tone: id === "budget" ? "green" as const : id === "normal" ? "blue" as const : "gold" as const }))} />
        {ticket && <Facts rows={[["Your average ticket", <span key="m">${Math.round(ticket.mine).toLocaleString("en-US")}</span>], ["Others, same flights", `$${Math.round(ticket.others).toLocaleString("en-US")}`]]} />}
        <p className="small muted">{AIR_STYLES[a.style].text}.{flown && ` The amounts are profit a week against now, after about two years.${refit > 0 ? ` New seats cost ${usdShort(refit)}.` : ""}`}</p>
      </div>
      <div className="card"><Head icon="team" tone="violet">Crew and name</Head>
        <Bar label="Your name" value={a.name} word={word} tone={tone} /><Bar label="The crew" value={a.mood} word={crew} tone={ct} />
        <Setting title="What the crew earns" sub={a.pay === "low" ? "Cheap, and they will come to talk" : a.pay === "good" ? "Dear, and nobody wants to strike" : "As everywhere"}>{null}</Setting>
        <Picks<AirPay> value={a.pay} onPick={(pay) => act({ type: "setAir", pay })} options={(Object.keys(AIR_PAY) as AirPay[]).map((id) => ({ id, label: AIR_PAY[id].label, sub: id === "low" ? "−10%" : id === "good" ? "+13%" : "Usual" }))} />
        {moods.length > 0 && <Facts rows={moods.map((m) => [m.what, `${m.x > 0 ? "+" : "−"}${Math.round(Math.abs(m.x) * 100)}% passengers, ${plural(m.until - game.week, "week")}`, goodBad(m.x)])} />}
      </div>
      <BossCard boss={a.boss} role="Runs your airline" does={["Sets the price of every ticket", "Keeps the costs down", "Keeps planes on the ground when nobody flies", "Answers when something comes up and you don't"]} choices={airBosses(game)} onHire={(bossId) => act({ type: "hireAirBoss", bossId })} onFire={() => act({ type: "fireAirBoss" })} />
      {a.boss && <div className="card lines"><Setting icon="plane" title="Let them buy planes" sub={a.grow ? `For routes that are full, from what the airline earns. ${usdShort(a.kitty ?? 0)} ready` : "For routes that are full, from what the airline earns. New routes you draw yourself"}><Toggle on={!!a.grow} onChange={(grow) => act({ type: "setAir", grow })} /></Setting></div>}
      <div className="card"><Head icon="palette" tone="rose">Your colours</Head>
        <div className="air-pic plain"><PlaneArt type="merlin" livery={a.livery} /></div>
        <div className="st-dots air-dots">{LIVERIES.map((l) => <button key={l.id} className={a.livery === l.id ? "on" : ""} aria-pressed={a.livery === l.id} aria-label={l.id} style={{ background: `linear-gradient(135deg, ${l.a} 56%, ${l.b} 57%)` }} onClick={() => act({ type: "setAir", livery: l.id })} />)}</div>
      </div>
      <div className="card"><Facts rows={[["Worth in your group", usdShort(airValue(game))], ["Fuel a week", usdShort(a.routes.reduce((x, r) => x + (r.last?.fuel ?? 0), 0))], ["Kilometres a week", a.routes.reduce((x, r) => x + Math.round((r.last?.flights ?? 0) * kmBetween(r.a, r.b)), 0).toLocaleString("en-US")], ["Best place in the world", a.top ? nth(a.top) : "–"]]} /></div>
      <SaleCard kind="air" />
    </section>
  );
}
