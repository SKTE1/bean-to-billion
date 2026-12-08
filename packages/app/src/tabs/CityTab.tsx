import { useState } from "react";
import { CITIES, forecastShop, maxSeats, openingCost, type Fitout, type Listing } from "@b2b/engine";
import { useApp } from "../store";
import { usd0, pct } from "../lib/format";
import { LeaseSheet } from "../components/LeaseSheet";

const standardFit = (l: Listing): Fitout => ({ machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" });

export function CityTab() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const unqueue = useApp((s) => s.unqueue);
  const [open, setOpen] = useState<Listing | null>(null);
  const city = CITIES[game.startCity];
  const queued = new Set(pending.flatMap((d) => (d.type === "openShop" ? [d.listingId] : [])));
  const listings = game.listings.filter((l) => l.city === game.startCity).sort((a, b) => a.rentPerWeek - b.rentPerWeek);

  return (
    <section className="stack">
      <h2>{city.flag} {city.name} properties</h2>
      <p className="tiny muted">Listings stay up for a few weeks — then someone else takes them. Tap one to design your café and see a forecast.</p>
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
            <div className="small muted">{d.name} · {d.kind.replace("_", " ")} · {l.sizeM2} m²</div>
            <dl className="stats">
              <div><dt>Rent</dt><dd>{usd0(l.rentPerWeek)}/wk</dd></div>
              <div><dt>Visibility</dt><dd>{pct(l.visibility)}</dd></div>
              <div><dt>Foot traffic</dt><dd>{(d.footfall / 1000).toFixed(1)}k/day</dd></div>
              <div><dt>Rival cafés</dt><dd>{d.competitors}</dd></div>
              <div><dt>From</dt><dd>{usd0(cost.grandTotal)}</dd></div>
              <div><dt>Est. profit</dt><dd className={f.steadyProfit >= 0 ? "pos" : "neg"}>{usd0(f.steadyProfit)}/wk</dd></div>
            </dl>
            <div className="small muted">Listed for {l.weeksLeft} more week{l.weeksLeft === 1 ? "" : "s"}</div>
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
