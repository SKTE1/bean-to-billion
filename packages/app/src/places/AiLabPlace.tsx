import { START_NEED } from "@b2b/engine";
import { useState, type ReactNode } from "react";
import { groupMoney, labMoment, moodsOf, wary, type GameState, type WorkKind } from "@b2b/engine";
import {
  AI_MIN_VALUE, CHIEF_IDEAS, CHIEF_PAY, CHIP_LOAN_YEARS, CHIP_PART, CITIES, NEW_NAMES_WEEKS, DC_SIZES, FOCI, FOCUS_IDS, GPU_OWN_RUN, GPU_RENT_WEEK, RUNS, RUN_IDS, BOOST_SALES, BOOST_WAGES, LICENSE_CUT, SUBLET_WEEK,
  aiBlocked, bidsFor, aiCandidates, aiCo, aiMarket, aiValue, aiWeek, apiShare, bestModel, boostStrength, buildBankBlocked, buildPay, chiefBuilds, chiefRents, chipBudget, chipNeed, chipsFor, datacenterCost, datacenterUse, datacenterWeeks, dealGpus, chipWear, labBooks, sublets, subletChips,
  expectedScore, APP_COST, APP_PRICES, APP_PUSH, APP_WEEKS, WORK, WORK_PRICES, appAhead, appRoom, bidChance, busyPeople, isBuilding, kindOf, workBlocked, worksOut, idleChips, ideasWanted, labTeamPlan, nextModel, ownGpus, researchCost, researchLevel, researchPerWeek, revenuePerGpu, servingGpus, siteLoan, teamBudget, totalGpus, trainingGpus, valuation, weekToDate, weeksToFinish,
  type AiFocus, type AiPatch, type AppPrice, type AppPush, type CityId, type EnterpriseDeal, type RunSize, type WorkPrice,
} from "@b2b/engine";
import { useApp } from "../store";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Compare } from "./office/parts";
import { PayPlan, SitePay } from "./BuildPay";
import { Alerts, Bar, By, Facts, Glance, Head, Item, Person, Picks, Setting, StartCompany, SureButton, Works, goodBad, plural, signed, usdShort } from "./parts";

type Tab = "people" | "compute" | "model" | "sales";
const FOCUS_ICON: Record<AiFocus, string> = { scale: "chart", reasoning: "bulb", efficiency: "bolt", safety: "shield" };
const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 10_000 ? `${Math.round(x / 1000)}k` : n(x));

/** The AI lab as a chain: people have ideas, computers train them, the model gets a score, and customers pay for it. */
export function AiLabPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act);
  const [tab, setTab] = useState<Tab>("model"), [size, setSize] = useState<RunSize>("medium"), [everyone, setEveryone] = useState(false);
  const a = game.ai, e = aiCo(game);
  if (!a || !e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="AI lab" subtitle="Models, computers and researchers" icon="ai"><SoldNote kind="ai" />
        <StartCompany icon="ai" tone="violet" headline="Build a model that can take on the big labs" why={aiBlocked(game, value)} need={START_NEED.ai} suffix="AI"
          promises={[["microscope", "Bright people", "Researchers who make every model better"], ["server", "Huge computers", "Rent them, or build your own datacenter"], ["money", "Paid by the world", "Customers, big contracts, and help for your own cafés"]]}
          needs={[{ label: "Worth of your company", have: value, want: AI_MIN_VALUE, show: usdShort }]}
          hint={`1,000 rented chips cost about ${usdShort(GPU_RENT_WEEK * 1000)} a week, a top researcher $20K to $60K.`} onStart={(name) => act({ type: "foundAi", name })} />
      </PlaceFrame>
    );
  }
  const set = (patch: AiPatch) => act({ type: "setAi", patch }), m = bestModel(game), w = aiWeek(game), k = a.history.at(-1), sc = a.scientist, run = a.training, tg = trainingGpus(a), cands = aiCandidates(game), fresh = a.candWeek + NEW_NAMES_WEEKS - game.week, boost = boostStrength(game);
  const out = subletChips(game), idle = idleChips(game) - out, books = labBooks(game), paid = a.datacenters.filter((d) => !d.works && !siteLoan(game, d.id));
  const rents = chiefRents(a), builds = chiefBuilds(a), first = sc?.name.split(" ")[0], plan = labTeamPlan(game), moves = a.moves ?? (a.lastMove ? [a.lastMove] : []), team = [...a.researchers].sort((x, y) => y.skill - x.skill);
  const board = [...a.rivals.map((r) => ({ name: r.name, icon: r.icon, score: r.score, you: false })), ...(m ? [{ name: m.name, icon: "ai", score: m.score, you: true }] : [])].sort((x, y) => y.score - x.score), place = board.findIndex((x) => x.you) + 1;
  const offers = a.deals.filter((d) => d.status === "offer"), active = a.deals.filter((d) => d.status === "active"), bids = bidsFor(game, "ai").length, news = offers.length + bids;
  const sales = k ? k.apiRevenue + k.dealRevenue : 0, done = run ? run.done / run.gpuWeeks : 0, by = sc && <By>{sc.name}</By>;
  const steps: { id: Tab; icon: string; tone: Tone; name: string; sub: string; dot?: boolean }[] = [
    { id: "people", icon: "microscope", tone: "rose", name: "People", sub: String(a.researchers.length + (sc ? 1 : 0)) }, { id: "compute", icon: "server", tone: "blue", name: "Chips", sub: short(totalGpus(a)) },
    { id: "model", icon: "ai", tone: "violet", name: "Model", sub: run ? `${Math.round(done * 100)}% done` : m ? m.score.toFixed(1) : "none yet" }, { id: "sales", icon: "handshake", tone: "green", name: "Sales", sub: news ? `${news} new` : k ? usdShort(sales) : "$0", dot: news > 0 },
  ];
  const gpus = Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare), weeks = gpus ? Math.ceil(RUNS[size].gpuWeeks / gpus) : Infinity;
  return (
    <PlaceFrame title={e.name} subtitle={m ? `Number ${place} of ${board.length} in the world` : "Your lab has no model yet"} icon="ai">
      <Glance tone="violet" items={[{ label: "Worth", value: usdShort(aiValue(game)), sub: "in your group" }, { label: "Profit last week", value: k ? usdShort(k.profit) : "–", tone: k ? goodBad(k.profit) : undefined, sub: books?.wear ? `${usdShort(books.cash)} in cash` : "the lab alone" }, { label: "Best model", value: m ? m.score.toFixed(1) : "–", sub: `top is ${Math.max(...a.rivals.map((r) => r.score)).toFixed(1)}` }]} />
      <nav className="pg-chain">{steps.map((s) => <button key={s.id} className={tab === s.id ? "on" : ""} aria-pressed={tab === s.id} onClick={() => setTab(s.id)}><IconTile name={s.icon} tone={s.tone} size={42} />{s.dot && <i />}<b>{s.name}</b><small>{s.sub}</small></button>)}</nav>
      <LabQuestion />
      <Alerts list={[
        bids > 0 && tab !== "sales" && { icon: "diamond", tone: "gold", title: `${plural(bids, "buyer")} for your lab`, sub: "Look at the offer", go: () => setTab("sales") },
        !!books && books.profit < 0 && books.cash > 0 && tab !== "sales" && { icon: "money", tone: "gold", title: "A loss on paper only", sub: `${usdShort(books.cash)} came in last week`, go: () => setTab("sales") },
        !run && !sc && tab !== "model" && { icon: "ai", tone: "violet", title: "The computers have nothing to train", sub: "Start a new model", go: () => setTab("model") },
        w.demand > w.capacity * 1.1 && !!m && !rents && tab !== "sales" && { icon: "door", tone: "gold", title: "More customers than you can serve", sub: "Add chips or raise the price", go: () => setTab("sales") }]} />

      {tab === "model" && <section className="stack">
        <SaleCard kind="ai" />
        <div className="card">
          <Head icon="flask" tone="violet" end={by}>{run ? "Training now" : "Train a new model"}</Head>
          {run ? <>
            <div className="pg-run"><span>{RUNS[run.size].label} model, <Icon name={FOCUS_ICON[run.focus]} size={15} /> {FOCI[run.focus].label.toLowerCase()}</span><b>{pct(done)}</b><i><u style={{ width: `${Math.max(2, done * 100)}%` }} /></i></div>
            <Facts rows={[["Ready in", Number.isFinite(weeksToFinish(a)) ? plural(weeksToFinish(a), "week") : "never: no chips"], ["Chips at work", n(tg)], ["Expected score", `about ${expectedScore(a, run.size, run.focus, run.research).toFixed(1)}`]]} />
            {!sc && <SureButton yes="Yes, stop it" onYes={() => act({ type: "cancelTraining" })}>Stop this training</SureButton>}
          </> : sc ? <NextModelCard name={first!} /> : <>
            <Picks cols={3} value={size} onPick={setSize} options={RUN_IDS.map((r) => ({ id: r, label: RUNS[r].label, sub: `score ${expectedScore(a, r).toFixed(0)}` }))} />
            <p className="small muted">{RUNS[size].text}</p>
            <Facts rows={[["Takes", Number.isFinite(weeks) ? `about ${plural(weeks, "week")} on ${n(gpus)} chips` : "rent chips first"], ["Expected score", `about ${expectedScore(a, size).toFixed(1)}`], ["Ideas of your team in it", `${Math.round(a.researchPoints)} points`]]} />
            <button className="btn primary" disabled={!Number.isFinite(weeks)} onClick={() => act({ type: "startTraining", size })}>Train a {RUNS[size].label.toLowerCase()} model</button></>}
          <p className="tiny muted">A model gets better with more training, more ideas from your team, and every model before it.</p>
        </div>
        <div className="card"><Head icon="trophy" tone="gold">The best models in the world</Head>
          <div className="pg-board">{board.map((r, i) => <div key={r.name} className={r.you ? "you" : ""}><span className="rank">{i + 1}</span><b><Icon name={r.icon} size={16} /> {r.name}</b><i><u style={{ width: `${(100 * r.score) / Math.max(100, board[0]!.score)}%` }} /></i><em>{r.score.toFixed(1)}</em></div>)}</div>
          {!m && <p className="tiny muted">Train your first model to join them and start selling.</p>}</div>
        {a.models.length > 0 && <div className="card lines">{[...a.models].reverse().slice(0, 5).map((x) => <Item key={x.id} icon="box" tone="violet" title={x.name} sub={`${weekToDate(x.week)}${x.efficiency > 1.2 ? " · cheap to run" : ""}${x.safety >= 1 ? " · extra safe" : ""}`} right={x.score.toFixed(1)} />)}</div>}
      </section>}

      {tab === "compute" && <section className="stack">
        <div className="card"><Head icon="server" tone="blue" end={rents && by}>{idle ? `${n(totalGpus(a) - idle)} of ${n(totalGpus(a))}` : n(totalGpus(a))} chips at work</Head>
          {(() => { const parts = [["Serving customers", servingGpus(a) - idle - out, "var(--green)"], ...(tg ? [["Training", tg, "var(--violet)"] as const] : []), ...(out && !tg ? [["Rented out", out, "var(--blue)"] as const] : []), ["For contracts", dealGpus(a), "var(--gold)"], ...(out && tg ? [["Rented out", out, "var(--blue)"] as const] : []), ...(idle ? [["Nothing to do", idle, "#a79c93"] as const] : [])] as const, sum = Math.max(1, parts.reduce((x, p) => x + p[1], 0)); return <><div className="sharebar">{parts.map(([t, v, c]) => <i key={t} style={{ width: `${(v / sum) * 100}%`, background: c }} />)}</div><div className="share-legend small">{parts.map(([t, v, c]) => <span key={t}><i style={{ background: c }} />{t} {n(v)}</span>)}</div></>; })()}
          {rents ? <><Facts rows={[["Rented", `${n(a.gpusRented)} for ${usdShort(a.gpusRented * GPU_RENT_WEEK)} a week`], !!a.lastChips && ["Last change", `${a.lastChips.to > a.lastChips.from ? "+" : "−"}${n(Math.abs(a.lastChips.to - a.lastChips.from))}, ${weekToDate(a.lastChips.week)}`], ["May spend", `${usdShort(chipBudget(game, a))} a week`]]} />
            <p className="tiny muted">{first} rents what customers and training need. Rent takes at most {Math.round(CHIP_PART * 100)}% of the sales; a new lab gets a bit to start.</p></> : <>
          <ChipAdvice />
          <Setting title="Rented chips" sub={`${usd0(GPU_RENT_WEEK)} each, ${usdShort(a.gpusRented * GPU_RENT_WEEK)} a week together`}><Stepper value={a.gpusRented} min={0} max={100_000} step={a.gpusRented >= 5000 ? 1000 : 500} format={n} onChange={(gpusRented) => set({ gpusRented })} /></Setting>
          <Setting title="Used for training" sub="While a model trains; the rest serves customers"><Stepper value={Math.round(a.trainShare * 100)} min={0} max={100} step={10} format={(v) => `${v}%`} onChange={(v) => set({ trainShare: v / 100 })} /></Setting></>}
          {sc ? <Setting icon="crown" title={`${first} runs the chips`} sub={rents ? "Switch off to do it yourself" : "Rents and divides them for you"}><Toggle on={rents} onChange={(chiefChips) => set({ chiefChips })} /></Setting>
            : <button className="btn small ghost" onClick={() => setTab("people")}>Let a Chief Scientist do this</button>}
          {ownGpus(a) > 0 && <Setting icon="handshake" title="Rent out what stands idle" sub={out ? `${n(out)} chips bring ${usdShort(out * SUBLET_WEEK)} a week, until you need them` : `${usd0(SUBLET_WEEK)} a chip a week, until you need them`}><Toggle on={sublets(a)} onChange={(sublet) => set({ sublet })} /></Setting>}</div>
        {paid.length > 0 && <div className="card lines">{paid.map((d) => <Item key={d.id} icon="server" tone="blue" title={`Datacenter in ${CITIES[d.city].name}`} sub={`${n(d.gpus)} chips`} right={<span className="pos">running</span>} />)}</div>}
        {a.datacenters.filter((d) => !paid.includes(d)).map((d) => <SitePay key={d.id} siteId={d.id} named={`${n(d.gpus)} chips`} open="it runs" until="it runs" />)}
        <DatacenterPlan />
      </section>}

      {tab === "people" && <section className="stack">
        <div className="card"><Head icon="target" tone="gold" end={by}>What they work on</Head>
          {sc ? <Item icon={FOCUS_ICON[a.focus]} tone="gold" title={FOCI[a.focus].label} sub={FOCI[a.focus].text} /> : <><Picks value={a.focus} cols={2} onPick={(focus) => set({ focus })} options={FOCUS_IDS.map((f) => ({ id: f, label: FOCI[f].label, icon: FOCUS_ICON[f], tone: "gold" }))} /><p className="small muted">{FOCI[a.focus].text}</p></>}
          <Facts rows={[["Ideas a week", researchPerWeek(a).toFixed(1)], ["Saved up for the next model", `${Math.round(a.researchPoints)} points`], ["Salaries", `${usd0(researchCost(a))} a week`]]} />
          <p className="tiny muted">In their own field people work 30% better.</p></div>
        <ChiefCard />
        <div className="card"><Head icon="team" tone="rose">{plural(a.researchers.length, "researcher")}</Head>
          {sc && <Setting icon="crown" title={`${first} builds the team`} sub={builds ? "Hires people and replaces the weakest" : "You hire and let people go yourself"}><Toggle on={builds} onChange={(chiefTeam) => set({ chiefTeam })} /></Setting>}
          {plan && <p className={`ai-plan ${plan.tone}`}><Icon name={plan.tone === "warn" ? "warning" : plan.text.startsWith("Looks") ? "search" : "check"} size={16} />{plan.text}.</p>}
          {builds && <Bar label="Ideas a week" value={researchPerWeek(a) / ideasWanted(a)} word={`${Math.round(researchPerWeek(a))} of ${ideasWanted(a)}`} color="var(--violet)" />}
          <Bar label="New people" value={researchLevel(game).usual} word={`about ${Math.round(researchLevel(game).usual * 100)}`} color="var(--rose)" />
          {builds && <Facts rows={[["Pay of the team", `${usdShort(researchCost(a) - (sc?.salaryWeek ?? 0))} a week`], [`${first} may go up to`, `${usdShort(teamBudget(game, a))} a week`]]} />}
          <p className="tiny muted">The more your lab is worth, the better the people who want to work here. Everyone learns from each new model.</p>
          {builds && moves.length > 0 && <div className="ai-moves"><h4>What {first} changed last</h4>{moves.slice(0, 4).map((m) => <div key={m.week + m.came.name}><small className="muted">{weekToDate(m.week)}</small><span className="pos"><Icon name="plus" size={13} />{m.came.name} <b>{Math.round(m.came.skill * 100)}</b></span>{m.left && <span className="neg"><Icon name="minus" size={13} />{m.left.name} <b>{Math.round(m.left.skill * 100)}</b></span>}</div>)}</div>}
          {!a.researchers.length && <p className="small muted">Nobody yet. Their ideas make every model better.</p>}
          {(everyone ? team : team.slice(0, 6)).map((r) => <div key={r.id} className="pg-slim"><Person name={r.name} role="scientist" star={r.star} skill={r.skill} pay={r.salaryWeek} sub={FOCI[r.specialty].label} /><SureButton className="step" label={`Let ${r.name} go`} yes="Let go?" onYes={() => act({ type: "fireResearcher", researcherId: r.id })}><Icon name="close" size={15} /></SureButton></div>)}
          {team.length > 6 && <button className="wr-fold" aria-expanded={everyone} onClick={() => setEveryone(!everyone)}><span>{everyone ? "Show fewer" : `${team.length - 6} more`}</span><Icon name={everyone ? "minus" : "plus"} size={17} /></button>}</div>
        {!builds && <div className="card"><Head icon="search" tone="blue">Looking for work</Head>
          {!cands.length && <p className="small muted">Everyone on the list works for you now.</p>}
          {cands.map((c) => <Person key={c.id} name={c.name} role="scientist" star={c.star} skill={c.skill} pay={c.salaryWeek} sub={FOCI[c.specialty].label}><button className="btn small" onClick={() => act({ type: "hireResearcher", candidateId: c.id })}>Hire</button></Person>)}
          <p className="tiny muted">New names {fresh <= 1 ? "next week" : `in ${fresh} weeks`}.</p></div>}
      </section>}

      {tab === "sales" && <section className="stack">
        {offers.map((d) => <Offer key={d.id} d={d} />)}
        {books && <Books />}
        <div className="card"><Head icon="world" tone="green" end={by}>Customers all over the world</Head>
          <Bar label="They want" value={w.demand / Math.max(1, w.demand, w.capacity)} word={usdShort(w.demand)} color="var(--green)" /><Bar label="You can serve" value={w.capacity / Math.max(1, w.demand, w.capacity)} word={usdShort(w.capacity)} color="var(--blue)" />
          {w.demand > w.capacity * 1.1 && <p className="small neg">{rents ? `You turn customers away: the rent is at its limit. A datacenter brings more chips.` : "You turn customers away: add chips or raise the price."}</p>}
          <Facts rows={[["Your part of the market", `${pct(apiShare(game))} of ${usdShort(aiMarket(game))}`], ...moodsOf(game).map((x) => [x.what, `${x.x > 0 ? "+" : ""}${Math.round(x.x * 100)}%, ${plural(x.until - game.week, "week")}`, x.x > 0 ? "pos" : "neg"] as [string, string, string]), wary(a) < 1 && ["Work people don't like", `${Math.round((wary(a) - 1) * 100)}% customers`, "neg"] as [string, string, string], !!sc && ["Your price", `${Math.round(a.apiPrice * 100)}% of the usual`]]} />
          {!sc && <Setting title="Your price" sub={`${usd0(revenuePerGpu(a, m))} a week for each serving chip`}><Stepper value={Math.round(a.apiPrice * 100)} min={40} max={250} step={5} format={(v) => `${v}%`} onChange={(v) => set({ apiPrice: v / 100 })} /></Setting>}</div>
        <AppCard />
        <Contracts />
        <div className="card"><Setting icon="cup" title="Help your own companies" sub={m ? `Up to ${Math.round(BOOST_WAGES * 100)}% fewer staff hours and ${(BOOST_SALES * 100).toFixed(1)}% more sales; the lab keeps ${Math.round(LICENSE_CUT * 100)}% of the gain` : "Train a model first"}><Toggle on={a.license} onChange={(license) => set({ license })} /></Setting>
          {m && <Bar label="Strength" value={boost || Math.max(0, Math.min(1, (m.score - 45) / 35))} word={pct(boost || Math.max(0, Math.min(1, (m.score - 45) / 35)))} color="var(--violet)" />}</div>
      </section>}

    </PlaceFrame>
  );
}

/** Where the lab's money comes from and goes to, and what is only wear on paper. */
function Books() {
  const game = useApp((s) => s.game)!, h = game.ai!.history, b = labBooks(game)!, row = (label: string, x: number, sum = "") => x !== 0 && <div key={label} className={sum}><span>{label}</span><b className={sum || x < 0 ? goodBad(x) : undefined}>{x > 0 ? "+" : ""}{usdShort(x)}</b></div>;
  return (
    <div className="card"><Head icon="money" tone="green">Last week</Head>
      <div className="ai-books">
        {row("Customers", b.customers)}{row("Your app", b.app)}{row("Contracts", b.contracts)}{row("Work that got ready", b.projects)}{row("Chips rented out", b.sublet)}{row("Your own companies", b.companies)}
        {row("Salaries", -b.people)}{row("Power and care", -b.power)}{row("Rented chips", -b.rent)}{row("App shops and advertising", -b.appCosts)}
        {row("Came in", b.cash, "sum")}
        {row("Wear of your chips", -b.wear)}
        {row("Profit", b.profit, "sum")}
      </div>
      {b.wear > 0 && <p className="small muted">Wear is no money that leaves: you paid for the chips when you built, and the books spread that over four years.{b.loans > 0 ? ` The loans do take ${usdShort(b.loans)} a week.` : ""}</p>}
      {h.length > 3 && <><strong>Profit a week</strong><LineChart height={130} from={0} series={[{ name: "Profit", color: "var(--teal)", points: h.slice(-52).map((x, i, all) => [game.week - all.length + i, x.profit] as const) }]} format={usdShort} label={weekToDate} /></>}
    </div>
  );
}

const people = (x: number) => (x >= 1e9 ? `${(x / 1e9).toFixed(1)} billion` : x >= 1e6 ? `${(x / 1e6).toFixed(x < 1e7 ? 1 : 0)} million` : n(Math.round(x / 1000) * 1000));
/** The lab's own app for ordinary people: what it brings, and what you decide. */
function AppCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, p = a.app, m = bestModel(game), room = appRoom(game);
  const [price, setPrice] = useState<AppPrice>("fair"), [push, setPush] = useState<AppPush>("big"), [part, setPart] = useState(60);
  if (!m) return null;
  const chips = p ? p.chips : Math.max(100, Math.round((room * part) / 10_000) * 100), now = p ?? { price, push }, x = appAhead(game, chips, now.price, now.push), k = a.history.at(-1), rest = Math.max(0, room - chips), step = Math.max(500, Math.round(room / 20 / 500) * 500);
  const choose = (d: { price?: AppPrice; push?: AppPush; chips?: number }) => { if (p) act({ type: "setApp", ...d }); else { if (d.price) setPrice(d.price); if (d.push) setPush(d.push); } };
  if (!p && room < 500) return <div className="card"><Head icon="phone" tone="violet">An app for everybody</Head><p className="small muted">Millions of people could talk to {m.name} on their phone. You need 500 free chips to start.</p></div>;
  return (
    <div className="card ai-app"><Head icon="phone" tone="violet" end={p && !p.ready ? <b className="pos">{signed(k?.appSales ?? 0)} a week</b> : undefined}>{p ? p.name : "An app for everybody"}</Head>
      {!p && <p className="small muted">Now only companies buy from you. With an app, ordinary people can talk to {m.name} too: most for nothing, some pay every month.</p>}
      {p?.ready ? <Works word="Building the app" weeksLeft={p.ready} /> : p ? <Facts rows={[["People who use it", people(p.users)], ["Of them pay", people(p.users * APP_PRICES[p.price].pay)], ["Shops and advertising", `${usdShort(-(k?.appCosts ?? 0))} a week`]]} /> : null}
      <p className="sp-ask">Price a month</p>
      <Picks<AppPrice> value={now.price} onPick={(v) => choose({ price: v })} options={(Object.keys(APP_PRICES) as AppPrice[]).map((id) => ({ id, label: `$${APP_PRICES[id].month}`, sub: `${(APP_PRICES[id].pay * 100).toFixed(1)}% pays` }))} />
      <p className="sp-ask">Advertising</p>
      <Picks<AppPush> value={now.push} cols={2} onPick={(v) => choose({ push: v })} options={(Object.keys(APP_PUSH) as AppPush[]).map((id) => ({ id, label: APP_PUSH[id].label, sub: APP_PUSH[id].week ? `${usdShort(APP_PUSH[id].week)} a week` : "friends tell friends" }))} />
      <Setting title="Chips for the app" sub={rest >= 100 ? `${n(rest)} stay free to train and for contracts` : "Nothing stays free to train a new model"}>
        {p ? <Stepper value={p.chips} min={100} max={Math.max(room, p.chips)} step={step} format={short} onChange={(v) => choose({ chips: v })} /> : <Stepper value={part} min={10} max={100} step={10} format={(v) => short(Math.round((room * v) / 10_000) * 100)} onChange={setPart} />}</Setting>
      {rest < 10_000 && rest < room * 0.15 && <p className="small warn-text">Without a new model the others pass you, and people leave.</p>}
      <div className="ai-ahead"><small>In {x.weeks >= 400 ? "many years" : `about ${plural(x.weeks, "week")}`}</small><b>{people(x.users)} people</b><span className={goodBad(x.left)}>{signed(x.left)} a week after costs</span>{x.full && <small>More people want it than your chips can answer.</small>}</div>
      {p ? <SureButton yes={`Close ${p.name}?`} onYes={() => act({ type: "stopApp" })}>Close the app</SureButton>
        : <button className="btn primary" disabled={groupMoney(game) < APP_COST} onClick={() => act({ type: "startApp", price, push, chips })}>Build it: {usdShort(APP_COST)}, {APP_WEEKS} weeks</button>}
    </div>
  );
}

/** A company that wants to work with the lab: what they want, how it goes, and what it brings. */
function LabQuestion() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), q = labMoment(game);
  return q && <ChoiceCard ask={q} until={q.until} who={game.ai?.scientist?.name} onPick={(pick) => act({ type: "answerLab", pick })} />;
}
/** What the special kinds of work pay, and what they ask of you. */
const dealFacts = (game: GameState, d: EnterpriseDeal): [string, ReactNode, string?][] | null => {
  const kind = kindOf(d), chips = (x: number) => (x ? `${n(x)} chips` : "no chips of yours");
  if (kind === "grow" && d.to && d.from) return [["Pays at first", `${usdShort(d.from)} a week`], ["At the end", `${usdShort(d.to)} a week`, "pos"], ["For", plural(d.weeks, "week")], ["Uses", `${n(d.gpus)} chips, later ${n(Math.round((d.gpus * d.to) / d.from / 100) * 100)}`]];
  if (kind === "results" && d.base) return [["Pays now", `${usdShort(d.perWeek)} a week`], ["As good as the best", `${usdShort(d.base)} a week`], ["For every point ahead or behind", "5% more or less"], ["For", plural(d.weeks, "week")], ["Uses", chips(d.gpus)]];
  if (kind === "pilot" && d.to) return [["Pays", `${usdShort(d.perWeek)} a week`], ["For", plural(d.weeks, "week")], ["If they are happy", `${usdShort(d.to)} a week`, "pos"], ["Uses", chips(d.gpus)]];
  return null;
};
/** Work with a catch: say it before you sign. */
const CATCH: Partial<Record<WorkKind, string>> = { exclusive: "As long as this runs, you may not start with anybody new. Clients you have may stay.", doubt: "People talk about this: 3% fewer customers as long as it runs. Your chief leaves it to you.", rescue: "Another lab let them down. They want an answer this week." };

function Offer({ d }: { d: EnterpriseDeal }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), kind = kindOf(d), W = WORK[kind], why = workBlocked(game, d), b = d.build, tender = kind === "tender" && !d.again, chips = Math.max(d.gpus, b?.chips ?? 0);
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

/** Do you need more chips? One answer, with the button that does it. */
function ChipAdvice() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, c = chipNeed(game), m = bestModel(game);
  const rent = (more: number) => act({ type: "setAi", patch: { gpusRented: a.gpusRented + more, ...(a.training ? { trainShare: c.training / Math.max(1, c.have + more - c.contracts) } : {}) } });
  const faster = a.training ? Math.ceil((a.training.gpuWeeks - a.training.done) / Math.max(1, c.have - c.contracts)) : 0;
  if (c.advice === "train") return <Item icon="flask" tone="gold" title={`${n(c.chips)} chips do nothing yet`} sub={`Without a model there are no customers. Train with all of them: ready in ${plural(faster, "week")}`}><button className="mini" onClick={() => act({ type: "setAi", patch: { trainShare: 1 } })}>Do it</button></Item>;
  if (c.advice === "more") return <Item icon="door" tone="gold" title="Customers are waiting" sub={`${n(c.chips)} more chips bring ${usdShort(c.gain)} a week, after rent`}><button className="mini" onClick={() => rent(c.chips)}>Rent</button></Item>;
  if (c.advice === "less") return <Item icon="server" tone="muted" title={`${n(c.chips)} chips have nothing to do`} sub={`Giving them back saves ${usdShort(c.gain)} a week`}><button className="mini" onClick={() => rent(-c.chips)}>Give back</button></Item>;
  return <Item icon="check" tone="green" title={m ? "You have enough chips" : a.training ? "All chips are training" : "First train a model"} sub={m ? "No customer has to wait" : a.training ? "More chips only make it go faster" : "Then customers come, and chips earn money"} />;
}

/** The chair of Chief Scientist: who sits there, or who could: someone from outside, or one of your own team. */
function ChiefCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, sc = a.scientist, [swap, setSwap] = useState(false), [all, setAll] = useState(false);
  const own = [...a.researchers].sort((x, y) => y.skill - x.skill), outside = [...(a.chiefs ?? [])].sort((x, y) => y.skill - x.skill), choose = !sc || swap, mine = { team: !!sc && !chiefBuilds(a), chips: !!sc && !chiefRents(a) };
  const name = (candidateId: string) => { act({ type: "hireResearcher", candidateId, scientist: true }); setSwap(false); };
  return (
    <div className="card"><Head icon="crown" tone="violet">Chief Scientist</Head>
      {sc && <Person name={sc.name} role="scientist" star={sc.star} skill={sc.skill} pay={sc.salaryWeek} />}
      <div className="ai-does">
        <ul className="yes"><b>{sc ? "Does for you" : "A chief does"}</b>{["Picks the focus", "Sets the price", "Starts trainings", ...(mine.team ? [] : ["Builds the team"]), ...(mine.chips ? [] : ["Rents the chips"]), ...(a.chiefSigns ? ["Signs contracts"] : []), sc ? `${(sc.skill * CHIEF_IDEAS).toFixed(1)} ideas a week` : "Ideas for two"].map((t) => <li key={t}><Icon name="check" size={14} />{t}</li>)}</ul>
        <ul><b>Stays with you</b>{[...(a.chiefSigns ? [] : ["Contracts with companies"]), "Building datacenters", ...(mine.team ? ["Hiring researchers"] : []), ...(mine.chips ? ["Renting chips"] : [])].map((t) => <li key={t}><Icon name="person" size={14} />{t}</li>)}</ul>
      </div>
      {choose && <p className="small muted">{sc ? `Pick someone new. ${sc.name} goes back to the team.` : "The chair is empty. Who fits best?"}</p>}
      {choose && outside.length > 0 && <Compare role="scientist" onHire={name} people={outside.map((c) => ({ id: c.id, name: c.name, skill: c.skill, facts: [[usd0(c.salaryWeek), "a week"]] }))} />}
      {choose && own.length > 0 && <div className="ai-own">
        <h4>Or your own team, for half more pay</h4>
        {(all ? own : own.slice(0, 3)).map((r) => <div key={r.id} className="pg-slim"><Person name={r.name} role="scientist" star={r.star} skill={r.skill} pay={Math.round(r.salaryWeek * CHIEF_PAY)} /><button className="mini" aria-label={`Make ${r.name} chief`} onClick={() => name(r.id)}>Pick</button></div>)}
        {own.length > 3 && <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? "Show fewer" : `${own.length - 3} more`}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>}
      </div>}
      {sc && <div className="pg-two"><SureButton yes="Yes, let go" onYes={() => act({ type: "fireResearcher", researcherId: "scientist" })}>Let go</SureButton><button className="btn small" onClick={() => setSwap(!swap)}>{swap ? "Keep this chief" : "Choose another"}</button></div>}
    </div>
  );
}

/** A new datacenter: how big, where, what it saves and how you pay it. */
function DatacenterPlan() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, [gpus, setGpus] = useState<number>(DC_SIZES[0]), [city, setCity] = useState<CityId>(game.startCity), [bankPays, setBank] = useState(false);
  const cost = datacenterCost(city, gpus), weeks = datacenterWeeks(gpus), bank = bankPays && !buildBankBlocked(game, buildPay(game, cost, weeks, true, CHIP_LOAN_YEARS).later), first = buildPay(game, cost, weeks, bank, CHIP_LOAN_YEARS).first;
  const u = datacenterUse(game, city, gpus), soon = a.datacenters.some((d) => d.works) ? "will soon own" : "own", faster = Number.isFinite(u.run.then) && u.run.then < u.run.now ? `A ${RUNS[u.run.size].label.toLowerCase()} model would take ${plural(u.run.then, "week")}${Number.isFinite(u.run.now) ? ` instead of ${u.run.now}` : ""}.` : "";
  return (
    <div className="card">
      <Head icon="crane" tone="gold">Build a datacenter</Head>
      <Picks value={gpus} onPick={setGpus} options={DC_SIZES.map((g) => ({ id: g, label: `${n(g)} chips`, sub: usdShort(datacenterCost(city, g)) }))} />
      <div className="chips pg-chips">{game.cities.map((c) => <button key={c} className={city === c ? "on" : ""} onClick={() => setCity(c)}>{CITIES[c].name}</button>)}</div>
      <Facts rows={[["Ready in", plural(weeks, "week")], ["Power and care", `${usdShort(gpus * GPU_OWN_RUN)} a week`], ["Wear, for four years", `${usdShort(chipWear(city, gpus))} a week`], ["The same chips rented", `${usdShort(gpus * GPU_RENT_WEEK)} a week`]]} />
      {u.idle > 0 ? <Item icon="warning" tone={u.never ? "accent" : "gold"} title={u.never ? "Better not: you have enough" : u.idle === gpus ? "Only of use while a model trains" : `${n(u.idle)} of them only help training`}
        sub={<>You {soon} {n(u.mine)} chips, customers use {n(u.wanted)}. Between two models the new ones cost {usdShort((u.costs * u.idle) / gpus)} a week and bring {u.sublet ? `${usdShort(u.sublet)} from renting out` : "nothing"}.{!u.never && faster && ` ${faster}`}</>} />
        : bestModel(game) ? <Item icon="check" tone="green" title="Your customers need them all" sub={`Saves ${usdShort(gpus * GPU_RENT_WEEK - u.costs)} a week on renting them, wear counted in.`} /> : null}
      <PayPlan total={cost} weeks={weeks} bank={bank} onBank={setBank} lend={CHIP_LOAN_YEARS} open="Once it runs" />
      <button className="btn primary" disabled={groupMoney(game) < first} onClick={() => act({ type: "buildDatacenter", city, gpus, ...(bank ? { bank } : {}) })}>Build it: {usdShort(first)} now</button>
    </div>
  );
}

const LADDER = { no: ["check", "green"], money: ["wallet", "gold"], ideas: ["bulb", "violet"] } as const;
/** While nothing trains and a chief runs the lab: what the next model would be, and what it waits for. */
function NextModelCard({ name }: { name: string }) {
  const game = useApp((s) => s.game)!, x = nextModel(game), ideas = game.ai!.researchPoints;
  if (!x) return <p className="small muted">{name} starts your first model as soon as there are enough chips.</p>;
  const [icon, tone] = LADDER[x.waits], label = (r: RunSize) => RUNS[r].label.toLowerCase();
  return (
    <>
      <div className="facts">
        <div className="fact"><small>Your best model</small><b>{x.beat.toFixed(1)}</b><small>to beat</small></div>
        <div className="fact"><small>The next one</small><b className={x.score > x.beat + 1 ? "pos" : "neg"}>{x.score.toFixed(1)}</b><small>{label(x.size)}, now</small></div>
        <div className="fact"><small>Ideas</small><b>{Math.round(ideas)}</b><small>+{Math.round(researchPerWeek(game.ai!))} a week</small></div>
      </div>
      <Item icon={icon} tone={tone} title={x.waits === "no" ? `${name} starts it next week` : x.waits === "money" ? "Waiting for money" : x.weeks ? `More ideas first, about ${plural(x.weeks, "week")}` : "Your team is at its limit"}
        sub={x.waits === "no" ? `A ${label(x.size)} model, the biggest your chips can train` : x.waits === "money" ? `It starts once there is ${usdShort(x.need ?? 0)} on your balance, to pay the bills of the group` : x.bigger ? `Or go bigger: with ${n(x.bigger.chips)} chips free for training, a ${label(x.bigger.size)} model scores about ${x.bigger.score.toFixed(0)}` : "This is the biggest model there is. More chips do not help now"} />
    </>
  );
}
