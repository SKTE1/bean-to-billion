import { useState, type CSSProperties } from "react";
import { bankCo, groupMoney } from "@b2b/engine";
import { purse } from "../lib/group";
import {
  LISTED_SECTORS, LISTED_SEAT_FROM, NO_SEAT_CAP, dividendYield, listedSeats, listedStakes, marketCap, maxBuyShares, peRatio, quoteBuy, quoteSell,
  comingUp, marketMood, range52, weekChange, weekToDate, yourShares, yourStake, TAKEOVER_FROM, TAKEOVER_PREMIUM, buyRestQuote, publicShares, type Headline, type ListedCo, type ListedSector, type Upcoming,
} from "@b2b/engine";
import { useApp } from "../store";
import { BoardCard, RepRow } from "../components/BoardSheets";
import { MoveSlider } from "../components/MoveSlider";
import { Logo } from "../components/OutcomeSheet";
import { BankPerk } from "./BuildPay";
import { PlaceFrame } from "../components/PlaceFrame";
import { usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { PriceChart } from "../ui/PriceChart";
import { LockedPlace } from "./LockedPlace";
import { Alerts, Empty, Facts, Glance, Head, Item, Seg, Tabs, goodBad, plural, signed, usdShort } from "./parts";

const price$ = (c: number) => (c >= 1e6 ? usdShort(c) : `$${(c / 100).toFixed(2)}`);
const pct = (x: number, d = 1) => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(d)}%`;
const share = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.001 ? 2 : 1)}%`;
/** The last weeks of a price with their week numbers, for a chart. */
const dated = (values: number[], week: number) => values.map((v, i) => [week - values.length + 1 + i, v] as const);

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

const away = (w: number) => (w <= 0 ? "this week" : w === 1 ? "next week" : `in ${w} weeks`);
const WAIT: Record<string, Tone> = { handshake: "gold", warning: "neg", law: "violet", hourglass: "teal", chart: "blue", world: "green", bell: "accent" };
/** What everyone waits for, soonest first. */
function Waiting({ items, most = 5, here }: { items: Upcoming[]; most?: number; /** On the page of the company itself. */ here?: boolean }) {
  const week = useApp((s) => s.game)!.week, open = useApp((s) => s.open), [all, setAll] = useState(false);
  return (
    <div className="card lines">
      {(all ? items : items.slice(0, most)).map((x, i) => <Item key={i} icon={x.icon} tone={WAIT[x.icon]} title={x.title} sub={<>{x.yours && !here && <span className="you-text">Your shares. </span>}{x.text}</>} right={<small className="ex-when">{away(x.week - week)}</small>} onClick={x.listedId && !here ? () => open({ kind: "listed", listedId: x.listedId! }) : undefined} />)}
      {items.length > most && <button className="ex-more" onClick={() => setAll(!all)}>{all ? "Show fewer" : `${items.length - most} more`}</button>}
    </div>
  );
}

/** One headline: whose news it is, what happened, and what it did to the price. */
function News({ h, here }: { h: Headline; /** On the page of the company itself. */ here?: boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = h.listedId ? game.exchange!.companies[h.listedId] : undefined, mine = !!c && yourShares(game, c) > 0, Tag = c && !here ? "button" : "div";
  return (
    <Tag className="plain line ex-news" {...(c && !here ? { onClick: () => open({ kind: "listed", listedId: c.id }) } : {})}>
      {!here && (h.logo ? <Logo logo={h.logo} size={36} /> : <IconTile name={h.sector ? LISTED_SECTORS[h.sector].icon : "world"} tone="blue" size={36} />)}
      <span className="grow"><b>{h.head}</b><small className="muted">{mine && !here && <span className="you-text">Your shares. </span>}{h.body}</small></span>
      {h.move !== undefined && Math.abs(h.move) >= 0.002 && <span className="right"><b><Change x={h.move} /></b></span>}
    </Tag>
  );
}

function NewsTab() {
  const game = useApp((s) => s.game)!, ex = game.exchange!, [older, setOlder] = useState<number[]>([]);
  const mine = (h: Headline) => (h.listedId && ex.companies[h.listedId] && yourShares(game, ex.companies[h.listedId]!) > 0 ? 1 : 0), weight = (h: Headline) => mine(h) + Math.abs(h.move ?? 0) + (h.listedId ? 0 : 0.12);
  const weeks = [...new Set(ex.headlines.map((h) => h.week))].sort((a, b) => b - a), next = comingUp(game);
  return (
    <section className="stack">
      {next.length > 0 && <><h3>Coming up</h3><Waiting items={next} most={4} /></>}
      {weeks.map((w) => {
        const list = ex.headlines.filter((h) => h.week === w).sort((a, b) => weight(b) - weight(a)), open = older.includes(w), n = w === weeks[0] ? 7 : 3;
        return (
          <div key={w} className="stack tight">
            <h3>{w >= game.week - 1 ? "This week" : w === game.week - 2 ? "Last week" : game.week - w < 9 ? `${game.week - w - 1} weeks ago` : weekToDate(w)}</h3>
            <div className="card lines">{(open ? list : list.slice(0, n)).map((h, i) => <News key={i} h={h} />)}
              {list.length > n && <button className="ex-more" onClick={() => setOlder(open ? older.filter((x) => x !== w) : [...older, w])}>{open ? "Show fewer" : `${list.length - n} more`}</button>}</div>
          </div>
        );
      })}
      {!weeks.length && <Empty icon="news" title="No news yet">After the first week of trading you read here what happened, and why.</Empty>}
    </section>
  );
}

type Sort = "value" | "move" | "yield";
export function ExchangePlace() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  const [tab, setTab] = useState<"market" | "news" | "mine">("market"), [full, setFull] = useState(false), [sector, setSector] = useState<ListedSector | "all">("all"), [sort, setSort] = useState<Sort>("value");
  const ex = game.exchange, co = game.entities[game.mainCompanyId]!, own = game.ownListing;
  if (!ex) return <LockedPlace which="exchange" subtitle="The doors open soon" when="Trading starts next week" />;
  const all = Object.values(ex.companies), stakes = listedStakes(game), idx = ex.index, now = idx.at(-1) ?? 0, year = idx.slice(-52), up = [...all].sort((a, b) => weekChange(b) - weekChange(a));
  const list = all.filter((c) => sector === "all" || c.sector === sector).sort((a, b) => (sort === "value" ? marketCap(b) - marketCap(a) : sort === "move" ? Math.abs(weekChange(b)) - Math.abs(weekChange(a)) : dividendYield(b) - dividendYield(a)));
  const pes = all.map(peRatio).filter((x) => x > 0), avgPe = pes.reduce((a, b) => a + b, 0) / Math.max(1, pes.length);
  const value = stakes.reduce((a, x) => a + x.value, 0), gain = stakes.reduce((a, x) => a + x.gain, 0), divs = all.reduce((a, c) => a + c.yourDividends, 0);
  const mood = marketMood(ex), fresh = ex.headlines.filter((h) => h.week === game.week - 1).length, shown = sector !== "all" || full ? list : list.slice(0, 8);
  const sectors = (Object.keys(LISTED_SECTORS) as ListedSector[]).map((k) => { const cs = all.filter((c) => c.sector === k); return { k, n: cs.length, ch: cs.reduce((a, c) => a + weekChange(c), 0) / Math.max(1, cs.length) }; });
  return (
    <PlaceFrame title="Stock exchange" subtitle={purse(game, "to invest")} icon="exchange">
      <Tabs value={tab} onPick={setTab} options={[["market", "Market", plural(all.length, "company", "companies")], ["news", "News", fresh ? `${fresh} this week` : "quiet"], ["mine", "Your shares", stakes.length ? usdShort(value) : "none yet"]]} />
      {tab === "news" ? <NewsTab /> : tab === "market" ? <section className="stack">
        <div className="card">
          <div className="row between"><strong>The market</strong><span className={`ex-mood ${mood.tone}`}>{mood.label}</span></div>
          <div className="pg-price"><b>{now.toFixed(1)}</b>{idx.length > 1 && <span><Change x={now / idx.at(-2)! - 1} /> this week</span>}{year.length > 4 && <span><Change x={now / year[0]! - 1} d={0} /> in a year</span>}</div>
          <LineChart height={130} series={[{ name: "All shares together", color: "var(--teal)", points: dated(year, game.week) }]} format={(v) => v.toFixed(v % 1 ? 1 : 0)} label={weekToDate} />
          <p className="small muted">{mood.note} Shares cost {avgPe.toFixed(0)}× a year's profit.</p>
        </div>
        <div className="pg-movers"><div><h4><Icon name="up" size={15} className="pos" /> Up most</h4><div>{up.slice(0, 3).map((c) => <Mover key={c.id} c={c} />)}</div></div><div><h4><Icon name="down" size={15} className="neg" /> Down most</h4><div>{up.slice(-3).reverse().map((c) => <Mover key={c.id} c={c} />)}</div></div></div>
        <div className="card lines"><Item icon="bell" tone="gold" title={own ? `${co.name} is listed` : `Take ${co.name} public`} sub={own ? (publicShares(game) > 0 ? `Buy your own shares back: ${share(publicShares(game) / co.sharesOutstanding)} is for sale` : "Owners and board") : "Sell a part of your own company here"} right={own ? price$(own.price) : undefined} onClick={() => open({ kind: "office", dept: "owners" })} /></div>
        <div className="ex-sectors">{sectors.map(({ k, n, ch }) => (
          <button key={k} className={`${Math.abs(ch) < 0.004 ? "" : ch > 0 ? "up" : "down"} ${sector === k ? "on" : ""}`} aria-pressed={sector === k} style={{ "--k": Math.min(1, Math.abs(ch) / 0.07) } as CSSProperties} onClick={() => setSector(sector === k ? "all" : k)}>
            <Icon name={LISTED_SECTORS[k].icon} size={22} /><b>{LISTED_SECTORS[k].label}</b><small>{n ? pct(ch) : "–"}</small>
          </button>))}</div>
        <h3 className="pg-sector">{sector === "all" ? "All companies" : <><Icon name={LISTED_SECTORS[sector].icon} size={19} /> {LISTED_SECTORS[sector].label}</>}{sector !== "all" && <button className="ex-clear" onClick={() => setSector("all")}>Show all</button>}</h3>
        <Seg<Sort> value={sort} onPick={setSort} options={[["value", "Biggest"], ["move", "Moved most"], ["yield", "Best dividend"]]} />
        <div className="card lines">{shown.map((c) => <Row key={c.id} c={c} />)}{sector === "all" && list.length > 8 && <button className="ex-more" onClick={() => setFull(!full)}>{full ? "Show fewer" : `All ${list.length} companies`}</button>}</div>
        <p className="tiny muted">You can own up to {Math.round(NO_SEAT_CAP * 100)}% of a company without a board seat. From {Math.round(LISTED_SEAT_FROM * 100)}% you get one at the next meeting, and may buy on, up to control at 50%.</p>
      </section> : <section className="stack">
        {own && <div className="card lines"><Item icon="cup" tone="gold" title={co.name} sub={`Your own company, you have ${share((co.shareholders[game.holdingId] ?? 0) / co.sharesOutstanding)}. Buy shares back here`} right={usdShort(own.price * (co.shareholders[game.holdingId] ?? 0))} onClick={() => open({ kind: "office", dept: "owners" })} /></div>}
        {stakes.length ? <><Glance tone="teal" items={[{ label: "Worth", value: usdShort(value), sub: plural(stakes.length, "company", "companies") }, { label: "Result", value: signed(gain), tone: goodBad(gain), sub: "against what you paid" }, { label: "Dividends", value: usdShort(divs), sub: "received so far" }]} />
          <div className="card lines">{[...stakes].sort((a, b) => b.value - a.value).map(({ c }) => <Row key={c.id} c={c} mine />)}</div>
          <RepRow /></>
          : <><Empty icon="exchange" title={own ? "No shares of other companies" : "No shares yet"}>A share is a small part of a company: you get part of its profit, and it can be worth more later.</Empty><button className="btn primary" onClick={() => setTab("market")}>Look at the market</button></>}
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
  const wallet = groupMoney(game), mine = yourShares(game, c), maxShares = maxBuyShares(game, c);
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
      <Head icon="handshake" tone="teal" end={<small className="muted">{purse(game)}</small>}>Buy or sell</Head>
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
  if (!c) return <PlaceFrame title="Company" onBack={back}><Empty icon="exchange" title="No longer on the exchange">It was sold, or it went under.</Empty></PlaceFrame>;
  const S = LISTED_SECTORS[c.sector], yr = c.history[0] ? c.price / c.history[0] - 1 : 0, [lo, hi] = range52(c), k = yourStake(game, c), seats = listedSeats(game, c), mine = yourShares(game, c), last = c.results.at(-1), gain = mine * c.price - c.yourCost, pe = peRatio(c), y = dividendYield(c), st = c.story, next = comingUp(game, c.id), news = c.news.slice(0, 5);
  const holders = Object.entries(c.holders).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([h, n]) => ({ name: h === game.holdingId ? "You" : HOLDER[h]?.[0] ?? game.funds?.[h]?.name ?? h, color: h === game.holdingId ? "var(--accent)" : HOLDER[h]?.[1] ?? "var(--teal)", k: n / c.shares }));
  return (
    <PlaceFrame title={c.name} subtitle={`${c.ticker} · ${S.label}`} icon={S.icon} onBack={back}>
      <section className="stack">
        <div className="card">
          <div className="pg-price"><b>{price$(c.price)}</b><span><Change x={weekChange(c)} /> this week</span><span><Change x={yr} d={0} /> in a year</span></div>
          <LineChart height={150} series={[{ name: "Price of a share", color: yr >= 0 ? "var(--pos)" : "var(--neg)", points: dated(c.history, game.week) }]} format={(v) => `$${(v / 100).toFixed(v < 10000 ? 2 : 0)}`} label={weekToDate} />
          <p className="small">{c.about}</p>
        </div>
        {st?.kind === "bid" && <Alerts list={[{ icon: "handshake", tone: "gold", title: `${st.data.buyer} offers ${price$(st.offer!)} a share`, sub: mine ? `That is ${usdShort(mine * st.offer!)} for yours, if the sale goes through. You can also sell now.` : "If the sale goes through, every owner gets that price. If not, the price falls back." }]} />}
        {st?.kind === "rescue" && <Alerts list={[{ icon: "warning", tone: "neg", title: "It can't pay its bills", sub: `If nobody helps ${away(st.due - game.week)}, the shares are worth nothing.` }]} />}
        {mine > 0 && <><Glance tone="teal" items={[{ label: "Your part", value: share(k), sub: seats ? `${seats} of 7 seats` : "no seat yet" }, { label: "Worth", value: usdShort(mine * c.price), sub: `paid ${usdShort(c.yourCost)}` }, { label: "Result", value: signed(gain), tone: goodBad(gain), sub: `+ ${usdShort(c.yourDividends)} dividends` }]} /></>}
        {!seats && k >= LISTED_SEAT_FROM && <Alerts list={[{ icon: "vote", tone: "gold", title: "Your board seat is coming", sub: "You take it at the next meeting" }]} />}
        {k >= TAKEOVER_FROM && <Takeover c={c} />}
        {k < 1 && <Trade c={c} />}
        {c.id === bankCo(game)?.id && <div className="card lines"><BankPerk title="It pays 60% of what you build" /></div>}
        {seats > 0 && <BoardCard companyId={c.id} />}
        {news.length > 0 && <><h3>In the news</h3><div className="card lines">{news.map((x, i) => <News key={i} here h={{ week: x.week, head: x.text, body: weekToDate(x.week), move: x.move }} />)}</div></>}
        <h3>Coming up</h3><Waiting here items={next} />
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
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cash = groupMoney(game);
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
