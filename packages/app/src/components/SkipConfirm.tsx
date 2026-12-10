import { useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../store";

/** "Are you sure?" before the week runs, with what still waits for you. */
export function SkipConfirm({ onClose, onSkip }: { onClose: () => void; onSkip: () => void }) {
  const game = useApp((s) => s.game)!;
  const [never, setNever] = useState(false);
  const own = Object.values(game.boards ?? {}).filter((b) => b.meeting && !b.autoVote).length;
  const startups = Object.values(game.startups ?? {}).filter((x) => x.status === "active" && x.board.meeting && (x.shareholders[game.holdingId] ?? 0) > 0).length;
  const listed = Object.values(game.exchange?.companies ?? {}).filter((x) => x.board.meeting && x.seated && (x.holders[game.holdingId] ?? 0) > 0).length;
  const meetings = own + startups + listed;
  const events = game.pendingEvents?.length ?? 0;
  const waiting = [
    meetings ? `${meetings} board meeting${meetings === 1 ? "" : "s"} wait${meetings === 1 ? "s" : ""} for your vote.` : null,
    events ? `${events} decision${events === 1 ? "" : "s"} still open: the default is taken.` : null,
  ].filter(Boolean) as string[];
  const go = () => { if (never) localStorage.setItem("b2b.skipConfirm", "off"); onSkip(); };
  return createPortal(
    <div className="confirm-backdrop" onClick={onClose}>
      <div className="confirm" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <span className="confirm-title tiny">Skip to the next week?</span>
          <button className="confirm-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="row confirm-msg">
          <span className="confirm-face" aria-hidden>👵🏽</span>
          <p className="grow">The week runs with your current settings. You see the results at the end.</p>
        </div>
        {waiting.map((w) => <p key={w} className="confirm-warn small">⚠ {w}</p>)}
        <label className="row tiny confirm-never"><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} /> Don't ask again (turn it back on in Settings)</label>
        <div className="row">
          <button className="btn confirm-no grow" onClick={onClose}>Not now</button>
          <button className="btn blue grow" onClick={go}>Skip</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
