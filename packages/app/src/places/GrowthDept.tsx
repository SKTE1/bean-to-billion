import { CITIES, DECOR, GROWTH_TIERS, MACHINES, growthMissChance, growthWeeklyCost, proposalBudget, type GrowthTier, type Proposal } from "@b2b/engine";
import { useApp } from "../store";
import { usd0 } from "../lib/format";

const TIERS: GrowthTier[] = ["junior", "senior", "partner"];

/** Growth Officer: hire an expansion advisor and approve their proposals. */
export function GrowthDept() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const go = game.growthOfficer;
  const cash = game.entities[game.mainCompanyId]!.ledger.cash;

  return (
    <section className="stack">
      <div className="card">
        <strong>Growth Officer</strong>
        <p className="tiny muted">An expansion advisor looks across the whole group — cafés, new cities, restaurants, buildings and hotels — and pitches the best plan they can find, with what it should earn. Their numbers are usually close, but now and then they are badly wrong (mostly too rosy). Better and more experienced advisors miss less often. Check before you sign.</p>
      </div>

      {go && (
        <div className="card highlight">
          <div className="row between"><strong>{go.name}</strong><span className="badge">{GROWTH_TIERS[go.tier].label}</span></div>
          <p className="tiny muted">{GROWTH_TIERS[go.tier].pitch}</p>
          <div className="row between small"><span className="muted">Salary</span><span>{usd0(growthWeeklyCost(game, go.tier))}/wk</span></div>
          <div className="row between small"><span className="muted">Scouts</span><span>the whole group, every city</span></div>
          <div className="row between small"><span className="muted">Experience</span><span>{expLabel(game.week - go.hiredWeek)}</span></div>
          <div className="row between small"><span className="muted">Badly wrong</span><span>about 1 plan in {Math.max(2, Math.round(1 / Math.max(0.01, growthMissChance(game))))}</span></div>
          <div className="row between small"><span className="muted">Next proposal</span><span>{game.proposals.length >= 3 ? "inbox full (3)" : go.nextProposalWeek <= game.week ? "this week" : `week ${go.nextProposalWeek + 1}`}</span></div>
          <button className="mini" onClick={() => { if (confirm(`Let ${go.name} go?`)) act({ type: "fireGrowthOfficer" }); }}>Let go</button>
        </div>
      )}

      {go && <h3>Proposals</h3>}
      {go && game.proposals.length === 0 && <p className="small muted">No plans on the table yet.</p>}
      {game.proposals.map((p) => <ProposalCard key={p.id} p={p} />)}

      <h3>{go ? "Change advisor" : "Hire an advisor"}</h3>
      {TIERS.filter((t) => t !== go?.tier).map((t) => {
        const cost = growthWeeklyCost(game, t);
        return (
          <div key={t} className="card">
            <div className="row between"><strong>{GROWTH_TIERS[t].label}</strong><span>{usd0(cost)}/wk</span></div>
            <p className="tiny muted">{GROWTH_TIERS[t].pitch}</p>
            <button className="btn primary" disabled={cash < cost * 2} onClick={() => act({ type: "hireGrowthOfficer", tier: t })}>
              Hire<span className="btn-sub">{usd0(cost * 2)} signing fee now · {usd0(cost)} per week</span>
            </button>
          </div>
        );
      })}
    </section>
  );
}

const expLabel = (weeks: number) => weeks < 8 ? "new in the job" : weeks < 52 ? `${Math.round(weeks / 4.3)} months` : `${(weeks / 52).toFixed(1)} years`;

const KIND_ICON: Record<NonNullable<Proposal["kind"]>, string> = { cafe: "☕", city: "✈️", restaurant: "🍽️", building: "🏢", hotel: "🏨", found: "🚀" };

/** One plan from the advisor, whatever part of the group it is for. */
function ProposalCard({ p }: { p: Proposal }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const kind = p.kind ?? "cafe";
  const budget = proposalBudget(game, p);
  const payer = game.entities[p.payerId ?? game.mainCompanyId];
  const fromGroup = payer && payer.ledger.cash < p.upfront && budget >= p.upfront;
  const listing = game.listings.find((x) => x.id === p.listingId);
  const gone = (kind === "cafe" || kind === "restaurant") && !listing
    || kind === "building" && !game.property?.listings.some((x) => x.id === p.buildingListingId)
    || kind === "hotel" && !game.landPlots.some((x) => x.id === p.plotId);
  const check = (): (() => void) | null => {
    switch (kind) {
      case "cafe": return listing ? () => open({ kind: "lease", listingId: listing.id }) : null;
      case "restaurant": return listing ? () => open({ kind: "newRestaurant", listingId: listing.id }) : null;
      case "building": return p.buildingListingId ? () => open({ kind: "buildingListing", listingId: p.buildingListingId! }) : null;
      case "hotel": return p.plotId ? () => open({ kind: "plot", plotId: p.plotId! }) : null;
      case "city": return () => open({ kind: "agency" });
      case "found": return () => open({ kind: p.sector === "dining" ? "dining" : p.sector === "property" ? "property" : p.sector === "hotels" ? "hotels" : "ai" });
    }
  };
  const look = check();
  const title = p.title ?? p.note.split(" · ")[0];
  return (
    <div className="card">
      <div className="row between"><strong>{KIND_ICON[kind]} {title}</strong>{kind !== "found" && <span className={`badge ${p.confidence === "low" ? "warn" : ""}`}>{p.confidence} confidence</span>}</div>
      <p className="tiny muted">
        {CITIES[p.city].flag} {p.note}
        {(kind === "cafe" || kind === "city") && <> · {MACHINES[p.fitout.machine].label} · {DECOR[p.fitout.decor].label} · {p.fitout.seats} seats</>}
        {payer && kind !== "found" && <> · paid by {payer.name}</>}
      </p>
      {kind !== "found" && (
        <div className="rival-stats tiny">
          <div><small>Upfront</small><b>{usd0(p.upfront)}</b></div>
          <div><small>Est./week</small><b className="pos">{usd0(p.estWeeklyProfit)}</b></div>
          {p.estVisitsPerDay > 0 && <div><small>{kind === "restaurant" ? "Covers" : "Guests"}</small><b>{p.estVisitsPerDay}/d</b></div>}
          <div><small>Payback</small><b>{p.estPaybackWeeks ? p.estPaybackWeeks > 104 ? `${(p.estPaybackWeeks / 52).toFixed(1)} yr` : `${Math.round(p.estPaybackWeeks / 4.3)} mo` : "—"}</b></div>
          {listing && <div><small>Listed</small><b>{listing.weeksLeft} wk</b></div>}
        </div>
      )}
      {gone ? (
        <>
          <p className="tiny muted">Someone else took this one.</p>
          <div className="row"><button className="mini" onClick={() => act({ type: "dismissProposal", proposalId: p.id })}>Remove</button></div>
        </>
      ) : (
        <>
          <div className="row">
            {kind !== "found" && <button className="mini dark" disabled={budget < p.upfront} onClick={() => act({ type: "approveProposal", proposalId: p.id })}>Approve · {usd0(p.upfront)}</button>}
            {look && <button className="mini" onClick={look}>{kind === "found" ? "Have a look" : "Check it myself"}</button>}
            <button className="mini" onClick={() => act({ type: "dismissProposal", proposalId: p.id })}>Not now</button>
          </div>
          {kind !== "found" && budget < p.upfront && <p className="tiny muted">The group can free up {usd0(budget)}; you need {usd0(p.upfront - budget)} more — see the bank.</p>}
          {fromGroup && <p className="tiny muted">{payer!.name} holds {usd0(payer!.ledger.cash)}; the rest comes from the group (other companies first, then the credit line).</p>}
        </>
      )}
    </div>
  );
}
