import type { BoardOutcome } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";

export function Logo({ logo, size = 44 }: { logo?: { icon: string; color: string }; size?: number }) {
  const l = logo ?? { icon: "📰", color: "#9aa0aa" };
  return <span className="logo-tile" style={{ background: l.color, width: size, height: size, fontSize: size * 0.5 }}>{l.icon}</span>;
}

const ARROW = { up: "▲ Good call", flat: "＝ Flat", down: "▼ Bad call" } as const;

/** One page with every board decision of the vote: what was decided and what it did to the value. */
export function OutcomeSheet({ items }: { items: BoardOutcome[] }) {
  const setSheet = useApp((s) => s.setSheet);
  const open = useApp((s) => s.open);
  if (!items.length) return null;
  const companies = [...new Set(items.map((o) => o.company))];
  const ups = items.filter((o) => o.direction === "up").length, downs = items.filter((o) => o.direction === "down").length;
  const before = items[0]!.valueBefore, after = items.at(-1)!.valueAfter;
  const first = items[0]!;
  const target = first.companyId.startsWith("su") ? { kind: "startup" as const, startupId: first.companyId } : first.companyId.startsWith("lc") ? { kind: "listed" as const, listedId: first.companyId } : null;
  return (
    <div className="outcome list">
      <div className="outcome-top tiny">{companies.join(" · ")} board decides</div>
      <div className="row outcome-summary">
        <Logo logo={first.logo} size={56} />
        <div className="left">
          <h2 className="outcome-head small-head">{items.length} decision{items.length === 1 ? "" : "s"}</h2>
          <p className="outcome-q">{ups} good call{ups === 1 ? "" : "s"} · {downs} bad · {items.length - ups - downs} flat{companies.length === 1 && before ? ` · value ${usdShort(before)} → ${usdShort(after)}` : ""}</p>
        </div>
      </div>
      <div className="outcome-items">
        {items.map((o, i) => (
          <div key={i} className={`outcome-item ${o.direction}`} style={{ animationDelay: `${i * 0.06}s` }}>
            <div className="row between"><span className={`outcome-chip ${o.direction}`}>{ARROW[o.direction]}</span>{o.outvoted && <span className="tiny warn-text">You were outvoted</span>}</div>
            <p className="outcome-q">{o.question} <b>→ {o.choice}</b></p>
            <h3 className="outcome-item-head">{o.headline}</h3>
            <p className="outcome-body">{o.body}</p>
            <p className="outcome-votes">{o.votes}</p>
          </div>
        ))}
      </div>
      <div className="outcome-foot">
        {target && <button className="btn ghost dark" onClick={() => { setSheet(null); open(target); }}>Open {first.company}</button>}
        <button className="btn blue grow" onClick={() => setSheet(null)}>Continue</button>
      </div>
    </div>
  );
}
