import { INVESTOR_KINDS, MIN_CONTROL, buyoutPrice, investorsLocked, stakeOf, valuation } from "@b2b/engine";
import { BoardCard } from "../components/BoardSheets";
import { useApp } from "../store";
import { usd0 } from "../lib/format";

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Who owns the company, what it's worth, investors, dividends and the board. */
export function OwnersDept() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const co = game.entities[game.mainCompanyId]!;
  const holding = game.entities[game.holdingId]!;
  const own = game.ownership;
  const v = valuation(game);
  const mine = stakeOf(co, game.holdingId);
  const locked = investorsLocked(game);

  return (
    <section className="stack">
      <BoardCard companyId={co.id} />
      <div className="card">
        <strong>Ownership</strong>
        <div className="row between small"><span>🏦 {holding.name}</span><span><b>{pct(mine)}</b></span></div>
        {own.investors.map((i) => <div key={i.id} className="row between small"><span>{INVESTOR_KINDS[i.kind].icon} {i.name}</span><span>{pct(stakeOf(co, i.id))}</span></div>)}
        <p className="tiny muted">Your holding owns {co.name.replace(/.$/, "")}. Dividends flow up to the holding; investors get their share. You always keep at least {pct(MIN_CONTROL)}, so you stay in control.</p>
        <div className="row between small"><span className="muted">Holding cash</span><span>{usd0(holding.ledger.cash)}</span></div>
      </div>

      <div className="card">
        <div className="row between"><strong>What {co.name} is worth</strong><span><b>{usd0(v.equity)}</b></span></div>
        {v.multiple > 0 ? (
          <>
            <div className="row between small"><span className="muted">EBITDA, last 12 months</span><span>{usd0(v.ebitda)}</span></div>
            <div className="row between small"><span className="muted">Multiple (higher when growing)</span><span>{v.multiple}×</span></div>
            <div className="row between small"><span className="muted">Revenue growth, last quarter</span><span className={v.growth >= 0 ? "pos" : "neg"}>{v.growth >= 0 ? "+" : ""}{pct(v.growth)}</span></div>
          </>
        ) : <p className="tiny muted">Too early for a multiple — valued at its assets for now.</p>}
        <div className="row between small"><span className="muted">Debt / cash</span><span>−{usd0(v.debt)} / +{usd0(Math.max(0, v.cash))}</span></div>
        <div className="row between small"><span className="muted">Your stake is worth</span><span className="pos">{usd0(Math.round(v.equity * mine))}</span></div>
      </div>

      {own.dividendsPaid > 0 && <p className="tiny muted">Dividends paid so far: {usd0(own.dividendsPaid)}. A dividend goes through the board: Set the agenda → A dividend.</p>}

      <h3>Investors</h3>
      {locked && <p className="small muted">🔒 {locked}</p>}
      {!locked && !own.offers.length && <p className="small muted">No offers right now. Investors call every couple of months; faster growth attracts venture capital.</p>}
      {own.offers.map((o) => {
        const k = INVESTOR_KINDS[o.kind];
        return (
          <div key={o.id} className="card">
            <div className="row between"><strong>{k.icon} {o.name}</strong><span className="tiny muted">{k.label}</span></div>
            <p className="tiny muted">{k.pitch}</p>
            <div className="row between small"><span className="muted">Invests</span><span><b>{usd0(o.amount)}</b> for {pct(o.stake)}</span></div>
            <div className="row between small"><span className="muted">Values you at</span><span>{usd0(o.preMoney)} <small className="muted">(yours: {usd0(v.equity)})</small></span></div>
            <div className="row between small"><span className="muted">Your stake after</span><span>{pct(mine * (1 - o.stake))}</span></div>
            {o.boardSeat && <div className="row between small"><span className="muted">Board seat</span><span>a director who wants growth</span></div>}
            <div className="row">
              <button className="mini dark" onClick={() => act({ type: "acceptInvestment", offerId: o.id })}>Accept</button>
              <button className="mini" onClick={() => act({ type: "declineInvestment", offerId: o.id })}>Decline</button>
              <span className="tiny muted">{o.weeksLeft} wk left</span>
            </div>
          </div>
        );
      })}
      {own.investors.map((i) => (
        <div key={i.id} className="card">
          <div className="row between"><strong>{INVESTOR_KINDS[i.kind].icon} {i.name}</strong><span>{pct(stakeOf(co, i.id))}</span></div>
          <div className="row between small"><span className="muted">Invested · dividends received</span><span>{usd0(i.invested)} · {usd0(i.dividends)}</span></div>
          <button className="mini" disabled={co.ledger.cash < buyoutPrice(game, i.id)} onClick={() => { if (confirm(`Buy ${i.name} out for ${usd0(buyoutPrice(game, i.id))} (value + 20%)?`)) act({ type: "buyOutInvestor", investorId: i.id }); }}>Buy out · {usd0(buyoutPrice(game, i.id))}</button>
        </div>
      ))}
    </section>
  );
}
