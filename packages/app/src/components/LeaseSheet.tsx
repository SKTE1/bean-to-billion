import { useMemo, useState } from "react";
import {
  BEAN_TIERS, CITIES, DECOR, MACHINES, STARTER_LOAN_MAX, forecastShop, maxSeats, openingCost,
  type BeanTier, type DecorTier, type Fitout, type Listing, type MachineTier,
} from "@b2b/engine";
import { useApp } from "../store";
import { pct, shopNameFor, usd0 } from "../lib/format";
import { Sparkline } from "./Sparkline";

export function LeaseSheet({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const game = useApp((s) => s.game)!;
  const queue = useApp((s) => s.queue);
  const company = game.entities[game.mainCompanyId]!;
  const d = game.districts[listing.districtId]!;
  const max = maxSeats(listing.sizeM2);
  const [fit, setFit] = useState<Fitout>({ machine: 2, decor: 1, seats: Math.min(max, 20), beanTier: "specialty" });
  const cost = openingCost(listing, fit);
  const forecast = useMemo(() => forecastShop(game, listing, fit), [game, listing, fit]);

  const buffer = 500_000; // keep $5k working capital
  const creditLeft = STARTER_LOAN_MAX - company.loans.reduce((s, l) => s + l.balance, 0);
  const loan = Math.ceil(Math.max(0, cost.grandTotal + buffer - company.ledger.cash) / 100_000) * 100_000;
  const affordable = loan <= creditLeft;
  const set = (p: Partial<Fitout>) => setFit({ ...fit, ...p });

  const sign = () => {
    const ds = [];
    if (loan > 0) ds.push({ type: "takeLoan" as const, amount: loan, years: 5 });
    ds.push({ type: "openShop" as const, listingId: listing.id, name: shopNameFor(game.companyName, listing.address), fitout: fit });
    queue(...ds);
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet safe-bottom" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="row between">
          <div>
            <h2>{listing.address.replace(/^\d+\s+/, "")}</h2>
            <div className="small muted">{d.name} · {listing.sizeM2} m² · {usd0(listing.rentPerWeek)}/wk rent · visibility {pct(listing.visibility)}</div>
          </div>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        <div className="block">
          <h3>Espresso machine</h3>
          <div className="seg">
            {([1, 2, 3] as MachineTier[]).map((m) => (
              <button key={m} className={fit.machine === m ? "on" : ""} onClick={() => set({ machine: m })}>
                {MACHINES[m].label.replace(" espresso", "")}<small>{MACHINES[m].drinksPerHour}/h · {usd0(Math.round(MACHINES[m].cost * Math.sqrt(CITIES[listing.city].constructionIndex)) * 100)}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="block">
          <h3>Interior</h3>
          <div className="seg">
            {([0, 1, 2, 3] as DecorTier[]).map((t) => (
              <button key={t} className={fit.decor === t ? "on" : ""} onClick={() => set({ decor: t })}>
                {DECOR[t].label}<small>{usd0(Math.round(DECOR[t].costPerM2 * CITIES[listing.city].constructionIndex) * 100)}/m²</small>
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
          {loan > 0 && <div className="small muted">{affordable ? `Includes a ${usd0(loan)} bank loan (5 yrs)` : `Needs ${usd0(loan)} credit — you have ${usd0(Math.max(0, creditLeft))} left`}</div>}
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

        <button className="btn primary" disabled={!affordable} onClick={sign}>
          Sign lease · {usd0(cost.grandTotal)}
          <span className="btn-sub">Opens {2} weeks after signing</span>
        </button>
      </div>
    </div>
  );
}
