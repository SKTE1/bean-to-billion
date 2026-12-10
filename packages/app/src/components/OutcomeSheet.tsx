import { useState } from "react";
import type { BoardOutcome } from "@b2b/engine";
import { useApp } from "../store";

export function Logo({ logo, size = 44 }: { logo?: { icon: string; color: string }; size?: number }) {
  const l = logo ?? { icon: "📰", color: "#9aa0aa" };
  return <span className="logo-tile" style={{ background: l.color, width: size, height: size, fontSize: size * 0.5 }}>{l.icon}</span>;
}

const ARROW = { up: "▲ Good call", flat: "＝ Flat", down: "▼ Bad call" } as const;

/** Full-screen cards, one per board decision: what was decided and what it did to the value. */
export function OutcomeSheet({ items }: { items: BoardOutcome[] }) {
  const setSheet = useApp((s) => s.setSheet);
  const open = useApp((s) => s.open);
  const [i, setI] = useState(0);
  const o = items[i];
  if (!o) return null;
  const next = () => (i + 1 < items.length ? setI(i + 1) : setSheet(null));
  const target = o.companyId.startsWith("su") ? { kind: "startup" as const, startupId: o.companyId } : o.companyId.startsWith("lc") ? { kind: "listed" as const, listedId: o.companyId } : null;
  return (
    <div className="outcome" key={i}>
      <div className="outcome-top tiny">{o.company} board decides{items.length > 1 ? ` · ${i + 1} of ${items.length}` : ""}</div>
      <div className="outcome-ring"><span className="outcome-line" /><Logo logo={o.logo} size={96} /></div>
      <span className={`outcome-chip ${o.direction}`}>{ARROW[o.direction]}</span>
      <h2 className="outcome-head">{o.headline}</h2>
      <p className="outcome-q">{o.question}</p>
      <p className="outcome-body">{o.body}</p>
      <p className="outcome-votes">{o.votes}</p>
      {o.outvoted && <p className="outcome-votes warn-text">You were outvoted.</p>}
      <div className="outcome-foot">
        {target && <button className="btn ghost dark" onClick={() => { setSheet(null); open(target); }}>Open {o.company}</button>}
        <button className="btn blue grow" onClick={next}>{i + 1 < items.length ? "Next" : "Continue"}</button>
      </div>
    </div>
  );
}
