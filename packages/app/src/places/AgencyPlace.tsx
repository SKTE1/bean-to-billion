import { CITIES, forecastShop, maxSeats, openingCost, type Fitout, type Listing } from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { pct, usd0 } from "../lib/format";

const standardFit = (l: Listing): Fitout => ({ machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" });

export function AgencyPlace() {
  const game = useApp((s) => s.game)!;
  const city = useApp((s) => s.viewCity) ?? game.startCity;
  const open = useApp((s) => s.open);
  const pending = useApp((s) => s.pending);
  const queued = new Set(pending.flatMap((d) => (d.type === "openShop" ? [d.listingId] : [])));
  const listings = game.listings.filter((l) => l.city === city).sort((a, b) => a.rentPerWeek - b.rentPerWeek);
  return (
    <PlaceFrame title="Coffee premises" subtitle={`${listings.length} shop units for lease in ${CITIES[city].name}`} icon="🔑">
      <section className="stack">
        <p className="tiny muted">Listings stay up a few weeks — then someone else takes them. Prime spots are rare and go fast.</p>
        {listings.map((l) => {
          const d = game.districts[l.districtId]!;
          const f = forecastShop(game, l, standardFit(l));
          return (
            <button key={l.id} className={`card listing tap ${l.prime ? "prime" : ""}`} onClick={() => open({ kind: "lease", listingId: l.id })}>
              <div className="row between"><strong>{l.address}</strong>{l.prime ? <span className="badge">PRIME</span> : queued.has(l.id) ? <span className="badge">QUEUED</span> : <span className="chev">›</span>}</div>
              <div className="small muted left">{d.name} · {l.sizeM2} m² · visibility {pct(l.visibility)} · {l.weeksLeft} wk left</div>
              <dl className="stats">
                <div><dt>Rent</dt><dd>{usd0(l.rentPerWeek)}/wk</dd></div>
                <div><dt>From</dt><dd>{usd0(openingCost(l, standardFit(l)).grandTotal)}</dd></div>
                <div><dt>Foot traffic</dt><dd>{(d.footfall / 1000).toFixed(1)}k/day</dd></div>
                <div><dt>Est. profit</dt><dd className={f.steadyProfit >= 0 ? "pos" : "neg"}>{usd0(f.steadyProfit)}/wk</dd></div>
              </dl>
            </button>
          );
        })}
      </section>
    </PlaceFrame>
  );
}
