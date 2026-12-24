import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  AI_MIN_VALUE, CITIES, DC_SIZES, FOCI, FOCUS_IDS, GPU_OWN_RUN, GPU_RENT_WEEK, RUNS, RUN_IDS, BOOST_SALES, BOOST_WAGES, LICENSE_CUT,
  aiBlocked, bidsFor, aiCandidates, aiCo, aiMarket, aiReserve, aiValue, aiWeek, apiShare, bestModel, boostStrength, datacenterCost, datacenterWeeks, dealGpus,
  expectedScore, ownGpus, researchCost, researchPerWeek, revenuePerGpu, servingGpus, totalGpus, trainingGpus, valuation, weekToDate, weeksToFinish,
  type AiFocus, type AiPatch, type CityId, type RunSize,
} from "@b2b/engine";
import { useApp } from "../store";
import { BidsCard, SoldNote } from "../components/BidsCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Alerts, Bar, By, Facts, Glance, Head, Item, Person, Picks, PurseCard, Setting, StartCompany, goodBad, plural, usdShort } from "./parts";

type Tab = "people" | "compute" | "model" | "sales";
const FOCUS_ICON: Record<AiFocus, string> = { scale: "chart", reasoning: "bulb", efficiency: "bolt", safety: "shield" };
const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 10_000 ? `${Math.round(x / 1000)}k` : n(x));

/** The AI lab as a chain: people have ideas, computers train them, the model gets a score, and customers pay for it. */
export function AiLabPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act);
  const [tab, setTab] = useState<Tab>("model"), [size, setSize] = useState<RunSize>("medium"), [dcCity, setDcCity] = useState<CityId>(game.startCity);
  const a = game.ai, e = aiCo(game);
  if (!a || !e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="AI lab" subtitle="Models, computers and researchers" icon="ai"><SoldNote kind="ai" />
        <StartCompany icon="ai" tone="violet" headline="Build a model that can take on the big labs" why={aiBlocked(game, value)} capital={[20_000_000_00, 50_000_000_00, 100_000_000_00, 250_000_000_00]} suffix="AI"
          promises={[["microscope", "Bright people", "Researchers who make every model better"], ["server", "Huge computers", "Rent them, or build your own datacenter"], ["money", "Paid by the world", "Customers, big contracts, and help for your own cafés"]]}
          needs={[{ label: "Worth of your company", have: value, want: AI_MIN_VALUE, show: usdShort }]}
          hint={`1,000 rented chips cost about ${usdShort(GPU_RENT_WEEK * 1000 * 52)} a year, a top researcher $1M to $3M.`} onStart={(name, capital) => act({ type: "foundAi", name, capital })} />
      </PlaceFrame>
    );
  }
  const set = (patch: AiPatch) => act({ type: "setAi", patch }), m = bestModel(game), w = aiWeek(game), k = a.history.at(-1), sc = a.scientist, run = a.training, tg = trainingGpus(a), cands = aiCandidates(game), boost = boostStrength(game);
  const board = [...a.rivals.map((r) => ({ name: r.name, icon: r.icon, score: r.score, you: false })), ...(m ? [{ name: m.name, icon: "ai", score: m.score, you: true }] : [])].sort((x, y) => y.score - x.score), place = board.findIndex((x) => x.you) + 1;
  const offers = a.deals.filter((d) => d.status === "offer"), active = a.deals.filter((d) => d.status === "active"), bids = bidsFor(game, "ai").length, news = offers.length + bids;
  const costs = researchCost(a) + a.gpusRented * GPU_RENT_WEEK + ownGpus(a) * GPU_OWN_RUN, sales = k ? k.apiRevenue + k.dealRevenue : 0, done = run ? run.done / run.gpuWeeks : 0, by = sc && <By>{sc.name}</By>;
  const steps: { id: Tab; icon: string; tone: Tone; name: string; sub: string; dot?: boolean }[] = [
    { id: "people", icon: "microscope", tone: "rose", name: "People", sub: String(a.researchers.length + (sc ? 1 : 0)) }, { id: "compute", icon: "server", tone: "blue", name: "Chips", sub: short(totalGpus(a)) },
    { id: "model", icon: "ai", tone: "violet", name: "Model", sub: run ? `${Math.round(done * 100)}% done` : m ? m.score.toFixed(1) : "none yet" }, { id: "sales", icon: "handshake", tone: "green", name: "Sales", sub: news ? `${news} new` : k ? usdShort(sales) : "$0", dot: news > 0 },
  ];
  const gpus = Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare), weeks = gpus ? Math.ceil(RUNS[size].gpuWeeks / gpus) : Infinity;
  return (
    <PlaceFrame title={e.name} subtitle={m ? `Number ${place} of ${board.length} in the world` : "Your lab has no model yet"} icon="ai">
      <Glance tone="violet" items={[{ label: "Worth", value: usdShort(aiValue(game)), sub: "in your group" }, { label: "Profit last week", value: k ? usdShort(k.profit) : "–", tone: k ? goodBad(k.profit) : undefined, sub: `costs ${usdShort(costs)}` }, { label: "Best model", value: m ? m.score.toFixed(1) : "–", sub: `top is ${Math.max(...a.rivals.map((r) => r.score)).toFixed(1)}` }]} />
      <nav className="pg-chain">{steps.map((s) => <button key={s.id} className={tab === s.id ? "on" : ""} aria-pressed={tab === s.id} onClick={() => setTab(s.id)}><IconTile name={s.icon} tone={s.tone} size={42} />{s.dot && <i />}<b>{s.name}</b><small>{s.sub}</small></button>)}</nav>
      <Alerts list={[
        bids > 0 && tab !== "sales" && { icon: "diamond", tone: "gold", title: `${plural(bids, "buyer")} for your lab`, sub: "Look at the offer", go: () => setTab("sales") },
        !run && !sc && tab !== "model" && { icon: "ai", tone: "violet", title: "The computers have nothing to train", sub: "Start a new model", go: () => setTab("model") },
        w.demand > w.capacity * 1.1 && !!m && tab !== "sales" && { icon: "door", tone: "gold", title: "More customers than you can serve", sub: "Add chips or raise the price", go: () => setTab("sales") }]} />

      {tab === "model" && <section className="stack">
        <div className="card">
          <Head icon="flask" tone="violet" end={by}>{run ? "Training now" : "Train a new model"}</Head>
          {run ? <>
            <div className="pg-run"><span>{RUNS[run.size].label} model, <Icon name={FOCUS_ICON[run.focus]} size={15} /> {FOCI[run.focus].label.toLowerCase()}</span><b>{pct(done)}</b><i><u style={{ width: `${Math.max(2, done * 100)}%` }} /></i></div>
            <Facts rows={[["Ready in", Number.isFinite(weeksToFinish(a)) ? plural(weeksToFinish(a), "week") : "never: no chips"], ["Chips at work", n(tg)], ["Expected score", `about ${expectedScore(a, run.size, run.focus, run.research).toFixed(1)}`]]} />
            {!sc && <button className="btn small ghost" onClick={() => act({ type: "cancelTraining" })}>Stop this training</button>}
          </> : sc ? <p className="small muted">{sc.name} starts the next model as soon as chips and cash allow.</p> : <>
            <Picks value={size} onPick={setSize} options={RUN_IDS.map((r) => ({ id: r, label: RUNS[r].label, sub: `score ${expectedScore(a, r).toFixed(0)}` }))} />
            <p className="small muted">{RUNS[size].text}</p>
            <Facts rows={[["Takes", Number.isFinite(weeks) ? `about ${plural(weeks, "week")} on ${n(gpus)} chips` : "rent chips first"], ["Expected score", `about ${expectedScore(a, size).toFixed(1)}`], ["Ideas of your team in it", `${Math.round(a.researchPoints)} points`]]} />
            <button className="btn primary" disabled={!Number.isFinite(weeks)} onClick={() => act({ type: "startTraining", size })}>Train a {RUNS[size].label.toLowerCase()} model</button></>}
          <p className="tiny muted">A model gets better with more training, more ideas from your team, and every model before it.</p>
        </div>
        <div className="card"><Head icon="trophy" tone="gold">The best models in the world</Head>
          <div className="pg-board">{board.map((r, i) => <div key={r.name} className={r.you ? "you" : ""}><span className="rank">{i + 1}</span><b><Icon name={r.icon} size={16} /> {r.name}</b><i><u style={{ width: `${Math.min(100, r.score)}%` }} /></i><em>{r.score.toFixed(1)}</em></div>)}</div>
          {!m && <p className="tiny muted">Train your first model to join them and start selling.</p>}</div>
        {a.models.length > 0 && <div className="card lines">{[...a.models].reverse().slice(0, 5).map((x) => <Item key={x.id} icon="box" tone="violet" title={x.name} sub={`${weekToDate(x.week)}${x.efficiency > 1.2 ? " · cheap to run" : ""}${x.safety >= 1 ? " · extra safe" : ""}`} right={x.score.toFixed(1)} />)}</div>}
      </section>}

      {tab === "compute" && <section className="stack">
        <div className="card"><Head icon="server" tone="blue">{n(totalGpus(a))} chips at work</Head>
          {(() => { const parts = [["Training", tg, "var(--violet)"], ["Serving customers", servingGpus(a), "var(--green)"], ["For contracts", dealGpus(a), "var(--gold)"]] as const, sum = Math.max(1, parts.reduce((x, p) => x + p[1], 0)); return <><div className="sharebar">{parts.map(([t, v, c]) => <i key={t} style={{ width: `${(v / sum) * 100}%`, background: c }} />)}</div><div className="share-legend small">{parts.map(([t, v, c]) => <span key={t}><i style={{ background: c }} />{t} {n(v)}</span>)}</div></>; })()}
          <Setting title="Rented chips" sub={`${usd0(GPU_RENT_WEEK)} each, ${usdShort(a.gpusRented * GPU_RENT_WEEK)} a week together`}><Stepper value={a.gpusRented} min={0} max={100_000} step={a.gpusRented >= 5000 ? 1000 : 500} format={n} onChange={(gpusRented) => set({ gpusRented })} /></Setting>
          <Setting title="Used for training" sub="While a model trains; the rest serves customers"><Stepper value={Math.round(a.trainShare * 100)} min={0} max={100} step={10} format={(v) => `${v}%`} onChange={(v) => set({ trainShare: v / 100 })} /></Setting></div>
        {a.datacenters.length > 0 && <div className="card lines">{a.datacenters.map((d) => <Item key={d.id} icon={d.status === "online" ? "server" : "crane"} tone={d.status === "online" ? "blue" : "gold"} title={`Datacenter in ${CITIES[d.city].name}`} sub={`${n(d.gpus)} chips`} right={d.status === "online" ? <span className="pos">running</span> : `${d.weeksLeft} wk`} note={d.status === "online" ? undefined : "to go"} />)}</div>}
        <div className="card"><Head icon="crane" tone="gold">Build a datacenter</Head>
          <p className="small muted">Your own chips cost a lot once, then only {usd0(GPU_OWN_RUN)} a week instead of {usd0(GPU_RENT_WEEK)}. They last 4 years.</p>
          <div className="chips pg-chips">{game.cities.map((c) => <button key={c} className={dcCity === c ? "on" : ""} onClick={() => setDcCity(c)}>{CITIES[c].name}</button>)}</div>
          {DC_SIZES.map((g) => { const cost = datacenterCost(dcCity, g); return <Item key={g} icon="server" tone="muted" title={`${n(g)} chips`} sub={`${usdShort(cost)}, a quarter now · ${datacenterWeeks(g)} weeks`}><button className="mini" disabled={groupMoney(game) < cost * 0.25} onClick={() => act({ type: "buildDatacenter", city: dcCity, gpus: g })}>Build</button></Item>; })}</div>
      </section>}

      {tab === "people" && <section className="stack">
        <div className="card"><Head icon="target" tone="gold" end={by}>What they work on</Head>
          {sc ? <Item icon={FOCUS_ICON[a.focus]} tone="gold" title={FOCI[a.focus].label} sub={FOCI[a.focus].text} /> : <><Picks value={a.focus} cols={2} onPick={(focus) => set({ focus })} options={FOCUS_IDS.map((f) => ({ id: f, label: FOCI[f].label, icon: FOCUS_ICON[f], tone: "gold" }))} /><p className="small muted">{FOCI[a.focus].text}</p></>}
          <Facts rows={[["Ideas a week", researchPerWeek(a).toFixed(1)], ["Saved up for the next model", `${Math.round(a.researchPoints)} points`], ["Salaries", `${usd0(researchCost(a))} a week`]]} />
          <p className="tiny muted">In their own field people work 30% better.</p></div>
        <div className="card"><Head icon="crown" tone="violet">Chief Scientist</Head>
          {sc ? <Person name={sc.name} role="scientist" star={sc.star} skill={sc.skill} pay={sc.salaryWeek}><button className="btn small ghost" onClick={() => act({ type: "fireResearcher", researcherId: "scientist" })}>Let go</button></Person> : <p className="small muted">Nobody: you choose the focus, the price and every training yourself. Pick one below; as chief they ask half more pay.</p>}</div>
        <div className="card"><Head icon="team" tone="rose">{plural(a.researchers.length, "researcher")}</Head>
          {!a.researchers.length && <p className="small muted">Nobody yet. Their ideas make every model better.</p>}
          {a.researchers.map((r) => <div key={r.id} className="pg-slim"><Person name={r.name} role="scientist" star={r.star} skill={r.skill} pay={r.salaryWeek} sub={FOCI[r.specialty].label} /><button className="step" aria-label={`Let ${r.name} go`} onClick={() => act({ type: "fireResearcher", researcherId: r.id })}><Icon name="close" size={15} /></button></div>)}</div>
        {cands.length > 0 && <div className="card"><Head icon="search" tone="blue">Looking for work</Head>
          {cands.map((c) => <Person key={c.id} name={c.name} role="scientist" star={c.star} skill={c.skill} pay={c.salaryWeek} sub={FOCI[c.specialty].label}><button className="btn small" onClick={() => act({ type: "hireResearcher", candidateId: c.id })}>Hire</button>{!sc && <button className="btn small ghost" onClick={() => act({ type: "hireResearcher", candidateId: c.id, scientist: true })}>As chief</button>}</Person>)}
          <p className="tiny muted">New names every 6 weeks.</p></div>}
      </section>}

      {tab === "sales" && <section className="stack">
        <BidsCard kind="ai" />
        {offers.map((d) => <div key={d.id} className="card highlight"><Item icon="scroll" tone="gold" title={d.client} sub={`${d.weeks} weeks · needs ${n(d.gpus)} chips`} right={usdShort(d.perWeek)} note="a week" /><div className="pg-two"><button className="btn small ghost" onClick={() => act({ type: "answerDeal", dealId: d.id, accept: false })}>Say no</button><button className="btn small" onClick={() => act({ type: "answerDeal", dealId: d.id, accept: true })}>Sign</button></div><p className="tiny muted">Answer by {weekToDate(d.expires)}.</p></div>)}
        <div className="card"><Head icon="world" tone="green" end={by}>Customers all over the world</Head>
          <Bar label="They want" value={w.demand / Math.max(1, w.demand, w.capacity)} word={usdShort(w.demand)} color="var(--green)" /><Bar label="You can serve" value={w.capacity / Math.max(1, w.demand, w.capacity)} word={usdShort(w.capacity)} color="var(--blue)" />
          {w.demand > w.capacity * 1.1 && <p className="small neg">You turn customers away: add chips or raise the price.</p>}
          <Facts rows={[["Your part of the market", `${pct(apiShare(game))} of ${usdShort(aiMarket(game))}`], !!sc && ["Your price", `${Math.round(a.apiPrice * 100)}% of the usual`]]} />
          {!sc && <Setting title="Your price" sub={`${usd0(revenuePerGpu(a, m))} a week for each serving chip`}><Stepper value={Math.round(a.apiPrice * 100)} min={40} max={250} step={5} format={(v) => `${v}%`} onChange={(v) => set({ apiPrice: v / 100 })} /></Setting>}</div>
        <div className="card"><Head icon="scroll" tone="gold">Contracts with big companies</Head>
          {active.map((d) => <Item key={d.id} icon="handshake" tone="green" title={d.client} sub={`${n(d.gpus)} chips · ${d.weeksLeft} weeks left`} right={usdShort(d.perWeek)} note="a week" />)}
          {!active.length && <p className="small muted">They come to you when your model is close to the top. Safe models win more of them.</p>}</div>
        <div className="card"><Setting icon="cup" title="Help your own companies" sub={m ? `Up to ${Math.round(BOOST_WAGES * 100)}% fewer staff hours and ${(BOOST_SALES * 100).toFixed(1)}% more sales; the lab keeps ${Math.round(LICENSE_CUT * 100)}% of the gain` : "Train a model first"}><Toggle on={a.license} onChange={(license) => set({ license })} /></Setting>
          {m && <Bar label="Strength" value={boost || Math.max(0, Math.min(1, (m.score - 45) / 35))} word={pct(boost || Math.max(0, Math.min(1, (m.score - 45) / 35)))} color="var(--violet)" />}</div>
      </section>}

      {tab === "model" && <section className="stack" style={{ marginTop: 12 }}>
        {a.history.length > 3 && <div className="card"><strong>Profit a week</strong><LineChart height={130} from={0} series={[{ name: "Profit", color: "var(--teal)", points: a.history.slice(-52).map((x, i, h) => [game.week - h.length + i, x.profit] as const) }]} format={usdShort} label={weekToDate} /></div>}
        <PurseCard cash={e.ledger.cash} reserve={aiReserve(game)} upstream={a.upstream !== false} onUpstream={(on) => act({ type: "aiUpstream", on })} onMove={(amount) => act({ type: "fundAi", amount })} />
      </section>}
    </PlaceFrame>
  );
}
