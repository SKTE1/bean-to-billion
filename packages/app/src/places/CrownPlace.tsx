import { useEffect, useState } from "react";
import {
  CROWN_MOST, CROWN_ROUNDS, FRONTS, HABITS, crownLeft, crownReady, crownRematch, crownStakes, crownStep, crownVoteNow, crownWeek, foeWorth, frontWeek, groupMoney, lookPrice, netWorth, teamPrice, yourTeams,
  type CrownState, type Front, type FrontId, type Teams,
} from "@b2b/engine";
import { useApp } from "../store";
import { CrownFaces, crownBack, Dots, Tug } from "../components/Crown";
import { PlaceFrame } from "../components/PlaceFrame";
import { Icon, IconTile } from "../ui/Icon";
import { Empty, Glance, goodBad, plural, signed, SureButton, usdShort } from "./parts";

const first = (name: string) => name.split(" ")[0]!;
const count = (t: Teams) => Object.values(t).reduce((a, n) => a + (n ?? 0), 0);

/** One front: where it stands, who is there, and how many of your teams go. */
function FrontCard({ C, f, plan, free, onSet }: { C: CrownState; f: Front; plan: Teams; free: number; onSet: (n: number) => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), D = FRONTS[f.id], you = plan[f.id] ?? 0, known = C.seen.includes(f.id), them = C.theirs[f.id] ?? 0, hot = C.hot === f.id, week = frontWeek(game, f), price = lookPrice(C);
  const to = Math.max(-3, Math.min(3, f.at + crownStep(you, them, hot))), move = to - f.at;
  return (
    <article className={`card cr-front ${hot ? "hot" : ""}`}>
      <header><IconTile name={D.icon} size={42} tone={hot ? "gold" : "accent"} /><span className="wr-mid"><b>{D.label}</b><small>{hot ? D.hot : D.what}</small></span>{hot && <em>counts double</em>}</header>
      <div className="cr-side"><small>You</small><Tug at={f.at} /><small>{first(C.foe!.name)}</small></div>
      <div className="cr-teams">
        <span className="cr-step"><button aria-label={`One team less at ${D.label}`} disabled={you <= 0} onClick={() => onSet(you - 1)}><Icon name="minus" size={18} /></button><Dots n={you} /><button aria-label={`One team more at ${D.label}`} disabled={you >= CROWN_MOST || free <= 0} onClick={() => onSet(you + 1)}><Icon name="plus" size={18} /></button></span>
        {known ? <Dots n={them} them /> : <button className="mini" disabled={groupMoney(game) < price} onClick={() => act({ type: "crownLook", front: f.id })}><Icon name="search" size={16} />{usdShort(price)}</button>}
      </div>
      <footer>
        <small className={known ? (move > 0 ? "pos" : move < 0 ? "neg" : "muted") : "muted"}>{known ? (move > 0 ? `Moves ${move} your way` : move < 0 ? `Moves ${-move} their way` : you === them ? "Nobody moves" : "Can't go further") : "You can't see theirs yet"}</small>
        <small className={week > 0 ? "pos" : week < 0 ? "neg" : "muted"}>{week ? <span style={{ whiteSpace: "nowrap" }}>{signed(week)} a week</span> : "level"}</small>
      </footer>
    </article>
  );
}

function Plan({ C }: { C: CrownState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), [plan, setPlan] = useState<Teams>(C.set || C.round ? C.plan : {});
  const teams = yourTeams(C), free = teams - count(plan), more = teamPrice(C), left = crownLeft(game), habit = HABITS[C.foe!.habit];
  const set = (id: FrontId, n: number) => setPlan({ ...plan, [id]: n });
  return (
    <div className="cr-plan">
      <div className="cr-round"><span>{Array.from({ length: CROWN_ROUNDS }, (_, i) => <i key={i} className={i < C.round ? "done" : i === C.round ? "now" : ""} />)}</span><b>Round {C.round + 1} of {CROWN_ROUNDS}</b><small className="muted">{left <= 1 ? "decided this week" : `decided in ${left} weeks`}</small></div>
      <p className="cr-habit"><b>{first(C.foe!.name)} is {habit.label.toLowerCase()}.</b> {habit.text}</p>
      {C.fronts.map((f) => <FrontCard key={f.id} C={C} f={f} plan={plan} free={free} onSet={(n) => set(f.id, n)} />)}
      <div className="cr-foot">
        <span><b>{free > 0 ? `${plural(free, "team")} left` : "All teams placed"}</b>{more !== null ? <button className="mini" disabled={groupMoney(game) < more} onClick={() => act({ type: "crownTeam" })}>One more team, {usdShort(more)}</button> : <small className="muted">No more people to hire</small>}</span>
        <button className="btn primary block" disabled={free > 0 && count(plan) === 0} onClick={() => { if (act({ type: "crownPlan", plan })) open(null); }}>{C.set ? "Change the plan" : "Send them"}</button>
      </div>
      <details className="cr-how"><summary>How it works</summary><p>More teams than they have moves a place one step your way. Three more moves it two steps. Where it counts double, everything is worth twice.</p><p>A place that is yours brings customers, every week. A place that is theirs costs you some.</p><p>After round {CROWN_ROUNDS} the shareholders of every place vote. The more it is yours, the more likely they choose you.</p></details>
    </div>
  );
}

/** The last chapter: you against the richest person there is. */
export function CrownPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), C = game.crown;
  // A call, a result or the evening of the vote has the whole screen to itself.
  const show = !!C?.foe && (C.phase === "asked" || !!C.fresh || crownVoteNow(game));
  useEffect(() => { if (show) { crownBack(); open(null); } }, [show, open]);
  if (show) return null;
  if (!C?.foe || C.phase === "wait") return <PlaceFrame title="Number one" icon="crown"><Empty icon="crown" title="Nobody challenges you now">Who gets close to the top of the rich list, gets a call one day.</Empty></PlaceFrame>;
  const on = C.phase === "on", over = C.phase === "won" || C.phase === "lost", ahead = C.fronts.filter((f) => f.at > 0).length, behind = C.fronts.filter((f) => f.at < 0).length, level = C.fronts.length - ahead - behind, stakes = crownStakes(game), week = crownWeek(game), lean = C.fronts.reduce((a, f) => a + f.at, 0) / (C.fronts.length * 3);
  return (
    <PlaceFrame title={over ? (C.phase === "won" ? "You are number one" : `${first(C.foe.name)} ${foeWorth(game) > netWorth(game) ? "stays number one" : "won the vote"}`) : "Who is number one?"} subtitle={`${game.companyName} against ${C.foe.company}`} icon="crown" hero={
      <div className="cr-hero"><svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" aria-hidden><path d="M0 120V78h22V60h18v18h14V44h20v34h16V66h22v-40l8-10 8 10v52h20V54h26v24h12V36h24v42h18V62h20v16h16V30h10V18h6v12h10v48h18V58h22v20h20V48h18v30h12V68h20v52z" /></svg><CrownFaces C={C} lean={over ? (C.phase === "won" ? 1.4 : -1.4) : lean * 1.6} size={76} /></div>}>
      <Glance items={over ? [{ label: "You", value: usdShort(netWorth(game)) }, { label: first(C.foe.name), value: usdShort(foeWorth(game)) }, { label: "Customers", value: signed(week), tone: goodBad(week), sub: "a week" }]
        : [{ label: "If they voted now", value: `${ahead}–${behind}`, tone: goodBad(ahead - behind), sub: level ? `${level} level` : "for you and them" }, { label: "Customers", value: signed(week), tone: goodBad(week), sub: "a week" }, { label: "At stake", value: usdShort(stakes.worth), sub: `or lose ${usdShort(stakes.fee)}` }]} />
      {on && <Plan key={C.round} C={C} />}
      {!on && <div className="cr-plan"><div className="card cr-end">{C.fronts.map((f) => <div key={f.id} className="cr-side wide"><span className="cr-name"><Icon name={FRONTS[f.id].icon} size={20} /><b>{FRONTS[f.id].label}</b></span><Tug at={f.at} /></div>)}</div>
      {C.phase === "vote" && <p className="cr-habit"><b>The rounds are over.</b> The shareholders vote in {plural(crownLeft(game), "week")}. That evening you can speak to one group yourself.</p>}
      {over && <p className="cr-habit">{C.phase === "won" ? "Customers slowly go back to what they like best, but the place at the top is yours." : `The customers you won stay for a while. ${game.week < C.from ? `You can try again in ${plural(C.from - game.week, "week")}.` : crownRematch(game) ? "The year is over: five new rounds, whenever you like." : ""}`}</p>}
      {C.phase === "lost" && game.week >= C.from && !crownReady(game) && <p className="cr-habit"><b>Not close enough now.</b> You can challenge them again once you are one of the five richest, with at least 30% of what number one has.</p>}
      {crownRematch(game) && <button className="btn primary block" onClick={() => { act({ type: "crownAgain" }); open(null); }}>Challenge {first(C.foe.name)} again</button>}
      </div>}
      {!over && <SureButton className="btn ghost block" yes="Yes, stop. Nobody wins" onYes={() => { act({ type: "crownStop" }); open(null); }}>Call it a day</SureButton>}
    </PlaceFrame>
  );
}
