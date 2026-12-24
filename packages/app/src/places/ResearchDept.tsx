import { useState } from "react";
import { RESEARCH, RESEARCH_IDS, hqCity, officeIn, researchBlocked, researched, type ResearchId } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { usd0 } from "../lib/format";
import { Bar, brief, KV, Locked, Look, Section, weeks } from "./office/parts";

/** Paths of research: one that starts everything else, then what it opens. Projects that stand alone share a path. */
const ROOTS = RESEARCH_IDS.filter((id) => RESEARCH[id].requires.length === 0), opens = (id: ResearchId) => RESEARCH_IDS.filter((x) => RESEARCH[x].requires.includes(id));
const TREES = ROOTS.filter((id) => opens(id).length > 0), SINGLES = ROOTS.filter((id) => opens(id).length === 0);
type State = "done" | "runs" | "free" | "shut";

/** R&D: one project at a time, paid weekly while it runs. */
export function ResearchDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), cur = game.research?.current, office = !!officeIn(game, hqCity(game));
  const done = RESEARCH_IDS.filter((id) => researched(game, id)), next = RESEARCH_IDS.find((id) => !researchBlocked(game, id));
  const state = (id: ResearchId): State => researched(game, id) ? "done" : cur?.id === id ? "runs" : RESEARCH[id].requires.every((r) => researched(game, r)) && (!RESEARCH[id].needsRoastery || game.supply?.roastery) && office ? "free" : "shut";
  const [id, setId] = useState<ResearchId>(cur?.id ?? next ?? RESEARCH_IDS.find((x) => !researched(game, x)) ?? RESEARCH_IDS[0]!);
  const d = RESEARCH[id], st = state(id), blocked = researchBlocked(game, id), share = cur ? 1 - cur.weeksLeft / RESEARCH[cur.id].weeks : 0;
  const node = (x: ResearchId) => <Node key={x} id={x} state={state(x)} share={cur?.id === x ? share : 0} on={x === id} left={cur?.id === x ? cur.weeksLeft : 0} pick={() => setId(x)} />;

  return (
    <section className="stack">
      {cur ? <Look tone="green" icon={RESEARCH[cur.id].icon} label="In the lab now" value={<span className="of-name">{RESEARCH[cur.id].label}</span>} note={`${weeks(cur.weeksLeft)} to go. ${usd0(cur.spent)} of ${usd0(RESEARCH[cur.id].cost)} spent.`}><Bar v={share} tone="var(--green)" /></Look>
        : <Look tone="green" icon="flask" label="Projects finished" value={<>{done.length} <small>of {RESEARCH_IDS.length}</small></>} note={done.length === RESEARCH_IDS.length ? "The lab has done it all. Everything here stays yours." : "The lab is free. One project at a time, and what you learn stays yours."} />}
      {!office && <Locked text="The lab needs a head office." action="See floors" onClick={() => open({ kind: "office", dept: "floors" })} />}

      <div className="of-paths">
        {TREES.map((r) => <div key={r} className="of-path"><h4>From bean to bottle</h4><div className="of-level">{node(r)}</div>
          <svg className={`of-fork ${researched(game, r) ? "lit" : ""}`} viewBox="0 0 200 26" preserveAspectRatio="none" aria-hidden><path vectorEffect="non-scaling-stroke" d={opens(r).map((_, i, a) => { const x = 100 + (i - (a.length - 1) / 2) * 100; return `M100 0V7C100 16 ${x} 10 ${x} 26`; }).join("")} /></svg>
          <div className="of-level">{opens(r).map(node)}</div></div>)}
        {SINGLES.length > 0 && <div className="of-path"><h4>In every café</h4><div className="of-level">{SINGLES.map(node)}</div></div>}
      </div>

      <Section title={d.label} note={st === "done" ? `done in week ${game.research.done[id]! + 1}` : undefined} i={1}>
        <div className="wr-card of-detail">
          <div className="wr-row"><IconTile name={d.icon} tone={st === "done" ? "pos" : "gold"} size={48} /><span className="wr-mid"><b>{d.what.split(": ").length > 1 ? cap(d.what.split(": ").slice(1).join(": ")) : d.what}</b></span></div>
          <div><KV k="Cost" v={usd0(d.cost)} /><KV k="Time" v={weeks(d.weeks)} />{d.requires.length > 0 && <KV k="Builds on" v={`${d.requires.map((r) => RESEARCH[r].label).join(", ")}${d.needsRoastery ? " and a roastery" : ""}`} />}{!!d.upkeep && <KV k="To keep it running" v={`${usd0(d.upkeep)} a week`} />}</div>
          {st === "runs" ? <p className="pos">{weeks(cur!.weeksLeft)} to go.</p> : st !== "done" && (blocked ? <Locked text={blocked} /> : <button className="btn primary" onClick={() => act({ type: "startResearch", id })}>Start<span className="btn-sub">{usd0(Math.round(d.cost / d.weeks))} a week for {d.weeks} weeks</span></button>)}
        </div>
      </Section>
    </section>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function Node({ id, state, share, left, on, pick }: { id: ResearchId; state: State; share: number; left: number; on: boolean; pick: () => void }) {
  const d = RESEARCH[id], C = 2 * Math.PI * 29;
  return (
    <button className={`of-node ${state} ${on ? "on" : ""}`} aria-pressed={on} onClick={pick}>
      <span className="of-orb">
        <svg viewBox="0 0 64 64" aria-hidden><circle cx={32} cy={32} r={29} />{state === "runs" && <circle className="arc" cx={32} cy={32} r={29} strokeDasharray={`${Math.max(2, share * C)} ${C}`} transform="rotate(-90 32 32)" />}</svg>
        <Icon name={d.icon} size={29} />{(state === "done" || state === "shut") && <i><Icon name={state === "done" ? "check" : "lock"} size={13} /></i>}
      </span>
      <b>{d.label}</b><small>{state === "done" ? "Yours" : state === "runs" ? `${weeks(left)} left` : `${brief(d.cost)}, ${weeks(d.weeks)}`}</small>
    </button>
  );
}
