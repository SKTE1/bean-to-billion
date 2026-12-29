import { useRef, useState, type ReactNode } from "react";
import {
  AI_JOBS, APP_COST, CRISES, APP_PRICES, APP_PUSH, APP_WEEKS, FREE_PART, FREE_WEEKS, PRO_COST, PRO_NEED, PRO_PLANS, BOOST_SALES, BOOST_WAGES, LICENSE_CUT, WORK, WORK_PRICES,
  aiMarket, aiWeek, appAhead, appChips, appLead, appRoom, proAhead, chipCount, apiShare, bestModel, bidChance, bidsFor, boostStrength, busyPeople, chiefRents, crisisNow, groupMoney, hard, isBuilding, jobsNow, kindOf, labBooks, ownChip, moodsOf, revenuePerGpu, sublets, subletChips, totalGpus, wary, waysToSell, weekToDate, workBlocked, worksOut,
  type AppPrice, type AppPush, type ProPlan, type EnterpriseDeal, type GameState, type SellMore, type WorkKind, type WorkPrice,
} from "@b2b/engine";
import { useApp } from "../store";
import { SaleCard } from "../components/BidsCard";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Alerts, Bar, By, Facts, Head, Item, Picks, Setting, SureButton, Works, goodBad, plural, signed, usdShort } from "./parts";

const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace(/\.0$/, "")}M` : x >= 10_000 ? `${Math.round(x / 1000)}k` : n(x));

/** Every way the lab sells: all of them in one look, and each on a page of its own. */
type Part = "world" | "app" | "work" | "own";
type LabTab = "people" | "compute" | "model" | "sales";
export function Sales({ go }: { go: (tab: LabTab) => void }) {
  const [part, setPart] = useState<Part | null>(null), at = useRef(0), box = () => document.querySelector(".place-scroll");
  const open = (p: Part) => { at.current = box()?.scrollTop ?? 0; setPart(p); requestAnimationFrame(() => box()?.scrollTo({ top: 0 })); };
  const back = () => { setPart(null); requestAnimationFrame(() => box()?.scrollTo({ top: at.current })); };
  if (!part) return <AllSales open={open} go={go} />;
  return (
    <section className="stack">
      <button className="ai-back" onClick={back}><Icon name="back" size={17} />All sales</button>
      {part === "world" ? <World /> : part === "app" ? <AppCard /> : part === "work" ? <Work /> : <Own />}
    </section>
  );
}

function AllSales({ open, go }: { open: (p: Part) => void; go: (tab: LabTab) => void }) {
  const game = useApp((s) => s.game)!, a = game.ai!, m = bestModel(game), b = labBooks(game), w = aiWeek(game), app = a.app, offers = a.deals.filter((d) => d.status === "offer").length, active = a.deals.filter((d) => d.status === "active").length, out = subletChips(game), more = waysToSell(game), h = a.history;
  if (!m || !b) return <section className="stack"><SaleCard kind="ai" /><div className="card empty"><IconTile name="ai" size={52} tone="violet" /><b>Nothing to sell yet</b><span>Customers come as soon as your first model is ready.</span><button className="btn primary" onClick={() => go("model")}>To your model</button></div></section>;
  const away = w.demand > w.capacity * 1.1;
  const rows: { id: string; icon: string; tone: Tone; color: string; name: string; now: number; sub: ReactNode; on: () => void }[] = [
    { id: "world", icon: "world", tone: "green", color: "var(--s-world)", name: "Customers worldwide", now: b.customers, sub: away ? <span className="neg">You turn customers away</span> : `${jobsNow(game).filter((j) => j.can).length ? `Your AI can do ${plural(1 + jobsNow(game).filter((j) => j.can).length, "thing")}` : `${pct(apiShare(game))} of the market`}`, on: () => open("world") },
    { id: "app", icon: "phone", tone: "violet", color: "var(--s-app)", name: app ? app.name : "An app for everybody", now: b.app, sub: !app ? "You have none yet" : app.ready ? <Works word="Building" weeksLeft={app.ready} /> : `${people(app.users)} people use it`, on: () => open("app") },
    { id: "work", icon: "handshake", tone: "gold", color: "var(--s-work)", name: "Work for companies", now: b.contracts + b.projects, sub: offers ? <span className="pos">{plural(offers, "new offer")}</span> : active ? plural(active, "contract") : "They come when your model is good", on: () => open("work") },
    { id: "chips", icon: "server", tone: "blue", color: "var(--s-chips)", name: b.chips ? "Chips sold and rented out" : "Chips rented out", now: b.sublet + b.chips, sub: b.chips ? `${ownChip(a)?.name ?? "Your chip"} brings ${usdShort(b.chips)}, making it paid` : out ? `${n(chipCount(a, out))} chips you don't need now` : sublets(a) ? "All your chips are busy" : "Switched off", on: () => go("compute") },
    { id: "own", icon: "cup", tone: "rose", color: "var(--s-own)", name: "Your own companies", now: b.companies, sub: a.license ? "AI helps your staff" : "Switched off", on: () => open("own") },
  ];
  const sum = rows.reduce((x, r) => x + r.now, 0), usual = sum - b.projects, before = h.at(-14), was = before ? before.apiRevenue + before.dealRevenue + (before.appSales ?? 0) + (before.subletRevenue ?? 0) + (before.chipSales ?? 0) - (before.chipCosts ?? 0) + before.licenseRevenue : 0, costs = b.people + b.outside + b.power + b.rent + b.appCosts;
  return (
    <section className="stack">
      {bidsFor(game, "ai").length > 0 && <SaleCard kind="ai" />}
      <Alerts list={[offers > 0 && { icon: "handshake", tone: "gold", title: `${plural(offers, "company", "companies")} ${offers === 1 ? "wants" : "want"} to work with you`, sub: "Look at the offers", go: () => open("work") }]} />
      <div className="card"><div className="ai-sum"><small className="muted">Sales last week</small><b>{usdShort(sum)}</b>{was > 0 && <small className={goodBad(usual - was)}>{signed(usual - was)} since three months ago</small>}</div>
        <div className="sharebar" role="img" aria-label="Sales by source">{rows.filter((r) => r.now > 0).map((r) => <i key={r.id} style={{ width: `${(r.now / Math.max(1, sum)) * 100}%`, background: r.color }} />)}</div>
        <div className="ai-ways">{rows.map((r) => <Item key={r.id} icon={r.icon} tone={r.tone} title={<><i className="ai-dot" style={{ background: r.color }} />{r.name}</>} sub={r.sub} right={r.now ? usdShort(r.now) : "–"} onClick={r.on} />)}</div>
      </div>
      {more.length > 0 && <div className="card"><Head icon="up" tone="green">How to sell more</Head>{more.map((x) => <More key={x.id} x={x} open={open} go={go} />)}</div>}
      <div className="card"><Head icon="money" tone="teal">What is left</Head>
        <div className="ai-books">
          <Row label="Sales" x={sum} /><Row label={`Salaries (${plural(a.researchers.length + (a.scientist ? 1 : 0), "person", "people")})`} x={-b.people} /><Row label="Research outside your lab" x={-b.outside} /><Row label="Power and care" x={-b.power} /><Row label="Rented chips" x={-b.rent} /><Row label="App shops and advertising" x={-b.appCosts} />
          {costs > 0 && <Row label="Came in" x={b.cash} sum />}
          <Row label="Wear of your chips" x={-b.wear} /><Row label="Profit" x={b.profit} sum />
        </div>
        {b.wear > 0 && <p className="tiny muted">Wear is no money that leaves: you paid for the chips when you built, and the books spread that over four years.{b.loans > 0 ? ` The loans do take ${usdShort(b.loans)} a week.` : ""}</p>}
        {h.length > 3 && <><strong>Profit a week</strong><LineChart height={130} from={0} series={[{ name: "Profit", color: "var(--teal)", points: h.slice(-52).map((x, i, all) => [game.week - all.length + i, x.profit] as const) }]} format={usdShort} label={weekToDate} /></>}
      </div>
      {bidsFor(game, "ai").length === 0 && <SaleCard kind="ai" />}
    </section>
  );
}
const Row = ({ label, x, sum }: { label: string; x: number; sum?: boolean }) => (x === 0 && !sum ? null : <div className={sum ? "sum" : ""}><span>{label}</span><b className={sum || x < 0 ? goodBad(x) : undefined}>{x > 0 ? "+" : ""}{usdShort(x)}</b></div>);

/** One way to sell more, and where you do it. */
function More({ x, open, go }: { x: SellMore; open: (p: Part) => void; go: (tab: LabTab) => void }) {
  const game = useApp((s) => s.game)!, a = game.ai!, m = bestModel(game)!, real = (c: number) => chipCount(a, c), up = (g: number) => `+${usdShort(g)}`, note = "a week";
  if (x.id === "chips") return <Item icon="server" tone="blue" title="More chips" sub={`Customers wait: ${n(real(x.chips!))} chips short`} right={up(x.gain)} note={note} onClick={() => go("compute")} />;
  if (x.id === "app") return <Item icon="phone" tone="violet" title="An app for everybody" sub={`With ${short(real(x.chips!))} chips that are free now`} right={up(x.gain)} note={note} onClick={() => open("app")} />;
  if (x.id === "appChips") return <Item icon="phone" tone="violet" title="More chips for your app" sub={`It is full. With ${short(real(x.chips!))} more chips`} right={up(x.gain)} note={note} onClick={() => (a.app?.all ? go("compute") : open("app"))} />;
  if (x.id === "pro") return <Item icon="crown" tone="violet" title="A Pro plan in your app" sub="For people who work with it all day" right={up(x.gain)} note="in time" onClick={() => open("app")} />;
  if (x.id === "job") return <Item icon={x.job!.icon} tone={x.job!.tone} title={`Teach it to ${x.job!.label.toLowerCase()}`} sub={`At score ${x.job!.need}: you have ${m.score.toFixed(1)}`} right={up(x.gain)} note="in time" onClick={() => open("world")} />;
  return <Item icon="ai" tone="violet" title="A better model" sub="Three points more" right={up(x.gain)} note={note} onClick={() => go("model")} />;
}

/** Customers all over the world: what your AI can do for them, and whether there are chips enough. */
function World() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, m = bestModel(game), w = aiWeek(game), sc = a.scientist, rents = chiefRents(a), jobs = jobsNow(game), top = Math.max(1, w.demand, w.capacity);
  const next = jobs.find((j) => !j.can)?.job.id, [all, setAll] = useState(false), can = jobs.filter((j) => j.can).length, seen = all ? jobs : jobs.slice(Math.max(0, can - 3), can + 2);
  return <>
    <div className="card"><Head icon="world" tone="green" end={sc && <By>{sc.name}</By>}>Customers worldwide</Head>
      <Bar label="They want" value={w.demand / top} word={usdShort(w.demand)} color="var(--s-world)" /><Bar label="You can serve" value={w.capacity / top} word={usdShort(w.capacity)} color="var(--s-chips)" />
      <p className={`small ${w.demand > w.capacity * 1.1 ? "neg" : "muted"}`}>{w.demand > w.capacity * 1.1 ? (rents ? "You turn customers away: the rent is at its limit. A datacenter brings more chips." : "You turn customers away: add chips or raise the price.") : "You have chips enough. To sell more, your AI must be better or do more."}</p>
      {(sc || moodsOf(game).length > 0 || wary(a) < 1) && <Facts rows={[!!sc && ["Price", `${Math.round(a.apiPrice * 100)}% of the usual`], ...moodsOf(game).map((x) => [x.what, `${x.x > 0 ? "+" : ""}${Math.round(x.x * 100)}%, ${plural(x.until - game.week, "week")}`, x.x > 0 ? "pos" : "neg"] as [string, string, string]), wary(a) < 1 && ["Work people don't like", `${Math.round((wary(a) - 1) * 100)}% customers`, "neg"] as [string, string, string]]} />}
      {!sc && <Setting title="Price" sub={`${usd0(revenuePerGpu(a, m))} a week for each serving chip`}><Stepper value={Math.round(a.apiPrice * 100)} min={40} max={250} step={5} format={(v) => `${v}%`} onChange={(v) => act({ type: "setAi", patch: { apiPrice: v / 100 } })} /></Setting>}
    </div>
    <div className="card"><Head icon="bulb" tone="gold">What your AI can do</Head>
      <p className="small muted">A better model can do more, and every new thing has customers of its own. Who is first has them almost alone.</p>
      <ol className="ai-jobs">
        {(all || can <= 3) && <li className="can"><IconTile name="mail" tone="green" size={36} /><span className="grow"><b>Talk and write</b><small className="muted">{pct(apiShare(game))} of {usdShort(aiMarket(game))} a week</small></span><b>{usdShort(w.basic)}</b></li>}
        {seen.map(({ job, can, open, world, share, demand }) => <li key={job.id} className={can ? "can" : job.id === next ? "next" : "far"}><IconTile name={job.icon} tone={can || job.id === next ? job.tone : "muted"} size={36} />
          <span className="grow"><b>{job.label}</b><small className="muted">{can ? world < job.world / 20 ? `Brand new: grows to ${usdShort(job.world)} a week` : `${pct(share)} of ${usdShort(world)}, grows to ${usdShort(job.world)}` : open ? `Others can: ${usdShort(world)} a week now` : job.text}</small></span>
          {can ? <b>{usdShort(demand)}</b> : <span className="ai-need"><Icon name={open ? "warning" : "lock"} size={13} />{job.need}</span>}</li>)}
      </ol>
      <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? "Show fewer" : `All ${jobs.length + 1} things`}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>
      <p className="tiny muted">The number is the score your model needs. {m ? `You have ${m.score.toFixed(1)}.` : ""} {AI_JOBS.length - can} steps to go.</p>
    </div>
  </>;
}

/** The lab works for the companies of your own group. */
function Own() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, m = bestModel(game), at = m ? boostStrength(game) || Math.max(0, Math.min(1, (m.score - 45) / 35)) : 0;
  return <div className="card"><Setting icon="cup" title="Help your own companies" sub={m ? `Up to ${Math.round(BOOST_WAGES * 100)}% fewer staff hours and ${(BOOST_SALES * 100).toFixed(1)}% more sales; the lab keeps ${Math.round(LICENSE_CUT * 100)}% of the gain` : "Train a model first"}><Toggle on={a.license} onChange={(license) => act({ type: "setAi", patch: { license } })} /></Setting>
    {m && <Bar label="Strength" value={at} word={pct(at)} color="var(--s-own)" />}</div>;
}

/** Companies that want to work with you, and those that do. */
function Work() {
  const game = useApp((s) => s.game)!;
  return <>{game.ai!.deals.filter((d) => d.status === "offer").map((d) => <Offer key={d.id} d={d} />)}<Contracts /></>;
}

/** So many people, in words. */
const people = (x: number) => (x >= 1e9 ? `${(x / 1e9).toFixed(1)} billion` : x >= 1e6 ? `${(x / 1e6).toFixed(x < 1e7 ? 1 : 0)} million` : n(Math.round(x / 1000) * 1000));
/** The lab's own app for ordinary people: what it brings, and what you decide. */
function AppCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, p = a.app, m = bestModel(game), room = appRoom(game), real = (x: number) => chipCount(a, x);
  const [price, setPrice] = useState<AppPrice>("fair"), [push, setPush] = useState<AppPush>("big"), [part, setPart] = useState(60), [auto, setAuto] = useState(true), all = p ? !!p.all : auto;
  if (!m) return null;
  const chips = all ? Math.max(100, room) : p ? p.chips : Math.max(100, Math.round((room * part) / 10_000) * 100), now = p ?? { price, push }, x = appAhead(game, chips, now.price, now.push), k = a.history.at(-1), use = appChips(a), rest = Math.max(0, room - chips), top = Math.max(...a.rivals.map((r) => r.score)), crash = crisisNow(game), bad = crash && hard(game, "ai") < 0.85, leaves = !!p && !p.ready && x.users < p.users * 0.97 && !x.full, step = Math.max(500, Math.round(room / 20 / 500) * 500);
  const choose = (d: { price?: AppPrice; push?: AppPush; chips?: number }) => { if (p) act({ type: "setApp", ...d }); else { if (d.price) setPrice(d.price); if (d.push) setPush(d.push); } };
  if (!p && room < 500) return <div className="card"><Head icon="phone" tone="violet">An app for everybody</Head><p className="small muted">Millions of people could talk to {m.name} on their phone. You need 500 free chips to start.</p></div>;
  return (
    <div className="card ai-app"><Head icon="phone" tone="violet" end={p && !p.ready ? <b className="pos">{signed(k?.appSales ?? 0)} a week</b> : undefined}>{p ? p.name : "An app for everybody"}</Head>
      {!p && <p className="small muted">Now only companies buy from you. With an app, ordinary people can talk to {m.name} too: most for nothing, some pay every month.</p>}
      {p?.ready ? <Works word="Building the app" weeksLeft={p.ready} /> : p ? <Facts rows={[["People who use it", people(p.users)], ["Of them pay", people(p.users * APP_PRICES[p.price].pay)], ["Shops and advertising", `${usdShort(-(k?.appCosts ?? 0))} a week`], ["Chips it uses", `${n(real(use))} of ${short(real(totalGpus(a)))}`]]} /> : null}
      {p && !p.ready && <AppYear />}
      <p className="sp-ask">Price a month</p>
      <Picks<AppPrice> value={now.price} onPick={(v) => choose({ price: v })} options={(Object.keys(APP_PRICES) as AppPrice[]).map((id) => ({ id, label: `$${APP_PRICES[id].month}`, sub: `${(APP_PRICES[id].pay * 100).toFixed(1)}% pays` }))} />
      <p className="sp-ask">Advertising</p>
      <Picks<AppPush> value={now.push} cols={2} onPick={(v) => choose({ push: v })} options={(Object.keys(APP_PUSH) as AppPush[]).map((id) => ({ id, label: APP_PUSH[id].label, sub: APP_PUSH[id].week ? `${usdShort(APP_PUSH[id].week)} a week` : "friends tell friends" }))} />
      <Setting title="As many chips as it needs" sub={all ? (x.full ? "It wants more than you have free" : p && !p.ready ? "More chips would not bring more people now" : "The rest stays free for your model and for contracts") : "Off: you say how many it may use at most"}>
        <Toggle on={all} onChange={(on) => (p ? act({ type: "setApp", all: on }) : setAuto(on))} /></Setting>
      {!all && <Setting title="At most" sub={rest >= 100 ? `${n(real(rest))} stay free to train and for contracts` : "Nothing stays free to train a new model"}>
        {p ? <Stepper value={p.chips} min={100} max={Math.max(room, p.chips)} step={step} format={(v) => short(real(v))} onChange={(v) => choose({ chips: v })} /> : <Stepper value={part} min={10} max={100} step={10} format={(v) => short(real(Math.round((room * v) / 10_000) * 100))} onChange={setPart} />}</Setting>}
      {!all && rest < 10_000 && rest < room * 0.15 && <p className="small warn-text">Without a new model the others pass you, and people leave.</p>}
      <div className="ai-ahead"><small>In {x.weeks >= 400 ? "many years" : `about ${plural(x.weeks, "week")}`}</small><b>{people(x.users)} people</b><span className={goodBad(x.left)}>{signed(x.left)} a week after costs</span>{x.full && <small>More people want it than your chips can answer.</small>}</div>
      {leaves && <Item icon="ai" tone="violet" title={bad ? "People stop using it" : "People leave for others"} sub={bad ? `${CRISES[crash.kind].name} does that, not your chips. They come back when it is over, sooner with a better model` : m.score > top + 0.5 ? `The best rival is only ${(m.score - top).toFixed(1)} points behind you. A better model brings them back, more chips do not` : "Others have a better model now. A new one of yours brings people back, more chips do not"} />}
      {p && !p.ready && <Pro />}
      {p ? <SureButton yes={`Close ${p.name}?`} onYes={() => act({ type: "stopApp" })}>Close the app</SureButton>
        : <button className="btn primary" disabled={groupMoney(game) < APP_COST} onClick={() => act({ type: "startApp", price, push, chips, ...(auto ? { all: true } : {}) })}>Build it: {usdShort(APP_COST)}, {APP_WEEKS} weeks</button>}
    </div>
  );
}

/** What the app brought in the past year, and why it was less for a while. */
function AppYear() {
  const game = useApp((s) => s.game)!, a = game.ai!, p = a.app!, h = a.history.filter((x) => x.appSales).slice(-52), end = p.free ?? 0, left = end - game.week, seen = end > (h[0]?.week ?? Infinity);
  if (h.length < 4) return null;
  return <>
    {left > 0 && <Item icon="tag" tone="rose" title={`Free for everybody: ${plural(left, "more week")}`} sub={`${pct(1 - FREE_PART)} less from the app, and nobody leaves for the free one`} />}
    <LineChart height={130} from={0} band={seen ? [end - FREE_WEEKS, end - 1] : undefined} series={[{ name: "Sales of the app", color: "var(--violet)", points: h.map((x) => [x.week, x.appSales!] as const) }]} format={usdShort} label={weekToDate} />
    {seen && left <= 0 && <p className="tiny muted ap-free"><i />It was free for {FREE_WEEKS} weeks, because another lab gave its app away.</p>}
  </>;
}

/** The dearer plan: what it brings, what it asks, and whether your lead is big enough for it. */
function Pro() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, p = a.app!, m = bestModel(game)!, now = p.pro, [pick, setPick] = useState<ProPlan>("pro"), real = (x: number) => n(chipCount(a, x));
  const top = a.rivals.reduce((x, r) => (r.score > x.score ? r : x));
  if (m.score < PRO_NEED && !now) return <Item icon="lock" tone="muted" title="A Pro plan" sub={`For people who work with it all day. From score ${PRO_NEED}: you have ${m.score.toFixed(1)}`} />;
  const plan = now?.plan ?? pick, P = PRO_PLANS[plan], x = proAhead(game, plan), lead = appLead(game), enough = lead >= P.lead[1], none = lead <= P.lead[0], last = a.history.at(-1)?.proSales ?? 0;
  return (
    <div className="ap-pro">
      <p className="sp-ask">{now ? `${p.name} Pro` : "A Pro plan"}</p>
      <p className="small muted">For people who work with it all day. They pay more, one of them asks as much of your chips as {P.use} others, and they want the best model there is.</p>
      <Picks<ProPlan> value={plan} onPick={(v) => (now ? act({ type: "setPro", plan: v }) : setPick(v))} options={(Object.keys(PRO_PLANS) as ProPlan[]).map((id) => ({ id, label: `$${PRO_PLANS[id].month}`, sub: id === "pro" ? "more people" : "only for a clear lead" }))} />
      <Facts rows={[
        ...(now ? [["Pay for it now", people(now.users)], ["It brings a week", signed(last), "pos"]] as [string, string, string?][] : []),
        [now ? "In time" : "Would pay for it", people(x.users)], ["Chips for them", real(x.chips)], ["Sales a week", `+${usdShort(x.sales)}`], ["Shops and chips", usdShort(x.left + x.lost - x.sales), "neg"],
        ...(x.lost > 0 ? [["Your customers miss those chips", usdShort(-x.lost), "neg"]] as [string, string, string][] : []),
        ["Left a week", signed(x.left), x.left >= 0 ? "pos" : "neg"],
        [`Ahead of ${top.name}`, `${lead.toFixed(1)} points${enough ? "" : none ? ", too little" : `, ${P.lead[1]} is better`}`, enough ? "pos" : "neg"],
      ]} />
      {x.lost > x.sales * 0.2 && <p className="small warn-text">All your chips are busy. With more chips, Pro brings more.</p>}
      {now ? <SureButton yes={`Stop ${p.name} Pro?`} onYes={() => act({ type: "setPro", plan: "none" })}>Stop Pro</SureButton>
        : <button className="btn primary" disabled={groupMoney(game) < PRO_COST} onClick={() => act({ type: "setPro", plan })}>Start Pro: {usdShort(PRO_COST)}</button>}
    </div>
  );
}

/** What the special kinds of work pay, and what they ask of you. */
const dealFacts = (game: GameState, d: EnterpriseDeal): [string, ReactNode, string?][] | null => {
  const kind = kindOf(d), real = (x: number) => n(chipCount(game.ai!, x)), chips = (x: number) => (x ? `${real(x)} chips` : "no chips of yours");
  if (kind === "grow" && d.to && d.from) return [["Pays at first", `${usdShort(d.from)} a week`], ["At the end", `${usdShort(d.to)} a week`, "pos"], ["For", plural(d.weeks, "week")], ["Uses", `${real(d.gpus)} chips, later ${real((d.gpus * d.to) / d.from)}`]];
  if (kind === "results" && d.base) return [["Pays now", `${usdShort(d.perWeek)} a week`], ["As good as the best", `${usdShort(d.base)} a week`], ["For every point ahead or behind", "5% more or less"], ["For", plural(d.weeks, "week")], ["Uses", chips(d.gpus)]];
  if (kind === "pilot" && d.to) return [["Pays", `${usdShort(d.perWeek)} a week`], ["For", plural(d.weeks, "week")], ["If they are happy", `${usdShort(d.to)} a week`, "pos"], ["Uses", chips(d.gpus)]];
  return null;
};
/** Work with a catch: say it before you sign. */
const CATCH: Partial<Record<WorkKind, string>> = { exclusive: "As long as this runs, you may not start with anybody new. Clients you have may stay.", doubt: "People talk about this: 3% fewer customers as long as it runs. Your chief leaves it to you.", rescue: "Another lab let them down. They want an answer this week." };

function Offer({ d }: { d: EnterpriseDeal }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), kind = kindOf(d), W = WORK[kind], why = workBlocked(game, d), b = d.build, tender = kind === "tender" && !d.again, chips = chipCount(game.ai!, Math.max(d.gpus, b?.chips ?? 0));
  const answer = (accept: boolean, price?: WorkPrice) => act({ type: "answerDeal", dealId: d.id, accept, ...(price ? { price } : {}) });
  return (
    <div className="card highlight ai-offer"><Item icon={W.icon} tone={W.tone} title={d.client} sub={d.again ? "Wants to stay with you" : `${d.trade ? `${d.trade} · ` : ""}${W.label}`} right={<small className="muted">{plural(Math.max(0, d.expires - game.week) + 1, "week")} left</small>} />
      {d.wish && <p className="ai-wish">{kind === "research" ? `Together you look for an AI that ${d.wish}.` : `An AI that ${d.wish}.`}</p>}
      {b ? <ol className="ai-path">
        <li><IconTile name="handshake" tone="gold" size={34} /><b>{usdShort(d.upfront ?? 0)}</b><small>when you sign</small></li>
        <li><IconTile name={kind === "research" ? "flask" : "hammer"} tone="violet" size={34} /><b>{plural(b.weeks, "week")}</b><small>{b.people} people busy</small></li>
        <li><IconTile name="check" tone="green" size={34} /><b>{usdShort(d.reward ?? 0)}</b><small>{kind === "research" ? `if it works: ${pct(worksOut(game.ai!))}` : "when it is ready"}</small></li>
        {d.perWeek > 0 && <li><IconTile name="calendar" tone="teal" size={34} /><b>{usdShort(d.perWeek)}</b><small>a week, {d.weeks} weeks</small></li>}
      </ol> : <Facts rows={dealFacts(game, d) ?? [[tender ? "They want to pay about" : "Pays", `${usdShort(d.perWeek)} a week`], ["For", plural(d.weeks, "week")], ["Uses", chips ? `${n(chips)} chips` : "no chips of yours"]]} />}
      {CATCH[kind] && !d.again && <p className="small warn-text">{CATCH[kind]}</p>}
      {b && <p className="tiny muted">{chips ? `Uses ${n(chips)} chips. ` : ""}{kind === "research" ? "The people come back when it is over." : "The people who build it have fewer ideas for your next model."}</p>}
      {why && <p className="small warn-text">{why}</p>}
      {tender ? <><Picks<WorkPrice> value={null} onPick={(p) => answer(true, p)} options={(Object.keys(WORK_PRICES) as WorkPrice[]).map((p) => ({ id: p, label: usdShort(d.perWeek * WORK_PRICES[p].x), sub: <>{WORK_PRICES[p].label}<br />{pct(bidChance(game, p))} chance</>, off: !!why }))} /><button className="btn small ghost" onClick={() => answer(false)}>No bid</button></>
        : <div className="pg-two"><button className="btn small ghost" onClick={() => answer(false)}>Say no</button><button className="btn small primary" disabled={!!why} onClick={() => answer(true)}>Sign</button></div>}
    </div>
  );
}

/** Everything the lab does for companies now. */
function Contracts() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, sc = a.scientist, list = a.deals.filter((d) => d.status === "active" || d.status === "bid").sort((x, y) => Number(isBuilding(y)) - Number(isBuilding(x)) || y.perWeek - x.perWeek), busy = busyPeople(a), week = a.deals.reduce((x, d) => x + (d.status === "active" && !isBuilding(d) ? d.perWeek : 0), 0);
  return (
    <div className="card"><Head icon="handshake" tone="gold" end={week > 0 ? <b className="pos">{signed(week)} a week</b> : undefined}>Work for companies</Head>
      {list.map((d) => { const W = WORK[kindOf(d)], b = isBuilding(d) ? d.build! : null; return <Item key={d.id} icon={W.icon} tone={W.tone} title={d.client} sub={d.status === "bid" ? `Your bid: an answer in ${plural(Math.max(1, (d.verdict ?? 0) - game.week), "week")}` : b ? <Works word={kindOf(d) === "research" ? "Looking for it" : "Building it"} weeksLeft={b.left} /> : d.pause ? `Pays again in ${plural(d.pause, "week")}` : `${W.label} · ${d.weeksLeft} weeks left`} right={usdShort(b ? d.reward ?? 0 : d.pause ? 0 : d.perWeek)} note={b ? "when ready" : d.status === "bid" ? `${pct(bidChance(game, d.price ?? "fair"))} chance` : "a week"} />; })}
      {!list.length && <p className="small muted">Companies come to you when your model is close to the top. The better and safer it is, the more they want.</p>}
      {busy > 0 && <p className="tiny muted">{busy} of your {a.researchers.length} researchers work for clients now.</p>}
      {sc && <Setting icon="crown" title={`${sc.name.split(" ")[0]} signs contracts`} sub="With idle chips and people who can be missed. Work with a catch stays with you"><Toggle on={!!a.chiefSigns} onChange={(chiefSigns) => act({ type: "setAi", patch: { chiefSigns } })} /></Setting>}
    </div>
  );
}
