import { weekly } from "../lib/format";
import { useState, type ReactNode } from "react";
import { groupMoney } from "@b2b/engine";
import {
  CARRY, CITIES, FUND_COMMITS, FUND_MIN_VALUE, LP_TEXT, MGMT_FEE, fundBlocked, fundHoldings, fundNav, launchQuote, multiple, standing, valuation, weekToDate, yourFundValue,
  type CityId, type Fund, type FundRisk, type FundSettings, type FundSpeed, type FundTarget,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper, Toggle } from "../components/ShopCards";
import { Empty, Facts, Glance, Head, Item, Picks, Seg, Setting, Tabs, goodBad, plain, plural, sentence, usdShort } from "./parts";
import { LockedPlace } from "./LockedPlace";

const RISKS: { id: FundRisk; label: string; icon: string; tone: "neg" | "gold" | "green"; text: string }[] = [
  { id: "risky", label: "Risky", icon: "fire", tone: "neg", text: "Early rounds and fast growers: big wins, more that go wrong." },
  { id: "balanced", label: "Balanced", icon: "law", tone: "gold", text: "Startups that will probably get their money, and shares below their value." },
  { id: "safer", label: "Safer", icon: "shield", tone: "green", text: "No first rounds; only shares that pay a dividend." },
];
const x = (m: number) => `${m.toFixed(2)}×`;

function Plan({ s, set }: { s: FundSettings; set: (p: Partial<FundSettings>) => void }) {
  return <>
    <Picks value={s.risk} onPick={(risk) => set({ risk })} options={RISKS} />
    <p className="small muted">{RISKS.find((r) => r.id === s.risk)!.text} It looks first at companies you own a part of, and buys others too.</p>
    <Seg<FundTarget> label="It buys" value={s.target} onPick={(target) => set({ target })} options={[["startups", "Startups"], ["listed", "Shares"], ["both", "Both"]]} />
    <Seg<FundSpeed> label="How fast" value={s.speed} onPick={(speed) => set({ speed })} options={[["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]]} />
    <Setting title="Money at work" sub="The rest stays in cash"><Stepper value={Math.round(s.deploy * 100)} min={50} max={100} step={10} format={(v) => `${v}%`} onChange={(v) => set({ deploy: v / 100 })} /></Setting>
  </>;
}

/** The life of a fund: buy for two years, sell for three, done. */
function Life({ f, week }: { f: Fund; week: number }) {
  const all = Math.max(1, f.closeBy - f.startedWeek), turn = (f.investUntil - f.startedWeek) / all, now = Math.min(1, (week - f.startedWeek) / all);
  return <div className="pg-life"><i><u style={{ width: `${turn * 100}%` }} /><u /><s style={{ left: `${now * 100}%` }} /></i><div><span style={{ width: `${turn * 100}%` }} className={f.phase === "investing" ? "on" : ""}>Buying</span><span className={f.phase !== "investing" ? "on" : ""}>Selling and paying back</span></div></div>;
}

function LaunchCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const [commit, setCommit] = useState(FUND_COMMITS[1]!), [settings, setSettings] = useState<FundSettings>({ target: "both", risk: "balanced", deploy: 0.9, speed: "normal", on: true });
  const why = fundBlocked(game), q = launchQuote(game, commit), n = Object.keys(game.funds ?? {}).length, cash = groupMoney(game);
  if (why) return <div className="card lines"><Item icon="lock" tone="muted" title="A next fund" sub={why} /></div>;
  return (
    <div className="card">
      <Head icon="fund" tone="blue">Raise {n ? "your next fund" : "your first fund"}</Head>
      <Glance tone="blue" items={[{ label: "The fund", value: usdShort(q.size), sub: `${usdShort(q.fromOthers)} from others` }, { label: "You put in", value: usdShort(q.yourCommit), sub: `of ${usdShort(cash)}` }, { label: "You earn", value: usdShort(weekly(q.feePerYear)), tone: "pos", sub: "a week in fees" }]} />
      <Seg value={commit} onPick={setCommit} label="Your own part" options={FUND_COMMITS.map((c) => [c, `${Math.round(c * 100)}%`])} />
      <Plan s={settings} set={(p) => setSettings({ ...settings, ...p })} />
      <button className="btn primary" onClick={() => { if (confirm(`Raise a ${usdShort(q.size)} fund? Your company puts in ${usdShort(q.yourCommit)}.`)) act({ type: "launchFund", commit, settings, city }); }}>Raise {usdShort(q.size)}<span className="btn-sub">{usdShort(q.yourCommit)} of it from you</span></button>
      <p className="tiny muted">It buys for 2 years, then sells over 3 and pays everyone back. On top of the {Math.round(MGMT_FEE * 100)}% fee you keep {Math.round(CARRY * 100)}% of the gains. What it owns counts for your board seats.{!game.fundHouse && ` Your fund house opens here in ${CITIES[city].name}.`}</p>
    </div>
  );
}

function FundCard({ f }: { f: Fund }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), [tab, setTab] = useState<"fund" | "holdings" | "record">("fund");
  const nav = fundNav(game, f), m = multiple(f, nav), hold = fundHoldings(game, f).sort((a, b) => b.value - a.value), set = (p: Partial<FundSettings>) => act({ type: "fundSettings", fundId: f.id, settings: p }), buying = f.phase === "investing";
  const yours = (h: (typeof hold)[number]) => ((h.kind === "startup" ? game.startups[h.id]?.shareholders : game.exchange?.companies[h.id]?.holders)?.[game.holdingId] ?? 0) > 0;
  return <>
    <Glance tone="blue" items={[{ label: "For every $1", value: `$${m.toFixed(2)}`, tone: goodBad(m - 1), sub: "paid back or still there" }, { label: "Worth now", value: usdShort(nav), sub: `of ${usdShort(f.size)} raised` }, { label: "You earned", value: usdShort(f.feesEarned + f.carryEarned), tone: "pos", sub: "fees and gains" }]} />
    <div className="card"><div className="row between"><strong>{f.name}</strong><small className="muted">{plural(Math.max(0, (buying ? f.investUntil : f.closeBy) - game.week), "week")} left</small></div><Life f={f} week={game.week} /></div>
    <Tabs value={tab} onPick={setTab} options={[["fund", buying ? "Steer it" : "Money"], ["holdings", "What it owns", hold.length], ["record", "Investors", f.lps.length]]} />
    {tab === "fund" && <>
      {buying && <div className="card"><Head icon="target" tone="gold" end={<Toggle on={f.settings.on} onChange={(on) => set({ on })} />}>{f.settings.on ? "The fund is buying" : "Buying is paused"}</Head><Plan s={f.settings} set={set} /></div>}
      <div className="card"><Head icon="wallet" tone="green">The money</Head><Facts rows={[["Cash in the fund", usdShort(f.cash)], ["Paid back to investors", usdShort(f.distributed)], ["Your own part is worth", usdShort(yourFundValue(game, f))], ["Fees so far", usdShort(f.feesEarned), "pos"], ["Your cut of the gains", usdShort(f.carryEarned), goodBad(f.carryEarned)]]} />
        {buying && <button className="btn small ghost" onClick={() => { if (confirm(`Stop buying for good? ${f.name} starts selling now, and you can raise a new fund.`)) act({ type: "endFundInvesting", fundId: f.id }); }}>Stop buying, start selling</button>}</div></>}
    {tab === "holdings" && (hold.length ? <div className="card lines">{hold.map((h) => <Item key={h.key} icon={h.icon} tone={h.kind === "startup" ? "violet" : "blue"} title={h.name} sub={`${(h.stake * 100).toFixed(1)}% · ${h.kind === "startup" ? "startup" : "listed"}${yours(h) ? " · yours too" : ""}`} right={usdShort(h.value)} note={h.cost ? x(h.value / h.cost) : undefined} noteTone={goodBad(h.value - h.cost)} onClick={() => open(h.kind === "startup" ? { kind: "startup", startupId: h.id } : { kind: "listed", listedId: h.id })} />)}</div>
      : <Empty icon="cart" title="Nothing bought yet">It joins startup rounds as soon as they open, and buys shares each week.</Empty>)}
    {tab === "record" && <>
      <div className="card"><Head icon="trophy" tone="gold">How it is doing</Head><p className="small">{sentence(standing(f, nav))}</p><Facts rows={[["Sold with a gain", f.record.exits], ["Went wrong", f.record.busts], !!f.record.best && ["Best one", `${f.record.best.name} ${x(f.record.best.mult)}`]]} /></div>
      <div className="card lines">{f.lps.map((l, i) => <Item key={i} icon="bank" tone="blue" title={l.name} sub={LP_TEXT[l.kind]} right={usdShort(l.commit)} note={`${usdShort(l.received)} back`} />)}<Item icon="crown" tone="accent" title="You" sub="Your company's own part" right={usdShort(f.yourCommit)} note={`${usdShort(f.yourBack)} back`} /></div></>}
  </>;
}

/** The fund house: run money for outside investors. */
export function FundsPlace() {
  const game = useApp((s) => s.game)!, funds = Object.values(game.funds ?? {}).sort((a, b) => b.number - a.number), live = funds.filter((f) => f.phase !== "closed"), closed = funds.filter((f) => f.phase === "closed");
  const co = game.entities[game.mainCompanyId]!, value = game.ownListing ? game.ownListing.price * co.sharesOutstanding : valuation(game).equity, wrap = (children: ReactNode) => (
    <PlaceFrame title={game.fundHouse ? `${plain(co.name)} Capital` : "Fund house"} subtitle={game.fundHouse ? `In ${CITIES[game.hqCity ?? game.startCity].name} since ${weekToDate(game.fundHouse.since)}` : "Invest with other people's money"} icon="fund"><section className="stack">{children}</section></PlaceFrame>);
  if (!funds.length) return <LockedPlace which="funds" subtitle="Your next business" needs={fundBlocked(game) ? [{ label: "Worth of your company", have: value, want: FUND_MIN_VALUE, show: usdShort }] : []}>{!fundBlocked(game) && <LaunchCard />}</LockedPlace>;
  return wrap(<>
    {live.map((f) => <FundCard key={f.id} f={f} />)}
    {!live.some((f) => f.phase === "investing") && <LaunchCard />}
    {closed.length > 0 && <><h3>Finished funds</h3><div className="card lines">{closed.map((f) => <Item key={f.id} icon="fund" tone="muted" title={f.name} sub={`${usdShort(f.size)} raised, ${usdShort(f.feesEarned + f.carryEarned)} for you`} right={<span className={goodBad(multiple(f, 0) - 1)}>{x(multiple(f, 0))}</span>} note="back" />)}</div></>}
  </>);
}
