import { HotelsForSale, PackageCards } from "./ForSale";
import { START_NEED } from "@b2b/engine";
import { useMemo, useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  CITIES, FACILITIES, FACILITY_IDS, HOTELS_MIN_VALUE, HOTEL_MAX_FLOORS, HOTEL_TRANSFER_TAX, STARS, STAR_IDS, baseAdr, bestHotel, facilityCost, hotelCo, hotelDemand, buildBankBlocked, buildPay, hotelDesignCost, hotelForecast, isHotelLand,
  hotelGmsFor, hotelQuality, hotelWhoDoes, hotels, hotelsBlocked, hotelsValue, recommendedHotelStaff, valuation, weekToDate, weeklyHotelStaffCost,
  type CityId, type FacilityId, type Hotel, type HotelDesign, type HotelPatch, type HotelStars, type LandPlot,
} from "@b2b/engine";
import { PayPlan, SitePay, bankAlert } from "./BuildPay";
import { useApp } from "../store";
import { AmountPicker } from "../components/AmountPicker";
import { CareCard } from "../components/CareCard";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0, weekly } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { BuildingDrawing } from "./drawing";
import { crewCount, Alerts, By, CrewCard, DemandBar, Empty, Facts, Glance, Head, Item, Person, Picks, Setting, StartCompany, Tabs, Works, goodBad, plural, sentence, usdShort, yearsBack, type Alert } from "./parts";

const FACILITY_ICON: Record<FacilityId, string> = { restaurant: "restaurant", bar: "wine", spa: "spa", pool: "pool", gym: "gym", meeting: "mic", parking: "car", cafe: "cup" };
const perCent = (x: number) => `${(x * 100).toFixed(1)}%`;
/** Little gold stars. */
export const Stars = ({ n, size = 13 }: { n: number; size?: number }) => <span className="pg-stars" aria-label={`${n} stars`}>{Array.from({ length: n }, (_, i) => <Icon key={i} name="star" size={size} />)}</span>;

type OTab = "mine" | "buy" | "money";
/** The hotel company's office: hotels, land to build on, and money. */
export function HotelsPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity, [tab, setTab] = useState<OTab>("mine");
  const e = hotelCo(game);
  if (!e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="Hotels" subtitle="Build and run hotels" icon="hotel"><SoldNote kind="hotels" />
        <StartCompany icon="hotel" tone="violet" headline="Design your own hotels, from two stars to five" why={hotelsBlocked(game, value)} need={START_NEED.hotels} suffix="Hotels"
          promises={[["crane", "You draw it", "Stars, floors, suites, a pool or a rooftop bar"], ["bed", "Guests pay every night", "Prices follow the season; a manager can run it"], ["chart", "Land and building stay yours", "Good streets make them worth more"]]}
          needs={[{ label: "Worth of your company", have: value, want: HOTELS_MIN_VALUE, show: usdShort }]}
          hint="A plot costs a few million; 100 rooms $8M to $40M, built in one to two years." onStart={(name) => act({ type: "foundHotels", name })} />
      </PlaceFrame>
    );
  }
  const list = hotels(game).filter((h) => h.status !== "closed"), week = (h: Hotel) => h.history.at(-1);
  const last = list.reduce((a, h) => { const k = week(h); return k ? { rev: a.rev + k.revenueNet, profit: a.profit + k.profit } : a; }, { rev: 0, profit: 0 });
  const live = list.filter((h) => h.status === "open"), rooms = live.reduce((a, h) => a + h.rooms, 0), full = rooms ? live.reduce((a, h) => a + (week(h)?.occupancy ?? 0) * h.rooms, 0) / rooms : 0;
  const plots = game.landPlots.filter((p) => p.city === city && isHotelLand(p)).map((p) => ({ p, d: hotelDemand(game, p.districtId, 3) })).sort((a, b) => b.d.score - a.d.score);
  const go = (h: Hotel) => open({ kind: "hotel", hotelId: h.id }), land = list.find((h) => h.status === "land"), work = list.filter((h) => h.works).sort((a, b) => a.works!.weeksLeft - b.works!.weeksLeft)[0], alone = live.find((h) => !h.gm), loss = live.find((h) => (week(h)?.profit ?? 0) < 0);
  const stopped = list.find((h) => h.works?.paused);
  const alerts: (Alert | false)[] = [
    !!land && { icon: "land", tone: "gold", title: "Land without a hotel", sub: `${land.address}: design it now`, go: () => go(land) },
    !!loss && { icon: "trend_down", tone: "neg", title: `${loss.name} loses money`, sub: `${pct(week(loss)!.occupancy)} full last week`, go: () => go(loss) },
    !!alone && !game.executives?.chro && { icon: "suit", tone: "blue", title: `${alone.name} has no manager`, sub: "You set prices and staff yourself", go: () => go(alone) },
    bankAlert(game, "hotels", (hotelId) => open({ kind: "hotel", hotelId })),
    !!stopped && { icon: "warning", tone: "neg", title: `Works at ${stopped.name} have stopped`, sub: `The builders need ${usdShort(stopped.works!.perWeek)} a week`, go: () => go(stopped) },
    !!work && work !== stopped && { icon: "crane", tone: "blue", title: work.status === "building" ? `${work.name} is being built` : `${work.name} gets something new`, sub: `${work.status === "building" ? `${work.rooms} rooms, ${STARS[work.stars].label}` : work.works!.what}, ready in ${plural(work.works!.weeksLeft, "week")}`, go: () => go(work) },
  ];
  return (
    <PlaceFrame title={e.name} subtitle={`${plural(live.length, "hotel")} open, ${plural(rooms, "room")}`} icon="hotel">
      <Glance tone="violet" items={[{ label: "Worth", value: usdShort(hotelsValue(game)), sub: "in your group" }, { label: "Profit last week", value: usdShort(last.profit), tone: goodBad(last.profit), sub: `of ${usdShort(last.rev)} sales` }, { label: "Rooms full", value: live.length ? pct(full) : "–", sub: "last week" }]} />
      <Tabs value={tab} onPick={setTab} options={[["mine", "Hotels", list.length], ["buy", "For sale", (game.brokers?.hotels.filter((l) => l.city === city && !l.pack).length ?? 0) + plots.length], ["money", "Who runs it", crewCount(game.executives, ["cmo", "chro"])]]} />
      {tab === "mine" && <section className="stack">
        <SaleCard kind="hotels" />
        <Alerts list={alerts} />
        {list.length ? <div className="card lines">{list.map((h) => { const k = week(h); return (
          <Item key={h.id} icon={h.status === "land" ? "land" : h.status === "building" ? "crane" : "hotel"} tone={h.status === "open" ? "violet" : "gold"} title={<>{h.name} {h.status !== "land" && <Stars n={h.stars} />}</>}
            sub={<>{`${CITIES[h.city].name} · ${h.status === "land" ? `${h.landM2.toLocaleString("en-US")} m² of land` : `${h.rooms} rooms${k ? `, ${pct(k.occupancy)} full` : ""}`}`}{h.works && h.status === "open" && <Works word={h.works.what} weeksLeft={h.works.weeksLeft} paused={h.works.paused} />}</>} onClick={() => go(h)}
            right={k ? <span className={goodBad(k.profit)}>{usdShort(k.profit)}</span> : h.status === "land" ? "Design" : `${h.works?.weeksLeft ?? 0} wk`} note={k ? "a week" : h.status === "land" ? "it now" : "to go"} />); })}</div>
          : <><Empty icon="hotel" title="No hotels yet">Buy a running one, or a plot to draw your own.</Empty><button className="btn primary" onClick={() => setTab("buy")}>See what is for sale in {CITIES[city].name}</button></>}
      </section>}
      {tab === "buy" && <section className="stack">
        <PackageCards kind="hotels" />
        <HotelsForSale city={city} />
        <h3>Hotel land in {CITIES[city].name}</h3>
        {plots.length ? <div className="card lines">{plots.map(({ p, d }) => <Item key={p.id} icon="land" tone="violet" title={p.address} sub={`${game.districts[p.districtId]?.name} · ${p.sizeM2.toLocaleString("en-US")} m²`} right={usdShort(p.price)} note={`${d.label.toLowerCase()} demand`} noteTone={d.label === "Low" ? "neg" : d.label === "Medium" ? "muted" : "pos"} onClick={() => open({ kind: "plot", plotId: p.id })} />)}</div>
          : <Empty icon="land" title="No land for sale here">New plots come up every few weeks; other cities have their own.</Empty>}
        {plots.length > 0 && <p className="tiny muted">Best places for a hotel first.</p>}
      </section>}
      {tab === "money" && <section className="stack">
        {live.length > 0 && <CareCard of="hotels" />}
        <CrewCard duties={{ cmo: "Sets prices and marketing", chro: "Hires the hotel managers" }} />
      </section>}
    </PlaceFrame>
  );
}

/** On a plot page: buy the land for a hotel. */
export function BuyHotelLand({ plot }: { plot: LandPlot }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = hotelCo(game);
  const total = plot.price + Math.round(plot.price * HOTEL_TRANSFER_TAX), short = total - groupMoney(game), go = () => open({ kind: "hotels" });
  if (!e) return <button className="btn ghost" onClick={go}>Buy and build a hotel<span className="btn-sub">Start a hotel company first</span></button>;
  if (short > 0) return <button className="btn ghost" onClick={go}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>;
  return <button className="btn primary" onClick={() => { const id = `hotel${game.nextId}`; if (act({ type: "buyHotelLand", plotId: plot.id })) open({ kind: "hotel", hotelId: id }); }}>Buy the land for {usdShort(total)}<span className="btn-sub">With {Math.round(HOTEL_TRANSFER_TAX * 100)}% transfer tax, paid by {e.name}</span></button>;
}

/** The best hotel of every star level on a plot. */
export function hotelIdeas(game: ReturnType<typeof useApp.getState>["game"] & object, plot: LandPlot) {
  const site = { city: plot.city, districtId: plot.districtId, landM2: plot.sizeM2, landCost: plot.price + Math.round(plot.price * HOTEL_TRANSFER_TAX) };
  return STAR_IDS.map((stars) => bestHotel(game, site, stars));
}

/** What a project would bring: the three numbers that count, the cash over twelve years, and the sums. */
export function ForecastCard({ profit, yieldPct, good, low, payback, curve, rows, note }: { profit: number; yieldPct: number; good: number; low: number; payback: number; curve: number[]; rows: Parameters<typeof Facts>[0]["rows"]; note: string }) {
  const even = curve.findIndex((c, i) => i > 0 && c >= 0);
  return (
    <div className="card">
      <Head icon="chart" tone="green">What it brings</Head>
      <div className="facts">
        <div className="fact"><small>Profit a week</small><b className={goodBad(profit)}>{usdShort(profit)}</b></div>
        <div className="fact"><small>Yield on all you pay</small><b className={yieldPct >= good ? "pos" : yieldPct < low ? "neg" : "warn"}>{perCent(yieldPct)}</b></div>
        <div className="fact"><small>Earned back in</small><b>{Number.isFinite(payback) ? `${payback.toFixed(0)} years` : "never"}</b></div>
      </div>
      <small className="muted">Your cash in this project over 12 years{even > 0 ? `; back above zero after ${Math.round((even + 1) / 4)}` : ""}</small>
      <LineChart height={120} from={0} series={[{ name: "Cash", color: "var(--teal)", points: curve.map((c, i) => [(i + 1) / 4, c] as const) }]} format={usdShort} label={(x) => `year ${Math.max(0, Math.round(x))}`} />
      <details><summary>The sums for one week</summary><Facts rows={rows} /><p className="tiny muted">{note}</p></details>
    </div>
  );
}

const bestYears = (y: number) => (y < 50 ? `${plural(Math.round(y), "year")} at best` : "never paid back");
const hotelName = (d: HotelDesign) => `${d.stars} stars, ${plural(d.floors, "floor")}, ${Math.round(d.suitePct * 100)}% suites`;

function Designer({ h }: { h: Hotel }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), e = hotelCo(game)!;
  const plans = useMemo(() => STAR_IDS.map((st) => bestHotel(game, h, st)), [game, h]), plan = plans.reduce((x, y) => (y.f.paybackYears < x.f.paybackYears ? y : x)), best = plan.d.stars;
  const [stars, setStarsRaw] = useState<HotelStars>(best), [floors, setFloors] = useState(6), [suites, setSuites] = useState(0), [fac, setFac] = useState<FacilityId[]>([...STARS[best].expects]), [name, setName] = useState(h.name), [bankPays, setBank] = useState(false);
  const setStars = (st: HotelStars) => { setStarsRaw(st); setFac([...new Set([...fac.filter((x) => FACILITIES[x].minStars <= st), ...STARS[st].expects])]); };
  const facilities = fac.filter((x) => FACILITIES[x].minStars <= stars), design = { stars, floors, suitePct: suites / 100, facilities }, size = hotelDesignCost(h.city, h.landM2, design);
  const bank = bankPays && !buildBankBlocked(game, buildPay(game, size.total, size.weeks, true).later), f = hotelForecast(game, h, design, bank), pay = buildPay(game, f.total, f.weeks, bank);
  const first = pay.first, missing = STARS[stars].expects.filter((x) => !facilities.includes(x)), index = CITIES[h.city].constructionIndex;
  return (
    <section className="stack">
      <div className="pg-sticky"><BuildingDrawing kind="hotel" floors={floors} level={stars - 1} extras={facilities} stars={stars}><span>{f.rooms} rooms</span><span>{usdShort(f.total)}</span><span className={goodBad(f.profitYear)}>{usdShort(weekly(f.profitYear))} a week</span></BuildingDrawing></div>
      {f.paybackYears > plan.f.paybackYears + 0.05 && <div className="card lines"><Item icon="bulb" tone="gold" title="Best plan for this land" sub={<>{hotelName(plan.d)}<br />{usdShort(weekly(plan.f.profitYear))} a week, {yearsBack(plan.f.paybackYears)}</>}><button className="mini" onClick={() => { setStarsRaw(plan.d.stars); setFloors(plan.d.floors); setSuites(Math.round(plan.d.suitePct * 100)); setFac([...plan.d.facilities]); }}>Use it</button></Item></div>}
      <h3>Stars</h3>
      <Picks value={stars} onPick={setStars} options={STAR_IDS.map((st) => ({ id: st, label: STARS[st].label.replace(/^.★ /, ""), sub: <><Stars n={st} size={11} /><br />{usd0(baseAdr({ ...h, stars: st }, game))} a night<br />{bestYears(plans.find((p) => p.d.stars === st)!.f.paybackYears)}</> }))} />
      <p className="small muted">{STARS[stars].text}</p>
      <div className="card">
        <Setting icon="building" title="Floors" sub={`${f.gfa.toLocaleString("en-US")} m² in total`}><Stepper value={floors} min={1} max={HOTEL_MAX_FLOORS} step={1} onChange={setFloors} /></Setting>
        <Setting icon="bed" title="Suites" sub={suites ? `${Math.round((f.rooms * suites) / 100)} suites: twice the size, 2.2× the price` : "Big rooms at 2.2× the price"}><Stepper value={suites} min={0} max={40} step={5} format={(v) => `${v}%`} onChange={setSuites} /></Setting>
      </div>
      <h3>What guests find</h3>
      <div className="pg-extras">{FACILITY_IDS.map((x) => { const F = FACILITIES[x], off = F.minStars > stars, on = facilities.includes(x); return (
        <button key={x} className={on ? "on" : ""} aria-pressed={on} disabled={off} onClick={() => setFac(on ? fac.filter((y) => y !== x) : [...fac, x])}>
          <IconTile name={FACILITY_ICON[x]} tone={on ? "accent" : "muted"} size={36} /><b>{F.label}</b><small>{off ? `From ${F.minStars} stars` : usdShort(Math.round((F.dollars + F.perRoom * f.rooms) * index) * 100)}</small>{STARS[stars].expects.includes(x) && <i className={on ? "" : "neg"}>expected</i>}</button>); })}</div>
      {missing.length > 0 && <div className="bank-warn"><Icon name="warning" size={18} /><span>Guests of a {stars}-star hotel expect a {missing.map((x) => FACILITIES[x].label.toLowerCase()).join(" and a ")}. Reviews will suffer.</span></div>}
      <div className="card"><Head icon="suitcase" tone="blue">Travellers in {game.districts[h.districtId]?.name}</Head>
        <DemandBar label="Demand" d={f.demand} /><p className="tiny muted">{sentence(f.demand.why)}</p>
        <div className="sharebar"><i style={{ width: pct(f.demand.leisure), background: "var(--rose)" }} /><i style={{ width: pct(f.demand.business), background: "var(--blue)" }} /></div>
        <div className="share-legend small"><span><i style={{ background: "var(--rose)" }} />Visitors {pct(f.demand.leisure)}: pool, bar, spa</span><span><i style={{ background: "var(--blue)" }} />Business {pct(f.demand.business)}: gym, meetings</span></div></div>
      <ForecastCard profit={weekly(f.profitYear)} yieldPct={f.yieldPct} good={0.1} low={0.07} payback={f.paybackYears} curve={f.curve} note="An average week at today's demand, without interest. The first year is quieter. The line above follows how you pay."
        rows={[[`Rooms, ${pct(f.occupancy)} full at ${usd0(f.adr)}`, usd0(weekly(f.roomRevenueYear))], ["Restaurant, bar, spa", usd0(weekly(f.extraYear))], [`About ${f.staff} staff, upkeep, fees`, usd0(-weekly(f.costsYear))], ["Wear of the building", usd0(-weekly(f.depreciationYear))], ["Tax", usd0(-weekly(f.taxYear))], [<b key="p">Profit</b>, usd0(weekly(f.profitYear)), goodBad(f.profitYear)]]} />
      <div className="card"><strong>What you pay</strong><Facts rows={[["Building", usdShort(f.hard)], ["Fees and permits", usdShort(f.soft)], f.facilities > 0 && ["Facilities", usdShort(f.facilities)], [<b key="t">To build</b>, usd0(f.total)], ["Land, already paid", usdShort(h.landCost)], [<b key="a">All together</b>, usdShort(f.total + h.landCost)], ["Takes", `${f.weeks} weeks`]]} />
        <label className="field">Name<input value={name} onChange={(ev) => setName(ev.target.value)} maxLength={40} /></label></div>
      <PayPlan total={f.total} weeks={f.weeks} bank={bank} onBank={setBank} />
      {f.rooms < 10 && <div className="bank-warn"><Icon name="warning" size={18} /><span>Too small for a hotel: add floors.</span></div>}
      <button className="btn primary" disabled={f.rooms < 10 || groupMoney(game) < first} onClick={() => act({ type: "buildHotel", hotelId: h.id, name, stars, floors, suitePct: suites / 100, facilities, bank })}>
        Build it: {usdShort(first)} now<span className="btn-sub">{groupMoney(game) < first ? `You have only ${usdShort(groupMoney(game))}` : `Then ${usdShort(pay.perWeek)} a week from ${e.name}`}</span></button>
    </section>
  );
}

type HTab = "overview" | "run" | "building";
export function HotelPlace({ hotelId }: { hotelId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const h = game.hotels?.[hotelId], back = () => open({ kind: "hotels" }), [tab, setTab] = useState<HTab>("overview");
  if (!h || h.status === "closed") return <PlaceFrame title="Hotel" onBack={back}><Empty icon="hotel" title="This hotel has closed" /></PlaceFrame>;
  const where = `${game.districts[h.districtId]?.name}, ${CITIES[h.city].name}`;
  if (h.status === "land") return <PlaceFrame title={h.address} subtitle={`${h.landM2.toLocaleString("en-US")} m² in ${where}`} icon="land" onBack={back}><Designer h={h} /></PlaceFrame>;
  const set = (patch: HotelPatch) => act({ type: "setHotel", hotelId: h.id, patch }), ex = game.executives, cash = groupMoney(game);
  const k = h.history.at(-1), occ = k?.occupancy ?? 0.6, need = recommendedHotelStaff(h, occ), q = hotelQuality(game, h, occ), gms = hotelGmsFor(game, h.city);
  const who = (d: "staff" | "prices" | "marketing") => hotelWhoDoes(game, h, d), byName = { you: "You", manager: h.gm?.name ?? "Manager", cmo: ex?.cmo?.name ?? "CMO", chro: ex?.chro?.name ?? "CHRO" };
  const lock = (d: "staff" | "prices" | "marketing") => who(d) !== "you" && <By>{byName[who(d)]}</By>;
  const dem = hotelDemand(game, h.districtId, h.stars, game.week, h.id), lacks = STARS[h.stars].expects.filter((x) => !h.facilities.includes(x));
  const night = Math.round(baseAdr(h, game) * h.priceLevel * (1 + h.suitePct * 1.2));
  return (
    <PlaceFrame title={h.name} subtitle={`${h.rooms} rooms · ${where}`} icon="hotel" onBack={back}>
      <Glance tone="violet" items={k ? [{ label: "Profit last week", value: usdShort(k.profit), tone: goodBad(k.profit), sub: `of ${usdShort(k.revenueNet)} sales` }, { label: "Rooms full", value: pct(k.occupancy), sub: `at ${usd0(k.adr)} a night` }, { label: "Reviews", value: h.rating.toFixed(1), sub: <Stars n={h.stars} size={12} /> }]
        : [{ label: "Opens in", value: plural(h.works?.weeksLeft ?? 0, "week"), sub: h.works?.paused ? "builders stopped" : "under construction" }, { label: "Still to pay", value: usdShort((h.works?.toPay ?? 0) + (h.works?.later ?? 0)), sub: h.works?.bank ? "mostly by the bank" : `${usdShort(h.works?.perWeek ?? 0)} a week` }]} />
      <Tabs value={tab} onPick={setTab} options={[["overview", "Overview"], ["run", "Run it"], ["building", "Building"]]} />
      {tab === "overview" && <section className="stack">
        <Alerts list={[
          !!h.works?.paused && { icon: "warning", tone: "neg", title: "The builders have stopped", sub: `They go on as soon as your companies have ${usdShort(h.works.perWeek)} a week` },
          !h.gm && { icon: "suit", tone: "blue", title: "No manager yet", sub: h.status === "building" ? "Hire one now, to be ready on day one" : "They set staff and prices, and lift reviews", go: () => setTab("run") },
          h.status === "open" && lacks.length > 0 && { icon: "warning", tone: "gold", title: `Guests miss a ${FACILITIES[lacks[0]!].label.toLowerCase()}`, sub: "It pulls the reviews down", go: () => setTab("building") },
          h.status === "open" && !!h.works && { icon: "hammer", tone: "blue", title: h.works.what, sub: `Ready in ${plural(h.works.weeksLeft, "week")}${h.works.toPay ? `, ${usdShort(h.works.toPay)} still to pay` : ""}` },
          !!k && k.lostRooms > 20 && { icon: "door", tone: "gold", title: `${k.lostRooms} nights turned away`, sub: "The hotel is full: prices can go up", go: () => setTab("run") }]} />
        <SitePay siteId={h.id} />
        {h.status === "building" && <BuildingDrawing kind="hotel" floors={h.floors} level={h.stars - 1} extras={h.facilities} stars={h.stars}><span>{h.rooms} rooms</span></BuildingDrawing>}
        {h.history.length > 2 && <div className="card"><strong>Profit a week</strong><LineChart height={140} from={0} series={[{ name: "Profit", color: "var(--teal)", points: h.history.slice(-52).map((x, i, a) => [game.week - a.length + i, x.profit] as const) }]} format={usdShort} label={weekToDate} /></div>}
        <div className="card"><Head icon="suitcase" tone="blue">Guests</Head><DemandBar label="Demand now" d={dem} /><p className="tiny muted">{sentence(dem.why)}</p>
          {k && <Facts rows={[["From rooms", usd0(k.roomRevenue)], ["From restaurant, bar and more", usd0(k.extraRevenue)], ["On business", pct(k.business)], ["Happy with their stay", `${Math.round(q * 100)} of 100`], ["Known to travellers", pct(h.awareness)]]} />}</div>
      </section>}
      {tab === "run" && <section className="stack">
        <div className="card"><Head icon="suit" tone="blue">Manager</Head>
          {h.gm ? <Person name={h.gm.name} role="manager" star={h.gm.star} skill={h.gm.skill} pay={h.gm.salaryWeek} sub={h.gm.weeks ? `${plural(h.gm.weeks, "week")} here` : "new"}><button className="btn small ghost" onClick={() => act({ type: "hireHotelGm", hotelId: h.id, candidateId: null })}>Let go</button></Person>
            : <p className="small muted">Sets the staff every week{ex?.cmo ? "" : ", moves prices with how full it is"} and lifts reviews.{ex?.chro ? ` ${ex.chro.name} (CHRO) is looking for one.` : ""}</p>}
          {!h.gm && gms.map((c) => <Person key={c.id} name={c.name} role="manager" star={c.star} skill={c.skill} pay={c.salaryWeek} sub={c.star ? "proven star" : undefined}><button className="btn small" onClick={() => act({ type: "hireHotelGm", hotelId: h.id, candidateId: c.id! })}>Hire {c.name.split(" ")[0]}</button></Person>)}
          {!h.gm && !gms.length && <p className="tiny muted">Nobody is looking for work now. New names come every 6 weeks.</p>}</div>
        <div className="card"><Head icon="price" tone="green" end={lock("prices")}>Room prices</Head>
          <Setting title={`${usd0(night)} a night`} sub="100% is normal for these stars here">{who("prices") === "you" ? <Stepper value={Math.round(h.priceLevel * 100)} min={60} max={180} step={5} format={(v) => `${v}%`} onChange={(v) => set({ priceLevel: v / 100 })} /> : <b>{Math.round(h.priceLevel * 100)}%</b>}</Setting>
          <Setting title="Follow the season" sub="Up to 25% more in high season, 20% less in low">{who("prices") === "you" ? <Toggle on={h.seasonal} onChange={(seasonal) => set({ seasonal })} /> : <b>{h.seasonal ? "On" : "Off"}</b>}</Setting></div>
        <div className="card"><Head icon="team" tone="gold" end={lock("staff")}>Staff</Head>
          <Setting title={plural(h.staff, "person", "people")} sub={`About ${need} would be right · ${usd0(weeklyHotelStaffCost(h))} a week`}>{who("staff") === "you" && <Stepper value={h.staff} min={1} max={2000} step={h.rooms > 150 ? 5 : 1} onChange={(staff) => set({ staff })} />}</Setting></div>
        <div className="card"><Head icon="megaphone" tone="violet" end={lock("marketing")}>Marketing</Head>
          {who("marketing") === "you" ? <AmountPicker label="A week" value={h.marketingPerWeek} max={2_000_000} grain={10_000} quick={false} onChange={(marketingPerWeek) => set({ marketingPerWeek })} /> : <Facts rows={[["A week", usd0(h.marketingPerWeek)], ["Known to travellers", pct(h.awareness)]]} />}</div>
      </section>}
      {tab === "building" && <section className="stack">
        <BuildingDrawing kind="hotel" floors={h.floors} level={h.stars - 1} extras={h.facilities} stars={h.stars}><span>{plural(h.floors, "floor")}</span><span>{h.rooms} rooms</span></BuildingDrawing>
        <h3>What guests find</h3>
        <div className="card lines">{FACILITY_IDS.filter((x) => h.status === "open" || h.facilities.includes(x)).sort((a, b) => Number(h.facilities.includes(b)) - Number(h.facilities.includes(a))).map((x) => { const F = FACILITIES[x], have = h.facilities.includes(x), off = F.minStars > h.stars, cost = facilityCost(h, x); return (
          <Item key={x} icon={FACILITY_ICON[x]} tone={have ? "violet" : "muted"} title={<>{F.label}{lacks.includes(x) && <> <span className="badge warn">expected</span></>}</>} sub={off ? `Only from ${F.minStars} stars` : F.text}>
            {have ? <Icon name="check" size={20} className="pos" /> : !off && <button className="mini" disabled={!!h.works || cash < cost} onClick={() => act({ type: "addFacility", hotelId: h.id, facility: x })}>{usdShort(cost)}</button>}</Item>); })}</div>
        {h.status === "open" && <p className="tiny muted">Building one takes 8 weeks, one at a time.</p>}
        <div className="card"><Facts rows={[["Land", `${h.landM2.toLocaleString("en-US")} m², ${usdShort(h.landCost)}`], ["Building", usdShort(h.buildCost)], ["Suites", pct(h.suitePct)]]} /></div>
      </section>}
    </PlaceFrame>
  );
}
