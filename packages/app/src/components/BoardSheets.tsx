import { useState, type ReactNode } from "react";
import { SheetBar } from "./SheetBar";
import { EXEC_INFO, LEANING_TEXT, MEETING_EVERY, agendaOptions, ownPrivate, seatsOf, boardName, boardOf, directorsOf, tally, yourSeats, type BoardDecision, type GameState } from "@b2b/engine";

const stakeOfAny = (g: GameState, id: string) => { const lc = g.exchange?.companies[id]; if (lc) return (lc.holders[g.holdingId] ?? 0) / lc.shares; const st = g.startups?.[id]; const sh = st ? st.shareholders : g.entities[id]!.shareholders; const n = st ? st.sharesOutstanding : g.entities[id]!.sharesOutstanding; return (sh[g.holdingId] ?? 0) / n; };
import { useApp } from "../store";
import { Toggle } from "./ShopCards";
import { MeterBars } from "./MeterBars";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";

/** Who sits in for you at the meetings of startups and listed companies, or how to get someone. */
export function RepRow({ children }: { children?: ReactNode }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), e = game.executives?.rep, go = () => open({ kind: "office", dept: "csuite" });
  if (!e) return <div className="card lines">{children}<button className="line rep-row" onClick={go}><IconTile name={EXEC_INFO.rep.icon} tone="gold" /><span className="grow"><b>Send someone in your place</b><small className="muted">A board representative votes for what your shares gain by most</small></span><Icon name="next" size={16} className="chev" /></button></div>;
  return <div className="card lines"><button className="line rep-row" onClick={go}><Portrait name={e.name} role="rep" size={44} /><span className="grow"><b>{e.name} votes for you</b><small className="muted">{e.record ? `${e.record.votes} ${e.record.votes === 1 ? "decision" : "decisions"} so far` : "from the next meeting on"}</small></span><Icon name="next" size={16} className="chev" /></button></div>;
}

/** The board card on a company page: next meeting, open meeting, your seats and directors. */
export function BoardCard({ companyId }: { companyId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const setSheet = useApp((s) => s.setSheet);
  const b = boardOf(game, companyId);
  if (!b) return null;
  const isStartup = !!game.startups?.[companyId], rep = isStartup || game.exchange?.companies[companyId] ? game.executives?.rep : undefined;
  const seats = yourSeats(game, companyId);
  const dirs = directorsOf(game, companyId);
  const m = b.meeting;
  const weeksTo = Math.max(0, b.nextMeetingWeek - game.week);
  const requested = b.requested ? agendaOptions(game, companyId).find((o) => o.kind === b.requested)?.title : null;
  return (
    <div className={`card ${m ? "highlight" : ""}`}>
      <div className="line"><IconTile name="team" tone="violet" /><span className="grow"><b>Board of directors</b><small className="muted">You hold {seats} of {seatsOf(game, companyId)} seats</small></span></div>
      <div className="seats">
        {Array.from({ length: seats }, (_, i) => <Portrait key={`y${i}`} name={game.playerName || "You"} role="player" size={42} />)}
        {dirs.map((d) => <Portrait key={d.id} name={d.name} role="director" size={42} />)}
      </div>
      {m ? (
        <>
          <p className="small"><b>{m.title}</b> is open: {m.decisions.length} decision{m.decisions.length === 1 ? "" : "s"}. The board votes without you in {m.weeksLeft} week{m.weeksLeft === 1 ? "" : "s"}.</p>
          <button className="btn primary" onClick={() => setSheet({ kind: "meeting", companyId })}>Go to the meeting</button>
        </>
      ) : (
        <p className="tiny muted">Next meeting in {weeksTo} week{weeksTo === 1 ? "" : "s"} (every {MEETING_EVERY} weeks). {isStartup ? "Its meters move with every decision." : "Dividends, prices, new cities, big hires and debt all go through the board."}</p>
      )}
      {requested && <p className="small"><Icon name="pushpin" size={16} /> Your item for the next meeting: <b>{requested}</b></p>}
      <div className="row">
        <button className="mini dark" onClick={() => setSheet({ kind: "agenda", companyId })}>Set the agenda</button>
      </div>
      {rep ? <div className="row between small"><span>{rep.name} votes here<br /><small className="muted">{b.self ? "Off: you vote at this company yourself." : "For what your shares gain by most."}</small></span><Toggle on={!b.self} onChange={(on) => act({ type: "setBoardSelf", companyId, on: !on })} /></div>
        : <div className="row between small"><span>Let the board vote without me<br /><small className="muted">Your seats follow management.{isStartup && " The sale of a whole startup still comes to you."}</small></span><Toggle on={b.autoVote} onChange={(on) => act({ type: "setBoardAutoVote", companyId, on })} /></div>}
      {dirs.map((d) => <div key={d.id} className="line"><Portrait name={d.name} role="director" size={36} /><span className="grow"><b>{d.name}</b><small className="muted">{[d.note.replace(/\.$/, ""), LEANING_TEXT[d.leaning]].filter(Boolean).join(" · ")}</small></span></div>)}
      {b.log.slice(0, 3).map((l) => <p key={l.week + l.text} className="tiny muted">W{(l.week % 52) + 1}: {l.text}</p>)}
    </div>
  );
}

function DecisionCard({ companyId, d, choice, onChoose, n, total }: { companyId: string; d: BoardDecision; choice: number; onChoose: (i: number) => void; n: number; total: number }) {
  const game = useApp((s) => s.game)!;
  const t = tally(game, companyId, d, choice);
  const alone = ownPrivate(game, companyId);
  return (
    <div className="card decision calm">
      <span className="kicker">Decision {n} of {total}{d.yours && !alone ? " · your item" : ""}</span>
      <strong>{d.question}</strong>
      <div className="facts">
        {d.facts.map((f) => <div key={f.label} className="fact"><small>{f.label}</small><b className={f.tone === "good" ? "pos" : f.tone === "bad" ? "neg" : f.tone === "warn" ? "warn" : ""}>{f.value}</b></div>)}
      </div>
      {d.options.map((o, i) => (
        <button key={o.label} className={`choice ${choice === i ? "on" : ""}`} onClick={() => onChoose(i)}>
          <b>{o.label}</b><small>{o.hint}</small>{i === d.pick && <small className="you-text">{alone ? "Your manager suggests this" : "Management proposes this"}</small>}
        </button>
      ))}
      {!alone && <><div className="votes">
        <span className="vote yes"><Portrait name={game.playerName || "You"} role="player" size={40} /><i><Icon name="check" size={13} /></i>You ×{yourSeats(game, companyId)}</span>
        {t.votes.map((v) => <span key={v.director.id} className={`vote ${v.agrees ? "yes" : "no"}`} title={LEANING_TEXT[v.director.leaning]}><Portrait name={v.director.name} role="director" size={40} /><i><Icon name={v.agrees ? "check" : "close"} size={v.agrees ? 13 : 11} /></i><span className="sr">{v.agrees ? "For: " : "Against: "}</span>{v.director.name.split(" ")[0]}</span>)}
      </div>
      <div className={`verdict ${t.passed ? "" : "no"}`}><Icon name={t.passed ? "done" : "warning"} size={20} /><span>{t.passed ? `${t.forSeats} for, ${t.againstSeats} against: this passes` : `${t.forSeats} for, ${t.againstSeats} against: outvoted, so it becomes "${d.options[d.pick]!.label}"`}</span></div></>}
    </div>
  );
}

export function MeetingSheet({ companyId }: { companyId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const close = () => useApp.getState().setSheet(null);
  const vote = (c: number[] | null) => {
    const n = useApp.getState().game?.boardResults?.length ?? 0;
    if (!act({ type: "boardVote", companyId, choices: c })) return;
    const fresh = (useApp.getState().game?.boardResults ?? []).slice(n);
    useApp.getState().setSheet(fresh.length ? { kind: "outcomes", items: fresh } : null);
  };
  const m = boardOf(game, companyId)?.meeting;
  const [choices, setChoices] = useState<number[]>(() => m?.decisions.map((d) => d.pick) ?? []);
  if (!m) return null;
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <SheetBar title={m.title} subtitle={<>{boardName(game, companyId)} · {ownPrivate(game, companyId) ? `your manager's suggestion goes ahead in ${m.weeksLeft} wk` : `votes without you in ${m.weeksLeft} wk`}</>} onClose={close} />
        {game.startups?.[companyId] && (
          <div className="card meeting-meters">
            <div className="row between"><strong>How {game.startups[companyId]!.name} is doing</strong><span className="tiny muted">vs last quarter</span></div>
            <MeterBars st={game.startups[companyId]!} />
          </div>
        )}
        {m.decisions.map((d, i) => (
          <DecisionCard key={d.id} companyId={companyId} d={d} n={i + 1} total={m.decisions.length} choice={choices[i] ?? d.pick}
            onChoose={(c) => setChoices((xs) => xs.map((x, j) => (j === i ? c : x)))} />
        ))}
        {!ownPrivate(game, companyId) && <button className="btn ghost" onClick={() => vote(null)}>Let the board vote without me</button>}
        <div className="sheet-foot"><button className="btn primary" onClick={() => vote(choices)}>{ownPrivate(game, companyId) ? "Decide" : "Cast my votes"}</button></div>
      </div>
    </div>
  );
}

export function AgendaSheet({ companyId }: { companyId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const close = () => useApp.getState().setSheet(null);
  const [pick, setPick] = useState<string | null>(null);
  const opts = agendaOptions(game, companyId);
  const stake = stakeOfAny(game, companyId);
  const ready = opts.filter((o) => !o.blocked).length;
  const alone = ownPrivate(game, companyId);
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <SheetBar title={alone ? "Make a decision" : "Set the agenda"} subtitle={boardName(game, companyId)} onClose={close} />
        <p className="small">{alone ? "No board to ask: pick what you want to decide now. Each item once a quarter." : `You hold ${Math.round(stake * 1000) / 10}%. Add one item to the ${boardOf(game, companyId)?.meeting ? "open" : "next"} meeting. It joins management's list.`}</p>
        <div className="row between small muted"><span>{alone ? "What you can decide" : "Items the board could take"}</span><span>{ready} of {opts.length}</span></div>
        {opts.map((o) => (
          <button key={o.kind} disabled={!!o.blocked} className={`choice radio ${pick === o.kind ? "on" : ""}`} onClick={() => setPick(o.kind)}>
            <b>{o.title}</b><small>{o.reading}</small>
          </button>
        ))}
        <div className="sheet-foot"><button className="btn primary" disabled={!pick} onClick={() => { if (pick && act({ type: "requestBoardItem", companyId, kind: pick as never })) { if (alone) useApp.getState().setSheet({ kind: "meeting", companyId }); else close(); } }}>{alone ? "Decide now" : "Add the item"}</button></div>
      </div>
    </div>
  );
}
