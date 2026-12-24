import { CITIES, type BestUse, type DistrictKind, type LandPlot } from "@b2b/engine";
import { useApp } from "../store";
import { KINDS, LAYOUTS, LAYOUTS_FOR, TRANSFER_TAX, demandFor, designForecast, propertyCo, type BuildingKind } from "@b2b/engine";
import { DemandCard } from "./PropertyPlace";
import { BuyHotelLand, HotelIdea } from "./HotelPlace";
import { PlaceFrame } from "../components/PlaceFrame";
import { SightNote } from "../components/SightNote";
import { usd0 } from "../lib/format";

export const USE_INFO: Record<BestUse, { label: string; icon: string; why: string }> = {
  office: { label: "Office building", icon: "🏢", why: "Business district: companies pay top rent for desks near transport and clients." },
  residential: { label: "Apartments", icon: "🏘️", why: "Families and students want homes here; steady rents and low vacancy." },
  mall: { label: "Shopping mall", icon: "🛍️", why: "Huge foot traffic on the shopping street keeps shop units full." },
  hotel: { label: "Hotel", icon: "🏨", why: "Tourists flock to the old town; rooms sell at premium nightly rates." },
};

/** How well each project fits a district (0..1). */
const FIT: Record<DistrictKind, Record<BestUse, number>> = {
  business: { office: 1, hotel: 0.6, mall: 0.45, residential: 0.35 },
  shopping: { mall: 1, hotel: 0.6, office: 0.5, residential: 0.4 },
  old_town: { hotel: 1, residential: 0.6, mall: 0.5, office: 0.4 },
  residential: { residential: 1, mall: 0.45, hotel: 0.3, office: 0.3 },
  university: { residential: 1, office: 0.45, mall: 0.4, hotel: 0.35 },
};

export function PlotPlace({ plotId }: { plotId: string }) {
  const game = useApp((s) => s.game)!;
  const city = useApp((s) => s.viewCity) ?? game.startCity;
  const plot = game.landPlots.find((p) => p.id === plotId);
  if (!plot) return <PlaceFrame title="Land"><p className="small muted">This plot has been sold.</p></PlaceFrame>;
  const d = game.districts[plot.districtId]!;
  return (
    <PlaceFrame title={plot.address} subtitle={`${d.name} · ${plot.sizeM2.toLocaleString("en-US")} m² of land`} icon="🏗️"
      footer={<div className="stack" style={{ gap: 8 }}><BuyLand plotId={plot.id} price={plot.price} /><BuyHotelLand plot={plot} /></div>}>
      <section className="stack">
        <SightNote spot={plot} note="Shops here can ask more rent, homes and offices a little" />
        <QuickIdeas plot={plot} />
        <HotelIdea plot={plot} />
        <div className="card">
          <div className="row between small"><span className="muted">Asking price</span><b>{usd0(plot.price)}</b></div>
          <div className="row between small"><span className="muted">Per m²</span><span>{usd0(Math.round(plot.price / plot.sizeM2))}</span></div>
          <div className="row between small"><span className="muted">On the market for</span><span>{plot.weeksLeft} more week{plot.weeksLeft === 1 ? "" : "s"}</span></div>
          <div className="row between small"><span className="muted">District foot traffic</span><span>{(d.footfall / 1000).toFixed(1)}k/day</span></div>
        </div>
        <DemandCard districtId={plot.districtId} />
      </section>
    </PlaceFrame>
  );
}

export function LandListPlace() {
  const game = useApp((s) => s.game)!;
  const city = useApp((s) => s.viewCity) ?? game.startCity;
  const open = useApp((s) => s.open);
  const plots: LandPlot[] = game.landPlots.filter((p) => p.city === city);
  return (
    <PlaceFrame title="Development land" subtitle={`${plots.length} plots for sale in ${CITIES[city].name}`} icon="🏗️">
      <section className="stack">
        <p className="tiny muted">Build offices, apartments, malls or hotels to rent out. Buy them with your property company (🏢 Property pin).</p>
        {plots.map((p) => (
          <button key={p.id} className="card tap" onClick={() => open({ kind: "plot", plotId: p.id })}>
            <div className="row between"><strong>{p.address}</strong><span className="chev">›</span></div>
            <div className="small muted left">{game.districts[p.districtId]?.name} · {p.sizeM2.toLocaleString("en-US")} m² · best: {USE_INFO[p.bestUse].icon} {USE_INFO[p.bestUse].label}</div>
            <div className="row between small"><span className="muted">Asking price</span><b>{usd0(p.price)}</b></div>
          </button>
        ))}
      </section>
    </PlaceFrame>
  );
}

function BuyLand({ plotId, price }: { plotId: string; price: number }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const e = propertyCo(game);
  const total = price + Math.round(price * TRANSFER_TAX);
  if (!e) return <button className="btn ghost" onClick={() => open({ kind: "property" })}>Buy & develop<span className="btn-sub">Found a property company first (🏢 Property pin)</span></button>;
  if (e.ledger.cash < total) return <button className="btn ghost" onClick={() => open({ kind: "property" })}>{e.name} is {usd0(total - e.ledger.cash)} short<span className="btn-sub">Move money in from your coffee company</span></button>;
  return <button className="btn primary" onClick={() => { const id = `bld${game.nextId}`; if (act({ type: "buyLand", plotId })) open({ kind: "building", buildingId: id }); }}>Buy the land · {usd0(total)}<span className="btn-sub">Price + {Math.round(TRANSFER_TAX * 100)}% transfer tax, paid by {e.name}</span></button>;
}

/** What the best simple project of each kind would earn here: an idea before you buy. */
function QuickIdeas({ plot }: { plot: LandPlot }) {
  const game = useApp((s) => s.game)!;
  const price = plot.price + Math.round(plot.price * TRANSFER_TAX);
  const ideas = (Object.keys(KINDS) as BuildingKind[]).map((kind) => {
    const layout = LAYOUTS_FOR[kind].map((l) => ({ l, sc: demandFor(game, plot.districtId, kind, l).score })).sort((x, y) => y.sc - x.sc)[0]!.l;
    const floors = kind === "mall" ? 2 : 6;
    return { kind, layout, floors, f: designForecast(game, { ...plot, price }, { kind, tier: 2, floors, modules: kind === "mall" ? [] : ["lift"], layout }) };
  }).sort((a, b) => b.f.yieldPct - a.f.yieldPct);
  return (
    <div className="card highlight">
      <strong>💡 What it could earn</strong>
      <p className="tiny muted">Standard style, 6 floors (malls 2), land at {usd0(price)} with tax. Tune it after buying.</p>
      {ideas.map(({ kind, layout, f }, i) => (
        <div key={kind} className="row between small"><span>{i === 0 ? "⭐ " : ""}{KINDS[kind].icon} {LAYOUTS[layout].label}<br /><small className="muted">{f.units} units · build {usd0(f.total)} · demand {f.demand.label.toLowerCase()}</small></span>
          <span className="right"><b className={f.profitYear >= 0 ? "pos" : "neg"}>{usd0(f.profitYear)}/yr</b><br /><small className="muted">{(f.yieldPct * 100).toFixed(1)}% yield</small></span></div>
      ))}
    </div>
  );
}
