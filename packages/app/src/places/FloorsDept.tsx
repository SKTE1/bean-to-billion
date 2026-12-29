import { Step } from "../ui/Step";
import { areaOf } from "@b2b/engine";
import { AREA } from "../lib/areas";
import { useState } from "react";
import {
  CITIES, DEPARTMENTS, EXEC_INFO, TEAM_CHIEF, TEAM_LOAD, TEAM_MAX, TEAM_PAY, deptEffect, floorDeposit, floorRent, hqCity, officeCities, officeIn, execLocked, chiefPlan, teamChief, teamCost, teamLoad, teamNeed, teamNote, teamPlan, teamPower, teamRunBy,
  type CityId, type GameState, type OfficeTeam, type Department as Dept,
} from "@b2b/engine";
import { useApp, type Department } from "../store";
import { OfficeFloor } from "../components/OfficeFloor";
import { TowerLobby, TowerRoof } from "../components/OfficeParts";
import { usd0 } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";

/** From the top floor down. */
const STACK: Dept[] = ["marketing", "hr", "finance"];
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
const moodWord = (m: number): [string, string] => (m >= 0.72 ? ["very happy", "smile"] : m >= 0.55 ? ["happy", "smile"] : m >= 0.45 ? ["restless", "frown"] : ["unhappy", "frown"]);
const busyWord = (b: number) => (b > 1.6 ? "far too busy" : b > 1.15 ? "too busy" : b >= 0.6 ? "busy" : b >= 0.35 ? "some time left" : "little to do");

/** Your office in a city in cross-section: a floor per department, with its team. Tap a floor to run or rent it. */
export function FloorsDept({ city, highlight }: { city: CityId; highlight?: Department }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act);
  const here = officeIn(game, city), hq = hqCity(game), mine = officeCities(game), rent = floorRent(game, city);
  const [shown, setShown] = useState<Dept | null>(STACK.find((d) => d === highlight) ?? null);
  const total = here ? here.floors.reduce((a, f) => a + rent + (f.team ? teamCost(game, f.dept, city, f.team.size - f.team.away, f.team.pay) : 0), 0) : 0;
  return (
    <section className="stack">
      <div className="tower">
        <TowerRoof />
        <div className="tower-body">
          {STACK.map((d) => {
            const f = here?.floors.find((x) => x.dept === d), t = f?.team, isOpen = shown === d;
            const where = !f && DEPARTMENTS[d].scope === "company" ? mine.find((c) => officeIn(game, c)!.floors.some((x) => x.dept === d)) : undefined;
            const tight = t && teamNeed(game, d, city) > t.size - t.away;
            return (
              <div key={d} className={`tower-floor ${isOpen ? "open" : ""}`}>
                <button onClick={() => setShown(isOpen ? null : d)} aria-expanded={isOpen}>
                  <OfficeFloor dept={d} team={t} />
                  {t && <Portrait name={t.lead} role={TEAM_CHIEF[d]} size={50} />}
                  <span className="tower-tag"><b>{DEPARTMENTS[d].label}</b><small>{t ? <>{people(t.size)}{tight ? teamRunBy(game, d, city) ? (chiefPlan(game, d, city)?.poor ? <em> · no money to hire</em> : ` · ${EXEC_INFO[TEAM_CHIEF[d]].short} is hiring`) : <em> · too few</em> : null}</> : where ? `Works from ${CITIES[where].name}` : `For rent · ${usd0(rent)} a week`}</small><Icon name="next" size={16} /></span>
                </button>
                {isOpen && (t ? <TeamPanel key={`${city}${d}${t.size}${t.pay}${t.byHand}`} game={game} dept={d} city={city} team={t} onClose={() => setShown(null)} />
                  : <div className="tower-panel">
                    <p className="small">{DEPARTMENTS[d].perk}</p>
                    {where ? <p className="small muted">One team works for the whole company. Yours sits in {CITIES[where].name}.</p> : <>
                      <div className="kv"><span>Rent</span><b>{usd0(rent)} a week</b><span>First specialist</span><b>{usd0(teamCost(game, d, city))} a week</b><span>Brings</span><b>{deptEffect(d, teamPlan(game, d, city, 1, 1).power)}</b></div>
                      <button className="btn primary" onClick={() => act({ type: "rentOfficeFloor", dept: d, city })}>Rent this floor<span className="btn-sub">{usd0(floorDeposit(game, city))} deposit, you get it back when you leave</span></button>
                    </>}
                  </div>)}
              </div>
            );
          })}
        </div>
        <TowerLobby />
      </div>
      <div className="card">
        <div className="row between"><strong>{here ? here.address : `No office in ${CITIES[city].name} yet`}</strong>{here && <span className={`badge ${hq === city ? "gold" : "quiet"}`}>{hq === city ? "Head office" : "Regional office"}</span>}</div>
        {here ? <div className="kv"><span>Rent and teams</span><b>{usd0(total)} a week</b></div> : <p className="small muted">Tap a floor to rent it.{mine.length === 0 && " Your first office becomes the head office."}</p>}
        <p className="tiny muted">Marketing and HR help the cafés of their own city. One finance team works for the whole company.{mine.some((c) => c !== city) && " Your other offices are in their own cities on the map."}</p>
        {here && hq !== city && areaOf(city) !== areaOf(hq) && game.week > 0 && <p className="tiny muted">The bank in the country of your head office lends against your whole group, and sets the rate of your credit. After a move it takes a year before {AREA[areaOf(city)].at} counts.</p>}
        {here && hq !== city && <button className="btn small" onClick={() => act({ type: "moveHq", city })}>Make this the head office</button>}
      </div>
    </section>
  );
}

function TeamPanel({ game, dept, city, team, onClose }: { game: GameState; dept: Dept; city: CityId; team: OfficeTeam; onClose: () => void }) {
  const act = useApp((s) => s.act), open = useApp((s) => s.open), [size, setSize] = useState(team.size), [pay, setPay] = useState(team.pay), [leave, setLeave] = useState(false);
  const plan = teamPlan(game, dept, city, size, pay), now = teamPower(game, dept, city), cost = teamCost(game, dept, city, team.size, team.pay), changed = size !== team.size || pay !== team.pay;
  const need = teamNeed(game, dept, city), [mood, face] = moodWord(changed ? plan.mood : team.mood), load = teamLoad(game, dept, city), step = plan.cost - cost;
  const chief = teamChief(game, dept), runs = teamRunBy(game, dept, city), title = EXEC_INFO[TEAM_CHIEF[dept]].short;
  return (
    <div className="tower-panel">
      <div><b>{team.lead}</b> <span className="small muted">leads the team</span><p className="small">“{teamNote(game, dept, city)}”</p></div>
      {chief && <div className="team-chief">
        <Portrait name={chief.name} role={chief.role} size={44} />
        <span><b>{runs ? `${chief.name} runs this team` : "You run this team"}</b><small>{runs ? `Your ${title} hires when there is too much work.` : `Your ${title} can do it for you.`}</small></span>
        <button className="mini" onClick={() => act({ type: "setTeam", dept, city, chief: !runs })}>{runs ? "Do it myself" : "Hand over"}</button>
      </div>}
      {runs ? <p className="small muted">{people(team.size)} for {load} {dept === "finance" ? (load === 1 ? "business" : "businesses") : load === 1 ? "café" : "cafés"}{need > team.size ? `, ${people(need - team.size)} short. ${chiefPlan(game, dept, city)?.poor ? "There is no money for more people now." : `${chief!.name.split(" ")[0]} fills the gap from next week.`}` : "."}</p> : <><div className="row between">
        <Step label="One person less" disabled={size <= 1} onStep={() => setSize(size - 1)}>−</Step>
        <div className="amount-now"><b>{people(size)}</b><small>{need > 1 || load > 0 ? `${people(need)} can do the work of ${load} ${dept === "finance" ? (load === 1 ? "business" : "businesses") : load === 1 ? "café" : "cafés"}` : `one can look after ${TEAM_LOAD[dept]} cafés`}</small></div>
        <Step label="One person more" disabled={size >= TEAM_MAX} onStep={() => setSize(size + 1)}>+</Step>
      </div>
      <div className="seg small" role="group" aria-label="Pay">{TEAM_PAY.map((p) => <button key={p.pay} className={p.pay === pay ? "on" : ""} aria-pressed={p.pay === pay} onClick={() => setPay(p.pay)}>{p.pay < 1 ? "Below" : p.label}<small>{p.pay === 1 ? "normal" : `${p.pay > 1 ? "+" : "−"}${Math.round(Math.abs(p.pay - 1) * 100)}%`}</small></button>)}</div></>}
      <div className="team-power"><span className="row between small"><span>Power{changed && " after some weeks"}</span><b>{Math.round((changed ? plan.power : now) * 100)}%</b></span>
        <span className="team-bar"><i style={{ width: `${(Math.min(1.8, changed ? plan.power : now) / 1.8) * 100}%` }} />{changed && <u style={{ left: `${(Math.min(1.8, now) / 1.8) * 100}%` }} />}</span>
        <small>{deptEffect(dept, changed ? plan.power : now)}</small></div>
      <div className="facts">
        <div className="fact"><small>Salaries</small><b>{usd0(changed ? plan.cost : cost)}</b><small>{changed && step !== 0 ? `${step > 0 ? "+" : "−"}${usd0(Math.abs(step))} a week` : "a week"}</small></div>
        <div className="fact"><small>Workload</small><b>{Math.round(plan.busy * 100)}%</b><small>{busyWord(plan.busy)}</small></div>
        <div className="fact"><small>Mood</small><b><Icon name={face} size={20} /></b><small>{mood}</small></div>
      </div>
      {!chief && !execLocked(game) && <button className="btn small ghost" onClick={() => open({ kind: "office", dept: "csuite" })}>Hire a {title}, who does this for you</button>}
      {pay < 1 && <p className="tiny neg">Below market: skill drops, and people leave sooner.</p>}
      {changed ? <button className="btn primary" onClick={() => act({ type: "setTeam", dept, city, size, pay })}>{size > team.size ? `Hire ${people(size - team.size)}` : size < team.size ? `Let ${people(team.size - size)} go` : "Change the pay"}<span className="btn-sub">{plan.severance > 0 ? `${usd0(plan.severance)} once, two weeks of pay` : "new salaries count from this week"}</span></button>
        : leave ? <div className="row"><button className="btn small grow" onClick={() => setLeave(false)}>Keep it</button><button className="btn small danger grow" onClick={() => { act({ type: "closeOfficeFloor", dept, city }); onClose(); }}>Give it up</button></div>
          : <button className="btn small ghost" onClick={() => setLeave(true)}>Give up this floor</button>}
      {leave && !changed && <p className="tiny muted">The team leaves and its help ends. You get {usd0(floorDeposit(game, city))} of deposit back.</p>}
    </div>
  );
}
