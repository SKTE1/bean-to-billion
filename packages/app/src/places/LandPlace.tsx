import { useMemo, useState, type ReactNode } from "react";
import { groupMoney } from "@b2b/engine";
import { CITIES, KINDS, TRANSFER_TAX, bestDesign, hotelCo, hotelDemand, isHotelLand, propertyCo, type BestUse, type BuildingKind, type GameState, type LandPlot } from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { SightNote } from "../components/SightNote";
import { usd0, weekly } from "../lib/format";
import { Icon, type Tone } from "../ui/Icon";
import { BuyHotelLand, hotelIdeas } from "./HotelPlace";
import { DemandCard, KIND_LOOK, designName } from "./PropertyPlace";
import { DEMAND_TONE, DemandBar, Empty, Glance, Head, Item, Seg, goodBad, plural, sentence, usdShort, yearsBack } from "./parts";

const USE: Record<BestUse, { label: string; icon: string; tone: Tone }> = { office: { label: "Offices", ...KIND_LOOK.office }, residential: { label: "Homes", ...KIND_LOOK.residential }, mall: { label: "Shops", ...KIND_LOOK.mall }, hotel: { label: "Hotel", icon: "hotel", tone: "violet" } };
const people = (n: number) => `${(n / 1000).toFixed(1)}k`;

export function PlotPlace({ plotId }: { plotId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), plot = game.landPlots.find((p) => p.id === plotId), back = () => open({ kind: "land" });
  if (!plot) return <PlaceFrame title="Land" onBack={back}><Empty icon="land" title="This plot has been sold" /></PlaceFrame>;
  const d = game.districts[plot.districtId]!, hotel = isHotelLand(plot), want = hotel ? hotelDemand(game, plot.districtId, 3) : null;
  return (
    <PlaceFrame title={plot.address} subtitle={`${hotel ? "Hotel land" : "Building land"} in ${d.name}, ${CITIES[plot.city].name}`} icon={hotel ? "hotel" : "land"} footer={hotel ? <BuyHotelLand plot={plot} /> : <BuyLand plotId={plot.id} price={plot.price} />}>
      <Glance tone={hotel ? "violet" : "green"} items={[{ label: "Price", value: usdShort(plot.price), sub: `${usd0(Math.round(plot.price / plot.sizeM2))} a m²` }, { label: "Size", value: `${plot.sizeM2.toLocaleString("en-US")} m²`, sub: `for sale ${plural(plot.weeksLeft, "week")}` }, { label: "People passing", value: people(d.footfall), sub: "a day" }]} />
      <section className="stack">
        <Ideas plot={plot} />
        <SightNote spot={plot} note={hotel ? "Visitors like to sleep close to it" : "Shops here can ask more rent, homes and offices a little"} />
        {want ? <div className="card"><Head icon="hotel" tone="violet">Who wants a room in {d.name}</Head><DemandBar label="Travellers" d={want} /><p className="tiny muted">{sentence(want.why)}</p></div> : <DemandCard districtId={plot.districtId} />}
      </section>
    </PlaceFrame>
  );
}

/** The best building of each kind for a plot, land and tax included, fastest back first. */
export const landIdeas = (game: GameState, plot: LandPlot) => (Object.keys(KINDS) as BuildingKind[]).map((kind) => bestDesign(game, { ...plot, price: plot.price + Math.round(plot.price * TRANSFER_TAX) }, kind)).sort((a, b) => a.f.paybackYears - b.f.paybackYears);

/** What the best project of each kind would earn here, fastest back first: an idea before you buy. Only what this land is for. */
function Ideas({ plot }: { plot: LandPlot }) {
  const game = useApp((s) => s.game)!;
  const hotel = isHotelLand(plot), ideas = useMemo(() => (hotel
    ? hotelIdeas(game, plot).map(({ d, f }) => ({ icon: "hotel", tone: "violet" as Tone, name: `${d.stars} stars, ${plural(d.floors, "floor")}`, sub: <><span className={DEMAND_TONE[f.demand.label]}>{f.demand.label} demand</span><br />{plural(f.rooms, "room")}, {usdShort(f.total)} to build</> as ReactNode, profit: f.profitYear, back: f.paybackYears }))
    : landIdeas(game, plot).map(({ d, f }) => {
      const kind = d.kind;
      return { ...KIND_LOOK[kind], name: designName(d), sub: <><span className={DEMAND_TONE[f.demand.label]}>{f.demand.label} demand</span><br />{usdShort(f.total)} to build</>, profit: f.profitYear, back: f.paybackYears };
    })
  ).sort((a, b) => a.back - b.back), [game, plot, hotel]);
  return (
    <div className="card">
      <Head icon="bulb" tone="gold">What it could earn a week</Head>
      <div className="lines pg-in">{ideas.map((x, i) => <Item key={x.name} icon={x.icon} tone={x.tone} title={<>{x.name}{i === 0 && x.profit > 0 && <> <span className="badge good">Best</span></>}</>} sub={x.sub} right={<span className={goodBad(x.profit)}>{usdShort(weekly(x.profit))}</span>} note={yearsBack(x.back)} />)}</div>
      <p className="tiny muted">The best design of each kind, land included. You draw your own after buying.</p>
    </div>
  );
}

type Sort = "price" | "size" | "people";
export function LandListPlace() {
  const game = useApp((s) => s.game)!, city = useApp((s) => s.viewCity) ?? game.startCity, open = useApp((s) => s.open);
  const [sort, setSort] = useState<Sort>("price"), [use, setUse] = useState<BestUse | "all">("all");
  const all = game.landPlots.filter((p) => p.city === city), walk = (p: LandPlot) => game.districts[p.districtId]?.footfall ?? 0;
  const uses = [...new Set(all.map((p) => p.bestUse))], plots = all.filter((p) => use === "all" || p.bestUse === use).sort((a, b) => (sort === "price" ? a.price - b.price : sort === "size" ? b.sizeM2 - a.sizeM2 : walk(b) - walk(a)));
  return (
    <PlaceFrame title="Land for sale" subtitle={`${plural(all.length, "plot")} in ${CITIES[city].name}`} icon="land">
      <section className="stack">
        {!propertyCo(game) && !hotelCo(game) && <div className="card lines"><Item icon="building" tone="teal" title="You need a company to build" sub="Property for homes, offices and malls; hotels for guests" onClick={() => open({ kind: "property" })} /></div>}
        {uses.length > 1 && <div className="chips"><button className={use === "all" ? "on" : ""} onClick={() => setUse("all")}>All</button>{uses.map((u) => <button key={u} className={use === u ? "on" : ""} onClick={() => setUse(u)}><Icon name={USE[u].icon} size={16} /> {USE[u].label}</button>)}</div>}
        {all.length > 1 && <Seg<Sort> value={sort} onPick={setSort} options={[["price", "Cheapest"], ["size", "Biggest"], ["people", "Busiest"]]} />}
        {plots.length ? <div className="card lines">{plots.map((p) => <Item key={p.id} icon={USE[p.bestUse].icon} tone={USE[p.bestUse].tone} title={p.address} onClick={() => open({ kind: "plot", plotId: p.id })}
          sub={<>{game.districts[p.districtId]?.name} · {p.sizeM2.toLocaleString("en-US")} m²<br /><Icon name="walk" size={13} /> {people(walk(p))} a day · {isHotelLand(p) ? "for a hotel" : `suits ${USE[p.bestUse].label.toLowerCase()}`}</>} right={usdShort(p.price)} note={`${usdShort(Math.round(p.price / p.sizeM2))} a m²`} />)}</div>
          : <Empty icon="land" title="No land for sale here">New plots come up every few weeks. Look in your other cities too.</Empty>}
      </section>
    </PlaceFrame>
  );
}

function BuyLand({ plotId, price }: { plotId: string; price: number }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = propertyCo(game), total = price + Math.round(price * TRANSFER_TAX), short = total - groupMoney(game), go = () => open({ kind: "property" });
  if (!e) return <button className="btn ghost" onClick={go}>Buy and build<span className="btn-sub">Start a property company first</span></button>;
  if (short > 0) return <button className="btn ghost" onClick={go}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>;
  return <button className="btn primary" onClick={() => { const id = `bld${game.nextId}`; if (act({ type: "buyLand", plotId })) open({ kind: "building", buildingId: id }); }}>Buy the land for {usdShort(total)}<span className="btn-sub">With {Math.round(TRANSFER_TAX * 100)}% transfer tax, paid by {e.name}</span></button>;
}
