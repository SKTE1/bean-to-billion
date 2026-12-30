import { useState } from "react";
import {
  BLOCS, BLOC_IDS, VOTES, lead, politicsWaits, votesOf,
  COUNSEL, DEDUCTIBLE, POLICIES, POLICY_IDS, adviseSettle, casesToAnswer, claimLoad, courtFeesPerWeek, firmsPaid, legal, liveCases, loseChance, myCases, policyBlocked, premium, retainer, settleOffer, totalPremium, weekToDate,
  type Counsel, type Deductible, type GameState, type LawKind, type Lawsuit, type PolicyId,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { usd0 } from "../lib/format";
import { Hall } from "../ui/HallArt";
import { Icon, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { CaseCard, PastCase } from "./CaseCard";
import { Alerts, Empty, Facts, Glance, Head, Item, Picks, Seg, Tabs, goodBad, plural, usdShort } from "./parts";

const STATUS: Record<Lawsuit["status"], string> = { open: "Waits for your answer", court: "In court", settled: "Settled", won: "Won", lost: "Lost" };
const POLICY: Record<PolicyId, { icon: string; tone: Tone; name: string }> = { property: { icon: "fire", tone: "accent", name: "Your things" }, liability: { icon: "health", tone: "rose", name: "Your guests" }, interruption: { icon: "pause", tone: "gold", name: "Your sales" }, directors: { icon: "crown", tone: "violet", name: "You and the board" } };
const SUIT: Record<LawKind, { icon: string; tone: Tone }> = { injury: { icon: "health", tone: "rose" }, food: { icon: "bread", tone: "gold" }, dismissal: { icon: "person", tone: "blue" }, supplier: { icon: "truck", tone: "green" }, trademark: { icon: "tag", tone: "violet" }, regulator: { icon: "hall", tone: "teal" }, shareholders: { icon: "exchange", tone: "blue" }, market: { icon: "hall", tone: "accent" }, privacy: { icon: "eye", tone: "violet" }, neighbours: { icon: "building", tone: "gold" }, patent: { icon: "bulb", tone: "teal" } };

type Claim = NonNullable<GameState["insurance"]>["claims"][number];
/** What the insurance paid, the last one first. A court case costs money every week: that is one line, not ten. */
function paidFor(all: readonly Claim[]): (Claim & { n: number })[] {
  const out = new Map<string, Claim & { n: number }>();
  for (const c of [...all].reverse()) {
    const had = out.get(c.text);
    if (had) { had.loss += c.loss; had.paid += c.paid; had.n += 1; } else out.set(c.text, { ...c, n: 1 });
  }
  return [...out.values()];
}

function Insurance() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), ins = game.insurance, load = claimLoad(game), claims = paidFor(ins?.claims ?? []).slice(0, 8);
  return (
    <section className="stack">
      {POLICY_IDS.map((id) => {
        const p = POLICIES[id], held = ins?.policies[id], why = policyBlocked(game, id), ded: Deductible = held?.deductible ?? "high", L = POLICY[id];
        return (
          <div key={id} className="card">
            <Item icon={L.icon} tone={held ? L.tone : "muted"} title={L.name} sub={p.covers}>{(held || !why) && <Toggle on={!!held} onChange={() => act({ type: "setInsurance", policy: id, on: !held, deductible: ded })} />}</Item>
            {why && !held ? <p className="small muted"><Icon name="lock" size={14} /> {why}</p> : <>
              {held && id !== "directors" && <Seg<Deductible> label="You pay first" value={ded} onPick={(d) => act({ type: "setInsurance", policy: id, on: true, deductible: d })} options={(Object.keys(DEDUCTIBLE) as Deductible[]).map((d) => [d, `$${DEDUCTIBLE[d].dollars.toLocaleString("en-US")}`])} />}
              <Facts rows={[[held ? `Insured since ${weekToDate(held.since)}` : "Not insured", <>{usd0(premium(game, id, ded))} a week</>]]} /></>}
          </div>);
      })}
      <p className="tiny muted">You pay the first part of every damage yourself; the insurer pays the rest. A claim makes your insurance 15% dearer for a year{load > 0 ? ` (now +${Math.round(load * 100)}%)` : ""}.</p>
      {claims.length > 0 && <><h3>What it paid for</h3><div className="card lines">{claims.map((c, i) => <Item key={i} icon={POLICY[c.policy].icon} tone={POLICY[c.policy].tone} title={c.text} sub={`${weekToDate(c.week)}${c.n > 1 ? `, ${c.n} times` : ""} · damage ${usdShort(c.loss)}`} right={<span className={goodBad(c.paid)}>{c.paid ? `+${usdShort(c.paid)}` : "$0"}</span>} note={c.paid ? undefined : "too small"} />)}</div></>}
    </section>
  );
}

function SuitCard({ x }: { x: Lawsuit }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), offer = settleOffer(game, x), lose = loseChance(game, x), gc = game.executives?.gc, fees = courtFeesPerWeek(game, x) * 12, left = x.answerBy - game.week, none = legal(game).counsel === "none";
  return (
    <div className={`card ${x.status === "open" ? "highlight" : ""}`}>
      <Item {...SUIT[x.kind]} title={x.title} sub={x.status === "open" ? (left <= 0 ? "Answer this week" : `Answer within ${plural(left, "week")}`) : x.verdictWeek ? `Verdict in ${plural(Math.max(0, x.verdictWeek - game.week), "week")}` : STATUS[x.status]} right={usdShort(x.claim)} note="they want" />
      <p className="small">{x.text}</p>
      {x.policy && <p className="small pos"><Icon name="shield" size={15} /> Your insurance pays all but the first part.</p>}
      {x.status === "open" ? <>
        <div className="pg-duel">
          <button onClick={() => act({ type: "answerSuit", suitId: x.id, how: "settle" })}><Icon name="handshake" size={26} /><b>Settle</b><strong>{usdShort(offer)}</strong><small>and it is over</small></button>
          <button onClick={() => act({ type: "answerSuit", suitId: x.id, how: "fight" })}><Icon name="gavel" size={26} /><b>Go to court</b><strong>{Math.round((1 - lose) * 100)}% to win</strong><small>lawyers about {usdShort(fees)}; lose and you pay {usdShort(x.claim)}</small></button>
        </div>
        {gc ? <div className="pg-quote"><Portrait name={gc.name} role="lawyer" size={38} /><p>{adviseSettle(game, x) ? "I would settle this one." : "We should fight this one."}<small>{gc.name} answers next week if you don't</small></p></div>
          : <p className="tiny muted">{none ? "No answer means you lose, and pay all of it." : "If you don't answer in time, your lawyers do."}</p>}
      </> : <Facts rows={[["Paid so far", usd0(x.paid)], x.insured > 0 && ["From the insurance", usd0(x.insured), "pos"]]} />}
    </div>
  );
}

function Lawyers() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), counsel: Counsel = game.legal?.counsel ?? "none", old = firmsPaid(game).filter((c) => c !== counsel);
  return (
    <div className="card"><Head icon="suitcase" tone="blue">Your lawyers</Head>
      <Picks<Counsel> value={counsel} onPick={(c) => act({ type: "setCounsel", counsel: c })} options={(Object.keys(COUNSEL) as Counsel[]).map((c) => ({ id: c, label: c === "none" ? "None" : c === "firm" ? "Law firm" : "Top firm", sub: <>{c === "none" ? "by the hour" : <>{usdShort(retainer(game, c))} a week<br />+ {COUNSEL[c].part * 100}% of a win</>}</> }))} />
      <Facts rows={[["In court, a week", `${COUNSEL[counsel].feeRate * 100}% of the sum`], ["Their part of what they win", counsel === "none" ? "Nothing" : `${COUNSEL[counsel].part * 100}%`], ["Your chance to win", counsel === "none" ? "As it is" : `+${Math.round(COUNSEL[counsel].edge * 100)}%`, counsel === "none" ? "" : "pos"], old.length > 0 && ["Your earlier lawyers finish a case", `${usdShort(old.reduce((a, c) => a + retainer(game, c), 0))} a week`]]} />
      <p className="small muted">{COUNSEL[counsel].text}</p></div>
  );
}

/** People who wronged you: sue them, or not. */
function YouSue() {
  const game = useApp((s) => s.game)!, live = [...liveCases(game)].sort((a, b) => Number(b.status === "new" || b.offer !== undefined) - Number(a.status === "new" || a.offer !== undefined)), past = myCases(game).filter((x) => !live.includes(x)).reverse();
  return (
    <section className="stack">
      {live.map((x) => <CaseCard key={x.id} x={x} />)}
      {!live.length && <Empty icon="gavel" title="Nobody to sue right now">When someone cheats you, copies you or lies about you, it shows here. Then you choose: let it go, or fight.</Empty>}
      <Lawyers />
      {past.length > 0 && <><h3>Earlier cases</h3><div className="card lines">{past.slice(0, 12).map((x) => <PastCase key={x.id} x={x} />)}</div></>}
    </section>
  );
}

function Lawsuits() {
  const game = useApp((s) => s.game)!, suits = game.legal?.suits ?? [];
  const live = suits.filter((x) => x.status === "open" || x.status === "court"), past = suits.filter((x) => x.status !== "open" && x.status !== "court").reverse();
  return (
    <section className="stack">
      {live.map((x) => <SuitCard key={x.id} x={x} />)}
      {!live.length && <Empty icon="law" title="Nobody is suing you">The bigger you grow, the more often it happens: guests, staff, suppliers, rivals.</Empty>}
      <Lawyers />
      {past.length > 0 && <><h3>Earlier cases</h3><div className="card lines">{past.slice(0, 12).map((x) => { const cost = x.paid - x.insured; return <Item key={x.id} {...SUIT[x.kind]} title={x.title} sub={`${x.plaintiff} · ${weekToDate(x.filed)}`} right={usd0(cost)} note={STATUS[x.status]} noteTone={x.status === "won" ? "pos" : x.status === "lost" ? "neg" : "muted"} />; })}</div></>}
    </section>
  );
}

/** Law and insurance: what protects you, what it costs, and who is after you. */
export function LawPlace() {
  const game = useApp((s) => s.game)!, suits = game.legal?.suits ?? [], waiting = suits.filter((x) => x.status === "open"), live = suits.filter((x) => x.status === "open" || x.status === "court"), ins = game.insurance, open = useApp((s) => s.open), P = game.politics, worst = P && [...BLOC_IDS].sort((a, b) => lead(P.blocs[b]) - lead(P.blocs[a]))[0], mine = liveCases(game), decide = casesToAnswer(game).length;
  const [tab, setTab] = useState<"insurance" | "legal" | "sue">(waiting.length ? "legal" : decide || mine.length ? "sue" : "insurance"), can = POLICY_IDS.filter((id) => ins?.policies[id] || !policyBlocked(game, id)), held = can.filter((id) => ins?.policies[id]), open_ = can.filter((id) => !ins?.policies[id]);
  return (
    <PlaceFrame title="Law and insurance" subtitle="So one bad day stays one bad day" icon="law">
      <Glance tone={open_.length ? "gold" : "green"} items={[{ label: "Insured", value: `${held.length} of ${can.length}`, sub: `${usd0(totalPremium(game))} a week` }, { label: "Insurance paid", value: usdShort(ins?.paidOut ?? 0), sub: `you paid ${usdShort(ins?.premiumsPaid ?? 0)}` }, { label: "Cases", value: live.length + mine.length || "None", tone: waiting.length ? "neg" : "", sub: waiting.length + decide ? `${waiting.length + decide} to decide` : live.length + mine.length ? "running" : "all quiet" }]} />
      {P && <button className="gv-bloc" onClick={() => open({ kind: "politics" })}><Hall {...votesOf(P.blocs[worst!])} /><span><b className="t">Governments</b><small>{politicsWaits(game) ? `${plural(politicsWaits(game), "thing")} for you to decide` : P.probe ? `${BLOCS[P.probe.bloc].label} looks into you` : `${BLOCS[worst!].label}: ${votesOf(P.blocs[worst!]).against} of ${VOTES} seats against you`}</small></span></button>}
      <Tabs value={tab} onPick={setTab} options={[["insurance", "Insurance"], ["legal", waiting.length ? `Against you · ${waiting.length}` : "Against you"], ["sue", decide ? `You sue · ${decide}` : "You sue"]]} />
      {tab === "insurance" && open_.length > 0 && <Alerts list={[{ icon: "shield", tone: "gold", title: "Not insured yet", sub: open_.map((id) => POLICY[id].name.toLowerCase()).join(", ") }]} />}
      {tab === "insurance" ? <Insurance /> : tab === "legal" ? <Lawsuits /> : <YouSue />}
    </PlaceFrame>
  );
}
