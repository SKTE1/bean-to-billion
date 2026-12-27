import { createPortal } from "react-dom";
import { battleOf, challenger, groupMoney, listingWaits, waitsForYou } from "@b2b/engine";
import { usd0 } from "../lib/format";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";

/** "Are you sure?" before the week runs, with what still waits for you. */
export function SkipConfirm({ onClose, onSkip }: { onClose: () => void; onSkip: () => void }) {
  const game = useApp((s) => s.game)!;
  const foe = challenger(game), foeAsk = foe && battleOf(game, foe), last = foeAsk && foeAsk.until <= game.week + 1;
  const own = Object.values(game.boards ?? {}).filter((b) => waitsForYou(game, b)).length;
  const startups = Object.values(game.startups ?? {}).filter((x) => x.status === "active" && waitsForYou(game, x.board) && (x.shareholders[game.holdingId] ?? 0) > 0).length;
  const listed = Object.values(game.exchange?.companies ?? {}).filter((x) => waitsForYou(game, x.board) && x.seated && (x.holders[game.holdingId] ?? 0) > 0).length;
  const lists = Object.values(game.startups ?? {}).filter((x) => listingWaits(game, x) && x.listing!.week <= game.week);
  const meetings = own + startups + listed;
  const events = game.pendingEvents?.length ?? 0;
  const money = groupMoney(game);
  const waiting = [
    money < 0 ? `You are ${usd0(-money)} below zero. ${game.execPolicy?.cfoBorrow && game.executives?.cfo ? "Your CFO takes credit for it, as far as the line goes." : "Borrow at the bank or sell something: nobody does it for you."}` : null,
    last ? `${foeAsk.title}. This is your last week to answer.` : null,
    meetings ? `${meetings} board meeting${meetings === 1 ? "" : "s"} wait${meetings === 1 ? "s" : ""} for your vote.` : null,
    lists.length ? `${lists.map((x) => x.name).join(" and ")} go${lists.length === 1 ? "es" : ""} to the exchange this week. You did not choose yet, so all your shares are sold.` : null,
    events ? `${events} decision${events === 1 ? "" : "s"} still open: the default is taken.` : null,
  ].filter(Boolean) as string[];
  const go = () => onSkip();
  return createPortal(
    <div className="confirm-backdrop" onClick={onClose}>
      <div className="confirm" role="dialog" aria-modal="true" aria-labelledby="skip-title" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-top">
          <Portrait name="Rosa" role="mentor" size={64} />
          <h2 id="skip-title">Skip to the next week?</h2>
        </div>
        <p>The week runs with your current settings. You see the results at the end.</p>
        {waiting.map((w) => <div key={w} className="waiting"><Icon name="warning" size={22} /><span>{w}</span></div>)}
        <div className="row">
          <button className="btn grow" onClick={onClose}>Not now</button>
          <button className="btn primary grow" onClick={go}>Skip</button>
        </div>
      </div>
    </div>,
    document.getElementById("root")!,
  );
}
