import { useMemo, useState } from "react";
import {
  BEAN_TIERS, CITIES, RESTAURANT_MIN_M2, DECOR, DISTRICT_TEMPLATES, MACHINES, chainStoresIn, forecastShop, maxSeats, openingCost, rivalCount,
  type BeanTier, type DecorTier, type Fitout, type Listing, type MachineTier,
} from "@b2b/engine";
import { useApp } from "../store";
import { pct, shopNameFor, usd0 } from "../lib/format";
import { Sparkline } from "../components/Sparkline";
import { PlaceFrame } from "../components/PlaceFrame";
import { coverShortfall } from "../lib/group";

export function LeasePlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!;
  const listing = game.listings.find((l) => l.id === listingId);
  if (!listing) return <PlaceFrame title="Property"><p className="small muted">This property is no longer on the market.</p></PlaceFrame>;
  return <LeaseDesigner listing={listing} />;
}

function LeaseDesigner({ listing }: { listing: Listing }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const company = game.entities[game.mainCompanyId]!;
  const d = game.districts[listing.districtId]!;
  const ci = CITIES[listing.city].constructionIndex;
  const max = maxSeats(listing.sizeM2);
  const [fit, setFit] = useState<Fitout>({ machine: 2, decor: 1, seats: Math.min(max, 20), beanTier: "specialty" });
  const cost = openingCost(listing, fit);
  const forecast = useMemo(() => forecastShop(game, listing, fit), [game, listing, fit]);
  const cash = company.ledger.cash;
  const affordable = cash >= cost.grandTotal;
  // Money elsewhere in the group (restaurants, hotels, credit line) can cover the gap in one tap.
  const cover = affordable ? null : coverShortfall(game, cost.grandTotal - cash);
  const set = (p: Partial<Fitout>) => setFit({ ...fit, ...p });
  const tmpl = DISTRICT_TEMPLATES[d.kind];
  const passers = Math.round(d.footfall * (0.6 + 0.6 * listing.visibility));
  const rentMonth = Math.round((listing.rentPerWeek * 52) / 12);
  const topSegments = Object.entries(tmpl.segmentMix).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);

  const sign = () => {
    if (act({ type: "openShop", listingId: listing.id, name: shopNameFor(game.companyName, listing.address), fitout: fit })) open(null);
  };

  return (
    <PlaceFrame
      title={listing.address}
      subtitle={`${d.name} · ${listing.sizeM2} m² · ${usd0(listing.rentPerWeek)}/wk · visibility ${pct(listing.visibility)}`}
      icon="🔑"
      footer={affordable ? (
        <button className="btn primary" onClick={sign}>
          Sign lease · {usd0(cost.grandTotal)}
          <span className="btn-sub">Paid now · opens in 2 weeks · {usd0(cash - cost.grandTotal)} cash left</span>
        </button>
      ) : cover ? (
        <button className="btn primary" onClick={() => { if (act(...cover.decisions, { type: "openShop", listingId: listing.id, name: shopNameFor(game.companyName, listing.address), fitout: fit })) open(null); }}>
          Sign lease · {usd0(cost.grandTotal)}
          <span className="btn-sub">Your coffee company has {usd0(cash)}: {cover.label}</span>
        </button>
      ) : (
        <button className="btn ghost" onClick={() => open({ kind: "bank" })}>
          Not enough cash · {usd0(cost.grandTotal - cash)} short
          <span className="btn-sub">The coffee company pays the lease. Visit the bank for a loan, or choose a cheaper fit-out</span>
        </button>
      )}
    >
      <div className="stack">
        {game.dining && listing.sizeM2 >= RESTAURANT_MIN_M2 && <button className="btn" onClick={() => open({ kind: "newRestaurant", listingId: listing.id })}>🍽️ Open a restaurant here instead</button>}
        <div className="lease-dash">
          <div className="big"><small>Foot traffic</small><b>{(passers / 1000).toFixed(1)}k</b><small>people/day past the door</small></div>
          <div><small>Rent</small><b>{usd0(rentMonth)}</b><small>per month</small></div>
          <div><small>Rival cafés</small><b>{rivalCount(game, d.id)}</b><small>{chainStoresIn(game, d.id).length ? `${chainStoresIn(game, d.id).reduce((a, x) => a + x.count, 0)} from chains` : `in ${d.name}`}</small></div>
          <div><small>Visibility</small><b>{pct(listing.visibility)}</b><small>{listing.prime ? "prime corner" : listing.visibility > 0.65 ? "main street" : "side street"}</small></div>
          <div><small>Size</small><b>{listing.sizeM2} m²</b><small>max {max} seats</small></div>
          <div className="wide"><small>Who walks here</small><b className="segs">{topSegments.join(" · ")}</b></div>
        </div>
        <div className="block">
          <h3>Espresso machine</h3>
          <div className="seg">
            {([1, 2, 3] as MachineTier[]).map((m) => (
              <button key={m} className={fit.machine === m ? "on" : ""} onClick={() => set({ machine: m })}>
                {MACHINES[m].label.replace(" espresso", "")}<small>{MACHINES[m].drinksPerHour}/h · {usd0(Math.round(MACHINES[m].cost * Math.sqrt(ci)) * 100)}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="block">
          <h3>Interior</h3>
          <div className="seg">
            {([0, 1, 2, 3] as DecorTier[]).map((t) => (
              <button key={t} className={fit.decor === t ? "on" : ""} onClick={() => set({ decor: t })}>
                {DECOR[t].label}<small>{usd0(Math.round(DECOR[t].costPerM2 * ci) * 100)}/m²</small>
              </button>
            ))}
          </div>
        </div>

        <div className="row between">
          <h3>Seats</h3>
          <div className="row">
            <button className="step" onClick={() => set({ seats: Math.max(0, fit.seats - 2) })}>−</button>
            <span className="price">{fit.seats}</span>
            <button className="step" onClick={() => set({ seats: Math.min(max, fit.seats + 2) })}>+</button>
            <span className="tiny muted">max {max}</span>
          </div>
        </div>

        <div className="block">
          <h3>Beans</h3>
          <div className="seg">
            {(Object.keys(BEAN_TIERS) as BeanTier[]).map((t) => (
              <button key={t} className={fit.beanTier === t ? "on" : ""} onClick={() => set({ beanTier: t })}>
                {BEAN_TIERS[t].label}<small>${BEAN_TIERS[t].costPerKg}/kg</small>
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="row between small"><span className="muted">Interior fit-out</span><span>{usd0(cost.interior)}</span></div>
          <div className="row between small"><span className="muted">Seating</span><span>{usd0(cost.seats)}</span></div>
          <div className="row between small"><span className="muted">Equipment</span><span>{usd0(cost.equipment)}</span></div>
          <div className="row between small"><span className="muted">Rent deposit</span><span>{usd0(cost.deposit)}</span></div>
          <div className="row between"><b>Total upfront</b><b>{usd0(cost.grandTotal)}</b></div>
        </div>

        <div className="card">
          <div className="row between"><b>Forecast</b><span className="tiny muted">neutral crew, city-norm prices, before tax</span></div>
          <Sparkline values={forecast.cumulative} />
          <div className="kpi-grid three">
            <div><span>{forecast.steadyVisitsPerDay}</span><small>guests/day after 1 yr</small></div>
            <div><span className={forecast.steadyProfit >= 0 ? "pos" : "neg"}>{usd0(forecast.steadyProfit)}</span><small>profit/week then</small></div>
            <div><span>{forecast.paybackWeek ? `${forecast.paybackWeek} wks` : "> 1 yr"}</span><small>payback</small></div>
          </div>
          <p className="tiny muted">Estimates only — your prices, staff, rivals and events will change the outcome.</p>
        </div>
      </div>
    </PlaceFrame>
  );
}
