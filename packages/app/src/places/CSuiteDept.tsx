import { EXEC_INFO, EXEC_ROLES, SEVERANCE_WEEKS, SIGNING_WEEKS, cashBuffer, execLocked, execPay, execPayroll, execWorkload } from "@b2b/engine";
import { useApp } from "../store";
import { Stepper } from "../components/ShopCards";
import { usd0 } from "../lib/format";

/** The C-suite: hire executives who improve the whole company. */
export function CSuiteDept() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const locked = execLocked(game);
  const cash = game.entities[game.mainCompanyId]!.ledger.cash;
  const payroll = execPayroll(game);

  return (
    <section className="stack">
      <div className="card">
        <div className="row between"><strong>C-suite</strong>{payroll > 0 && <span className="tiny muted">{usd0(payroll)}/wk</span>}</div>
        <p className="tiny muted">Executives take daily work off your hands across the whole company. Better (pricier) candidates judge better: event answers, prices, campaigns, who to keep. Headhunters bring a new shortlist every few weeks.</p>
        {locked && <p className="small"><b>🔒 {locked}</b></p>}
        {locked?.includes("office") && <button className="mini dark" onClick={() => open({ kind: "office", dept: "floors" })}>See office floors</button>}
      </div>

      {EXEC_ROLES.map((role) => {
        const info = EXEC_INFO[role];
        const e = game.executives?.[role];
        const cands = game.execCandidates.filter((c) => c.role === role).sort((a, b) => b.skill - a.skill);
        return (
          <div key={role} className={`card ${e ? "highlight" : ""}`}>
            <div className="row between"><strong>{info.icon} {info.short}</strong><span className="tiny muted">{info.title}</span></div>
            <p className="tiny muted">{info.does}</p>
            <ul className="duties tiny">{info.duties.map((d) => <li key={d}>{d}</li>)}</ul>
            {e ? (
              <>
                <div className="row between small"><span><b>{e.name}</b></span><span>skill {Math.round(e.skill * 100)}</span></div>
                <p className="tiny muted">{e.bio}</p>
                {role === "cmo" && (
                  <div className="row between small"><span>Marketing budget</span>
                    <Stepper value={Math.round((game.cmoBudgetPct ?? 0.04) * 100)} step={1} min={0} max={15} format={(v) => `${v}% of revenue`} onChange={(v) => act({ type: "setCmoBudget", pct: v / 100 })} />
                  </div>
                )}
                {role === "cfo" && (
                  <div className="row between small"><span>Cash buffer <small className="muted">({usd0(cashBuffer(game))})</small></span>
                    <Stepper value={game.execPolicy?.cfoBufferWeeks ?? 4} step={1} min={1} max={13} format={(v) => `${v} weeks of costs`} onChange={(v) => act({ type: "setExecPolicy", cfoBufferWeeks: v })} />
                  </div>
                )}
                {role === "coo" && (
                  <div className="row between small"><span>Equipment budget <small className="muted">({usd0(game.execPolicy?.cooSpent ?? 0)} used)</small></span>
                    <Stepper value={game.execPolicy?.cooBudgetQuarter ?? 2_500_000} step={500_000} min={0} max={50_000_000} format={(v) => `${usd0(v)}/qtr`} onChange={(v) => act({ type: "setExecPolicy", cooBudgetQuarter: v })} />
                  </div>
                )}
                <div className="row between small"><span className="muted">Salary</span><span>{usd0(execPay(game, e.salaryWeek))}/wk{execWorkload(game) < 1 && <small className="muted"> · {Math.round(execWorkload(game) * 100)}% part-time</small>}</span></div>
                <button className="mini" onClick={() => { if (confirm(`Let ${e.name} go? Severance is ${usd0(execPay(game, e.salaryWeek) * SEVERANCE_WEEKS)}.`)) act({ type: "fireExecutive", role }); }}>Let go · {usd0(execPay(game, e.salaryWeek) * SEVERANCE_WEEKS)} severance</button>
              </>
            ) : !locked && (
              <>
                {cands.length === 0 && <p className="small muted">The headhunter is still looking.</p>}
                {cands.map((c) => (
                  <div key={c.id} className="exec-cand">
                    <div className="row between small"><b>{c.name}</b><span>skill {Math.round(c.skill * 100)} · {usd0(execPay(game, c.salaryWeek))}/wk</span></div>
                    <span className="tiny muted">{c.bio} Available {c.weeksLeft} wk.</span>
                    <button className="mini dark" disabled={cash < execPay(game, c.salaryWeek) * SIGNING_WEEKS} onClick={() => act({ type: "hireExecutive", candidateId: c.id })}>Hire · {usd0(execPay(game, c.salaryWeek) * SIGNING_WEEKS)} signing bonus</button>
                  </div>
                ))}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
