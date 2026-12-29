import { useState } from "react";
import { CITIES, inboxItems, type InboxItem } from "@b2b/engine";
import { useApp, type Place } from "../../store";
import { Icon, IconTile, type Tone } from "../../ui/Icon";
import { Portrait } from "../../ui/Portrait";
import { Rich } from "../../ui/Rich";
import { usd0 } from "../../lib/format";
import { planMoney } from "../../lib/group";
import { brief, Fold, payback, plural, Section, signedShort } from "./parts";

const TONE: Record<string, Tone> = { urgent: "neg", opportunity: "green", info: "blue" };
const SHOWN = 5;

/** What the button at the end of a card says. */
const VERB: Record<string, string> = { cash: "Go to the bank", bills: "See what you still pay", covenant: "Go to the bank", covrisk: "Go to the bank", law: "Settle or fight", rival: "Answer them", stock: "Fix the stock", busy: "Open the café", staff: "Open the team", mood: "Open the team", loss: "Look at the café", refi: "Go to the bank", star: "Open the café", prime: "Look at the place", csuite: "See the candidates", board: "Vote", offer: "See the offer" };

function Item({ i }: { i: InboxItem }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), act = useApp((s) => s.act);
  const found = i.proposalId ? game.proposals.find((p) => p.id === i.proposalId) : undefined, plan = found?.kind === "found" ? undefined : found, money = plan && planMoney(game, plan);
  const poach = i.poachOfferId ? game.poachOffers.find((p) => p.id === i.poachOfferId) : undefined, verb = VERB[i.id.split(":")[0]!];
  return (
    <article className={`of-item ${i.priority}`}>
      <button className="wr-row" disabled={!i.link} onClick={() => i.link && open(i.link as Place)}>
        {poach ? <Portrait name={poach.managerName} role="manager" size={44} /> : <IconTile name={i.icon} size={44} tone={TONE[i.priority]} />}
        <span className="wr-mid"><b>{found && !found.title ? `New café in ${CITIES[found.city].name}` : i.title}</b><small><Rich text={i.text} size={14} /></small></span>
        {i.link && <Icon name="next" size={18} className="chev" />}
      </button>
      {plan && <div className="of-price"><span><small>You pay</small><b>{usd0(plan.upfront)}</b></span><Icon name="next" size={15} className="muted" /><span><small>Each week</small><b className="pos">{signedShort(plan.estWeeklyProfit)}</b></span><span className="of-back"><small>Paid back in</small><b>{payback(plan.estPaybackWeeks)}</b></span></div>}
      {poach && <div className="of-acts"><button className="mini dark grow" onClick={() => act({ type: "answerPoach", offerId: poach.id, match: true })}>Pay {Math.round(poach.raise * 100)}% more</button><button className="mini" onClick={() => act({ type: "answerPoach", offerId: poach.id, match: false })}>Let them go</button></div>}
      {plan && <div className="of-acts">{money?.loan ? <button className="mini dark grow" onClick={() => open({ kind: "bank" })}>Borrow {brief(money.short)} first</button> : <button className="mini dark grow" disabled={!!money?.short} onClick={() => act({ type: "approveProposal", proposalId: plan.id })}>{money?.short ? "Not enough money" : `Approve for ${brief(plan.upfront)}`}</button>}<button className="mini" onClick={() => act({ type: "dismissProposal", proposalId: plan.id })}>Not now</button></div>}
      {!poach && !plan && i.link && i.priority === "urgent" && verb && <div className="of-acts"><button className="mini dark" onClick={() => open(i.link as Place)}>{verb}</button></div>}
    </article>
  );
}

/** What needs a decision, the most important first. */
export function Today() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [all, setAll] = useState(false);
  const items = inboxItems(game), urgent = items.filter((i) => i.priority === "urgent").length;
  if (!items.length && game.pendingEvents.length) return null;
  if (!items.length) return (
    <div className="of-quiet">
      <svg viewBox="0 0 360 120" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <path className="q-win" d="M118 104V46a62 62 0 0 1 124 0v58z" /><circle className="q-sun" cx="206" cy="46" r="17" /><path className="q-hill" d="M118 104V84c22-16 40-14 60-4s42 8 64-6v30z" /><path className="q-frame" d="M118 104V46a62 62 0 0 1 124 0v58M180-16v120M118 58h124" />
        <path className="q-desk" d="M0 104h360v16H0z" />
        <path className="q-cup" d="M58 78h34v12c0 9-6 14-17 14s-17-5-17-14z" /><path className="q-line" d="M92 82c11-2 11 13-2 13M68 70c-4-6 4-8 0-15M80 70c-4-6 4-8 0-15" />
        <path className="q-leaf" d="M292 82c-22-4-24-20-22-28 14 2 22 12 22 28zM294 80c0-20 8-32 22-36 4 16-6 32-22 36zM291 78c-6-14-4-26 3-36 8 10 8 24-1 36z" /><path className="q-pot" d="M278 80h30l-4 24h-22z" />
      </svg>
      <div><b>A quiet desk</b><p>Nothing needs you this week. Enjoy the coffee, or look around for the next place.</p><button className="mini" onClick={() => open(null)}><Icon name="map" size={17} />Back to the city</button></div>
    </div>
  );
  return (
    <Section title="On your desk" note={urgent ? `${plural(urgent, "thing")} urgent` : plural(items.length, "thing")} i={0}>
      {items.slice(0, all ? undefined : SHOWN).map((i) => <Item key={i.id} i={i} />)}
      {items.length > SHOWN && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${items.length - SHOWN} more, less important`}</Fold>}
    </Section>
  );
}
