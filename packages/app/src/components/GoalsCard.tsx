import { weekToDate } from "@b2b/engine";
import { useState } from "react";
import { CHAPTERS, CHAPTER_IDS, GOALS, currentChapter, type Chapter, type GoalDef } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { usdShort } from "../lib/format";
import { Icon } from "../ui/Icon";

const fmt = (n: number, target: number) => (target >= 1000 ? `${usdShort(n * 100)} of ${usdShort(target * 100)}` : target === 1 ? "" : `${Math.round(n * 10) / 10} of ${target}`);

/** Goals of the chapter you are in, and the road through all chapters. */
export function GoalsCard() {
  const game = useApp((s) => s.game)!, ch = currentChapter(game), [showAll, setShowAll] = useState(false), done = game.goals ?? {}, chapter: Chapter = ch ?? 6;
  const of = (c: Chapter) => GOALS.filter((g) => g.chapter === c), count = (c: Chapter) => of(c).filter((g) => g.id in done).length;
  return (
    <div className="card">
      <div className="row between"><strong>{ch ? CHAPTERS[ch].title : "All goals reached"}</strong><span className="tiny muted">{count(chapter)} of {of(chapter).length}</span></div>
      <div className="goal-road" role="img" aria-label={`Chapter ${chapter} of ${CHAPTER_IDS.length}`}>{CHAPTER_IDS.map((c) => <i key={c}><u style={{ width: `${(count(c) / of(c).length) * 100}%` }} /></i>)}</div>
      {ch && <p className="tiny muted">{CHAPTERS[ch].blurb}</p>}
      {(showAll ? CHAPTER_IDS : [chapter]).map((c) => <div key={c}>{showAll && <div className="goal-head">{CHAPTERS[c].title}</div>}{of(c).map((g) => <Goal key={g.id} g={g} />)}</div>)}
      <button className="mini" onClick={() => setShowAll(!showAll)}>{showAll ? "Current chapter only" : "Show all goals"}</button>
    </div>
  );
}

function Goal({ g }: { g: GoalDef }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), setSheet = useApp((s) => s.setSheet), at = game.goals?.[g.id], isDone = at !== undefined, [cur, target] = g.progress(game), go = isDone ? undefined : g.go, Tag = go ? "button" : "div";
  const onClick = go && (() => (go.kind === "networth" || go.kind === "rich" ? setSheet({ kind: go.kind }) : open(go as Place)));
  return (
    <Tag className={`goal ${isDone ? "done" : ""}`} {...(onClick ? { onClick } : {})}>
      <span className="goal-check" aria-hidden>{isDone && <Icon name="check" size={15} />}</span>
      <span className="grow">
        <span className="small">{g.title}</span>
        {!isDone && <span className="tiny muted block">{fmt(cur, target) ? `${g.hint.replace(/\.$/, "")} · ${fmt(cur, target)}` : g.hint}</span>}
        {!isDone && target > 1 && <span className="meter thin"><span style={{ width: `${Math.min(100, (cur / target) * 100)}%` }} /></span>}
        {isDone && at >= 0 && <span className="tiny muted block">{weekToDate(at)}</span>}
      </span>
      {go && <Icon name="next" size={17} className="chev" />}
    </Tag>
  );
}
