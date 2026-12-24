import { useState } from "react";
import { CHAPTERS, GOALS, currentChapter } from "@b2b/engine";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";

const fmt = (n: number, target: number) =>
  target >= 1000 ? `$${Math.round(n / 1000)}k / $${Math.round(target / 1000)}k` : target === 1 ? "" : `${Math.round(n * 10) / 10} / ${target}`;

/** Campaign goals for the current chapter. */
export function GoalsCard() {
  const game = useApp((s) => s.game)!;
  const ch = currentChapter(game);
  const [showAll, setShowAll] = useState(false);
  const done = game.goals ?? {};
  const chapter = ch ?? 2;
  const list = GOALS.filter((g) => showAll || g.chapter === chapter);
  const count = GOALS.filter((g) => g.chapter === chapter && g.id in done).length;
  const total = GOALS.filter((g) => g.chapter === chapter).length;
  return (
    <div className="card">
      <div className="row between"><strong>{ch ? CHAPTERS[ch].title : "All goals complete"}</strong><span className="tiny muted">{count}/{total}</span></div>
      {ch && <p className="tiny muted">{CHAPTERS[ch].blurb}</p>}
      {list.map((g) => {
        const isDone = g.id in done;
        const [cur, target] = g.progress(game);
        return (
          <div key={g.id} className={`goal ${isDone ? "done" : ""}`}>
            <span className="goal-check" aria-hidden>{isDone && <Icon name="check" size={15} />}</span>
            <span className="grow">
              <span className="small">{g.title}</span>
              {!isDone && <span className="tiny muted block">{fmt(cur, target) ? `${g.hint.replace(/\.$/, "")} · ${fmt(cur, target)}` : g.hint}</span>}
              {!isDone && target > 1 && <span className="meter thin"><span style={{ width: `${Math.min(100, (cur / target) * 100)}%` }} /></span>}
              {isDone && <span className="tiny muted block">week {done[g.id]! + 1}</span>}
            </span>
          </div>
        );
      })}
      <button className="mini" onClick={() => setShowAll(!showAll)}>{showAll ? "Current chapter only" : "Show all goals"}</button>
    </div>
  );
}
