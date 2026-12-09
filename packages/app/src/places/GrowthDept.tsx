import { CITIES, DECOR, GROWTH_TIERS, MACHINES, growthHqCity, growthWeeklyCost, type GrowthTier } from "@b2b/engine";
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
        <p className="tiny muted">An expansion advisor scouts properties, plans the fit-out and tells you what a new café should earn. One tap to approve. Cheap advisors guess — and can talk you into a bad street.</p>
      </div>

      {go && (
        <div className="card highlight">
          <div className="row between"><strong>{go.name}</strong><span className="badge">{GROWTH_TIERS[go.tier].label}</span></div>
          <p className="tiny muted">{GROWTH_TIERS[go.tier].pitch}</p>
          <div className="row between small"><span className="muted">Salary</span><span>{usd0(growthWeeklyCost(game, go.tier))}/wk</span></div>
          <div className="row between small"><span className="muted">Scouts</span><span>{GROWTH_TIERS[go.tier].scope === "hq" ? CITIES[growthHqCity(game)].name : "all your cities"}</span></div>
          <div className="row between small"><span className="muted">Next proposal</span><span>{game.proposals.length >= 3 ? "inbox full (3)" : go.nextProposalWeek <= game.week ? "this week" : `week ${go.nextProposalWeek + 1}`}</span></div>
          <button className="mini" onClick={() => { if (confirm(`Let ${go.name} go?`)) act({ type: "fireGrowthOfficer" }); }}>Let go</button>
        </div>
      )}

      {go && <h3>Proposals</h3>}
      {go && game.proposals.length === 0 && <p className="small muted">No plans on the table yet.</p>}
      {game.proposals.map((p) => {
        const l = game.listings.find((x) => x.id === p.listingId);
        return (
          <div key={p.id} className="card">
            <div className="row between"><strong>{p.note.split(" · ")[0]}</strong><span className={`badge ${p.confidence === "low" ? "warn" : ""}`}>{p.confidence} confidence</span></div>
            <p className="tiny muted">{CITIES[p.city].flag} {p.note} · {MACHINES[p.fitout.machine].label} · {DECOR[p.fitout.decor].label} · {p.fitout.seats} seats</p>
            <div className="rival-stats tiny">
              <div><small>Upfront</small><b>{usd0(p.upfront)}</b></div>
              <div><small>Est./week</small><b className="pos">{usd0(p.estWeeklyProfit)}</b></div>
              <div><small>Guests</small><b>{p.estVisitsPerDay}/d</b></div>
              <div><small>Payback</small><b>{p.estPaybackWeeks ? `${Math.round(p.estPaybackWeeks / 4.3)} mo` : "—"}</b></div>
              <div><small>Listed</small><b>{l ? `${l.weeksLeft} wk` : "gone"}</b></div>
            </div>
            <div className="row">
              <button className="mini dark" disabled={cash < p.upfront} onClick={() => act({ type: "approveProposal", proposalId: p.id })}>Approve · {usd0(p.upfront)}</button>
              {l && <button className="mini" onClick={() => open({ kind: "lease", listingId: l.id })}>Check it myself</button>}
              <button className="mini" onClick={() => act({ type: "dismissProposal", proposalId: p.id })}>Not now</button>
            </div>
            {cash < p.upfront && <p className="tiny muted">You need {usd0(p.upfront - cash)} more cash — see the bank.</p>}
          </div>
        );
      })}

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
