import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { CITIES, KINDS, LAYOUTS, LAYOUTS_FOR, TRANSFER_TAX, demandFor, designForecast, hotelCo, hotelDemand, propertyCo, type BestUse, type BuildingKind, type LandPlot } from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { SightNote } from "../components/SightNote";
import { usd0 } from "../lib/format";
import { Icon, type Tone } from "../ui/Icon";
import { BuyHotelLand, hotelIdeas } from "./HotelPlace";
import { DemandCard, KIND_LOOK } from "./PropertyPlace";
import { DemandBar, Empty, Glance, Head, Item, Seg, goodBad, plural, sentence, usdShort } from "./parts";

const USE: Record<BestUse, { label: string; icon: string; tone: Tone }> = { office: { label: "Offices", ...KIND_LOOK.office }, residential: { label: "Homes", ...KIND_LOOK.residential }, mall: { label: "Shops", ...KIND_LOOK.mall }, hotel: { label: "Hotel", icon: "hotel", tone: "violet" } };
const people = (n: number) => `${(n / 1000).toFixed(1)}k`;

export function PlotPlace({ plotId }: { plotId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), plot = game.landPlots.find((p) => p.id === plotId), back = () => open({ kind: "land" });
  if (!plot) return <PlaceFrame title="Land" onBack={back}><Empty icon="land" title="This plot has been sold" /></PlaceFrame>;
  const d = game.districts[plot.districtId]!, both = !!hotelCo(game);
  return (
    <PlaceFrame title={plot.address} subtitle={`${d.name}, ${CITIES[plot.city].name}`} icon="land" footer={<div className={both ? "pg-two" : ""}><BuyLand plotId={plot.id} price={plot.price} both={both} /><BuyHotelLand plot={plot} /></div>}>
      <Glance tone="green" items={[{ label: "Price", value: usdShort(plot.price), sub: `${usd0(Math.round(plot.price / plot.sizeM2))} a m²` }, { label: "Size", value: `${plot.sizeM2.toLocaleString("en-US")} m²`, sub: `for sale ${plural(plot.weeksLeft, "week")}` }, { label: "People passing", value: people(d.footfall), sub: "a day" }]} />
      <section className="stack">
        <Ideas plot={plot} />
        <SightNote spot={plot} note="Shops here can ask more rent, homes and offices a little" />
        <DemandCard districtId={plot.districtId} />
        <div className="card"><Head icon="hotel" tone="violet">For a hotel</Head>{(() => { const h = hotelDemand(game, plot.districtId, 3); return <><DemandBar label="Travellers" d={h} /><p className="tiny muted">{sentence(h.why)}</p></>; })()}</div>
      </section>
    </PlaceFrame>
  );
}

/** What a simple project of each kind would earn here, best first: an idea before you buy. */
function Ideas({ plot }: { plot: LandPlot }) {
  const game = useApp((s) => s.game)!, price = plot.price + Math.round(plot.price * TRANSFER_TAX);
  const ideas = [
    ...(Object.keys(KINDS) as BuildingKind[]).map((kind) => {
      const layout = LAYOUTS_FOR[kind].map((l) => ({ l, sc: demandFor(game, plot.districtId, kind, l).score })).sort((x, y) => y.sc - x.sc)[0]!.l;
      const f = designForecast(game, { ...plot, price }, { kind, tier: 2, floors: kind === "mall" ? 2 : 6, modules: kind === "mall" ? [] : ["lift"], layout });
      return { ...KIND_LOOK[kind], name: LAYOUTS[layout].label, sub: `${plural(f.units, LAYOUTS[layout].unit)}, ${usdShort(f.total)} to build`, profit: f.profitYear, y: f.yieldPct };
    }),
    ...(game.hotelGroup ? hotelIdeas(game, plot).map(({ stars, f }) => ({ icon: "hotel", tone: "violet" as Tone, name: `Hotel, ${stars} stars`, sub: `${f.rooms} rooms, ${usdShort(f.total)} to build`, profit: f.profitYear, y: f.yieldPct })) : []),
  ].sort((a, b) => b.y - a.y);
  return (
    <div className="card">
      <Head icon="bulb" tone="gold">What it could earn a year</Head>
      <div className="lines pg-in">{ideas.map((x, i) => <Item key={x.name} icon={x.icon} tone={x.tone} title={<>{x.name}{i === 0 && x.profit > 0 && <> <span className="badge good">Best</span></>}</>} sub={x.sub} right={<span className={goodBad(x.profit)}>{usdShort(x.profit)}</span>} note={`${(x.y * 100).toFixed(1)}% yield`} />)}</div>
      <p className="tiny muted">Yield is the profit as a part of all you pay. Simple designs of 6 floors (malls 2, hotels 7); you draw your own after buying.</p>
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
          sub={<>{game.districts[p.districtId]?.name} · {p.sizeM2.toLocaleString("en-US")} m²<br /><Icon name="walk" size={13} /> {people(walk(p))} a day · suits {USE[p.bestUse].label.toLowerCase()}</>} right={usdShort(p.price)} note={`${usdShort(Math.round(p.price / p.sizeM2))} a m²`} />)}</div>
          : <Empty icon="land" title="No land for sale here">New plots come up every few weeks. Look in your other cities too.</Empty>}
      </section>
    </PlaceFrame>
  );
}

function BuyLand({ plotId, price, both }: { plotId: string; price: number; both: boolean }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = propertyCo(game), total = price + Math.round(price * TRANSFER_TAX), go = () => open({ kind: "property" });
  if (!e) return <button className="btn ghost" onClick={go}>{both ? "To build and let" : "Buy and build"}<span className="btn-sub">Start a property company first</span></button>;
  if (groupMoney(game) < total) return <button className="btn ghost" onClick={go}>{both ? "To build and let" : `You are ${usdShort(total - groupMoney(game))} short`}<span className="btn-sub">{both ? `${usdShort(total - groupMoney(game))} short` : "Put money in first"}</span></button>;
  return <button className="btn primary" onClick={() => { const id = `bld${game.nextId}`; if (act({ type: "buyLand", plotId })) open({ kind: "building", buildingId: id }); }}>{both ? "To build and let" : `Buy the land for ${usdShort(total)}`}<span className="btn-sub">{both ? `${usdShort(total)} from ${e.name}` : `With ${Math.round(TRANSFER_TAX * 100)}% transfer tax, paid by ${e.name}`}</span></button>;
}
