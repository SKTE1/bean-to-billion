import { RESEARCH, RESEARCH_IDS, researchBlocked, researched } from "@b2b/engine";
import { useApp } from "../store";
import { usd0 } from "../lib/format";

/** R&D: one project at a time, paid weekly while it runs. */
export function ResearchDept() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const cur = game.research?.current;

  return (
    <section className="stack">
      <div className="card">
        <strong>Research & development</strong>
        <p className="tiny muted">One project at a time, run from your head office. You pay the cost spread over the weeks it takes; finished projects stay yours for good.</p>
        {cur && (
          <>
            <div className="row between small"><span>{RESEARCH[cur.id].icon} <b>{RESEARCH[cur.id].label}</b></span><span>{cur.weeksLeft} wk left</span></div>
            <span className="meter thin"><span style={{ width: `${(1 - cur.weeksLeft / RESEARCH[cur.id].weeks) * 100}%` }} /></span>
          </>
        )}
      </div>
      {RESEARCH_IDS.map((id) => {
        const d = RESEARCH[id];
        const isDone = researched(game, id);
        const running = cur?.id === id;
        const blocked = researchBlocked(game, id);
        return (
          <div key={id} className={`card ${isDone ? "highlight" : ""}`}>
            <div className="row between"><strong>{d.icon} {d.label}</strong>{isDone ? <span className="badge">DONE</span> : <span className="tiny muted">{usd0(d.cost)} · {d.weeks} wk</span>}</div>
            <p className="tiny muted">{d.what}</p>
            {d.requires.length > 0 && !isDone && <p className="tiny muted">Needs: {d.requires.map((r) => RESEARCH[r].label).join(", ")}{d.needsRoastery ? " + a roastery" : ""}</p>}
            {!isDone && !running && (blocked
              ? <p className="tiny"><b>🔒 {blocked}</b></p>
              : <button className="btn primary" onClick={() => act({ type: "startResearch", id })}>Start research<span className="btn-sub">{usd0(Math.round(d.cost / d.weeks))} per week for {d.weeks} weeks</span></button>)}
            {running && <p className="tiny pos">In progress…</p>}
          </div>
        );
      })}
    </section>
  );
}
