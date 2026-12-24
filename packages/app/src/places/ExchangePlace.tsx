import { useState } from "react";
import {
  LISTED_SECTORS, LISTED_SEAT_FROM, NO_SEAT_CAP, dividendYield, listedSeats, listedStakes, marketCap, maxBuyShares, peRatio, quoteBuy, quoteSell,
  range52, weekChange, weekToDate, yourShares, yourStake, TAKEOVER_FROM, TAKEOVER_PREMIUM, buyRestQuote, type ListedCo, type ListedSector,
} from "@b2b/engine";
import { useApp } from "../store";
import { BoardCard } from "../components/BoardSheets";
import { MoveSlider } from "../components/MoveSlider";
import { Logo } from "../components/OutcomeSheet";
import { PlaceFrame } from "../components/PlaceFrame";
import { usd0 } from "../lib/format";
import { Icon } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { LockedPlace } from "./LockedPlace";
import { Alerts, Empty, Facts, Glance, Head, Item, Seg, Tabs, goodBad, plural, signed, usdShort } from "./parts";

const price$ = (c: number) => `$${(c / 100).toFixed(2)}`;
const pct = (x: number, d = 1) => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(d)}%`;
const share = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.001 ? 2 : 1)}%`;
/** The last weeks of a price with their week numbers, for a chart. */
const dated = (values: number[], week: number) => values.map((v, i) => [week - values.length + 1 + i, v] as const);

/** A price line: min to max of the period, green if up over the period. */
export function PriceChart({ values, height = 60 }: { values: number[]; height?: number }) {
  if (values.length < 2) return null;
  const w = 320, min = Math.min(...values), max = Math.max(...values), span = max - min || 1, color = values.at(-1)! >= values[0]! ? "var(--pos)" : "var(--neg)";
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label="Price">
      <polygon points={`0,${height} ${pts} ${w},${height}`} fill={color} opacity=".1" /><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const Change = ({ x, d }: { x: number; d?: number }) => <span className={x >= 0 ? "pos" : "neg"}>{pct(x, d)}</span>;
function Row({ c, mine }: { c: ListedCo; mine?: boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), n = yourShares(game, c), gain = n * c.price - c.yourCost;
  return (
    <button className="plain line" onClick={() => open({ kind: "listed", listedId: c.id })}>
      <Logo logo={c.logo} size={40} />
      <span className="grow"><b>{c.name}</b><small className="muted">{mine ? `${share(yourStake(game, c))} is yours` : `${c.ticker} · ${usdShort(marketCap(c))}`}{!mine && n > 0 && <> · <span className="you-text">{share(yourStake(game, c))} yours</span></>}</small></span>
      <span className="spark-mini"><PriceChart values={c.history.slice(-26)} height={30} /></span>
      <span className="right pg-num">{mine ? <><b>{usdShort(n * c.price)}</b><small className={goodBad(gain)}>{signed(gain)}</small></> : <><b>{price$(c.price)}</b><small><Change x={weekChange(c)} /></small></>}</span>
    </button>
  );
}
const Mover = ({ c }: { c: ListedCo }) => <button className="pg-mover" onClick={() => useApp.getState().open({ kind: "listed", listedId: c.id })}><Logo logo={c.logo} size={34} /><b>{c.ticker}</b><small><Change x={weekChange(c)} /></small></button>;

type Sort = "value" | "move" | "yield";
export function ExchangePlace() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  const [tab, setTab] = useState<"market" | "mine">("market"), [sector, setSector] = useState<ListedSector | "all">("all"), [sort, setSort] = useState<Sort>("value");
  const ex = game.exchange, co = game.entities[game.mainCompanyId]!, own = game.ownListing;
  if (!ex) return <LockedPlace which="exchange" subtitle="The doors open soon" when="Trading starts next week" />;
  const all = Object.values(ex.companies), stakes = listedStakes(game), idx = ex.index, now = idx.at(-1) ?? 0, year = idx.slice(-52), up = [...all].sort((a, b) => weekChange(b) - weekChange(a));
  const list = all.filter((c) => sector === "all" || c.sector === sector).sort((a, b) => (sort === "value" ? marketCap(b) - marketCap(a) : sort === "move" ? Math.abs(weekChange(b)) - Math.abs(weekChange(a)) : dividendYield(b) - dividendYield(a)));
  const pes = all.map(peRatio).filter((x) => x > 0), avgPe = pes.reduce((a, b) => a + b, 0) / Math.max(1, pes.length);
  const value = stakes.reduce((a, x) => a + x.value, 0), gain = stakes.reduce((a, x) => a + x.gain, 0), divs = all.reduce((a, c) => a + c.yourDividends, 0);
  // Grouped by sector as long as nothing else is asked for.
  const groups = sector === "all" && sort === "value" ? (Object.keys(LISTED_SECTORS) as ListedSector[]).map((k) => ({ k, cs: list.filter((c) => c.sector === k) })).filter((g) => g.cs.length) : null;
  return (
    <PlaceFrame title="Stock exchange" subtitle={`${usdShort(co.ledger.cash)} to invest`} icon="exchange">
      <Tabs value={tab} onPick={setTab} options={[["market", "Market", plural(all.length, "company", "companies")], ["mine", "Your shares", stakes.length ? usdShort(value) : "none yet"]]} />
      {tab === "market" ? <section className="stack">
        <div className="card">
          <div className="row between"><strong>The market</strong><small className="muted">Shares cost {avgPe.toFixed(0)}× a year's profit</small></div>
          <div className="pg-price"><b>{now.toFixed(1)}</b>{idx.length > 1 && <span><Change x={now / idx.at(-2)! - 1} /> this week</span>}{year.length > 4 && <span><Change x={now / year[0]! - 1} d={0} /> in a year</span>}</div>
          <LineChart height={130} series={[{ name: "All shares together", color: "var(--teal)", points: dated(year, game.week) }]} format={(v) => v.toFixed(v % 1 ? 1 : 0)} label={weekToDate} />
        </div>
        <div className="pg-movers"><div><h4><Icon name="up" size={15} className="pos" /> Up most</h4><div>{up.slice(0, 3).map((c) => <Mover key={c.id} c={c} />)}</div></div><div><h4><Icon name="down" size={15} className="neg" /> Down most</h4><div>{up.slice(-3).reverse().map((c) => <Mover key={c.id} c={c} />)}</div></div></div>
        <div className="card lines"><Item icon="bell" tone="gold" title={own ? `${co.name} is listed` : `Take ${co.name} public`} sub={own ? "Your own shares, owners and board" : "Sell a part of your own company here"} right={own ? price$(own.price) : undefined} onClick={() => open({ kind: "office", dept: "owners" })} /></div>
        <div className="chips"><button className={sector === "all" ? "on" : ""} onClick={() => setSector("all")}>All</button>{(Object.keys(LISTED_SECTORS) as ListedSector[]).map((k) => <button key={k} className={sector === k ? "on" : ""} onClick={() => setSector(k)}><Icon name={LISTED_SECTORS[k].icon} size={16} /> {LISTED_SECTORS[k].label}</button>)}</div>
        <Seg<Sort> value={sort} onPick={setSort} options={[["value", "Biggest"], ["move", "Moved most"], ["yield", "Best dividend"]]} />
        {groups ? groups.map(({ k, cs }) => <div key={k} className="stack tight"><h3 className="pg-sector"><Icon name={LISTED_SECTORS[k].icon} size={19} /> {LISTED_SECTORS[k].label}</h3><div className="card lines">{cs.map((c) => <Row key={c.id} c={c} />)}</div></div>)
          : <div className="card lines">{list.map((c) => <Row key={c.id} c={c} />)}</div>}
        <p className="tiny muted">You can own up to {Math.round(NO_SEAT_CAP * 100)}% of a company without a board seat. From {Math.round(LISTED_SEAT_FROM * 100)}% you get one at the next meeting, and may buy on, up to control at 50%.</p>
      </section> : <section className="stack">
        {stakes.length ? <><Glance tone="teal" items={[{ label: "Worth", value: usdShort(value), sub: plural(stakes.length, "company", "companies") }, { label: "Result", value: signed(gain), tone: goodBad(gain), sub: "against what you paid" }, { label: "Dividends", value: usdShort(divs), sub: "received so far" }]} />
          <div className="card lines">{[...stakes].sort((a, b) => b.value - a.value).map(({ c }) => <Row key={c.id} c={c} mine />)}</div></>
          : <><Empty icon="exchange" title="No shares yet">A share is a small part of a company: you get part of its profit, and it can be worth more later.</Empty><button className="btn primary" onClick={() => setTab("market")}>Look at the market</button></>}
      </section>}
    </PlaceFrame>
  );
}

/** Your part on the way to a board seat and control. */
const StakeBar = ({ now, after = now }: { now: number; after?: number }) => (
  <div className="pg-stake"><i><u className={after < now ? "less" : "more"} style={{ width: share(Math.max(now, after)) }} /><u style={{ width: share(Math.min(now, after)) }} />{[LISTED_SEAT_FROM, 0.5].map((m) => <s key={m} style={{ left: share(m) }} />)}</i><div><span style={{ left: share(LISTED_SEAT_FROM) }}>seat</span><span style={{ left: "50%" }}>control</span></div></div>
);

function Trade({ c }: { c: ListedCo }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [v, setV] = useState(0);
  const wallet = game.entities[game.mainCompanyId]!.ledger.cash, mine = yourShares(game, c), maxShares = maxBuyShares(game, c);
  const maxSpend = Math.max(0, Math.min(wallet, Math.round(maxShares * c.price * 1.2))), full = quoteBuy(game, c, maxSpend), can = Math.min(full.shares, maxShares), buyRoom = can > 0 ? Math.round(can * full.avg) : 0, sellAll = mine > 0 ? quoteSell(game, c, mine).proceeds : 0;
  const val = Math.max(-sellAll, Math.min(buyRoom, v)), buying = val > 0, selling = val < 0;
  const buyQ = quoteBuy(game, c, buying ? val : 0), buyShares = buying ? Math.min(buyQ.shares, maxShares) : 0, cost = Math.round(buyShares * buyQ.avg);
  const sellShares = selling ? Math.min(mine, Math.round((mine * -val) / Math.max(1, sellAll))) : 0, sellQ = quoteSell(game, c, sellShares), after = mine + buyShares - sellShares;
  const go = () => {
    if (buyShares > 0) act({ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: cost + 1 } });
    else if (sellShares > 0) act({ type: "tradeShares", companyId: c.id, trade: { side: "sell", shares: sellShares } });
    setV(0);
  };
  const steps = ([["Sell all", -sellAll, sellAll > 0], ["Sell half", -Math.round(sellAll / 2), sellAll > 0], ["Buy half", Math.round(buyRoom / 2), buyRoom > 0], ["Buy max", buyRoom, buyRoom > 0]] as const);
  return (
    <div className="card">
      <Head icon="handshake" tone="teal" end={<small className="muted">{usdShort(wallet)} to spend</small>}>Buy or sell</Head>
      <MoveSlider left={sellAll} right={buyRoom} value={val} onChange={setV} leftLabel={mine > 0 ? `Sell all: ${usdShort(sellAll)}` : "Nothing to sell"} rightLabel={buyRoom > 0 ? `Buy up to ${usdShort(buyRoom)}` : "Can't buy more"} />
      <div className="amount-quick">{steps.map(([t, x, ok]) => <button key={t} disabled={!ok} className={ok && val === x ? "on" : ""} onClick={() => setV(x)}>{t}</button>)}</div>
      <StakeBar now={mine / c.shares} after={after / c.shares} />
      <Facts rows={[["Your part", after === mine ? `${share(mine / c.shares)}` : <>{share(mine / c.shares)} → {share(after / c.shares)}</>],
        (buying || selling) && [`${(buyShares || sellShares).toLocaleString("en-US")} shares at`, price$(buying ? buyQ.avg : sellQ.avg)], (buying || selling) && ["Cash after this", usdShort(wallet - cost + (selling ? sellQ.proceeds : 0))]]} />
      {maxShares <= 0 && <p className="tiny muted">{c.seated ? "Nobody is selling right now." : `You hold the ${Math.round(NO_SEAT_CAP * 100)}% you can own without a board seat. Your seat comes at the next meeting.`}</p>}
      <button className="btn primary" disabled={!buyShares && !sellShares} onClick={go}>{buying ? `Buy for ${usdShort(cost)}` : selling ? `Sell for ${usdShort(sellQ.proceeds)}` : "Slide to buy or sell"}{(buying || selling) ? null : <span className="btn-sub">A big order moves the price</span>}</button>
    </div>
  );
}

const HOLDER: Record<string, [string, string]> = { public: ["The public", "var(--blue)"], funds: ["Funds", "var(--violet)"], founders: ["Founders", "var(--gold)"] };
export function ListedPlace({ listedId }: { listedId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = game.exchange?.companies[listedId], back = () => open({ kind: "exchange" });
  if (!c) return <PlaceFrame title="Company" onBack={back}><Empty icon="exchange" title="No longer on the exchange" /></PlaceFrame>;
  const S = LISTED_SECTORS[c.sector], yr = c.history[0] ? c.price / c.history[0] - 1 : 0, [lo, hi] = range52(c), k = yourStake(game, c), seats = listedSeats(game, c), mine = yourShares(game, c), last = c.results.at(-1), gain = mine * c.price - c.yourCost, pe = peRatio(c), y = dividendYield(c);
  const holders = Object.entries(c.holders).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([h, n]) => ({ name: h === game.holdingId ? "You" : HOLDER[h]?.[0] ?? game.funds?.[h]?.name ?? h, color: h === game.holdingId ? "var(--accent)" : HOLDER[h]?.[1] ?? "var(--teal)", k: n / c.shares }));
  return (
    <PlaceFrame title={c.name} subtitle={`${c.ticker} · ${S.label}`} icon={S.icon} onBack={back}>
      <section className="stack">
        <div className="card">
          <div className="pg-price"><b>{price$(c.price)}</b><span><Change x={weekChange(c)} /> this week</span><span><Change x={yr} d={0} /> in a year</span></div>
          <LineChart height={150} series={[{ name: "Price of a share", color: yr >= 0 ? "var(--pos)" : "var(--neg)", points: dated(c.history, game.week) }]} format={(v) => `$${(v / 100).toFixed(v < 10000 ? 2 : 0)}`} label={weekToDate} />
          <p className="small">{c.about}</p>
        </div>
        {mine > 0 && <><Glance tone="teal" items={[{ label: "Your part", value: share(k), sub: seats ? `${seats} of 7 seats` : "no seat yet" }, { label: "Worth", value: usdShort(mine * c.price), sub: `paid ${usdShort(c.yourCost)}` }, { label: "Result", value: signed(gain), tone: goodBad(gain), sub: `+ ${usdShort(c.yourDividends)} dividends` }]} /></>}
        {!seats && k >= LISTED_SEAT_FROM && <Alerts list={[{ icon: "vote", tone: "gold", title: "Your board seat is coming", sub: "You take it at the next meeting" }]} />}
        {k >= TAKEOVER_FROM && <Takeover c={c} />}
        {k < 1 && <Trade c={c} />}
        {seats > 0 && <BoardCard companyId={c.id} />}
        <h3>How is it doing</h3>
        <div className="card lines">
          <Item icon="tag" tone="blue" title="Whole company" sub="All shares together" right={usdShort(marketCap(c))} />
          <Item icon="hourglass" tone="violet" title="Price against profit" sub={`Years of profit in the price; ${S.pe} is normal here`} right={pe > 0 ? `${pe.toFixed(1)}×` : "–"} note={pe > 0 ? (pe < S.pe * 0.85 ? "cheap" : pe > S.pe * 1.2 ? "expensive" : "normal") : "no profit"} />
          <Item icon="coins" tone="green" title="Dividend" sub="Paid out a year, as part of the price" right={share(y)} />
          {last && <Item icon={last.eps >= last.expected ? "smile" : "frown"} tone={last.eps >= last.expected ? "pos" : "neg"} title={last.eps >= last.expected ? "Beat the forecast" : "Missed the forecast"} sub={`Profit a share in ${weekToDate(last.week)}; next forecast ${price$(c.expectedEps)}`} right={price$(last.eps)} note={`${price$(last.expected)} expected`} />}
          <div className="pg-range"><small>Lowest in a year<b>{price$(lo)}</b></small><i><u style={{ left: `${((c.price - lo) / Math.max(1, hi - lo)) * 100}%` }} /></i><small>Highest<b>{price$(hi)}</b></small></div>
        </div>
        <div className="card"><strong>Who owns it</strong><div className="sharebar">{holders.map((h) => <i key={h.name} style={{ width: share(h.k), background: h.color }} />)}</div><div className="share-legend small">{holders.map((h) => <span key={h.name}><i style={{ background: h.color }} />{h.name} {share(h.k)}</span>)}</div></div>
        {c.board.log.length > 0 && <div className="card"><strong>What the board decided</strong>{c.board.log.slice(0, 4).map((l, i) => <p key={i} className="small"><span className="muted">{weekToDate(l.week)}</span> {l.text}</p>)}</div>}
        <p className="tiny muted">Sales last quarter {usdShort(last?.revenue ?? c.revenueQ)}. {usd0(c.price * 100)} buys 100 shares.</p>
      </section>
    </PlaceFrame>
  );
}

/** From 50% you can offer for every other share; at 100% the company can join your group. */
function Takeover({ c }: { c: ListedCo }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cash = game.entities[game.mainCompanyId]!.ledger.cash;
  if ((c.holders[game.holdingId] ?? 0) >= c.shares) return (
    <div className="card highlight">
      <Head icon="trophy" tone="gold">It is all yours</Head>
      <p className="small">Take {c.name} into your group: it leaves the exchange, and its profit comes to your company every quarter.</p>
      <button className="btn primary" onClick={() => { if (confirm(`Add ${c.name} to your group? It leaves the exchange.`)) { if (act({ type: "mergeCompany", companyId: c.id })) useApp.getState().open({ kind: "exchange" }); } }}>Add to my group</button>
    </div>
  );
  const q = buyRestQuote(game, c), short = cash < q.cost;
  return (
    <div className="card highlight">
      <Head icon="crown" tone="gold">You control it: buy the rest?</Head>
      <p className="small muted">Offer {Math.round(TAKEOVER_PREMIUM * 100)}% over today's price for every share you don't have. With all of them it can join your group.</p>
      <Facts rows={[["Shares to buy", q.rest.toLocaleString("en-US")], ["Your offer for each", price$(q.price)], short && ["You have", usdShort(cash), "neg"]]} />
      <button className="btn" disabled={short} onClick={() => { if (confirm(`Buy the rest of ${c.name} for ${usdShort(q.cost)}?`)) act({ type: "buyRest", companyId: c.id }); }}>Offer {usdShort(q.cost)}</button>
    </div>
  );
}
