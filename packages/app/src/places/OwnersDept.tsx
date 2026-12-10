import { useState } from "react";
import { INVESTOR_KINDS, IPO_FLOATS, MIN_CONTROL, OWNER_COOLDOWN, buyoutPrice, investorsLocked, ipoBlocked, ipoQuote, ownMarketCap, stakeOf, valuation } from "@b2b/engine";
import { PriceChart } from "./ExchangePlace";
import { BoardCard } from "../components/BoardSheets";
import { useApp } from "../store";
import { usd0, usdShort } from "../lib/format";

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
      {game.ownListing ? <><ListingCard /><BoardCard companyId={co.id} /></> : <><OwnerCard /><IpoCard /></>}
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

      {own.dividendsPaid > 0 && <p className="tiny muted">Dividends paid so far: {usd0(own.dividendsPaid)}. {game.ownListing ? "A dividend goes through the board: Set the agenda → A dividend." : "Pay one with Make a decision → A dividend."}</p>}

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

/** A private company has no board: you decide yourself, each item once a quarter. */
function OwnerCard() {
  const game = useApp((s) => s.game)!;
  const setSheet = useApp((s) => s.setSheet);
  const co = game.entities[game.mainCompanyId]!;
  const m = game.boards[co.id]?.meeting;
  const log = game.boards[co.id]?.log ?? [];
  return (
    <div className={`card ${m ? "highlight" : ""}`}>
      <strong>👤 Your decisions</strong>
      <p className="small">{co.name} is a private company: there is no board. You decide dividends, prices, new cities, big hires and debt yourself, each item at most once every {OWNER_COOLDOWN} weeks. A board comes when you list on the exchange.</p>
      {m ? (
        <button className="btn primary" onClick={() => setSheet({ kind: "meeting", companyId: co.id })}>Finish your decision ({m.decisions.length})</button>
      ) : (
        <button className="btn primary" onClick={() => setSheet({ kind: "agenda", companyId: co.id })}>Make a decision</button>
      )}
      {log.slice(0, 3).map((l) => <p key={l.week + l.text} className="tiny muted">W{(l.week % 52) + 1}: {l.text}</p>)}
    </div>
  );
}

/** Going public: what it takes, what it raises, what you keep. */
function IpoCard() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const [float, setFloat] = useState(IPO_FLOATS[1]!);
  const why = ipoBlocked(game);
  const q = ipoQuote(game, float);
  return (
    <div className="card">
      <strong>🔔 List on the exchange</strong>
      <p className="tiny muted">Sell part of the company to the public. The money goes to the company, your shares get a market price, and from then on a board of 5 meets every quarter. You always keep at least {Math.round(MIN_CONTROL * 100)}%.</p>
      {why ? <p className="small">🔒 {why}</p> : (
        <>
          <div className="seg small">
            {IPO_FLOATS.map((f) => <button key={f} className={float === f ? "on" : ""} onClick={() => setFloat(f)}>Sell {Math.round(f * 100)}%</button>)}
          </div>
          <div className="row between small"><span className="muted">Price per share</span><span>{usd0(q.perShare)}</span></div>
          <div className="row between small"><span className="muted">Money raised</span><b>{usdShort(q.raise)}</b></div>
          <div className="row between small"><span className="muted">Banks and fees (6%)</span><span className="neg">−{usdShort(q.fees)}</span></div>
          <div className="row between small"><span className="muted">Your stake after</span><span>{Math.round(q.yoursAfter * 1000) / 10}%</span></div>
          <button className="btn primary" disabled={q.yoursAfter < MIN_CONTROL} onClick={() => { if (confirm(`List on the exchange, selling ${Math.round(float * 100)}% for ${usdShort(q.raise)}? You can't go back to private.`)) act({ type: "goPublic", float }); }}>Ring the bell · {usdShort(q.net)}</button>
        </>
      )}
    </div>
  );
}

/** After the listing: your share price. */
function ListingCard() {
  const game = useApp((s) => s.game)!;
  const L = game.ownListing!;
  const co = game.entities[game.mainCompanyId]!;
  const prev = L.history.at(-2) ?? L.price;
  const ch = L.price / prev - 1;
  return (
    <div className="card">
      <div className="row between"><strong>📈 {L.ticker}</strong><span><b>{usd0(L.price)}</b> <small className={ch >= 0 ? "pos" : "neg"}>{ch >= 0 ? "+" : ""}{(ch * 100).toFixed(1)}%</small></span></div>
      <PriceChart values={L.history} height={44} />
      <div className="row between small"><span className="muted">Market value</span><span>{usdShort(ownMarketCap(game))}</span></div>
      <div className="row between small"><span className="muted">Your shares are worth</span><span className="pos">{usdShort(L.price * (co.shareholders[game.holdingId] ?? 0))}</span></div>
      <div className="row between small"><span className="muted">Last quarter's profit · expected next</span><span>{usdShort(L.lastQ)} · {usdShort(L.expectedQ)}</span></div>
      <p className="tiny muted">Beat what the market expects and the price rises; miss it and it falls.</p>
    </div>
  );
}
