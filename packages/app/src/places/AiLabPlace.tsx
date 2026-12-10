import { useState } from "react";
import {
  AI_MIN_VALUE, CITIES, DC_SIZES, FOCI, FOCUS_IDS, GPU_OWN_RUN, GPU_RENT_WEEK, RUNS, RUN_IDS, BOOST_SALES, BOOST_WAGES, LICENSE_CUT,
  aiBlocked, aiCandidates, aiCo, aiMarket, aiReserve, aiValue, aiWeek, apiShare, bestModel, boostStrength, datacenterCost, datacenterWeeks, dealGpus,
  expectedScore, ownGpus, researchCost, researchPerWeek, revenuePerGpu, servingGpus, totalGpus, trainingGpus, valuation, weeksToFinish,
  type AiPatch, type CityId, type RunSize,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { MoveMoney } from "../components/MoveSlider";
import { Sparkline } from "../components/Sparkline";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0, usdShort } from "../lib/format";

const CAPITAL = [20_000_000_00, 50_000_000_00, 100_000_000_00, 250_000_000_00];
type Tab = "lab" | "compute" | "research" | "business";

function Found() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const co = game.entities[game.mainCompanyId]!;
  const [capital, setCapital] = useState(CAPITAL[1]!);
  const [name, setName] = useState(`${co.name.replace(/[.\s]+$/, "")} AI`);
  const why = aiBlocked(game, valuation(game).equity);
  return (
    <div className="card">
      <strong>🤖 Start an AI lab</strong>
      <p className="tiny muted">A new company, owned by {co.name}. Rent GPUs or build your own datacenters, hire researchers, train models and race the big labs up the leaderboard. Earn from API customers and enterprise contracts, license your model to your own companies, or sell the lab when a rival bids. Opens when your company is worth {usdShort(AI_MIN_VALUE)}.</p>
      {why ? <p className="small">🔒 {why}</p> : (
        <>
          <label className="tiny muted">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <span className="tiny muted">Start capital (your company has {usdShort(co.ledger.cash)})</span>
          <div className="seg small">{CAPITAL.map((c) => <button key={c} className={capital === c ? "on" : ""} disabled={co.ledger.cash < c} onClick={() => setCapital(c)}>{usdShort(c)}</button>)}</div>
          <p className="tiny muted">1,000 rented GPUs cost about {usdShort(GPU_RENT_WEEK * 1000 * 52)} a year; a top researcher $1M–$3M.</p>
          <button className="btn primary" disabled={co.ledger.cash < capital} onClick={() => act({ type: "foundAi", name, capital })}>Found {name} · {usdShort(capital)}</button>
        </>
      )}
    </div>
  );
}

export function AiLabPlace() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const [tab, setTab] = useState<Tab>("lab");
  const [size, setSize] = useState<RunSize>("medium");
  const [dcCity, setDcCity] = useState<CityId>(game.startCity);
  const a = game.ai;
  const e = aiCo(game);
  if (!a || !e) return (
    <PlaceFrame title="AI lab" subtitle="Models, GPUs and researchers" icon="🤖">
      {game.aiSold && <div className="card"><b>💰 {game.aiSold.name} was sold</b><p className="small muted">{game.aiSold.buyer} bought it in week {game.aiSold.week} for {usdShort(game.aiSold.price)}. You can start a new lab.</p></div>}
      <Found />
    </PlaceFrame>
  );
  const co = game.entities[game.mainCompanyId]!;
  const set = (patch: AiPatch) => act({ type: "setAi", patch });
  const m = bestModel(game);
  const w = aiWeek(game);
  const k = a.history.at(-1);
  const board = [...a.rivals.map((r) => ({ name: r.name, icon: r.icon, score: r.score, you: false })), ...(m ? [{ name: `${e.name} · ${m.name}`, icon: "🤖", score: m.score, you: true }] : [])].sort((x, y) => y.score - x.score);
  const sc = a.scientist;
  const locked = !!sc;
  const run = a.training;
  const tg = trainingGpus(a);
  const cands = aiCandidates(game);
  const boost = boostStrength(game);
  const offers = a.deals.filter((d) => d.status === "offer");
  const active = a.deals.filter((d) => d.status === "active");
  const badge = offers.length + (a.takeover ? 1 : 0);

  return (
    <PlaceFrame title={e.name} subtitle={`Owned by ${co.name} · ${totalGpus(a).toLocaleString("en-US")} GPUs · ${a.researchers.length} researchers`} icon="🤖">
      <div className="seg" style={{ marginBottom: 12 }}>
        <button className={tab === "lab" ? "on" : ""} onClick={() => setTab("lab")}>Lab<small>{m ? m.score.toFixed(1) : "no model"}</small></button>
        <button className={tab === "compute" ? "on" : ""} onClick={() => setTab("compute")}>GPUs<small>{totalGpus(a).toLocaleString("en-US")}</small></button>
        <button className={tab === "research" ? "on" : ""} onClick={() => setTab("research")}>People<small>{a.researchers.length + (sc ? 1 : 0)}</small></button>
        <button className={tab === "business" ? "on" : ""} onClick={() => setTab("business")}>Sales<small>{badge ? `${badge} new` : `${active.length} deals`}</small></button>
      </div>

      {tab === "lab" && (
        <section className="stack">
          <div className="card">
            <div className="row between"><strong>💼 The company</strong><b>{usdShort(aiValue(game))}</b></div>
            <div className="row between small"><span className="muted">Cash · costs a week</span><span className={e.ledger.cash < 0 ? "neg" : ""}>{usd0(e.ledger.cash)} · {usd0(researchCost(a) + a.gpusRented * GPU_RENT_WEEK + ownGpus(a) * GPU_OWN_RUN)}</span></div>
            {k && <div className="row between small"><span className="muted">Sales · profit last week</span><span>{usd0(k.apiRevenue + k.dealRevenue)} · <span className={k.profit >= 0 ? "pos" : "neg"}>{usd0(k.profit)}</span></span></div>}
            {a.history.length > 3 && <Sparkline values={a.history.map((x) => x.profit)} height={36} />}
            <div className="row between small"><span>Send profit to {co.name.replace(/\.$/, "")} each quarter<br /><small className="muted">Keeps {usdShort(aiReserve(game))} in reserve</small></span><Toggle on={a.upstream !== false} onChange={(on) => act({ type: "aiUpstream", on })} /></div>
            <span className="tiny muted">Move money from {co.name} ({usdShort(co.ledger.cash)} cash)</span>
            <MoveMoney left={Math.max(0, e.ledger.cash)} right={Math.max(0, co.ledger.cash)} fmt={usdShort} leftVerb="Take back" rightVerb="Put in"
              leftLabel={`Take back ${usdShort(Math.max(0, e.ledger.cash))}`} rightLabel={`Put in up to ${usdShort(Math.max(0, co.ledger.cash))}`}
              after={(v) => <div className="row between small"><span className="muted">Cash after here · {co.name}</span><span>{usdShort(e.ledger.cash + v)} · {usdShort(co.ledger.cash - v)}</span></div>}
              onGo={(v) => act({ type: "fundAi", amount: v })} />
          </div>

          <div className="card">
            <strong>🏆 Leaderboard</strong>
            {board.map((r, i) => (
              <div key={r.name} className="fit-row"><span className="small">{i + 1}. {r.icon} {r.you ? <b>{r.name}</b> : r.name}</span>
                <div className="row" style={{ gap: 6 }}><div className="meter"><span style={{ width: `${Math.min(100, r.score)}%`, background: r.you ? "#5b3fb0" : undefined }} /></div><small>{r.score.toFixed(1)}</small></div></div>
            ))}
            {!m && <p className="tiny muted">No model yet: train one to get on the board and start selling.</p>}
          </div>

          <div className="card">
            <strong>🧪 Training</strong>
            {run ? (
              <>
                <div className="row between small"><span>{RUNS[run.size].label} run · {FOCI[run.focus].icon} {FOCI[run.focus].label}</span><span>{pct(run.done / run.gpuWeeks)}</span></div>
                <div className="meter"><span style={{ width: `${Math.round((run.done / run.gpuWeeks) * 100)}%` }} /></div>
                <div className="row between small"><span className="muted">{tg.toLocaleString("en-US")} GPUs training · ready in</span><span>{Number.isFinite(weeksToFinish(a)) ? `${weeksToFinish(a)} weeks` : "never (no GPUs)"}</span></div>
                <div className="row between small"><span className="muted">Expected score</span><b>~{expectedScore(a, run.size, run.focus, run.research).toFixed(1)}</b></div>
                {!locked && <button className="btn small ghost" onClick={() => act({ type: "cancelTraining" })}>Stop this run</button>}
              </>
            ) : locked ? <p className="small muted">🔒 {sc!.name} (Chief Scientist) starts runs when the fleet and cash allow.</p> : (
              <>
                <div className="seg">{RUN_IDS.map((r) => <button key={r} className={size === r ? "on" : ""} onClick={() => setSize(r)}>{RUNS[r].label}<small>~{expectedScore(a, r).toFixed(0)}</small></button>)}</div>
                <p className="tiny muted">{RUNS[size].text} {RUNS[size].gpuWeeks.toLocaleString("en-US")} GPU-weeks.</p>
                {(() => { const g = Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare); const wk = g ? Math.ceil(RUNS[size].gpuWeeks / g) : Infinity; return (
                  <>
                    <div className="row between small"><span className="muted">With {g.toLocaleString("en-US")} GPUs training</span><span>{Number.isFinite(wk) ? `about ${wk} weeks` : "rent GPUs first"}</span></div>
                    <div className="row between small"><span className="muted">Expected score · research in it</span><span><b>~{expectedScore(a, size).toFixed(1)}</b> · {Math.round(a.researchPoints)} pts</span></div>
                    <button className="btn primary" disabled={!Number.isFinite(wk)} onClick={() => act({ type: "startTraining", size })}>Start {RUNS[size].label.toLowerCase()} run</button>
                  </>
                ); })()}
              </>
            )}
            <p className="tiny muted">The score comes from the run's size, the research your team built up since the last model, and every model before it. Research resets when a model ships.</p>
          </div>
          {a.models.length > 0 && <div className="card"><strong>📦 Your models</strong>{[...a.models].reverse().slice(0, 5).map((x) => <div key={x.id} className="row between small"><span>{x.name}<br /><small className="muted">week {x.week} · {x.efficiency > 1.2 ? "efficient" : "standard"}{x.safety >= 1 ? " · safety-tuned" : ""}</small></span><b>{x.score.toFixed(1)}</b></div>)}</div>}
        </section>
      )}

      {tab === "compute" && (
        <section className="stack">
          <div className="card">
            <strong>🖥️ Your fleet</strong>
            <div className="row between small"><span className="muted">Rented · own datacenters</span><span>{a.gpusRented.toLocaleString("en-US")} · {ownGpus(a).toLocaleString("en-US")}</span></div>
            <div className="row between small"><span className="muted">Training · serving · contracts</span><span>{tg.toLocaleString("en-US")} · {servingGpus(a).toLocaleString("en-US")} · {dealGpus(a).toLocaleString("en-US")}</span></div>
            {locked && <p className="tiny muted">🔒 {sc!.name} (Chief Scientist) sets focus, prices and runs; you decide on GPUs and people.</p>}
            <div className="row between small"><span>Rent GPUs<br /><small className="muted">{usd0(GPU_RENT_WEEK)} each a week · {usdShort(a.gpusRented * GPU_RENT_WEEK)}/wk now</small></span>
              <Stepper value={a.gpusRented} min={0} max={100_000} step={a.gpusRented >= 5000 ? 1000 : 500} format={(v) => v.toLocaleString("en-US")} onChange={(gpusRented) => set({ gpusRented })} /></div>
            <div className="row between small"><span>Share training while a run goes<br /><small className="muted">The rest serves API customers</small></span>
              <Stepper value={Math.round(a.trainShare * 100)} min={0} max={100} step={10} format={(v) => `${v}%`} onChange={(v) => set({ trainShare: v / 100 })} /></div>
          </div>
          <div className="card">
            <strong>🏗️ Build a datacenter</strong>
            <p className="tiny muted">Your own GPUs cost a lot up front but only {usd0(GPU_OWN_RUN)} a week to run, against {usd0(GPU_RENT_WEEK)} rented. They're written off over 4 years.</p>
            <div className="seg small">{game.cities.map((c) => <button key={c} className={dcCity === c ? "on" : ""} onClick={() => setDcCity(c)}>{CITIES[c].flag} {CITIES[c].name}</button>)}</div>
            {DC_SIZES.map((g) => { const cost = datacenterCost(dcCity, g); return (
              <div key={g} className="row between small"><span>{g.toLocaleString("en-US")} GPUs<br /><small className="muted">{usdShort(cost)} · {datacenterWeeks(g)} weeks · a quarter up front</small></span>
                <button className="btn small" disabled={e.ledger.cash < cost * 0.25} onClick={() => act({ type: "buildDatacenter", city: dcCity, gpus: g })}>Build</button></div>
            ); })}
            {a.datacenters.map((d) => <div key={d.id} className="row between small"><span>🖥️ {CITIES[d.city].name} · {d.gpus.toLocaleString("en-US")} GPUs</span><span>{d.status === "online" ? <span className="pos">online</span> : `${d.weeksLeft} wk to go`}</span></div>)}
          </div>
        </section>
      )}

      {tab === "research" && (
        <section className="stack">
          <div className="card">
            <strong>🎯 Research focus</strong>
            {locked ? <p className="tiny muted">🔒 Set by {sc!.name} (Chief Scientist): {FOCI[a.focus].icon} {FOCI[a.focus].label}.</p> : (
              <>
                <div className="seg">{FOCUS_IDS.map((f) => <button key={f} className={a.focus === f ? "on" : ""} onClick={() => set({ focus: f })}>{FOCI[f].icon}<small>{FOCI[f].label}</small></button>)}</div>
                <p className="tiny muted">{FOCI[a.focus].text} Researchers in their own specialty work 30% better.</p>
              </>
            )}
            <div className="row between small"><span className="muted">Research a week · total since last model</span><span>{researchPerWeek(a).toFixed(1)} · {Math.round(a.researchPoints)} pts</span></div>
            <div className="row between small"><span className="muted">Salaries</span><span>{usd0(researchCost(a))}/wk</span></div>
          </div>
          <div className="card">
            <strong>🧑‍🔬 Chief Scientist</strong>
            {sc ? <div className="row between small"><span>{sc.star ? "⭐ " : ""}{sc.name}<br /><small className="muted">skill {Math.round(sc.skill * 100)} · {usd0(sc.salaryWeek)}/wk</small></span><button className="btn small ghost" onClick={() => act({ type: "fireResearcher", researcherId: "scientist" })}>Let go</button></div>
              : <p className="small muted">None: you choose focus, price and training runs yourself. Hire one from the candidates below (salary ×1.5) to run them.</p>}
          </div>
          <div className="card">
            <strong>👩‍🔬 Researchers</strong>
            {a.researchers.length === 0 && <p className="small muted">Nobody yet. Research makes every model better.</p>}
            {a.researchers.map((r) => (
              <div key={r.id} className="row between small"><span>{r.star ? "⭐ " : ""}{r.name}<br /><small className="muted">{FOCI[r.specialty].icon} {FOCI[r.specialty].label} · skill {Math.round(r.skill * 100)} · {usd0(r.salaryWeek)}/wk</small></span>
                <button className="btn small ghost" onClick={() => act({ type: "fireResearcher", researcherId: r.id })}>Let go</button></div>
            ))}
            <span className="tiny muted">Looking for work (new names every 6 weeks)</span>
            {cands.map((c) => (
              <div key={c.id} className="row between small"><span>{c.star ? "⭐ " : ""}{c.name}<br /><small className="muted">{FOCI[c.specialty].icon} {FOCI[c.specialty].label} · skill {Math.round(c.skill * 100)} · {usd0(c.salaryWeek)}/wk</small></span>
                <span className="row" style={{ gap: 6 }}><button className="btn small" onClick={() => act({ type: "hireResearcher", candidateId: c.id })}>Hire</button>{!sc && <button className="btn small ghost" onClick={() => act({ type: "hireResearcher", candidateId: c.id, scientist: true })}>As chief</button>}</span></div>
            ))}
          </div>
        </section>
      )}

      {tab === "business" && (
        <section className="stack">
          {a.takeover && (
            <div className="card highlight">
              <strong>💰 {a.takeover.buyer} wants to buy {e.name}</strong>
              <p className="small">They offer <b>{usdShort(a.takeover.price)}</b> for the whole lab ({usdShort(aiValue(game))} is what it's worth now). Answer before week {a.takeover.expires}. The money goes to {co.name}; the lab, its GPUs and people leave the group.</p>
              <div className="row"><button className="btn small ghost grow" onClick={() => act({ type: "answerTakeover", accept: false })}>Say no</button><button className="btn small grow" onClick={() => act({ type: "answerTakeover", accept: true })}>Sell for {usdShort(a.takeover.price)}</button></div>
            </div>
          )}
          <div className="card">
            <strong>🔌 API</strong>
            <div className="row between small"><span className="muted">World market a week · your share</span><span>{usdShort(aiMarket(game))} · {pct(apiShare(game))}</span></div>
            <div className="row between small"><span className="muted">Customers want · you can serve</span><span>{usdShort(w.demand)} · {usdShort(w.capacity)}</span></div>
            {w.demand > w.capacity * 1.1 && <p className="tiny neg">You're turning customers away: add serving GPUs or raise the price.</p>}
            {locked ? <p className="tiny muted">🔒 Price set by {sc!.name}: {Math.round(a.apiPrice * 100)}% of the market price.</p> : (
              <div className="row between small"><span>Price<br /><small className="muted">{usd0(revenuePerGpu(a, m))} per serving GPU a week</small></span>
                <Stepper value={Math.round(a.apiPrice * 100)} min={40} max={250} step={5} format={(v) => `${v}%`} onChange={(v) => set({ apiPrice: v / 100 })} /></div>
            )}
          </div>
          <div className="card">
            <div className="row between small"><span><b>🏢 Use it in your own companies</b><br /><small className="muted">{m ? `${pct(boost || Math.max(0, Math.min(1, (m.score - 45) / 35)))} strength: up to ${Math.round(BOOST_WAGES * 100)}% fewer staff hours and ${(BOOST_SALES * 100).toFixed(1)}% more sales in your cafés, restaurants and hotels. The lab charges ${Math.round(LICENSE_CUT * 100)}% of the gain.` : "Train a model first."}</small></span>
              <Toggle on={a.license} onChange={(license) => set({ license })} /></div>
          </div>
          <div className="card">
            <strong>📄 Enterprise contracts</strong>
            {offers.map((d) => (
              <div key={d.id} className="stack" style={{ gap: 6 }}>
                <div className="row between small"><span><b>{d.client}</b><br /><small className="muted">{usd0(d.perWeek)}/wk for {d.weeks} weeks · needs {d.gpus.toLocaleString("en-US")} GPUs · answer by week {d.expires}</small></span></div>
                <div className="row"><button className="btn small ghost grow" onClick={() => act({ type: "answerDeal", dealId: d.id, accept: false })}>Decline</button><button className="btn small grow" onClick={() => act({ type: "answerDeal", dealId: d.id, accept: true })}>Sign</button></div>
              </div>
            ))}
            {active.map((d) => <div key={d.id} className="row between small"><span>{d.client}<br /><small className="muted">{d.gpus.toLocaleString("en-US")} GPUs reserved · {d.weeksLeft} wk left</small></span><b>{usd0(d.perWeek)}/wk</b></div>)}
            {!offers.length && !active.length && <p className="small muted">Companies come to you when your model is close to the top. Safety-tuned models win more contracts.</p>}
          </div>
        </section>
      )}
    </PlaceFrame>
  );
}
