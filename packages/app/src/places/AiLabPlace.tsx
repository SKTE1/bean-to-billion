import { useState } from "react";
import {
  AI_JOBS, AI_MIN_VALUE, CRISES, START_NEED, CHIEF_IDEAS, CHIEF_PAY, NEW_NAMES_WEEKS, FOCI, FOCUS_IDS, GPU_RENT_WEEK, RUNS, RUN_IDS, aiBlocked, bidsFor, aiCandidates, aiCo, aiValue, aiWeek, bestModel, chiefBuilds, chiefRents, chipCount, crisisNow, dealGpus, hard, labBooks, expectedScore, ideasWanted, labTeamPlan, nextModel, ownIdeas, researchCost, researchLevel, perksNow, researchPerWeek, teamBudget, totalGpus, trainingGpus, valuation, weekToDate, weeksToFinish, labMoment, scoreRange,
  type AiFocus, type AiPatch, type RunSize,
} from "@b2b/engine";
import { useApp } from "../store";
import { Chips } from "./AiChips";
import { PerksCard } from "./AiPerks";
import { RaceCard, RaceQuestion, ResearchCard } from "./AiRace";
import { Sales } from "./AiSales";
import { SoldNote } from "../components/BidsCard";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { pct, usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Compare } from "./office/parts";

import { Alerts, Bar, By, Facts, Glance, Head, Item, Person, Picks, Setting, StartCompany, SureButton, goodBad, plural, usdShort } from "./parts";

type Tab = "people" | "compute" | "model" | "sales";
const FOCUS_ICON: Record<AiFocus, string> = { scale: "chart", reasoning: "bulb", efficiency: "bolt", safety: "shield" };
const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace(/\.0$/, "")}M` : x >= 10_000 ? `${Math.round(x / 1000)}k` : n(x));

/** The AI lab as a chain: people have ideas, computers train them, the model gets a score, and customers pay for it. */
export function AiLabPlace({ start }: { start?: "compute" }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act);
  const [tab, setTab] = useState<Tab>(start ?? "model"), [size, setSize] = useState<RunSize>("medium"), [everyone, setEveryone] = useState(false);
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
  const set = (patch: AiPatch) => act({ type: "setAi", patch }), m = bestModel(game), w = aiWeek(game), k = a.history.at(-1), sc = a.scientist, run = a.training, tg = trainingGpus(a), cands = aiCandidates(game), fresh = a.candWeek + NEW_NAMES_WEEKS - game.week;
  const books = labBooks(game), perks = perksNow(game).free;
  const rents = chiefRents(a), builds = chiefBuilds(a), first = sc?.name.split(" ")[0], plan = labTeamPlan(game), moves = a.moves ?? (a.lastMove ? [a.lastMove] : []), team = [...a.researchers].sort((x, y) => y.skill - x.skill);
  const board = [...a.rivals.map((r) => ({ name: r.name, icon: r.icon, score: r.score, you: false })), ...(m ? [{ name: m.name, icon: "ai", score: m.score, you: true }] : [])].sort((x, y) => y.score - x.score), place = board.findIndex((x) => x.you) + 1;
  const offers = a.deals.filter((d) => d.status === "offer"), active = a.deals.filter((d) => d.status === "active"), bids = bidsFor(game, "ai").length, news = offers.length + bids;
  const sales = books ? books.customers + books.contracts + books.projects + books.app + books.sublet + books.companies + books.chips : 0, done = run ? run.done / run.gpuWeeks : 0, by = sc && <By>{sc.name}</By>;
  const steps: { id: Tab; icon: string; tone: Tone; name: string; sub: string; dot?: boolean }[] = [
    { id: "people", icon: "microscope", tone: "rose", name: "People", sub: String(a.researchers.length + (sc ? 1 : 0)) }, { id: "compute", icon: "server", tone: "blue", name: "Chips", sub: short(chipCount(a, totalGpus(a))) },
    { id: "model", icon: "ai", tone: "violet", name: "Model", sub: run ? `${Math.round(done * 100)}% done` : m ? m.score.toFixed(1) : "none yet", dot: perks > 0 }, { id: "sales", icon: "handshake", tone: "green", name: "Sales", sub: news ? `${news} new` : k ? usdShort(sales) : "$0", dot: news > 0 },
  ];
  const crash = crisisNow(game), still = hard(game, "ai");
  const gpus = Math.floor((totalGpus(a) - dealGpus(a)) * a.trainShare), weeks = gpus ? Math.ceil(RUNS[size].gpuWeeks / gpus) : Infinity;
  return (
    <PlaceFrame title={e.name} subtitle={m ? `Number ${place} of ${board.length} in the world` : "Your lab has no model yet"} icon="ai">
      <Glance tone="violet" items={[{ label: "Worth", value: usdShort(aiValue(game)), sub: "in your group" }, { label: "Profit last week", value: k ? usdShort(k.profit) : "–", tone: k ? goodBad(k.profit) : undefined, sub: books?.wear ? `${usdShort(books.cash)} in cash` : "the lab alone" }, { label: "Best model", value: m ? m.score.toFixed(1) : "–", sub: `top is ${Math.max(...a.rivals.map((r) => r.score)).toFixed(1)}` }]} />
      <nav className="pg-chain">{steps.map((s) => <button key={s.id} className={tab === s.id ? "on" : ""} aria-pressed={tab === s.id} onClick={() => setTab(s.id)}><IconTile name={s.icon} tone={s.tone} size={42} />{s.dot && <i />}<b>{s.name}</b><small>{s.sub}</small></button>)}</nav>
      <RaceQuestion /><LabQuestion />
      <Alerts list={[
        crash && still < 0.85 && { icon: CRISES[crash.kind].icon, tone: "accent", title: `${CRISES[crash.kind].name}: customers stay away`, sub: `Only ${Math.round(still * 100)}% of them still buy. They come back when it is over`, go: () => useApp.getState().open({ kind: "world" }) },
        bids > 0 && tab !== "sales" && { icon: "diamond", tone: "gold", title: `${plural(bids, "buyer")} for your lab`, sub: "Look at the offer", go: () => setTab("sales") },
        !!books && books.profit < 0 && books.cash > 0 && tab !== "sales" && { icon: "money", tone: "gold", title: "A loss on paper only", sub: `${usdShort(books.cash)} came in last week`, go: () => setTab("sales") },
        perks > 0 && tab !== "model" && { icon: "spark", tone: "violet", title: `Your AI can learn ${plural(perks, "new thing")}`, sub: "You choose what", go: () => setTab("model") },
        !run && !sc && tab !== "model" && { icon: "ai", tone: "violet", title: "The computers have nothing to train", sub: "Start a new model", go: () => setTab("model") },
        w.demand > w.capacity * 1.1 && !!m && !rents && tab !== "sales" && { icon: "door", tone: "gold", title: "More customers than you can serve", sub: "Add chips or raise the price", go: () => setTab("sales") }]} />

      {tab === "model" && <section className="stack">
        <LastModel />
        <div className="card">
          <Head icon="flask" tone="violet" end={by}>{run ? "Training now" : "Train a new model"}</Head>
          {run ? <>
            <div className="pg-run"><span>{RUNS[run.size].label} model, <Icon name={FOCUS_ICON[run.focus]} size={15} /> {FOCI[run.focus].label.toLowerCase()}</span><b>{pct(done)}</b><i><u style={{ width: `${Math.max(2, done * 100)}%` }} /></i></div>
            <Facts rows={[["Ready in", Number.isFinite(weeksToFinish(a)) ? plural(weeksToFinish(a), "week") : "never: no chips"], ["Chips at work", n(chipCount(a, tg))], ["Expected score", scores(scoreRange(a, run.size, run.focus, run.research))]]} />
            {!sc && <SureButton yes="Yes, stop it" onYes={() => act({ type: "cancelTraining" })}>Stop this training</SureButton>}
          </> : sc ? <NextModelCard name={first!} /> : <>
            <Picks cols={3} value={size} onPick={setSize} options={RUN_IDS.map((r) => ({ id: r, label: RUNS[r].label, sub: `score ${expectedScore(a, r).toFixed(0)}` }))} />
            <p className="small muted">{RUNS[size].text}</p>
            <Facts rows={[["Takes", Number.isFinite(weeks) ? `about ${plural(weeks, "week")} on ${n(chipCount(a, gpus))} chips` : "rent chips first"], ["Expected score", scores(scoreRange(a, size))], ["Ideas of your team in it", `${Math.round(a.researchPoints)} points`]]} />
            <button className="btn primary" disabled={!Number.isFinite(weeks)} onClick={() => act({ type: "startTraining", size })}>Train a {RUNS[size].label.toLowerCase()} model</button></>}
          <p className="tiny muted">Every model builds on your best one. More training and more ideas make the step bigger, and luck decides the rest.</p>
        </div>
        <PerksCard />
        <RaceCard />
        <ResearchCard />
        {a.models.length > 0 && <div className="card lines">{[...a.models].reverse().slice(0, 5).map((x) => <Item key={x.id} icon="box" tone="violet" title={x.name} note={x.was !== undefined ? signedScore(x.score - x.was) : undefined} noteTone="pos" sub={`${weekToDate(x.week)}${x.efficiency > 1.2 ? " · cheap to run" : ""}${x.safety >= 1 ? " · extra safe" : ""}`} right={x.score.toFixed(1)} />)}</div>}
      </section>}

      {tab === "compute" && <Chips toPeople={() => setTab("people")} />}

      {tab === "people" && <section className="stack">
        <div className="card"><Head icon="target" tone="gold" end={by}>What they work on</Head>
          {sc ? <Item icon={FOCUS_ICON[a.focus]} tone="gold" title={FOCI[a.focus].label} sub={FOCI[a.focus].text} /> : <><Picks value={a.focus} cols={2} onPick={(focus) => set({ focus })} options={FOCUS_IDS.map((f) => ({ id: f, label: FOCI[f].label, icon: FOCUS_ICON[f], tone: "gold" }))} /><p className="small muted">{FOCI[a.focus].text}</p></>}
          <Facts rows={[["Ideas a week", researchPerWeek(a).toFixed(1)], ["Saved up for the next model", `${Math.round(a.researchPoints)} points`], ["Salaries", `${usdShort(researchCost(a))} a week`]]} />
          <p className="tiny muted">In their own field people work 30% better.</p></div>
        <ChiefCard />
        <div className="card"><Head icon="team" tone="rose">{plural(a.researchers.length, "researcher")}</Head>
          {sc && <Setting icon="crown" title={`${first} builds the team`} sub={builds ? "Hires people and replaces the weakest" : "You hire and let people go yourself"}><Toggle on={builds} onChange={(chiefTeam) => set({ chiefTeam })} /></Setting>}
          {plan && <p className={`ai-plan ${plan.tone}`}><Icon name={plan.tone === "warn" ? "warning" : plan.text.startsWith("Looks") ? "search" : "check"} size={16} />{plan.text}.</p>}
          {builds && <Bar label="Ideas a week" value={ownIdeas(a) / ideasWanted(a)} word={ownIdeas(a) >= ideasWanted(a) ? String(Math.round(ownIdeas(a))) : `${Math.round(ownIdeas(a))} of ${ideasWanted(a)}`} color="var(--violet)" />}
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

      {tab === "sales" && <Sales go={setTab} />}

    </PlaceFrame>
  );
}

/** A company that wants to work with the lab: what they want, how it goes, and what it brings. */
function LabQuestion() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), q = labMoment(game);
  return q && <ChoiceCard ask={q} until={q.until} who={game.ai?.scientist?.name} onPick={(pick) => act({ type: "answerLab", pick })} />;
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
        <ul className="yes"><b>{sc ? "Does for you" : "A Chief Scientist does"}</b>{["Picks the focus", "Sets the price", "Starts trainings", ...(mine.team ? [] : ["Builds the team"]), ...(mine.chips ? [] : ["Rents the chips"]), ...(a.chiefSigns ? ["Signs contracts"] : []), sc ? `${(sc.skill * CHIEF_IDEAS).toFixed(1)} ideas a week` : "Ideas for two"].map((t) => <li key={t}><Icon name="check" size={14} />{t}</li>)}</ul>
        <ul><b>Stays with you</b>{[...(a.chiefSigns ? [] : ["Contracts with companies"]), "Building datacenters", ...(mine.team ? ["Hiring researchers"] : []), ...(mine.chips ? ["Renting chips"] : [])].map((t) => <li key={t}><Icon name="person" size={14} />{t}</li>)}</ul>
      </div>
      {choose && <p className="small muted">{sc ? `Pick someone new. ${sc.name} goes back to the team.` : "This job is open. Who fits best?"}</p>}
      {choose && outside.length > 0 && <Compare role="scientist" onHire={name} people={outside.map((c) => ({ id: c.id, name: c.name, skill: c.skill, facts: [[usd0(c.salaryWeek), "a week"]] }))} />}
      {choose && own.length > 0 && <div className="ai-own">
        <h4>Or your own team, for 2.5 times the pay</h4>
        {(all ? own : own.slice(0, 3)).map((r) => <div key={r.id} className="pg-slim"><Person name={r.name} role="scientist" star={r.star} skill={r.skill} pay={Math.round(r.salaryWeek * CHIEF_PAY)} /><button className="mini" aria-label={`Make ${r.name} chief`} onClick={() => name(r.id)}>Pick</button></div>)}
        {own.length > 3 && <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? "Show fewer" : `${own.length - 3} more`}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>}
      </div>}
      {sc && <div className="pg-two"><SureButton yes="Yes, let go" onYes={() => act({ type: "fireResearcher", researcherId: "scientist" })}>Let go</SureButton><button className="btn small" onClick={() => setSwap(!swap)}>{swap ? "Keep this Chief Scientist" : "Choose another"}</button></div>}
    </div>
  );
}

const scores = ([lo, hi]: [number, number]) => `${lo.toFixed(1)} to ${hi.toFixed(1)}`, signedScore = (x: number) => `${x < 0 ? "−" : "+"}${Math.abs(x).toFixed(1)}`;
/** The model that just came out: how much better it is, and why. */
function LastModel() {
  const game = useApp((s) => s.game)!, a = game.ai!, x = a.models.at(-1);
  if (!x || x.was === undefined || x.hoped === undefined || game.week - x.week > 12) return null;
  const rank = 1 + a.rivals.filter((r) => r.score > x.score).length, luck = x.score - x.hoped, more = AI_JOBS.filter((j) => j.need > x.was! && j.need <= x.score);
  return (
    <div className="card"><Head icon="spark" tone="violet" end={<small className="muted">{weekToDate(x.week)}</small>}>{x.name} is ready</Head>
      <div className="facts">
        <div className="fact"><small>Before</small><b>{x.was.toFixed(1)}</b><small>your best</small></div>
        <div className="fact"><small>Now</small><b className="pos">{x.score.toFixed(1)}</b><small>{signedScore(x.score - x.was)}</small></div>
        <div className="fact"><small>In the world</small><b>{rank}</b><small>of {a.rivals.length + 1}</small></div>
      </div>
      <Facts rows={[[`${x.size ? RUNS[x.size].label : "The"} training with ${n(x.ideas ?? 0)} ideas`, signedScore(x.hoped - x.was), "pos"], Math.abs(luck) >= 0.05 && [luck < 0 ? "A bit of bad luck" : "A bit of luck", signedScore(luck), luck < 0 ? "neg" : "pos"], more.length > 0 && ["New for customers", more.map((j) => j.label).join(", "), "pos"]]} />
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
        <div className="fact"><small>The next one</small><b className="pos">{x.score.toFixed(1)}</b><small>{label(x.size)}, now</small></div>
        <div className="fact"><small>Ideas</small><b>{Math.round(ideas)}</b><small>+{Math.round(researchPerWeek(game.ai!))} a week</small></div>
      </div>
      <Item icon={icon} tone={tone} title={x.waits === "no" ? `${name} starts it next week` : x.waits === "money" ? "Waiting for money" : x.weeks ? `More ideas first, about ${plural(x.weeks, "week")}` : "Your team is at its limit"}
        sub={x.waits === "no" ? `A ${label(x.size)} model, the biggest your chips can train` : x.waits === "money" ? `It starts once there is ${usdShort(x.need ?? 0)} on your balance, to pay the bills of the group` : x.bigger ? `Or go bigger: with ${n(chipCount(game.ai!, x.bigger.chips))} chips free for training, a ${label(x.bigger.size)} model scores about ${x.bigger.score.toFixed(0)}` : "This is the biggest model there is. More chips do not help now"} />
    </>
  );
}
