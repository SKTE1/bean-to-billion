import { CITIES, groupMoney, openChoices } from "@b2b/engine";
import { usd0 } from "../lib/format";
import { useApp } from "../store";
import { IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Rich, splitLead } from "../ui/Rich";

/** What an event is about, for its picture. */
const ABOUT: [RegExp, string][] = [
  [/machine|descal|boiler/i, "machine"], [/grinder/i, "grinder"], [/job offer|contract/i, "handshake"], [/training/i, "cap"], [/night out|festival|dinner/i, "party"], [/review|influencer|blog/i, "star"],
  [/fine|slip|court|lawsuit|legal/i, "law"], [/inspect|hygiene|safety/i, "clipboard"], [/donation|school|charity/i, "heart"], [/film/i, "film"], [/noise|neighbour/i, "megaphone"], [/lease|landlord|rent/i, "key"],
  [/rival|price war|chain/i, "swords"], [/bean|supplier/i, "beans"], [/offer|buy|sell/i, "tag"], [/staff|team|strike/i, "team"], [/tax|bank|loan/i, "bank"], [/storm|rain/i, "rain"],
];

/** Stable per-event shuffle so the "best" answer isn't always in the same place. */
function order(id: string, n: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const j = h % (i + 1);
    [idx[i], idx[j]] = [idx[j]!, idx[i]!];
  }
  return idx;
}

/**
 * Blocking decision pop-up for events that hit your business. Shown one at a
 * time right after the week resolves; the weekly report follows once all are answered.
 * Choices apply immediately (costs leave your cash right away).
 */
export function EventPopup() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const finish = useApp((s) => s.finishEvents);
  const e = game.pendingEvents[0];
  if (!e) { queueMicrotask(finish); return null; }
  const where = e.shopId ? game.shops[e.shopId]?.name.replace(`${game.companyName} · `, "") : e.city ? CITIES[e.city].name : "";

  const { lead, rest } = splitLead(e.title), can = openChoices(game, e);
  // Someone of the team is in the title: show their face.
  const person = e.shopId ? game.shops[e.shopId]?.staff.find((p) => e.title.includes(p.name.split(" ")[0]!)) : undefined;

  return (
    <div className="modal-backdrop">
      <div className="modal pop" key={e.id} role="dialog" aria-modal="true" aria-labelledby="ev-title">
        <div className="row between">
          <span className="tiny muted">{game.pendingEvents.length > 1 ? `${game.pendingEvents.length} decisions waiting` : "Decision"}{where ? ` · ${where}` : ""}</span>
          <span className="badge">Your call</span>
        </div>
        <div className="confirm-top">
          {person ? <Portrait name={person.name} role="barista" size={60} /> : <IconTile name={lead ?? ABOUT.find(([re]) => re.test(e.title))?.[1] ?? "bell"} size={56} />}
          <h2 id="ev-title">{rest}</h2>
        </div>
        <p><Rich text={e.text} /></p>
        <div className="stack tight">
          {order(e.id, e.choices.length).map((i) => {
            const c = e.choices[i]!;
            return (
              <button key={i} className="choice big" disabled={!can[i]} onClick={() => act({ type: "resolveEvent", eventId: e.id, choice: i })}>
                <b>{c.label}</b>
                {c.detail && <small>{c.detail}</small>}
              </button>
            );
          })}
        </div>
        <p className="tiny muted">Costs are paid immediately{can.includes(false) ? `. You have only ${usd0(Math.max(0, groupMoney(game)))}` : ""}.</p>
      </div>
    </div>
  );
}
