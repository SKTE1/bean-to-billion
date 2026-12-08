import { useState } from "react";
import { CITIES, forecastShop, maxSeats, openingCost, type Fitout, type Listing } from "@b2b/engine";
import { useApp } from "../store";
import { usd0, pct } from "../lib/format";
import { LeaseSheet } from "../components/LeaseSheet";
import { CityMap } from "../components/CityMap";

const standardFit = (l: Listing): Fitout => ({ machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" });

export function CityTab() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const unqueue = useApp((s) => s.unqueue);
  const selectShop = useApp((s) => s.selectShop);
  const setTab = useApp((s) => s.setTab);
  const [open, setOpen] = useState<Listing | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const city = CITIES[game.startCity];
  const queued = new Set(pending.flatMap((d) => (d.type === "openShop" ? [d.listingId] : [])));
  const listings = game.listings
    .filter((l) => l.city === game.startCity && (!district || l.districtId === district))
    .sort((a, b) => a.rentPerWeek - b.rentPerWeek);
  const sel = district ? game.districts[district] : null;

  return (
    <section className="stack">
      <h2>{city.flag} {city.name}</h2>
      <div className="map-wrap">
        <CityMap game={game} city={game.startCity} selected={district} onSelectDistrict={setDistrict}
          onListing={setOpen} onShop={(s) => { selectShop(s.id); setTab("shop"); }} />
        <div className="legend tiny">
          <span><i className="dot black" /> for lease</span>
          <span><i className="dot gold" /> prime</span>
          <span>☕ your café</span>
        </div>
      </div>

      {sel ? (
        <div className="card">
          <div className="row between"><strong>{sel.name}</strong><button className="link" onClick={() => setDistrict(null)}>All districts</button></div>
          <dl className="stats">
            <div><dt>Type</dt><dd>{sel.kind.replace("_", " ")}</dd></div>
            <div><dt>Foot traffic</dt><dd>{(sel.footfall / 1000).toFixed(1)}k/day</dd></div>
            <div><dt>Rival cafés</dt><dd>{sel.competitors}</dd></div>
            <div><dt>Rent level</dt><dd>{Math.round(sel.rentMultiplier * 100)}%</dd></div>
          </dl>
        </div>
      ) : (
        <p className="tiny muted">Tap a district to filter, a pin to design your café. Listings stay up a few weeks — then someone else takes them.</p>
      )}

      {listings.length === 0 && <p className="small muted">Nothing for lease here right now. New listings appear every week.</p>}
      {listings.map((l) => {
        const d = game.districts[l.districtId]!;
        const cost = openingCost(l, standardFit(l));
        const f = forecastShop(game, l, standardFit(l));
        const isQueued = queued.has(l.id);
        return (
          <div key={l.id} className={`card listing ${l.prime ? "prime" : ""}`}>
            <div className="row between">
              <strong>{l.address}</strong>
              {l.prime && <span className="badge">PRIME</span>}
            </div>
            <div className="small muted">{d.name} · {l.sizeM2} m² · visibility {pct(l.visibility)} · {l.weeksLeft} wk left</div>
            <dl className="stats">
              <div><dt>Rent</dt><dd>{usd0(l.rentPerWeek)}/wk</dd></div>
              <div><dt>From</dt><dd>{usd0(cost.grandTotal)}</dd></div>
              <div><dt>Foot traffic</dt><dd>{(d.footfall / 1000).toFixed(1)}k/day</dd></div>
              <div><dt>Est. profit</dt><dd className={f.steadyProfit >= 0 ? "pos" : "neg"}>{usd0(f.steadyProfit)}/wk</dd></div>
            </dl>
            {isQueued ? (
              <button className="btn ghost" onClick={() => unqueue((x) => (x.type === "openShop" && x.listingId === l.id) || x.type === "takeLoan")}>Queued — tap to cancel</button>
            ) : (
              <button className="btn primary" onClick={() => setOpen(l)}>Design & lease</button>
            )}
          </div>
        );
      })}
      {open && <LeaseSheet listing={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
