import { useMemo, useState, type ReactNode } from "react";
import { JOBS,
  CITIES, CITY_WORKS, INDUSTRY_MIN_VALUE, MOST_ORDERS, PRODUCTS, PRODUCT_IDS, bidsFor, countOnIt, factoriesOf, factoryIn, factoryName, factoryPlan, factorySpeed, factoryWorth, groupMoney, haltText, industryBlocked, industryBosses, industryCo, industryMoment, onSale, orderFits, orderLate, ownNeed, priceWord, storeRoom, valuation, waitsFor,
  type Cents, type CityId, type Factory, type Fit, type GameState, type IndustryState, type Offer, type Order, type ProductId,
} from "@b2b/engine";
import { useApp } from "../store";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { IndustryView, PRODUCT_LOOK } from "../ui/FactoryArt";
import { Icon, IconTile } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { siteLink } from "./OwnParts";
import { BossCard } from "./StoresPlace";
import { Alerts, Bar, Empty, Facts, Glance, Head, Item, NeedsCard, Picks, Promise, Setting, Tabs, Works, goodBad, plural, signed, usdShort, type Alert } from "./parts";
import "../css/industry.css";

export type IndustryTab = "make" | "orders" | "company";
export const pc = (x: number, d = 0) => `${(x * 100).toFixed(d).replace(/\.0$/, "")}%`;
const low = (x: string) => x[0]!.toLowerCase() + x.slice(1);
export const Flag = ({ city }: { city: CityId }) => <span className="air-ends" style={{ width: 34 }} aria-hidden><i>{CITIES[city].flag}</i></span>;
/** How well a city suits a product, in one word. */
export const fitWord = (x: number): [text: string, tone: string] => (x >= 1.1 ? ["Very good here", "pos"] : x >= 1.03 ? ["Good here", "pos"] : x >= 0.97 ? ["Fine here", ""] : ["Not the best place", "warn-text"]);

/** Your factories: what they make, who gets it, and what the world wants from you. */
export function IndustryPlace({ start }: { start?: IndustryTab }) {
  const game = useApp((s) => s.game)!, a = game.industry, e = industryCo(game), [tab, setTab] = useState<IndustryTab>(start ?? "make"), [pick, setPick] = useState<ProductId>(() => bestProduct(game));
  const show = (p: ProductId) => { setTab("make"); setPick(p); requestAnimationFrame(() => document.getElementById(a?.factories.some((f) => f.product === p) ? `in-${p}` : "in-build")?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const hero = <IndustryView game={game} onPick={show} />;
  if (!a || !e) {
    const why = industryBlocked(game, valuation(game).equity);
    return (
      <PlaceFrame title="Your own factories" subtitle="Make what you buy from others now" icon="factory" hero={hero}><SoldNote kind="industry" />
        <section className="stack">
          <Promise icon="factory" tone="gold" headline="Stop paying somebody else" promises={[["price", "Your companies pay a third less", "For steel, chips, planes and what stands on your shelves. And they get it sooner"], ["link", "But they count on it", "A strike, a broken machine or a mine under water, and your sites and stores wait too"], ["handshake", "The rest goes to the world", "Rivals would love to buy it. You decide whether they may"]]} />
          {why ? <NeedsCard needs={[{ label: "Worth of your company", have: valuation(game).equity, want: INDUSTRY_MIN_VALUE, show: usdShort }]} /> : <Build pick={pick} setPick={setPick} />}
        </section>
      </PlaceFrame>
    );
  }
  const last = a.history.at(-1), up = a.factories.filter((f) => f.level > 0), run = up.filter((f) => factorySpeed(game, f) === 1).length, asks = a.offers.length;
  return (
    <PlaceFrame title={e.name} subtitle={a.factories.length ? `${plural(a.factories.length, "factory", "factories")} in ${plural(new Set(a.factories.map((f) => f.city)).size, "city", "cities")}` : "No factories now"} icon="factory" hero={hero}>
      <Glance tone="gold" items={[{ label: "Profit", value: up.length ? signed(last?.profit ?? 0) : "–", tone: up.length ? goodBad(last?.profit ?? 0) : "", sub: "a week" }, { label: "Saved", value: last?.saved ? usdShort(last.saved) : "–", tone: last?.saved ? "pos" : "", sub: "for your others" }, { label: "Running", value: up.length ? `${run} of ${up.length}` : "–", tone: up.length && run < up.length ? "neg" : "", sub: run < up.length ? "the rest is slow or shut" : "at full speed" }]} />
      <Tabs value={tab} onPick={setTab} options={[["make", "Factories", a.factories.length], ["orders", "Orders", asks ? <span key="n" className="pos">{asks} new</span> : a.orders.length], ["company", "Company"]]} />
      {tab === "make" && <Make toBoss={() => setTab("company")} a={a} pick={pick} setPick={setPick} />}
      {tab === "orders" && <Orders a={a} />}
      {tab === "company" && <Company a={a} />}
    </PlaceFrame>
  );
}
/** What is worth making first: the best return in one of your cities. */
function bestProduct(s: GameState): ProductId { const l = PRODUCT_IDS.map((p) => ({ p, back: Math.max(0, ...s.cities.filter((c) => !factoryIn(s, c)).map((c) => factoryPlan(s, c, p)?.back ?? 0)) })); return l.sort((x, y) => y.back - x.back)[0]!.p; }

// ───────────────────────── What they make, and who gets it ─────────────────────────

function Make({ a, pick, setPick, toBoss }: { a: IndustryState; pick: ProductId; setPick: (p: ProductId) => void; toBoss: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), q = industryMoment(game), waits = [...new Map(a.dues.filter((d) => waitsFor(game, d.id)).map((d) => [d.id, d])).values()], short = a.orders.filter((o) => orderLate(game, o) > 0);
  const alerts: (Alert | false)[] = [
    ...a.factories.filter((f) => haltText(game, f)).map((f): Alert => ({ icon: "warning", tone: "neg", title: `${factoryName(f)} stands still`, sub: haltText(game, f)!, go: () => open({ kind: "factory", city: f.city }) })),
    a.factories.length > 1 && !a.boss && { icon: "suit", tone: "blue", title: "Nobody runs your factories", sub: "A Head of Manufacturing gets a little more out of every one", go: toBoss },
    ...waits.slice(0, 2).map((d): Alert => ({ icon: PRODUCT_LOOK[d.product].icon, tone: "neg", title: `${d.name} waits`, sub: `No ${low(PRODUCTS[d.product].name)} left for it`, go: () => open(siteLink(game, d.id)) })),
    short.length > 0 && { icon: "clock", tone: "gold", title: `${short[0]!.who} will get it too late`, sub: `About ${plural(Math.min(99, orderLate(game, short[0]!)), "week")} late, as things go now`, go: () => open({ kind: "industry", tab: "orders" }) },
  ];
  const mine = PRODUCT_IDS.filter((p) => factoriesOf(game, p).length);
  return (
    <section className="stack">
      {(onSale(game, "industry") || bidsFor(game, "industry").length > 0) && <SaleCard kind="industry" />}
      {q && <ChoiceCard ask={q} until={q.until} who={a.boss?.name} onPick={(p) => act({ type: "answerIndustry", pick: p })} />}
      <Alerts list={alerts} />
      {mine.map((p) => <ProductCard key={p} a={a} p={p} />)}
      <Build pick={pick} setPick={setPick} />
    </section>
  );
}
const PARTS = [["own", "Your companies"], ["orders", "Big orders"], ["sold", "The world"], ["kept", "Store room"]] as const;
/** One bar: how much of it went to your own companies, to orders, to the world and into the store room. */
function Flow({ parts }: { parts: Record<(typeof PARTS)[number][0], Cents> }) {
  const sum = PARTS.reduce((x, [k]) => x + parts[k], 0), on = PARTS.filter(([k]) => parts[k] > 0);
  if (!sum) return null;
  return (
    <div className="in-flow"><div className="in-bar" role="img" aria-label={on.map(([k, l]) => `${l} ${pc(parts[k] / sum)}`).join(", ")}>{on.map(([k]) => <i key={k} className={k} style={{ flexGrow: Math.max(0.02, parts[k] / sum) }} />)}</div>
      <div className="in-key">{PARTS.map(([k, l]) => <span key={k} className={parts[k] ? "" : "none"}><i className={k} />{l}<b>{parts[k] ? usdShort(parts[k]) : "–"}</b></span>)}</div></div>
  );
}
function ProductCard({ a, p }: { a: IndustryState; p: ProductId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), P = PRODUCTS[p], L = PRODUCT_LOOK[p], fs = factoriesOf(game, p), up = fs.some((f) => f.level > 0), F = a.flow?.[p], x = a.prices[p].x, us = a.use[p] !== "all", room = storeRoom(game, p), stock = a.stock[p] ?? 0, part = a.shelf?.part ?? 0, need = a.dues.some((d) => d.product === p && d.left > 0) || a.orders.some((o) => o.product === p);
  return (
    <div className="card in-prod" id={`in-${p}`}><Head icon={L.icon} tone={L.tone} end={up && <span className="right"><b className={x > 1.12 ? "pos" : x < 0.92 ? "neg" : ""}>{priceWord(x)}</b><small className="muted">{Math.abs(x - 1) < 0.02 ? "usual price" : `${x > 1 ? "+" : "−"}${pc(Math.abs(x - 1))} on the price`}</small></span>}>{P.name}</Head>
      <div className="lines">{fs.map((f) => <FactoryRow key={f.id} f={f} onClick={() => open({ kind: "factory", city: f.city })} />)}</div>
      {up && <>
        <h4>Who gets it</h4>
        {F && F.own + F.orders + F.sold > 0 ? <Flow parts={{ own: F.own, orders: F.orders, sold: F.sold, kept: Math.max(0, F.made - F.own - F.orders - F.sold) }} /> : <p className="small muted">{F?.made === 0 ? "Nothing comes out now." : "The first ones go into the store room."}</p>}
        <Picks<"us" | "all"> value={us ? "us" : "all"} onPick={(use) => act({ type: "setIndustry", product: p, use })} options={[{ id: "us", label: "Your companies first", sub: "They pay a third less" }, { id: "all", label: "All to the world", sub: "Yours buy elsewhere" }]} />
        {us && <p className="small muted">{p === "goods" ? (part > 0.005 ? <>{pc(part)} of what stands on your shelves is your own. Half is the most people want.</> : "You have no stores that could sell it.") : need ? `${countOnIt(game, p)}. ${P.for} ${p === "stone" ? "all use" : "uses"} it.` : `${P.for} ${p === "stone" ? "need" : "needs"} none now.`}</p>}
        {us && room > 0 && <Bar label="Store room" value={stock / room} word={stock > room * 0.02 ? usdShort(stock) : "Empty"} tone={stock > room * 0.02 ? "" : "neg"} color="var(--caramel)" />}
        {P.rivals && <Setting icon="flag" title={`Rivals may buy too: ${P.rivals}`} sub={a.foes[p] ? "They pay 4% more and buy a lot. They also get stronger with it" : "They wait at somebody else's door, and that slows them down"}><Toggle on={!!a.foes[p]} onChange={(foes) => act({ type: "setIndustry", product: p, foes })} /></Setting>}
      </>}
    </div>
  );
}
export function FactoryRow({ f, onClick }: { f: Factory; onClick?: () => void }) {
  const game = useApp((s) => s.game)!, P = PRODUCTS[f.product], halt = haltText(game, f), slow = factorySpeed(game, f) === 0.5;
  return <Item pic={<Flag city={f.city} />} title={CITIES[f.city].name} onClick={onClick} sub={<>{f.level > 0 ? P.sizes[f.level - 1]!.name : P.one}{halt ? <span className="neg"> · {low(halt)}</span> : slow ? <span className="warn-text"> · half speed</span> : null}{f.works && <Works word={f.level ? "Grows" : "Being built"} weeksLeft={f.works.weeksLeft} paused={f.works.paused} />}</>} {...(f.level > 0 ? { right: usdShort(f.last?.made ?? 0), note: "a week" } : {})} />;
}

// ───────────────────────── A new one ─────────────────────────

function Build({ pick, setPick }: { pick: ProductId; setPick: (p: ProductId) => void }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [all, setAll] = useState(false), P = PRODUCTS[pick], need = ownNeed(game, pick), money = groupMoney(game);
  const list = useMemo(() => game.cities.filter((c) => !factoryIn(game, c)).map((c) => ({ c, plan: factoryPlan(game, c, pick)! })).sort((x, y) => y.plan.back - x.plan.back), [game, pick]), shown = all ? list : list.slice(0, 4);
  return (
    <div className="card" id="in-build"><Head icon="crane" tone="accent">{game.industry?.factories.length ? "Build another one" : "What do you want to make?"}</Head>
      <Picks<ProductId> value={pick} onPick={setPick} options={PRODUCT_IDS.map((p) => ({ id: p, label: PRODUCT_LOOK[p].short, ...PRODUCT_LOOK[p] }))} />
      <p className="small muted">{P.text}. {need > 1_000_000_00 ? <>Your companies use about <b>{usdShort(need)}</b> of it a week.</> : pick === "chips" ? "Your AI lab buys none now." : pick === "planes" ? "You buy no planes now." : pick === "goods" ? (game.storeGroup ? "Your stores are still small." : "You have no stores yet.") : "You build very little now."}</p>
      {list.length ? <div className="lines">{shown.map(({ c, plan }) => <Item key={c} pic={<Flag city={c} />} title={CITIES[c].name} sub={<>{usdShort(plan.cost)}{plan.cost * 0.2 > money && <span className="neg"> · too dear now</span>}, {plural(plan.weeks, "week")}. <span className={fitWord(CITY_WORKS[c].fit[pick])[1]}>{fitWord(CITY_WORKS[c].fit[pick])[0]}</span></>} right={<span className={goodBad(plan.week)}>{signed(plan.week)}</span>} note={`a week, ${pc(plan.back)} a year`} onClick={() => open({ kind: "factory", city: c, product: pick })} />)}</div> : <Empty icon="factory" title="Every city of yours has one">They can still grow.</Empty>}
      {list.length > 4 && <button className="btn small ghost" onClick={() => setAll(!all)}>{all ? "Only the best" : `All ${list.length} cities`}</button>}
      <p className="tiny muted">One factory in every city, and it can grow twice.</p></div>
  );
}

// ───────────────────────── Orders ─────────────────────────

const FIT: Record<Fit, [icon: string, text: string, tone: string]> = { easy: ["check", "You can make it in time", "pos"], tight: ["clock", "Only when your own companies wait", "warn-text"], no: ["warning", "More than you can make in time", "neg"] };
function Orders({ a }: { a: IndustryState }) {
  const game = useApp((s) => s.game)!, full = a.orders.length >= MOST_ORDERS;
  return (
    <section className="stack">
      {a.offers.map((o) => <OfferCard key={o.id} o={o} full={full} />)}
      {a.orders.length > 0 && <><h3>You are making</h3><div className="card lines">{a.orders.map((o) => <OrderRow key={o.id} o={o} />)}</div></>}
      {!a.offers.length && !a.orders.length && <Empty icon="box" title="Nobody asks for anything big now">{a.factories.some((f) => f.level > 0) ? "Something new comes by every few weeks." : "They come once your first factory runs."}</Empty>}
      {!!(a.done || a.late) && <div className="card"><Facts rows={[["Orders in time", a.done ?? 0, "pos"], ["Orders too late", a.late ?? 0, a.late ? "neg" : ""]]} /></div>}
      <p className="tiny muted">An order pays better than the world, but it comes before your own companies. Too late, and you pay a quarter of it back. {game.industry?.auto && a.boss ? `${a.boss.name} takes what is easy.` : ""}</p>
    </section>
  );
}
function OfferCard({ o, full }: { o: Offer; full: boolean }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), L = PRODUCT_LOOK[o.product], fit = orderFits(game, o), [icon, text, tone] = FIT[fit], left = o.until - game.week;
  return (
    <div className="card in-offer"><div className="en-kind"><IconTile name={L.icon} tone={L.tone} size={46} /><span className="grow"><b>{o.who}</b><small className="muted" style={{ display: "block" }}>{o.what[0]!.toUpperCase() + o.what.slice(1)}</small></span><span className="right"><b>{usdShort(o.value * o.price)}</b><small className="pos" style={{ display: "block" }}>+{pc(o.price - 1)} on the price</small></span></div>
      <div className="in-fits"><span className={tone}><Icon name={icon} size={16} />{text}</span><span><Icon name="calendar" size={16} />{plural(o.weeks, "week")}</span>{o.foe && <span className="neg"><Icon name="flag" size={16} />A rival: it helps them</span>}</div>
      <div className="row"><button className="btn small ghost" onClick={() => act({ type: "leaveOffer", id: o.id })}>No, thanks</button><button className="btn small primary grow" disabled={full || fit === "no"} onClick={() => act({ type: "takeOrder", id: o.id })}>{full ? `${MOST_ORDERS} is the most at a time` : "Take it"}</button></div>
      <small className="muted">{left <= 1 ? "They want to know this week." : `They wait ${plural(left, "week")} for an answer.`}</small></div>
  );
}
function OrderRow({ o }: { o: Order }) {
  const game = useApp((s) => s.game)!, L = PRODUCT_LOOK[o.product], late = orderLate(game, o), done = 1 - o.left / o.value;
  return <Item icon={L.icon} tone={L.tone} title={o.who} sub={<>{o.what[0]!.toUpperCase() + o.what.slice(1)}<span className={`in-done ${late ? "late" : ""}`} aria-hidden><i style={{ width: `${Math.max(3, done * 100)}%` }} /></span>{late > 0 && <span className="neg">Will be late: {usdShort(o.fine)} back</span>}</>} right={pc(done)} note={`${plural(Math.max(0, o.due - game.week), "week")} left`} />;
}

// ───────────────────────── The company ─────────────────────────

function Company({ a }: { a: IndustryState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), past = a.history.slice(-104), raw = a.raw.x, worth = a.factories.reduce((x, f) => x + factoryWorth(game, f), 0), rows: [ReactNode, ReactNode, string?][] = [["Your companies paid less, so far", usdShort(a.saved), a.saved ? "pos" : ""], ["A buyer pays for the factories", usdShort(worth)], ["Ore, cotton and metal", raw > 1.15 ? "Dear now" : raw < 0.9 ? "Cheap now" : "Usual price", raw > 1.15 ? "neg" : raw < 0.9 ? "pos" : ""]];
  return (
    <section className="stack">
      {past.length > 8 && <div className="card"><Head icon="chart" tone="gold">What they earn a week</Head><LineChart height={120} series={[{ name: "Profit a week", color: "var(--gold)", points: past.map((w) => [w.week - game.week, w.profit / 100] as const) }]} format={(v) => usdShort(v * 100)} label={(x) => (x >= -1 ? "last week" : `${-x} weeks ago`)} from={0} /></div>}
      <div className="card"><Head icon="receipt" tone="muted">In numbers</Head><Facts rows={rows} /></div>
      <BossCard boss={a.boss} job={JOBS.industry} does={["A little more from every factory", "Answers when something comes up and you don't", "Can take the orders that are easy"]} choices={industryBosses(game)} onHire={(bossId) => act({ type: "hireIndustryBoss", bossId })} onFire={() => act({ type: "fireIndustryBoss" })} />
      {a.boss && <div className="card lines"><Setting icon="box" title="Let them take easy orders" sub="Only what fits, and never from a rival"><Toggle on={!!a.auto} onChange={(auto) => act({ type: "setIndustry", auto })} /></Setting></div>}
      <SaleCard kind="industry" />
    </section>
  );
}
