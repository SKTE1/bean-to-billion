import {
  PROOF_GAIN, adviseCase, caseDef, caseFee, legal, letterChance, letterFee, letterPays, lossCost, proofFee, stopCost, lawyersPart, turnText, turnValue, weekToDate, winChance, yoursOf,
  type CaseAnswer, type CaseTarget, type MyCase, type Turn,
} from "@b2b/engine";
import { useApp } from "../store";
import { Icon, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Facts, Item, Ring, plural, usdShort } from "./parts";

export const TARGET: Record<CaseTarget, { icon: string; tone: Tone }> = {
  supplier: { icon: "truck", tone: "green" }, rival: { icon: "swords", tone: "rose" }, guest: { icon: "person", tone: "gold" }, staff: { icon: "barista", tone: "blue" }, builder: { icon: "hammer", tone: "accent" },
  press: { icon: "news", tone: "violet" }, landlord: { icon: "key", tone: "teal" }, city: { icon: "hall", tone: "blue" }, money: { icon: "bank", tone: "gold" }, partner: { icon: "handshake", tone: "teal" },
};
const ADVICE: Record<CaseAnswer, string> = {
  sue: "I would take this one to court.", letter: "Start with a letter. It is cheap and quiet.", proof: "We need more proof before we go to court.", drop: "Let this one go. It costs more than it brings.", accept: "Take the money.", refuse: "Say no. We can get more.", stop: "Stop while you can.",
};

/** One line of what a case changes: green helps you, red hurts. */
function Lines({ x, turns, first }: { x: MyCase; turns: Turn[]; first?: { text: string; good: boolean } }) {
  const game = useApp((s) => s.game)!;
  const list = [...(first ? [{ ...first, about: 0 }] : []), ...turns.map((e) => ({ ...turnText(game, x, e), about: e.t === "guests" ? turnValue(game, x, e) : 0 }))];
  return <>{list.map((l, i) => <li key={i} className={l.good ? "pos" : "neg"}><Icon name={l.good ? "check" : "warning"} size={14} /><span>{l.text}{Math.abs(l.about) >= 100_00 && <small> about {usdShort(Math.abs(l.about))} {l.about > 0 ? "more" : "less"} sales</small>}</span></li>)}</>;
}

/** Your own lawyer says what they would do; without one you are on your own. */
function Advice({ x }: { x: MyCase }) {
  const game = useApp((s) => s.game)!, gc = game.executives?.gc, firm = legal(game).counsel !== "none", said = adviseCase(game, x);
  if (!gc && !firm) return <p className="tiny muted">{x.status === "new" ? "No answer means you let it go. With a lawyer you get advice, and a better chance." : "With a lawyer you get advice, and a better chance."}</p>;
  const name = gc?.name ?? "Your law firm";
  return <div className="pg-quote"><Portrait name={name} role="lawyer" size={38} /><p>{ADVICE[said]}<small>{name}{x.status === "new" && !x.letterSent ? " sends a letter if you don't decide" : ""}</small></p></div>;
}

export function CaseCard({ x }: { x: MyCase }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), def = caseDef(x.def), p = Math.round(winChance(game, x) * 100), left = x.answerBy - game.week, fee = caseFee(game, x), part = Math.round(lawyersPart(game, x) * 100), yours = (sum: number) => usdShort(yoursOf(game, x, sum));
  const go = (how: CaseAnswer) => () => act({ type: "answerCase", caseId: x.id, how });
  const wait = x.dueWeek !== undefined ? Math.max(0, x.dueWeek - game.week) : 0, done = x.status === "court" ? Math.max(0, game.week - (x.courtFrom ?? game.week)) : 0;
  const sub = x.status === "new" ? (left <= 0 ? "Decide this week" : `Decide within ${plural(left, "week")}`) : x.status === "letter" ? "They answer this week" : x.status === "proof" ? (wait ? `Proof in ${plural(wait + 1, "week")}` : "Proof comes this week") : wait ? `Verdict in ${plural(wait, "week")}` : "Verdict this week";
  return (
    <div className={`card cs-card ${x.status === "new" || x.offer !== undefined ? "highlight" : ""}`}>
      <Item {...TARGET[x.who]} title={x.title} sub={`${x.against} · ${sub}`} />
      <p className="small">{x.text}</p>
      <div className="cs-odds">
        <Ring value={p} size={72} label={`${p}% to win`} />
        <div><small>Chance to win</small><b>{p >= 65 ? "Good" : p >= 45 ? "Fair" : "Poor"}</b></div>
        <div><small>{part ? `Yours, after ${part}% for the lawyers` : "You get about"}</small><b className="pos">{yours(x.award)}</b></div>
      </div>
      {x.status === "new" && <>
        <div className="cs-sides">
          <ul className="good"><b>If you win</b><Lines x={x} turns={def.win} first={{ text: `About ${yours(x.award)} for you`, good: true }} /></ul>
          <ul className="bad"><b>In any case</b><Lines x={x} turns={def.start} first={{ text: `Lawyers ${usdShort(fee * x.courtWeeks)}, ${x.courtWeeks} weeks`, good: false }} /><b>If you lose</b><Lines x={x} turns={def.lose} first={{ text: `Their lawyers ${usdShort(lossCost(x))}`, good: false }} /></ul>
        </div>
        <Advice x={x} />
        <button className="btn primary" onClick={go("sue")}><Icon name="gavel" size={20} /> Take them to court</button>
        {(!x.letterSent || !x.proofDone) && <div className="pg-duel" style={x.letterSent || x.proofDone ? { gridTemplateColumns: "1fr" } : undefined}>
          {!x.letterSent && <button onClick={go("letter")}><Icon name="mail" size={24} /><b>Send a letter</b><strong>{usdShort(letterFee(x))}</strong><small>{Math.round(letterChance(game, x) * 100)}% chance that you get {yours(letterPays(x))}</small></button>}
          {!x.proofDone && <button onClick={go("proof")}><Icon name="search" size={24} /><b>Look for proof</b><strong>{usdShort(proofFee(x))}</strong><small>2 weeks, {PROOF_GAIN[0] * 100} to {PROOF_GAIN[1] * 100}% more chance</small></button>}
        </div>}
        <button className="btn ghost" onClick={go("drop")}>Let it go{def.drop ? <small className="pos">{turnText(game, x, def.drop[0]!).text}</small> : null}</button>
      </>}
      {x.status === "court" && <>
        <div className="cs-run"><span>Week {Math.min(done + 1, done + wait + 1)} of {done + wait + 1}</span><i><u style={{ width: `${Math.max(4, (done / Math.max(1, done + wait)) * 100)}%` }} /></i></div>
        {x.twist && x.offer === undefined && <p className="small"><Icon name="gavel" size={15} /> {x.twist}</p>}
        {x.offer !== undefined && <>
          <div className="pg-duel">
            <button onClick={go("accept")}><Icon name="handshake" size={26} /><b>Take their offer</b><strong className="pos">{yours(x.offer)}</strong><small>{part ? "for you, " : ""}now, and it is over</small></button>
            <button onClick={go("refuse")}><Icon name="gavel" size={26} /><b>Say no, go on</b><strong>{p}% for {yours(x.award)}</strong><small>the judge decides</small></button>
          </div>
          <Advice x={x} />
        </>}
        <Facts rows={[["Paid so far", usdShort(x.paid)], ["Your lawyers", `${usdShort(fee)} a week${part ? `, and ${part}% of the sum` : ""}`], ["If you lose", `${usdShort(lossCost(x))} more`]]} />
        <button className="btn ghost" onClick={go("stop")}>Stop the case · {usdShort(stopCost(x))}</button>
      </>}
    </div>
  );
}

const ENDED: Record<string, string> = { won: "Won", lost: "Lost", settled: "Paid you", dropped: "Let go" };
export function PastCase({ x }: { x: MyCase }) {
  const net = x.got - x.paid;
  return <Item {...TARGET[x.who]} title={x.title} sub={`${x.against} · ${weekToDate(x.filed)}`} right={<span className={net > 0 ? "pos" : net < 0 ? "neg" : "muted"}>{net > 0 ? "+" : ""}{usdShort(net)}</span>} note={ENDED[x.status]} noteTone={x.status === "won" || x.status === "settled" ? "pos" : x.status === "lost" ? "neg" : "muted"} />;
}
