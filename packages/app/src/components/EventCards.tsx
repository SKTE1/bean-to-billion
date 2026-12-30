import type { Decision, PendingEvent } from "@b2b/engine";
import { useApp } from "../store";
import { Rich } from "../ui/Rich";

/** Decision cards for events that need an answer before next week. */
export function EventCards() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  if (game.pendingEvents.length === 0) return null;
  const answerOf = (e: PendingEvent) =>
    pending.find((d): d is Extract<Decision, { type: "resolveEvent" }> => d.type === "resolveEvent" && d.eventId === e.id)?.choice;

  return (
    <div className="block">
      <h3>Decisions needed</h3>
      {game.pendingEvents.map((e) => {
        const chosen = answerOf(e);
        return (
          <div key={e.id} className="card decision">
            <strong><Rich text={e.title} /></strong>
            <p className="small muted"><Rich text={e.text} /></p>
            {e.choices.map((c, i) => (
              <button key={i} className={`choice ${chosen === i ? "on" : ""}`} onClick={() => queue({ type: "resolveEvent", eventId: e.id, choice: i })}>
                <b>{c.label}</b>
                {c.detail && <small>{c.detail}</small>}
              </button>
            ))}
            {chosen === undefined && <p className="tiny muted">No answer by next week → “{e.choices[e.defaultChoice]?.label}”.</p>}
          </div>
        );
      })}
    </div>
  );
}

/** Running effects (weather, prices, roadworks …) so the player can see why numbers move. */
export function ActiveEffects() {
  const game = useApp((s) => s.game)!;
  const seen = new Map<string, number>();
  for (const m of game.modifiers) if (m.weeksLeft < 500 && !m.label.startsWith("Host of ")) seen.set(m.label, Math.max(seen.get(m.label) ?? 0, m.weeksLeft));
  if (seen.size === 0) return null;
  return (
    <div className="card">
      <strong>Active effects</strong>
      {[...seen.entries()].map(([label, w]) => (
        <div key={label} className="row between small"><span><Rich text={label} /></span><span className="muted">{w} wk left</span></div>
      ))}
    </div>
  );
}
