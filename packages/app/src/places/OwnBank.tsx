import { OWNER_COVENANT, OWN_BANK_STEPS, ownBank } from "@b2b/engine";
import { useApp } from "../store";
import { usd0, usdShort, weekly } from "../lib/format";
import { IconTile } from "../ui/Icon";
import { BankPerk } from "./BuildPay";

const pc = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;

/** A stake in a listed bank: how far you are, what the next step brings, and whether it is worth it. */
export function OwnBank() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const o = ownBank(game);
  if (!o) return null;
  const good = o.yearNow > 0;
  return (
    <div className="card own-bank">
      <div className="row"><IconTile name="bank" size={42} tone="gold" />
        <div className="grow"><strong>Own a bank</strong><div className="small muted">You have {pc(o.stake, o.stake > 0 && o.stake < 0.1 ? 1 : 0)} of {o.co.name}</div></div>
        {o.on && <span className="badge good">Your loans are here</span>}
      </div>
      <div className="lines"><BankPerk title="It pays 60% of what you build" /></div>
      <div className="own-steps">
        {OWN_BANK_STEPS.map((t, i) => { const from = OWN_BANK_STEPS[i - 1]?.stake ?? 0, f = Math.max(0, Math.min(1, (o.stake - from) / (t.stake - from))); return (
          <div key={t.stake} className={f >= 1 ? "got" : ""}><span className="own-bar"><i style={{ width: `${f * 100}%` }} /></span><b>−{pc(t.cut)}</b><small>from {pc(t.stake, 0)}</small><small>{t.label}</small></div>
        ); })}
      </div>
      <p className="small">{o.step ? <>All your companies borrow <b>{pc(o.step.cut)}</b> cheaper, also on loans that already run.</> : <>From {pc(OWN_BANK_STEPS[0].stake, 0)} your companies borrow cheaper, also on loans that already run.</>} The supervisor watches loans to owners: audits every week, and you may owe {OWNER_COVENANT}× your yearly earnings instead of 4×.</p>
      {o.step && (
        <div className="kv">
          <span>You owe in total</span><b>{usd0(o.debt)}</b>
          <span>Audits</span><b>{usd0(o.step.audit)} a week</b>
          <span>{o.on ? "This brings you" : "It would bring you"}</span><b className={good ? "pos" : "neg"}>{good ? "+" : "−"}{usd0(Math.abs(weekly(o.yearNow)))} a week</b>
          {o.on && o.costs > 0 && <><span>Saved so far, minus audits</span><b className={o.saved >= o.costs ? "pos" : "neg"}>{o.saved >= o.costs ? "+" : "−"}{usd0(Math.abs(o.saved - o.costs))}</b></>}
        </div>
      )}
      {o.next && <p className="tiny muted">Next step: {pc(o.next.stake, 0)} costs about {usdShort(o.nextPrice)} more in shares and gives −{pc(o.next.cut)}. With audits of {usd0(o.next.audit)} a week it pays from {usdShort(o.breakEven(o.next))} of debt.{o.needsSeat && " You need a seat on the board to go above 15%."}</p>}
      <div className="row bank-acts">
        {o.step && (o.on
          ? <button className="btn small grow" onClick={() => act({ type: "bankPerk", on: false })}>Back to City Bank</button>
          : <button className="btn small grow" onClick={() => act({ type: "bankPerk", on: true })}>Move my loans<span className="btn-sub">{o.fee > 0 ? `${usd0(o.fee)} once` : "free, you owe nothing"}</span></button>)}
        {o.next && <button className="btn small grow" onClick={() => open({ kind: "listed", listedId: o.co.id })}>Buy shares</button>}
      </div>
      {o.step && !o.on && !good && <p className="tiny neg">You owe too little: the audits cost more than you save.</p>}
    </div>
  );
}
