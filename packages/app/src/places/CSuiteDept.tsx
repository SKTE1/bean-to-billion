import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { EXEC_INFO, EXEC_ROLES, SEVERANCE_WEEKS, SIGNING_WEEKS, execLevel, execLocked, execPayroll, valuation, type ExecCandidate, type ExecRole } from "@b2b/engine";
import { useApp } from "../store";
import { RepBuys } from "../components/RepBuys";
import { Stepper, Toggle } from "../components/ShopCards";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { usd0 } from "../lib/format";
import { goodBad, signed } from "./parts";
import { Bar, brief, Compare, KV, Locked, Look, plural, Section, Setting, weeks } from "./office/parts";

/** The C-suite: six chairs. Tap one to see who sits there, or who could. */
export function CSuiteDept() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  const locked = execLocked(game), payroll = execPayroll(game), filled = EXEC_ROLES.filter((r) => game.executives?.[r]), wanted = EXEC_ROLES.find((r) => !game.executives?.[r] && game.execCandidates.some((c) => c.role === r));
  const [role, setRole] = useState<ExecRole>(wanted ?? filled[0] ?? EXEC_ROLES[0]!), boss = game.executives?.[role], info = EXEC_INFO[role];

  return (
    <section className="stack">
      <Look tone="violet" icon="suit" label="Chairs filled" value={<>{filled.length} <small>of {EXEC_ROLES.length}</small></>} note={payroll > 0 ? `Together they earn ${usd0(payroll)} a week.` : "Chiefs do daily work for you in every café. The better they are, the better they judge."} />
      {locked && <Locked text={locked} action={locked.includes("office") ? "See floors" : undefined} onClick={() => open({ kind: "office", dept: "floors" })} />}

      <div className="of-chairs" role="tablist" aria-label="Chairs">
        {EXEC_ROLES.map((r) => { const e = game.executives?.[r], n = game.execCandidates.filter((c) => c.role === r).length; return (
          <button key={r} role="tab" aria-selected={r === role} className={r === role ? "on" : ""} onClick={() => setRole(r)}>
            {e ? <Portrait name={e.name} role={r} size={50} /> : <span className="of-empty-chair"><Icon name={EXEC_INFO[r].icon} size={24} /></span>}
            <b>{EXEC_INFO[r].short}</b><small>{e ? e.name.split(" ")[0] : locked ? "Closed" : n ? plural(n, "person", "people") : "Empty"}</small>
          </button>
        ); })}
      </div>

      <Section title={info.title} note={boss ? `since week ${boss.hiredWeek + 1}` : undefined} i={1}>
        {boss && <Boss role={role} />}
        {boss && role === "rep" && <RepBuys list={5} />}
        {!boss && !locked && <Shortlist list={game.execCandidates.filter((c) => c.role === role).sort((a, b) => b.skill - a.skill)} role={role} />}
        <div className="wr-card of-duties"><h4>{boss ? "Off your desk" : info.does}</h4>{info.duties.map((d) => <p key={d}><Icon name="check" size={16} />{d}</p>)}</div>
      </Section>
    </section>
  );
}

function Boss({ role }: { role: ExecRole }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), e = game.executives![role]!, bye = usd0(e.salaryWeek * SEVERANCE_WEEKS);
  return (
    <div className="wr-card of-boss">
      <div className="wr-row"><Portrait name={e.name} role={role} size={68} /><span className="wr-mid"><b>{e.name}</b><small>{e.bio}</small></span></div>
      <div className="of-skill"><span>Skill</span><Bar v={e.skill} /><b>{Math.round(e.skill * 100)}</b></div>
      {role === "cmo" && <Setting name="Marketing budget" note="part of all sales"><Stepper value={Math.round((game.cmoBudgetPct ?? 0.04) * 100)} step={1} min={0} max={15} format={(v) => `${v}%`} onChange={(v) => act({ type: "setCmoBudget", pct: v / 100 })} /></Setting>}
      {role === "cfo" && <Setting name="Pay debt back early" note={game.execPolicy?.cfoRepay ? "and keeps 4 weeks of costs for your bills" : "off: you decide at the bank"}><Toggle on={!!game.execPolicy?.cfoRepay} onChange={(v) => act({ type: "setExecPolicy", cfoRepay: v })} /></Setting>}
      {role === "cfo" && <Setting name="Take credit when short" note={game.execPolicy?.cfoBorrow ? "only for bills, never for a purchase" : "off: you borrow at the bank yourself"}><Toggle on={!!game.execPolicy?.cfoBorrow} onChange={(v) => act({ type: "setExecPolicy", cfoBorrow: v })} /></Setting>}
      {role === "coo" && <Setting name="Machines, each quarter" note={`${usd0(game.execPolicy?.cooSpent ?? 0)} used so far`}><Stepper value={game.execPolicy?.cooBudgetQuarter ?? 2_500_000} step={500_000} min={0} max={50_000_000} format={(v) => brief(v)} onChange={(v) => act({ type: "setExecPolicy", cooBudgetQuarter: v })} /></Setting>}
      {role === "rep" && <><div className="facts rep-facts">
        <div className="fact"><small>Decisions voted</small><b>{e.record?.votes ?? 0}</b></div>
        <div className="fact"><small>Boards turned</small><b>{e.record?.turned ?? 0}</b></div>
        <div className="fact"><small>On your shares</small><b className={goodBad(e.record?.gain ?? 0)}>{signed(e.record?.gain ?? 0)}</b></div></div>
        <p className="tiny muted">Turned: the board did something else than management wanted. On your shares: what they rose or fell right after the votes.</p>
        <Setting name="Ask me before a startup is sold" note={game.execPolicy?.repAsks ? "a buyer's offer waits for your vote" : "off: they answer the buyer"}><Toggle on={!!game.execPolicy?.repAsks} onChange={(v) => act({ type: "setExecPolicy", repAsks: v })} /></Setting></>}
      <KV k="Salary" v={`${usd0(e.salaryWeek)} a week`} />
      <button className="mini of-end" onClick={() => { if (confirm(`Let ${e.name} go? Severance is ${bye}.`)) act({ type: "fireExecutive", role }); }}>Let go, pay {bye}</button>
    </div>
  );
}

/** Candidates side by side. */
function Shortlist({ list, role }: { list: ExecCandidate[]; role: ExecRole }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), cash = groupMoney(game), { least } = execLevel(valuation(game).equity);
  if (!list.length) return <div className="empty"><Icon name="search" size={34} /><b>The headhunter is still looking</b>A new shortlist comes every few weeks.</div>;
  return (
    <div className="wr-card of-short">
      <h4>{list.length > 1 ? "Who fits best?" : "One candidate"}</h4>
      <p className="small muted">{least > 0.3 ? `Your company is known: only people of ${Math.round(least * 100)} and up come to the interview.` : "The more your company is worth, the better the people who want to work for you."}</p>
      <Compare role={role} people={list.map((c) => ({ id: c.id, name: c.name, skill: c.skill, facts: [[usd0(c.salaryWeek), "a week"], [usd0(c.salaryWeek * SIGNING_WEEKS), "to sign, now"]], off: cash < c.salaryWeek * SIGNING_WEEKS, note: `${weeks(c.weeksLeft)} left` }))} onHire={(candidateId) => act({ type: "hireExecutive", candidateId })} />
      {list.map((c) => <p key={c.id} className="of-bio"><b>{c.name.split(" ")[0]}.</b> {c.bio}</p>)}
    </div>
  );
}
