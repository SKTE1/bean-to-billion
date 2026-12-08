import { CITIES, type Decision } from "@b2b/engine";
import { useApp } from "../store";

/**
 * Blocking decision pop-up for events that hit your business. Shown one at a
 * time right after the week resolves; the weekly report follows once all are answered.
 */
export function EventPopup() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const finish = useApp((s) => s.finishEvents);
  const answered = new Set(pending.flatMap((d: Decision) => (d.type === "resolveEvent" ? [d.eventId] : [])));
  const todo = game.pendingEvents.filter((e) => !answered.has(e.id));
  const e = todo[0];
  if (!e) { queueMicrotask(finish); return null; }
  const where = e.shopId ? game.shops[e.shopId]?.name.replace(`${game.companyName} · `, "") : e.city ? CITIES[e.city].name : "";
  const index = game.pendingEvents.length - todo.length + 1;

  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ev-title">
        <div className="row between">
          <span className="tiny muted">Decision {index} of {game.pendingEvents.length}{where ? ` · ${where}` : ""}</span>
          <span className="badge">ACTION</span>
        </div>
        <h2 id="ev-title">{e.title}</h2>
        <p className="small">{e.text}</p>
        <div className="stack">
          {e.choices.map((c, i) => (
            <button key={i} className="choice big" onClick={() => queue({ type: "resolveEvent", eventId: e.id, choice: i })}>
              <b>{c.label}</b>
              {c.detail && <small>{c.detail}</small>}
            </button>
          ))}
        </div>
        <p className="tiny muted">Your choice takes effect when the next week is played.</p>
      </div>
    </div>
  );
}
