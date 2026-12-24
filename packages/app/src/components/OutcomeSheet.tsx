import type { BoardOutcome } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { Icon } from "../ui/Icon";
import { SheetBar } from "./SheetBar";

export function Logo({ logo, size = 44 }: { logo?: { icon: string; color: string }; size?: number }) {
  const l = logo ?? { icon: "news", color: "#7d7468" };
  return <span className="logo-tile" style={{ background: l.color, width: size, height: size, fontSize: size * 0.5 }}><Icon name={l.icon} size={Math.round(size * 0.58)} /></span>;
}

const CALL = { up: { tone: "good", icon: "up", text: "Good call" }, flat: { tone: "quiet", icon: "minus", text: "No change" }, down: { tone: "warn", icon: "down", text: "Bad call" } } as const;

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
  const done = () => setSheet(null);
  return (
    <div className="sheet-backdrop" onClick={done}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="The board decided" subtitle={companies.join(" · ")} onClose={done} />
        <div className="outcome-hero">
          <Logo logo={first.logo} size={60} />
          <div><h2>{items.length} decision{items.length === 1 ? "" : "s"}</h2>{companies.length === 1 && !!before && <p>Value {usdShort(before)}, now {usdShort(after)}</p>}</div>
        </div>
        <div className="tally"><div className="up"><b>{ups}</b><small>good</small></div><div><b>{items.length - ups - downs}</b><small>no change</small></div><div className="down"><b>{downs}</b><small>bad</small></div></div>
        {items.map((o, i) => (
          <div key={i} className="card outcome-item">
            <div className="row between"><span className={`badge ${CALL[o.direction].tone}`}><Icon name={CALL[o.direction].icon} size={12} />{CALL[o.direction].text}</span>{o.outvoted && <span className="tiny warn-text">You were outvoted</span>}</div>
            <h3>{o.headline}</h3>
            <p>{o.body}</p>
            <div className="divider" />
            <p className="muted">{o.question} <b className="you-text">{o.choice}</b></p>
            <p className="tiny muted">{o.votes}</p>
          </div>
        ))}
        <div className="sheet-foot row">
          {target && <button className="btn ghost" onClick={() => { done(); open(target); }}>Open {first.company}</button>}
          <button className="btn primary" onClick={done}>Continue</button>
        </div>
      </div>
    </div>
  );
}
