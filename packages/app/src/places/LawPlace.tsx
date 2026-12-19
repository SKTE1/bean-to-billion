import { useState } from "react";
import {
  COUNSEL, DEDUCTIBLE, adviseSettle, POLICIES, POLICY_IDS, claimLoad, courtFeesPerWeek, legal, loseChance, policyBlocked, premium, settleOffer, totalPremium,
  type Counsel, type Deductible, type Lawsuit,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { usd0, usdShort } from "../lib/format";

const STATUS: Record<Lawsuit["status"], string> = { open: "Waiting for your answer", court: "In court", settled: "Settled", won: "Won", lost: "Lost" };

function Insurance() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const ins = game.insurance;
  const load = claimLoad(game);
  return (
    <>
      <div className="card">
        <div className="row between"><strong>🛡️ Your cover</strong><b>{usd0(totalPremium(game))}/week</b></div>
        <p className="tiny muted">Premiums are booked under Utilities & insurance. A claim raises the premium by 15% for a year (now +{Math.round(load * 100)}%).</p>
        <div className="row between small"><span className="muted">Premiums paid · paid out to you</span><span>{usdShort(ins?.premiumsPaid ?? 0)} · <span className="pos">{usdShort(ins?.paidOut ?? 0)}</span></span></div>
      </div>
      {POLICY_IDS.map((id) => {
        const p = POLICIES[id];
        const held = ins?.policies[id];
        const why = policyBlocked(game, id);
        const ded: Deductible = held?.deductible ?? "high";
        return (
          <div className="card" key={id}>
            <div className="row between">
              <span><b>{p.icon} {p.label}</b><br /><small className="muted">{p.text}</small></span>
              <button className={`toggle ${held ? "on" : ""}`} role="switch" aria-checked={!!held} disabled={!held && !!why} onClick={() => act({ type: "setInsurance", policy: id, on: !held, deductible: ded })}><span /></button>
            </div>
            <p className="tiny muted">Covers: {p.covers}</p>
            {why && !held ? <p className="small">🔒 {why}</p> : (
              <>
                {id !== "directors" && (
                  <div className="seg small">
                    {(Object.keys(DEDUCTIBLE) as Deductible[]).map((d) => (
                      <button key={d} className={ded === d ? "on" : ""} onClick={() => act({ type: "setInsurance", policy: id, on: !!held, deductible: d })} disabled={!held}>{DEDUCTIBLE[d].label}</button>
                    ))}
                  </div>
                )}
                <div className="row between small"><span className="muted">{held ? `Held since week ${held.since}` : "Not insured"}</span><span>{usd0(premium(game, id, ded))}/week</span></div>
              </>
            )}
          </div>
        );
      })}
      {(ins?.claims.length ?? 0) > 0 && (
        <div className="card">
          <strong>📄 Claims</strong>
          {[...ins!.claims].reverse().slice(0, 12).map((c, i) => (
            <div key={i} className="row between small"><span>{c.text}<br /><small className="muted">W{c.week} · {POLICIES[c.policy].label} · loss {usd0(c.loss)}</small></span><span className={c.paid ? "pos" : "muted"}>{c.paid ? `+${usd0(c.paid)}` : "under excess"}</span></div>
          ))}
        </div>
      )}
    </>
  );
}

function SuitCard({ x }: { x: Lawsuit }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const offer = settleOffer(game, x);
  const lose = loseChance(game, x);
  return (
    <div className="card">
      <div className="row between"><strong>⚖️ {x.title}</strong><b>{usdShort(x.claim)}</b></div>
      <p className="small">{x.text}</p>
      <div className="row between small"><span className="muted">Status</span><span>{STATUS[x.status]}{x.status === "open" ? (x.answerBy - game.week <= 0 ? " · answer this week" : ` · ${x.answerBy - game.week} wk left`) : x.status === "court" && x.verdictWeek ? ` · verdict in ${x.verdictWeek - game.week} wk` : ""}</span></div>
      {x.policy && <div className="row between small"><span className="muted">Insurance</span><span className="pos">{POLICIES[x.policy].label} pays above the excess</span></div>}
      {x.status === "open" && (
        <>
          <div className="row between small"><span className="muted">They accept now</span><span>{usd0(offer)}</span></div>
          <div className="row between small"><span className="muted">In court: chance you lose · lawyers</span><span>{Math.round(lose * 100)}% · ~{usdShort(courtFeesPerWeek(game, x) * 12)}</span></div>
          <p className="tiny muted">If you don't answer in time {legal(game).counsel === "none" ? "the court rules against you by default and you pay the full claim." : "your lawyers answer for you."}</p>
          {game.executives?.gc && <p className="small">⚖️ {game.executives.gc.name} (General Counsel) answers this next week: {adviseSettle(game, x) ? "settle" : "fight it in court"}. You can still decide yourself now.</p>}
          <div className="row">
            <button className="btn" onClick={() => act({ type: "answerSuit", suitId: x.id, how: "settle" })}>Settle · {usdShort(offer)}</button>
            <button className="btn primary" onClick={() => act({ type: "answerSuit", suitId: x.id, how: "fight" })}>Fight it</button>
          </div>
        </>
      )}
      {x.status !== "open" && <div className="row between small"><span className="muted">Cost so far{x.insured ? " · insurance paid" : ""}</span><span>{usd0(x.paid)}{x.insured ? ` · ${usd0(x.insured)}` : ""}</span></div>}
    </div>
  );
}

function Lawsuits() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const L = game.legal;
  const counsel: Counsel = L?.counsel ?? "none";
  const live = (L?.suits ?? []).filter((x) => x.status === "open" || x.status === "court");
  const past = (L?.suits ?? []).filter((x) => x.status !== "open" && x.status !== "court").reverse();
  return (
    <>
      <div className="card">
        <strong>👩‍⚖️ Your lawyers</strong>
        <div className="seg small">{(Object.keys(COUNSEL) as Counsel[]).map((c) => <button key={c} className={counsel === c ? "on" : ""} onClick={() => act({ type: "setCounsel", counsel: c })}>{c === "none" ? "None" : c === "firm" ? "Law firm" : "Top firm"}</button>)}</div>
        <p className="tiny muted">{COUNSEL[counsel].text}{COUNSEL[counsel].perWeek ? ` Retainer about $${COUNSEL[counsel].perWeek.toLocaleString("en-US")} a week.` : ""}</p>
      </div>
      {live.length ? live.map((x) => <SuitCard key={x.id} x={x} />) : <p className="small muted">No cases right now. The bigger you grow, the more often someone sues: customers, staff, suppliers, rivals, regulators and, once listed, shareholders.</p>}
      {past.length > 0 && (
        <div className="card">
          <strong>📜 Past cases</strong>
          {past.slice(0, 12).map((x) => <div key={x.id} className="row between small"><span>{x.title}<br /><small className="muted">W{x.filed} · {x.plaintiff} · {STATUS[x.status]}</small></span><span className={x.status === "won" ? "pos" : "neg"}>{usd0(x.paid - x.insured)}</span></div>)}
        </div>
      )}
    </>
  );
}

/** The Law & insurance pin: brokers on one floor, lawyers on the next. */
export function LawPlace() {
  const game = useApp((s) => s.game)!;
  const waiting = (game.legal?.suits ?? []).filter((x) => x.status === "open").length;
  const [tab, setTab] = useState<"insurance" | "legal">(waiting ? "legal" : "insurance");
  return (
    <PlaceFrame title="Law & insurance" subtitle="Brokers and lawyers for your company" icon="⚖️">
      <div className="seg">
        <button className={tab === "insurance" ? "on" : ""} onClick={() => setTab("insurance")}>Insurance</button>
        <button className={tab === "legal" ? "on" : ""} onClick={() => setTab("legal")}>Lawsuits{waiting ? ` · ${waiting}` : ""}</button>
      </div>
      {tab === "insurance" ? <Insurance /> : <Lawsuits />}
    </PlaceFrame>
  );
}
