import { useState } from "react";
import {
  LISTED_SECTORS, LISTED_SEAT_FROM, NO_SEAT_CAP, dividendYield, listedSeats, listedStakes, marketCap, maxBuyShares, peRatio, quoteBuy, quoteSell,
  range52, weekChange, yourShares, yourStake, TAKEOVER_FROM, TAKEOVER_PREMIUM, buyRestQuote, groupCompanies, type ListedCo, type ListedSector,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { BoardCard } from "../components/BoardSheets";
import { Logo } from "../components/OutcomeSheet";
import { usd0, usdShort } from "../lib/format";

const price$ = (c: number) => `$${(c / 100).toFixed(2)}`;
const pct = (x: number, d = 1) => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(d)}%`;

/** A price line: min to max of the period, green if up over the period. */
export function PriceChart({ values, height = 60 }: { values: number[]; height?: number }) {
  if (values.length < 2) return null;
  const w = 320;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`).join(" ");
  const up = values.at(-1)! >= values[0]!;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label="Price">
      <polyline points={pts} fill="none" stroke={up ? "#1f8a5b" : "#d1453b"} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Row({ c }: { c: ListedCo }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const ch = weekChange(c);
  const mine = yourShares(game, c);
  return (
    <button className="card plain stock-row" onClick={() => open({ kind: "listed", listedId: c.id })}>
      <div className="row">
        <Logo logo={c.logo} size={36} />
        <span className="grow left"><b>{c.ticker}</b> <small className="muted">{c.name}</small><br /><small className="muted">{LISTED_SECTORS[c.sector].label} · {usdShort(marketCap(c))}{mine ? ` · you ${(yourStake(game, c) * 100).toFixed(1)}%` : ""}</small></span>
        <span className="spark-mini"><PriceChart values={c.history.slice(-26)} height={30} /></span>
        <span className="right"><b>{price$(c.price)}</b><br /><small className={ch >= 0 ? "pos" : "neg"}>{pct(ch)}</small></span>
      </div>
    </button>
  );
}

export function ExchangePlace() {
  const game = useApp((s) => s.game)!;
  const [tab, setTab] = useState<"market" | "mine">("market");
  const [sector, setSector] = useState<ListedSector | "all">("all");
  const [sort, setSort] = useState<"value" | "move" | "yield">("value");
  const ex = game.exchange;
  const wallet = game.entities[game.mainCompanyId]!.ledger.cash;
  if (!ex) return <PlaceFrame title="Stock exchange" icon="📈"><p className="small muted">The exchange opens next week.</p></PlaceFrame>;
  const all = Object.values(ex.companies);
  const list = all.filter((c) => sector === "all" || c.sector === sector).sort((a, b) =>
    sort === "value" ? marketCap(b) - marketCap(a) : sort === "move" ? Math.abs(weekChange(b)) - Math.abs(weekChange(a)) : dividendYield(b) - dividendYield(a));
  const stakes = listedStakes(game);
  const idx = ex.index;
  const idxCh = idx.length > 1 ? idx.at(-1)! / idx.at(-2)! - 1 : 0;
  const pes = all.map(peRatio).filter((x) => x > 0);
  const avgPe = pes.reduce((a, b) => a + b, 0) / Math.max(1, pes.length);
  const value = stakes.reduce((a, x) => a + x.value, 0);
  const gain = stakes.reduce((a, x) => a + x.gain, 0);
  const divs = all.reduce((a, c) => a + c.yourDividends, 0);
  const group = groupCompanies(game);
  return (
    <PlaceFrame title="Stock exchange" subtitle={`Company cash ${usd0(wallet)}`} icon="📈">
      <div className="card">
        <div className="row between"><span><small className="muted">Market index</small><br /><b>{idx.at(-1)!.toFixed(1)}</b> <small className={idxCh >= 0 ? "pos" : "neg"}>{pct(idxCh)} this week</small></span><span className="right tiny muted">Average P/E {avgPe.toFixed(1)}</span></div>
        <PriceChart values={idx.slice(-52)} height={44} />
      </div>
      <div className="seg">
        <button className={tab === "market" ? "on" : ""} onClick={() => setTab("market")}>Market<small>{all.length} companies</small></button>
        <button className={tab === "mine" ? "on" : ""} onClick={() => setTab("mine")}>Your shares<small>{stakes.length} · {usdShort(value)}</small></button>
      </div>
      {tab === "market" ? (
        <section className="stack tight">
          <div className="chips">
            <button className={sector === "all" ? "on" : ""} onClick={() => setSector("all")}>All</button>
            {(Object.keys(LISTED_SECTORS) as ListedSector[]).map((k) => <button key={k} className={sector === k ? "on" : ""} onClick={() => setSector(k)}>{LISTED_SECTORS[k].icon} {LISTED_SECTORS[k].label}</button>)}
          </div>
          <div className="row tiny"><span className="muted">Sort:</span>
            {(["value", "move", "yield"] as const).map((k) => <button key={k} className={`link tiny ${sort === k ? "" : "muted"}`} onClick={() => setSort(k)}>{k === "value" ? "Biggest" : k === "move" ? "Movers" : "Dividend"}</button>)}
          </div>
          <p className="tiny muted">Prices move every week with results, the economy, board decisions and luck. You can own up to {Math.round(NO_SEAT_CAP * 100)}% without a board seat; from {Math.round(LISTED_SEAT_FROM * 100)}% you get a seat at the next meeting, and then you can buy on, up to control at 50%.</p>
          {list.map((c) => <Row key={c.id} c={c} />)}
        </section>
      ) : (
        <section className="stack tight">
          <div className="card">
            <div className="row between"><strong>Your shares</strong><b>{usdShort(value)}</b></div>
            <div className="row between tiny"><span className="muted">Gain so far · dividends received</span><span><span className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "+" : ""}{usdShort(gain)}</span> · {usdShort(divs)}</span></div>
          </div>
          {!stakes.length && <p className="small muted">You don't own any shares yet. Buy from the Market tab with your company's cash.</p>}
          {stakes.map(({ c }) => <Row key={c.id} c={c} />)}
          {group.length > 0 && (
            <div className="card">
              <strong>🏢 Your group</strong>
              <p className="tiny muted">Companies you own outright. They left the exchange; their profit reaches your company every quarter.</p>
              {group.map(({ c, value, profitQ }) => <div key={c.id} className="row between small"><span>{c.logo.icon} {c.name}</span><span>{usdShort(value)} <small className={profitQ >= 0 ? "pos" : "neg"}>{profitQ >= 0 ? "+" : ""}{usdShort(profitQ)}/qtr</small></span></div>)}
            </div>
          )}
        </section>
      )}
    </PlaceFrame>
  );
}

function Trade({ c }: { c: ListedCo }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const wallet = game.entities[game.mainCompanyId]!.ledger.cash;
  const mine = yourShares(game, c);
  const maxShares = maxBuyShares(game, c);
  const maxSpend = Math.min(wallet, Math.round(maxShares * c.price * 1.2));
  const [frac, setFrac] = useState(0.25);
  const amount = Math.round(maxSpend * frac);
  const buyQ = quoteBuy(game, c, amount);
  const buyShares = Math.min(buyQ.shares, maxShares);
  const sellShares = Math.floor(mine * frac);
  const sellQ = quoteSell(game, c, sellShares);
  const after = side === "buy" ? (mine + buyShares) / c.shares : (mine - sellShares) / c.shares;
  return (
    <div className="card">
      <div className="seg small">
        <button className={side === "buy" ? "on" : ""} onClick={() => setSide("buy")}>Buy</button>
        <button className={side === "sell" ? "on" : ""} disabled={!mine} onClick={() => setSide("sell")}>Sell</button>
      </div>
      <div className="row">
        {[0.1, 0.25, 0.5, 1].map((f) => <button key={f} className={`mini grow ${frac === f ? "dark" : ""}`} onClick={() => setFrac(f)}>{f === 1 ? "Max" : `${f * 100}%`}</button>)}
      </div>
      {side === "buy" ? (
        <>
          <div className="row between small"><span className="muted">You pay</span><b>{usd0(Math.round(buyShares * buyQ.avg))}</b></div>
          <div className="row between small"><span className="muted">Shares · average price</span><span>{buyShares.toLocaleString("en-US")} · {price$(buyQ.avg)}</span></div>
          <div className="row between small"><span className="muted">Your stake after</span><span>{(after * 100).toFixed(2)}%</span></div>
          {maxShares <= 0 && <p className="tiny neg">{c.seated ? "Nobody is selling right now." : `You hold the ${Math.round(NO_SEAT_CAP * 100)}% you can own without a board seat. Your seat comes at the next meeting.`}</p>}
          <p className="tiny muted">Big orders move the price: the more you buy at once, the more you pay per share.</p>
          <button className="btn primary" disabled={buyShares <= 0} onClick={() => act({ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: Math.round(buyShares * buyQ.avg) + 1 } })}>Buy {buyShares.toLocaleString("en-US")} shares</button>
        </>
      ) : (
        <>
          <div className="row between small"><span className="muted">You get</span><b>{usd0(sellQ.proceeds)}</b></div>
          <div className="row between small"><span className="muted">Shares · average price</span><span>{sellShares.toLocaleString("en-US")} · {price$(sellQ.avg)}</span></div>
          <div className="row between small"><span className="muted">Your stake after</span><span>{(after * 100).toFixed(2)}%</span></div>
          <button className="btn primary" disabled={sellShares <= 0} onClick={() => act({ type: "tradeShares", companyId: c.id, trade: { side: "sell", shares: sellShares } })}>Sell {sellShares.toLocaleString("en-US")} shares</button>
        </>
      )}
      {wallet < c.price && side === "buy" && <p className="tiny muted">Your company has {usd0(wallet)} in cash.</p>}
    </div>
  );
}

export function ListedPlace({ listedId }: { listedId: string }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const c = game.exchange?.companies[listedId];
  if (!c) return <PlaceFrame title="Company" onBack={() => open({ kind: "exchange" })}><p className="small muted">Not listed.</p></PlaceFrame>;
  const ch = weekChange(c);
  const yr = c.history[0] ? c.price / c.history[0] - 1 : 0;
  const [lo, hi] = range52(c);
  const k = yourStake(game, c);
  const seats = listedSeats(game, c);
  const mine = yourShares(game, c);
  const holderName = (h: string) => (h === game.holdingId ? "You" : h === "public" ? "The public" : h === "funds" ? "Funds" : h === "founders" ? "Founders" : h);
  const holders = Object.entries(c.holders).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const last = c.results.at(-1);
  return (
    <PlaceFrame title={c.name} subtitle={`${c.ticker} · ${LISTED_SECTORS[c.sector].label}`} icon={LISTED_SECTORS[c.sector].icon} onBack={() => open({ kind: "exchange" })}>
      <section className="stack">
        <p className="small">{c.about}</p>
        <div className="card">
          <div className="row between"><b className="big">{price$(c.price)}</b><span className="right"><span className={ch >= 0 ? "pos" : "neg"}>{pct(ch)}</span> <small className="muted">this week</small><br /><small className={yr >= 0 ? "pos" : "neg"}>{pct(yr, 0)} in a year</small></span></div>
          <PriceChart values={c.history} />
          <div className="kpi-grid">
            <div><span>{usdShort(marketCap(c))}</span><small>market value</small></div>
            <div><span>{peRatio(c) > 0 ? peRatio(c).toFixed(1) : "—"}</span><small>P/E</small></div>
            <div><span>{(dividendYield(c) * 100).toFixed(1)}%</span><small>dividend</small></div>
            <div><span>{price$(lo)}–{price$(hi)}</span><small>52 weeks</small></div>
          </div>
          {last && <p className="tiny muted">Last results (week {(last.week % 52) + 1}): profit per share {price$(last.eps)} vs {price$(last.expected)} expected, sales {usdShort(last.revenue)}. Next forecast {price$(c.expectedEps)}.</p>}
        </div>
        {mine > 0 && (
          <div className="card">
            <div className="row between"><strong>Your stake</strong><b>{(k * 100).toFixed(2)}%</b></div>
            <div className="row between small"><span className="muted">{mine.toLocaleString("en-US")} shares · cost {usdShort(c.yourCost)}</span><span>{usdShort(mine * c.price)} <small className={mine * c.price >= c.yourCost ? "pos" : "neg"}>{mine * c.price >= c.yourCost ? "+" : ""}{usdShort(mine * c.price - c.yourCost)}</small></span></div>
            <div className="row between small"><span className="muted">Dividends received</span><span className="pos">{usd0(c.yourDividends)}</span></div>
            <span className="meter thin"><span style={{ width: `${Math.min(100, k * 200)}%` }} /></span>
            <small className="tiny muted">{seats ? `You hold ${seats} of 7 seats. On the way to control: ${(k * 100).toFixed(1)}% of 50%.` : k >= LISTED_SEAT_FROM ? "Your board seat comes at the next meeting." : `A board seat from ${Math.round(LISTED_SEAT_FROM * 100)}%.`}</small>
          </div>
        )}
        {k >= TAKEOVER_FROM && <Takeover c={c} />}
        {k < 1 && <Trade c={c} />}
        {seats > 0 && <BoardCard companyId={c.id} />}
        <div className="card">
          <strong>Who owns it</strong>
          {holders.map(([h, n]) => <div key={h} className="row between small"><span className={h === game.holdingId ? "" : "muted"}>{holderName(h)}</span><span>{((n / c.shares) * 100).toFixed(1)}%</span></div>)}
        </div>
        {c.board.log.length > 0 && (
          <div className="card"><strong>Board decisions</strong>{c.board.log.slice(0, 4).map((l, i) => <p key={i} className="tiny muted">W{(l.week % 52) + 1}: {l.text}</p>)}</div>
        )}
      </section>
    </PlaceFrame>
  );
}

/** From 50% you can offer for every other share; at 100% the company can join your group. */
function Takeover({ c }: { c: ListedCo }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const cash = game.entities[game.mainCompanyId]!.ledger.cash;
  const all = (c.holders[game.holdingId] ?? 0) >= c.shares;
  if (all) return (
    <div className="card highlight">
      <strong>🏢 You own 100%</strong>
      <p className="small">Add {c.name} to your group: it leaves the exchange and its profit flows to your company every quarter. It no longer has a board: you decide.</p>
      <button className="btn primary" onClick={() => { if (confirm(`Add ${c.name} to your group? It leaves the exchange.`)) { if (act({ type: "mergeCompany", companyId: c.id })) useApp.getState().open({ kind: "exchange" }); } }}>Add to my group</button>
    </div>
  );
  const q = buyRestQuote(game, c);
  return (
    <div className="card">
      <strong>🤝 Buy the rest</strong>
      <p className="small">You control {c.name}. Offer {Math.round(TAKEOVER_PREMIUM * 100)}% over the market price for every share you don't own yet. Only at 100% can it join your group.</p>
      <div className="row between small"><span className="muted">{q.rest.toLocaleString("en-US")} shares at {price$(q.price)} each</span><b>{usdShort(q.cost)}</b></div>
      {cash < q.cost && <p className="tiny muted">Your company has {usdShort(cash)} in cash.</p>}
      <button className="btn primary" disabled={cash < q.cost} onClick={() => { if (confirm(`Buy the rest of ${c.name} for ${usdShort(q.cost)}?`)) act({ type: "buyRest", companyId: c.id }); }}>Make the offer · {usdShort(q.cost)}</button>
    </div>
  );
}
