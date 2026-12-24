import { INBOX_LIMIT, inboxItems, proposalBudget, type InboxItem } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { usd0 } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";

const TONE: Record<string, Tone> = { urgent: "neg", opportunity: "pos" };

/** The CEO inbox: only what needs you, most urgent first. */
export function Inbox() {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const act = useApp((s) => s.act);
  const all = inboxItems(game);
  const items = all.slice(0, INBOX_LIMIT);
  const urgent = all.filter((i) => i.priority === "urgent").length;
  const go = (i: InboxItem) => { if (i.link) open(i.link as Place); };

  return (
    <div className="card inbox">
      <div className="row between">
        <strong>Inbox</strong>
        <span className="tiny muted">{all.length === 0 ? "all clear" : `${urgent ? `${urgent} urgent · ` : ""}${all.length} item${all.length === 1 ? "" : "s"}`}</span>
      </div>
      {all.length === 0 && <p className="small muted">Nothing needs you this week. Your cafés run on their own — play the next week.</p>}
      {items.map((i) => {
        const proposal = i.proposalId ? game.proposals.find((p) => p.id === i.proposalId) : undefined;
        return (
          <div key={i.id} className={`inbox-item ${i.priority}`}>
            <button className="inbox-main" onClick={() => go(i)}>
              <IconTile name={i.icon} size={38} tone={TONE[i.priority] ?? "accent"} />
              <span className="grow left">
                <b className="small">{i.title}</b>
                <span className="tiny muted block">{i.text}</span>
                {proposal && proposal.kind !== "found" && <span className="tiny block">{usd0(proposal.upfront)} upfront · est. {usd0(proposal.estWeeklyProfit)}/wk · {proposal.confidence} confidence</span>}
              </span>
              {i.link && <Icon name="next" size={18} className="chev" />}
            </button>
            {i.poachOfferId && (
              <div className="row">
                <button className="mini dark" onClick={() => act({ type: "answerPoach", offerId: i.poachOfferId!, match: true })}>Match the raise</button>
                <button className="mini" onClick={() => act({ type: "answerPoach", offerId: i.poachOfferId!, match: false })}>Let them go</button>
              </div>
            )}
            {proposal && proposal.kind !== "found" && (
              <div className="row">
                <button className="mini dark" disabled={proposalBudget(game, proposal) < proposal.upfront} onClick={() => act({ type: "approveProposal", proposalId: proposal.id })}>Approve · {usd0(proposal.upfront)}</button>
                <button className="mini" onClick={() => act({ type: "dismissProposal", proposalId: proposal.id })}>Not now</button>
              </div>
            )}
          </div>
        );
      })}
      {all.length > INBOX_LIMIT && <p className="tiny muted">+{all.length - INBOX_LIMIT} more, less important.</p>}
    </div>
  );
}
