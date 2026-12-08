import { CITIES, STARTER_LOAN_MAX, maxSeats, openingCost, type Fitout, type Listing } from "@b2b/engine";
import { useApp } from "../store";
import { usd0, pct, shopNameFor } from "../lib/format";

const standardFit = (l: Listing): Fitout => ({ machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" });

export function CityTab() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const unqueue = useApp((s) => s.unqueue);
  const company = game.entities[game.mainCompanyId]!;
  const cash = company.ledger.cash;
  const city = CITIES[game.startCity];
  const queuedOpen = pending.find((d) => d.type === "openShop");
  const listings = [...game.listings].filter((l) => l.city === game.startCity).sort((a, b) => a.rentPerWeek - b.rentPerWeek);
  const creditLeft = STARTER_LOAN_MAX - company.loans.reduce((s, l) => s + l.balance, 0);

  return (
    <section className="stack">
      <h2>{city.flag} {city.name} properties</h2>
      <p className="tiny muted">Listings stay up for a few weeks. Fit-out shown is the standard package (2-group machine, cosy decor, specialty beans). Full fit-out designer arrives in M2.</p>
      {listings.map((l) => {
        const d = game.districts[l.districtId]!;
        const cost = openingCost(l, standardFit(l));
        const shortfall = Math.max(0, cost.grandTotal + 500_000 - cash);
        const loan = Math.ceil(shortfall / 100_000) * 100_000;
        const affordable = loan <= creditLeft;
        const queued = queuedOpen?.type === "openShop" && queuedOpen.listingId === l.id;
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
              <div><dt>Fit-out</dt><dd>{usd0(cost.total)}</dd></div>
              <div><dt>Deposit</dt><dd>{usd0(cost.deposit)}</dd></div>
            </dl>
            <div className="small muted">Listed for {l.weeksLeft} more week{l.weeksLeft === 1 ? "" : "s"}</div>
            {queued ? (
              <button className="btn ghost" onClick={() => unqueue((x) => x.type === "openShop" || x.type === "takeLoan")}>Queued — tap to cancel</button>
            ) : (
              <button
                className="btn primary"
                disabled={!affordable || !!queuedOpen}
                onClick={() => {
                  const ds = [];
                  if (loan > 0) ds.push({ type: "takeLoan" as const, amount: loan, years: 5 });
                  ds.push({ type: "openShop" as const, listingId: l.id, name: shopNameFor(game.companyName, l.address), fitout: standardFit(l) });
                  queue(...ds);
                }}
              >
                Sign lease · {usd0(cost.grandTotal)}
                {loan > 0 && <span className="btn-sub">{affordable ? `incl. ${usd0(loan)} bank loan` : "Too expensive for your credit"}</span>}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
