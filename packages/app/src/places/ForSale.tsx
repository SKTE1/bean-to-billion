import { useMemo, useState, type ReactNode } from "react";
import {
  BROKER_LEVELS, CITIES, FACILITIES, contestedBy, HOTEL_TRANSFER_TAX, KINDS, STARS, TIERS, estateValue, groupMoney, hotelCo, hotelDemand, hotelListingForecast, isHotelLand, listingForecast, packageItems, packageTotal, propertyCo,
  type BuildingListing, type CityId, type FacilityId, type HotelListing, type Package,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { pct, usd0, weekly } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Stars, hotelIdeas } from "./HotelPlace";
import { landIdeas } from "./LandPlace";
import { KIND_LOOK } from "./PropertyPlace";
import { BuildingDrawing } from "./drawing";
import { Bar, DemandBar, Empty, Facts, Glance, Head, Item, Seg, goodBad, plural, sentence, usdShort, yearsBack } from "./parts";

const ICON: Record<FacilityId, string> = { restaurant: "restaurant", bar: "wine", spa: "spa", pool: "pool", gym: "gym", meeting: "mic", parking: "car", cafe: "cup" };
const years = (cost: number, week: number) => (week > 0 ? cost / (week * 52) : Infinity);
const inWeeks = (n: number) => (n > 0 ? `${plural(n, "week")} left` : "last week");

/** Who calls you with offers, and what brings better ones. */
export function BrokerCard() {
  const game = useApp((s) => s.game)!, level = game.brokers?.level ?? 0, L = BROKER_LEVELS[level]!, next = BROKER_LEVELS[level + 1], have = estateValue(game);
  return (
    <div className="card">
      <Head icon="phone" tone="blue">{L.label} call you</Head>
      {next ? <Bar label={`Own ${usdShort(next.need)} of land, buildings and hotels`} value={have / next.need} word={usdShort(have)} /> : null}
      <p className="tiny muted">{next ? `Then ${next.label.toLowerCase()} call: more and bigger ones for sale in every city${next.packages ? ", and whole packages at once" : ""}.` : "The best there are: the biggest offers, and now and then a whole package at once."}</p>
    </div>
  );
}

/** Several hotels or buildings of one seller, sold together. */
export function PackageCards({ kind }: { kind: Package["kind"] }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), list = (game.brokers?.packages ?? []).filter((p) => p.kind === kind);
  return <>{list.map((p) => <div key={p.id} className="card lines"><Item icon="box" tone="gold" title={p.name} sub={`${plural(p.ids.length, kind.slice(0, -1))}, ${inWeeks(p.weeksLeft)}`} right={usdShort(p.price)} note={`${Math.round((1 - p.price / p.apart) * 100)}% cheaper`} noteTone="pos" onClick={() => open({ kind: "package", packId: p.id })} /></div>)}</>;
}

type Where = "here" | "all";
const FIRST = 8;
/** Where to look: all your cities, or only the one you are in. One switch for everything on the page. */
function useWhere(city: CityId) {
  const [where, setWhere] = useState<Where>("all"), many = useApp((s) => s.game!.cities.length) > 1;
  return { where, seg: many ? <Seg<Where> value={where} onPick={setWhere} options={[["all", "All your cities"], ["here", `Only ${CITIES[city].name}`]]} /> : null };
}
/** Best buy first, a handful at a time. */
function Best<T extends { l: { city: CityId; id: string }; back: number }>({ all, city, where, none, row }: { all: T[]; city: CityId; where: Where; none: string; row: (x: T, town: string) => ReactNode }) {
  const [more, setMore] = useState(false), far = where === "all";
  const list = all.filter((x) => far || x.l.city === city).sort((a, b) => a.back - b.back), rest = list.length - FIRST;
  if (!list.length) return <p className="small muted">{none}</p>;
  return (
    <>
      <div className="card lines">{(more ? list : list.slice(0, FIRST)).map((x) => row(x, far ? `${CITIES[x.l.city].name} · ` : ""))}</div>
      {rest > 0 && !more && <button className="btn small ghost" onClick={() => setMore(true)}>Show {rest} more</button>}
    </>
  );
}
const NONE = "None right now. New ones come up every few weeks.";

/** Everything a hotel company can buy: hotels that run, and land to build one on. */
export function HotelsForSale({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), { where, seg } = useWhere(city);
  const run = useMemo(() => (game.brokers?.hotels ?? []).filter((l) => !l.pack).map((l) => { const f = hotelListingForecast(game, l); return { l, f, back: years(f.total + f.fix, f.later.profitWeek) }; }), [game]);
  const land = useMemo(() => game.landPlots.filter(isHotelLand).map((l) => { const { d, f } = hotelIdeas(game, l)[0]!; return { l, d, week: weekly(f.profitYear), back: f.paybackYears, total: f.total }; }), [game]);
  return (
    <>
      {seg}
      <h3>Hotels that already run</h3>
      <Best all={run} city={city} where={where} none={NONE} row={({ l, f, back }, town) => <Item key={l.id} icon="hotel" tone="violet" title={<>{l.name} <Stars n={l.stars} /></>} sub={<>{town}{usdShort(f.later.profitWeek)} a week<br />{plural(l.rooms, "room")}</>} right={usdShort(l.price)} note={yearsBack(back)} noteTone={back < 6.5 ? "pos" : "muted"} onClick={() => open({ kind: "hotelListing", listingId: l.id })} />} />
      <h3>Land to build a hotel on</h3>
      <Best all={land} city={city} where={where} none={NONE} row={({ l, d, week, back, total }, town) => <Item key={l.id} icon="land" tone="violet" title={<>{l.address} <Stars n={d.stars} /></>} sub={<>{town}{usdShort(week)} a week<br />{usdShort(total)} to build</>} right={usdShort(l.price)} note={yearsBack(back)} noteTone={back < 6.5 ? "pos" : "muted"} onClick={() => open({ kind: "plot", plotId: l.id })} />} />
      {land.length > 0 && <p className="tiny muted">With the best hotel for that place. You draw your own after buying.</p>}
      <BrokerCard />
    </>
  );
}

/** Everything a property company can buy: buildings with tenants, and land to build on. */
export function BuildingsForSale({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), { where, seg } = useWhere(city);
  const let_ = useMemo(() => (game.property?.listings ?? []).filter((l) => !l.pack).map((l) => { const f = listingForecast(game, l); return { l, week: Math.round(f.noiYear / 52), back: years(f.upfront, f.noiYear / 52) }; }), [game]);
  const land = useMemo(() => game.landPlots.filter((l) => !isHotelLand(l)).map((l) => { const { d, f } = landIdeas(game, l)[0]!; return { l, kind: d.kind, week: weekly(f.profitYear), back: f.paybackYears, total: f.total }; }), [game]);
  return (
    <>
      {seg}
      <h3>Buildings with tenants</h3>
      <Best all={let_} city={city} where={where} none={NONE} row={({ l, week, back }, town) => <Item key={l.id} {...KIND_LOOK[l.kind]} title={l.address} sub={<>{town}{usdShort(week)} a week<br />{KINDS[l.kind].label}</>} right={usdShort(l.price)} note={yearsBack(back)} noteTone={back < 6.5 ? "pos" : "muted"} onClick={() => open({ kind: "buildingListing", listingId: l.id })} />} />
      <h3>Land to build on</h3>
      <Best all={land} city={city} where={where} none={NONE} row={({ l, kind, week, back, total }, town) => <Item key={l.id} icon="land" tone="green" title={l.address} sub={<>{town}{usdShort(week)} a week<br />{KINDS[kind].label}, {usdShort(total)} to build</>} right={usdShort(l.price)} note={yearsBack(back)} noteTone={back < 6.5 ? "pos" : "muted"} onClick={() => open({ kind: "plot", plotId: l.id })} />} />
      {land.length > 0 && <p className="tiny muted">With the best building for that place. You draw your own after buying.</p>}
      <BrokerCard />
    </>
  );
}

/** A running hotel you can take over. */
export function HotelListingPlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const l = game.brokers?.hotels.find((x) => x.id === listingId), e = hotelCo(game), back = () => (l?.pack ? open({ kind: "package", packId: l.pack }) : open({ kind: "hotels" }));
  if (!l) return <PlaceFrame title="Hotel" onBack={back}><Empty icon="hotel" title="This hotel has been sold" /></PlaceFrame>;
  const f = hotelListingForecast(game, l), dem = hotelDemand(game, l.districtId, l.stars), short = f.total - groupMoney(game), chro = game.executives?.chro, bidder = contestedBy(game, l.id);
  const buy = () => { const id = `hotel${game.nextId}`; if (act({ type: "buyHotel", listingId: l.id })) open({ kind: "hotel", hotelId: id }); };
  return (
    <PlaceFrame title={l.name} subtitle={`${game.districts[l.districtId]?.name}, ${CITIES[l.city].name} · ${l.age} years old`} icon="hotel" onBack={back}
      footer={l.pack ? <button className="btn primary" onClick={back}>See the whole package<span className="btn-sub">This one is only sold together with the others</span></button>
        : !e ? <button className="btn ghost" onClick={() => open({ kind: "hotels" })}>Start a hotel company first</button>
        : bidder ? <button className="btn primary" onClick={() => open({ kind: "rivals" })}>Bid against {bidder.name}</button>
        : short > 0 ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>
        : <button className="btn primary" onClick={buy}>Buy it for {usdShort(f.total)}<span className="btn-sub">With {Math.round(HOTEL_TRANSFER_TAX * 100)}% transfer tax, paid by {e.name}</span></button>}>
      <Glance tone="violet" items={[{ label: "Price", value: usdShort(l.price), sub: `${usdShort(Math.round(l.price / l.rooms))} a room` }, { label: "Earns a week", value: usdShort(f.today.profitWeek), tone: goodBad(f.today.profitWeek), sub: `${pct(f.today.occupancy)} full` }, { label: "Reviews", value: l.rating.toFixed(1), sub: `${l.stars}-star hotel` }]} />
      <section className="stack">
        <BuildingDrawing kind="hotel" floors={l.floors} level={l.stars - 1} extras={l.facilities} stars={l.stars}><span>{plural(l.rooms, "room")}</span><span>{plural(l.floors, "floor")}</span></BuildingDrawing>
        <div className="card"><Head icon="chart" tone="green">What it brings</Head>
          <div className="facts">
            <div className="fact"><small>Today</small><b className={goodBad(f.today.profitWeek)}>{usdShort(f.today.profitWeek)}</b><small>a week</small></div>
            <div className="fact"><small>In good hands</small><b className={goodBad(f.later.profitWeek)}>{usdShort(f.later.profitWeek)}</b><small>a week</small></div>
            <div className="fact"><small>Then it is</small><b>{Number.isFinite(years(f.total + f.fix, f.later.profitWeek)) ? plural(Math.max(1, Math.round(years(f.total + f.fix, f.later.profitWeek))), "year") : "never"}</b><small>to earn back</small></div>
          </div>
          <p className="tiny muted">After tax. In good hands: a manager, better reviews{f.lacks.length ? ", and what its guests now miss" : ""}. {chro ? `${chro.name} (CHRO) finds the manager.` : "You hire the manager yourself."}</p></div>
        {f.lacks.length > 0 && <div className="card lines">{f.lacks.map((x) => <Item key={x} icon={ICON[x]} tone="gold" title={`Guests miss a ${FACILITIES[x].label.toLowerCase()}`} sub="You can build it after buying, in 8 weeks" />)}<div className="line"><span className="grow">To build {f.lacks.length > 1 ? "all of them" : "it"}</span><b>{usdShort(f.fix)}</b></div></div>}
        <div className="card"><Head icon="suitcase" tone="blue">Guests</Head><DemandBar label="Demand" d={dem} /><p className="tiny muted">{sentence(dem.why)}. This hotel was already there, so it takes no guests from your others.</p>
          {l.facilities.length > 0 && <div className="chips">{l.facilities.map((x) => <span key={x} className="badge"><Icon name={ICON[x]} size={14} /> {FACILITIES[x].label}</span>)}</div>}</div>
        <Facts rows={[["It opens under your name", "the day you sign"], ["For sale", inWeeks(l.weeksLeft)]]} />
      </section>
    </PlaceFrame>
  );
}

/** Everything in a package, and one button for all of it. */
export function PackagePlace({ packId }: { packId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), p = game.brokers?.packages.find((x) => x.id === packId);
  const hotels = p?.kind !== "buildings", e = hotels ? hotelCo(game) : propertyCo(game), back = () => open({ kind: hotels ? "hotels" : "property" });
  if (!p) return <PlaceFrame title="Package" onBack={() => open({ kind: "office", dept: "desk" })}><Empty icon="box" title="This package has been sold" /></PlaceFrame>;
  const rows = packageItems(game, p).map((x) => {
    if (p.kind === "hotels") { const l = x as HotelListing, f = hotelListingForecast(game, l); return { id: l.id, l, week: f.today.profitWeek, later: f.later.profitWeek, place: { kind: "hotelListing" as const, listingId: l.id }, icon: "hotel", tone: "violet" as const, title: <>{l.name} <Stars n={l.stars} /></>, sub: `${CITIES[l.city].name} · ${plural(l.rooms, "room")}` }; }
    const l = x as BuildingListing, week = Math.round(listingForecast(game, l).noiYear / 52);
    return { id: l.id, l, week, later: week, place: { kind: "buildingListing" as const, listingId: l.id }, ...KIND_LOOK[l.kind], title: <>{l.address}</>, sub: `${CITIES[l.city].name} · ${TIERS[l.tier].label.toLowerCase()} ${KINDS[l.kind].label.toLowerCase()}` };
  });
  const total = packageTotal(p), short = total - groupMoney(game), week = rows.reduce((a, r) => a + r.week, 0), later = rows.reduce((a, r) => a + r.later, 0), off = p.apart - p.price;
  return (
    <PlaceFrame title={p.name} subtitle={`${plural(p.ids.length, p.kind.slice(0, -1))} in one deal`} icon="box" onBack={back}
      footer={!e ? <button className="btn ghost" onClick={back}>Start a {hotels ? "hotel" : "property"} company first</button>
        : short > 0 ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>
        : <button className="btn primary" onClick={() => { if (act({ type: "buyPackage", packId: p.id })) back(); }}>Buy all {p.ids.length} for {usdShort(total)}<span className="btn-sub">With the transfer tax, paid by {e.name}</span></button>}>
      <Glance tone="gold" items={[{ label: "Price", value: usdShort(p.price), sub: <span className="pos">{usdShort(off)} cheaper</span> }, { label: hotels ? "Earn a week" : "Rent a week", value: usdShort(week), tone: goodBad(week), sub: hotels ? "as they run today" : "after costs" }, { label: "For sale", value: plural(p.weeksLeft, "week"), sub: "then someone else buys" }]} />
      <section className="stack">
        <div className="card lines">{rows.map((r) => <Item key={r.id} icon={r.icon} tone={r.tone} title={r.title} sub={r.sub} right={<span className={goodBad(r.week)}>{usdShort(r.week)}</span>} note="a week" onClick={() => open(r.place)} />)}</div>
        <div className="card"><Facts rows={[["One by one", usd0(p.apart)], ["Together", usd0(p.price), "pos"], ...(hotels ? [["Earn a week in good hands", usdShort(later), goodBad(later)] as [string, string, string]] : []), ["Earned back in", `${Number.isFinite(years(total, later)) ? plural(Math.round(years(total, later)), "year") : "never"}`]]} /></div>
      </section>
    </PlaceFrame>
  );
}
