import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { buyBackQuote, maxBuyBack, publicShares, INVESTOR_KINDS, IPO_FLOATS, MIN_CONTROL, OWNER_COOLDOWN, buyoutPrice, investorsLocked, ipoBlocked, ipoQuote, ownMarketCap, stakeOf, valuation } from "@b2b/engine";
import { BoardCard } from "../components/BoardSheets";
import { MoveSlider } from "../components/MoveSlider";
import { purse } from "../lib/group";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Portrait } from "../ui/Portrait";
import { usd0, usdShort } from "../lib/format";
import { change, Fold, KV, Locked, Section, weeks } from "./office/parts";

const pct = (x: number) => `${(x > 0 && x < 0.01) || (x > 0.99 && x < 1) ? (x * 100).toFixed(1) : Math.round(x * 100)}%`;
const COLORS = ["var(--gold)", "var(--violet)", "var(--teal)", "var(--rose)", "var(--blue)"];

/** Who owns the company, what it is worth, investors, dividends and the board. */
export function OwnersDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [why, setWhy] = useState(false);
  const co = game.entities[game.mainCompanyId]!, holding = game.entities[game.holdingId]!, own = game.ownership, v = valuation(game), mine = stakeOf(co, game.holdingId), locked = investorsLocked(game);
  const parts = [{ id: "you", name: "You", v: mine, color: "var(--accent)" }, ...own.investors.map((i, k) => ({ id: i.id, name: i.name, v: stakeOf(co, i.id), color: COLORS[k % COLORS.length]! }))];
  const market = publicShares(game) / co.sharesOutstanding, rest = 1 - market - parts.reduce((a, p) => a + p.v, 0);
  if (market > 0) parts.push({ id: "public", name: "Stock market", v: market, color: "var(--muted)" });
  if (rest > 0.001) parts.push({ id: "team", name: "Your team", v: rest, color: "var(--blue)" });

  return (
    <section className="stack">
      <div className="of-look t-gold of-own">
        <Ring parts={parts} />
        <div><small>{co.name} is worth</small><b className="of-big">{usdShort(v.equity)}</b><p>{mine > 0.999 ? "All of it is yours." : `Your part: ${usdShort(Math.round(v.equity * mine))}`}</p>
          {parts.length > 1 && <div className="of-names">{parts.map((p) => <span key={p.id}><i style={{ background: p.color }} />{p.name}<b>{pct(p.v)}</b></span>)}</div>}</div>
      </div>

      {game.ownListing ? <><Listing /><BuyBack /><BoardCard companyId={co.id} /></> : <Decide />}

      {(!game.ownListing || own.investors.length > 0) && <Section title="Investors" note={own.offers.length ? `${own.offers.length} at the door` : undefined} i={1}>
        {game.ownListing ? <p className="of-hint">They came in before the exchange. New investors buy their shares there.</p> : locked && <Locked text={locked} />}
        {!locked && !own.offers.length && <p className="of-hint">Nobody calls right now. Investors come every couple of months, and fast growth brings the big ones.</p>}
        {own.offers.map((o) => { const k = INVESTOR_KINDS[o.kind]; return (
          <article key={o.id} className="wr-card of-offer">
            <div className="wr-row"><Portrait name={o.name} role="investor" size={52} /><span className="wr-mid"><b>{o.name}</b><small>{k.label}</small></span><span className="badge gold">{weeks(o.weeksLeft)} left</span></div>
            <div className="of-price"><span><small>You get</small><b className="pos">{usd0(o.amount)}</b></span><Icon name="next" size={15} className="muted" /><span><small>They get</small><b>{pct(o.stake)}</b></span><span className="of-far"><small>You keep</small><b>{pct(mine * (1 - o.stake))}</b></span></div>
            <p className="small muted">{k.pitch}</p>
            <div><KV k="They say you are worth" v={usd0(o.preMoney)} /><KV k="We say" v={usd0(v.equity)} />{o.boardSeat && <KV k="Board seat" v="a director who wants growth" />}</div>
            <div className="of-acts"><button className="mini dark grow" onClick={() => act({ type: "acceptInvestment", offerId: o.id })}>Accept</button><button className="mini grow" onClick={() => act({ type: "declineInvestment", offerId: o.id })}>Decline</button></div>
          </article>
        ); })}
        {own.investors.length > 0 && <div className="wr-card">{own.investors.map((i) => { const price = buyoutPrice(game, i.id); return (
          <div key={i.id} className="wr-row"><Portrait name={i.name} role="investor" size={42} /><span className="wr-mid"><b>{i.name}, {pct(stakeOf(co, i.id))}</b><small>Put in {usdShort(i.invested)}, got {usdShort(i.dividends)} in dividends</small></span>
            <button className="mini" disabled={groupMoney(game) < price} onClick={() => { if (confirm(`Buy ${i.name} out for ${usd0(price)} (value + 20%)?`)) act({ type: "buyOutInvestor", investorId: i.id }); }}>Buy out {usdShort(price)}</button></div>
        ); })}</div>}
      </Section>}

      {!game.ownListing && <Ipo />}

      <Section title="Worth and dividends" i={3}>
        <div className="wr-card">
          <KV k="Dividends paid so far" v={usd0(own.dividendsPaid)} /><KV k={`Cash in ${holding.name}`} v={usd0(holding.ledger.cash)} />
          <Fold open={why} onClick={() => setWhy(!why)}>How we get to {usdShort(v.equity)}</Fold>
          {why && <div className="of-pad">
            {v.multiple > 0 ? <><KV k="Yearly profit before interest and tax" v={usd0(v.ebitda)} /><KV k="Times, more when you grow" v={`${v.multiple}×`} /><KV k="Growth of sales, last quarter" v={<span className={v.growth >= 0 ? "pos" : "neg"}>{change(v.growth)}</span>} /></> : <p className="wr-quiet">Too early to count profits. For now you are worth what you own.</p>}
            <KV k="Debt" v={`−${usd0(v.debt)}`} /><KV k="Cash" v={`+${usd0(Math.max(0, v.cash))}`} /><KV className="total" k="Your part" v={usd0(Math.round(v.equity * mine))} />
          </div>}
        </div>
        <p className="of-hint">Dividends flow to {holding.name}, your holding; investors get their share. {game.ownListing ? "A dividend goes through the board: set the agenda." : "Pay one with “Make a decision”."} You always keep at least {pct(MIN_CONTROL)}, so you stay in control.</p>
      </Section>
    </section>
  );
}

/** Shares as a ring, yours in the middle. */
function Ring({ parts }: { parts: { id: string; name: string; v: number; color: string }[] }) {
  const R = 46, C = 2 * Math.PI * R, gap = parts.length > 1 ? 3 : 0; let at = 0;
  return (
    <svg className="of-ring" viewBox="0 0 120 120" role="img" aria-label={parts.map((p) => `${p.name} ${pct(p.v)}`).join(", ")}>
      {parts.map((p) => { const from = at; at += p.v * C; return <circle key={p.id} cx={60} cy={60} r={R} fill="none" stroke={p.color} strokeWidth={15} strokeDasharray={`${Math.max(1.5, p.v * C - gap)} ${C}`} strokeDashoffset={-from} transform="rotate(-90 60 60)" />; })}
      <text x={60} y={62} textAnchor="middle">{pct(parts[0]!.v)}</text><text x={60} y={77} textAnchor="middle" className="sub">yours</text>
    </svg>
  );
}

/** A private company has no board: you decide yourself, each item once a quarter. */
function Decide() {
  const game = useApp((s) => s.game)!, setSheet = useApp((s) => s.setSheet), co = game.entities[game.mainCompanyId]!, m = game.boards[co.id]?.meeting, log = game.boards[co.id]?.log ?? [];
  return (
    <div className={`card ${m ? "highlight" : ""}`}>
      <div className="wr-row"><Portrait name={game.playerName || "You"} role="player" size={52} /><span className="wr-mid"><b>You decide alone</b><small>Dividends, prices, new cities, big hires and debt: each once every {OWNER_COOLDOWN} weeks. A board comes when you go public.</small></span></div>
      {m ? <button className="btn primary" onClick={() => setSheet({ kind: "meeting", companyId: co.id })}>Finish your decision ({m.decisions.length})</button> : <button className="btn primary" onClick={() => setSheet({ kind: "agenda", companyId: co.id })}>Make a decision</button>}
      {log.slice(0, 3).map((l) => <p key={l.week + l.text} className="tiny muted">Week {(l.week % 52) + 1}: {l.text}</p>)}
    </div>
  );
}

/** Going public: what it takes, what it raises, what you keep. */
function Ipo() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [float, setFloat] = useState(IPO_FLOATS[1]!), why = ipoBlocked(game), q = ipoQuote(game, float);
  return (
    <Section title="Go public" i={2}>
      <div className="wr-card of-ipo">
        <div className="wr-row"><IconTile name="bell" tone="gold" size={46} /><span className="wr-mid"><b>Ring the bell at the exchange</b><small>Sell a part to the public. The company gets the money, your shares get a price, and a board of 5 meets every quarter.</small></span></div>
        {why ? <Locked text={why} /> : <>
          <div className="seg small">{IPO_FLOATS.map((f) => <button key={f} className={float === f ? "on" : ""} onClick={() => setFloat(f)}>Sell {Math.round(f * 100)}%</button>)}</div>
          <div><KV k="Price per share" v={usd0(q.perShare)} /><KV k="Money raised" v={usdShort(q.raise)} /><KV k="Banks and fees, 6%" v={<span className="neg">−{usdShort(q.fees)}</span>} /><KV k="You keep" v={`${Math.round(q.yoursAfter * 1000) / 10}%`} /></div>
          <button className="btn primary" disabled={q.yoursAfter < MIN_CONTROL} onClick={() => { if (confirm(`List on the exchange, selling ${Math.round(float * 100)}% for ${usdShort(q.raise)}? You can buy the shares back later.`)) act({ type: "goPublic", float }); }}>Ring the bell for {usdShort(q.net)}</button>
        </>}
      </div>
    </Section>
  );
}

/** Buy your own shares back from the exchange: they disappear, so your part grows. */
function BuyBack() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [want, setWant] = useState(0);
  const co = game.entities[game.mainCompanyId]!, all = publicShares(game), max = maxBuyBack(game, groupMoney(game)), n = Math.min(want, max), q = buyBackQuote(game, n), full = buyBackQuote(game, max), last = n > 0 && n === all, mine = stakeOf(co, game.holdingId);
  const one = (x: number) => `${Math.round(x * 1000) / 10}%`;
  if (all <= 0) return null;
  return (
    <Section title="Buy shares back" note={purse(game)} i={0}>
      <div className="wr-card of-chart">
        <MoveSlider left={0} right={max} value={n} onChange={setWant} leftLabel="Nothing" rightLabel={max > 0 ? `${one(full.part)} for ${usdShort(full.cost)}` : "No money for shares"} name="Shares to buy back" />
        <div className="amount-quick">{([["A quarter", 0.25], ["Half", 0.5], [max === all ? "All of it" : "All you can", 1]] as const).map(([t, k]) => <button key={t} disabled={max <= 0} className={n > 0 && n === Math.floor(max * k) ? "on" : ""} onClick={() => setWant(Math.floor(max * k))}>{t}</button>)}</div>
        <div><KV k="On the exchange now" v={one(all / co.sharesOutstanding)} /><KV k="You own" v={n > 0 ? <>{one(mine)} → <span className="pos">{one(q.yoursAfter)}</span></> : one(mine)} />{n > 0 && <KV k="Price per share" v={usd0(q.avg)} />}</div>
        <button className="btn primary" disabled={n <= 0} onClick={() => { if (!last || confirm(`Buy the last ${one(q.part)} back for ${usdShort(q.cost)}? ${co.name} then leaves the exchange and has no board any more.`)) { act({ type: "buyBackOwn", shares: n }); setWant(0); } }}>{n > 0 ? `Buy back ${one(q.part)} for ${usdShort(q.cost)}` : "Slide to buy back"}</button>
        <p className="tiny muted">Shares you buy back disappear, so your part grows. A big order costs more per share. With the last one you leave the exchange.</p>
      </div>
    </Section>
  );
}

/** After the listing: your share price. */
function Listing() {
  const game = useApp((s) => s.game)!, L = game.ownListing!, co = game.entities[game.mainCompanyId]!, ch = L.price / (L.history.at(-2) ?? L.price) - 1;
  return (
    <Section title={`${L.ticker} on the exchange`} note={<span className={ch >= 0 ? "pos" : "neg"}>{change(ch)}</span>} i={0}>
      <div className="wr-card of-chart">
        <div className="wr-sum"><div><small>Share price</small><b>{usd0(L.price)}</b></div><div className="right"><small>Market value</small><b>{usdShort(ownMarketCap(game))}</b></div></div>
        <LineChart height={110} format={usd0} series={[{ name: "Share price", color: ch >= 0 ? "var(--pos)" : "var(--neg)", points: L.history.map((p, i) => [i, p] as const) }]} />
        <KV k="Your shares" v={<span className="pos">{usdShort(L.price * (co.shareholders[game.holdingId] ?? 0))}</span>} /><KV k="Profit last quarter" v={usdShort(L.lastQ)} /><KV k="Expected next" v={usdShort(L.expectedQ)} />
        <p className="tiny muted">Beat what the market expects and the price rises. Miss it and it falls.</p>
      </div>
    </Section>
  );
}
