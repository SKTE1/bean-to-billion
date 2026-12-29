import { useState } from "react";
import type { Cents, Reason, ReportLine } from "@b2b/engine";
import type { Place } from "../../store";
import { Icon, IconTile, type Tone } from "../../ui/Icon";
import { brief, signedShort, tone } from "./parts";

/** Every company of the group by the sign it has in the report: picture, colour, page and short name. */
export const COMPANY: Record<string, [icon: string, tone: Tone, to: Place, label: string]> = {
  "☕": ["cup", "accent", { kind: "office", dept: "today" }, "Coffee"], "🍽️": ["dining", "rose", { kind: "dining" }, "Restaurants"], "🏢": ["building", "blue", { kind: "property" }, "Property"], "🏨": ["hotel", "violet", { kind: "hotels" }, "Hotels"],
  "🤖": ["ai", "teal", { kind: "ai" }, "AI lab"], "🛍️": ["cart", "rose", { kind: "stores" }, "Stores"], "🏟️": ["trophy", "blue", { kind: "sports" }, "Clubs"], "✈️": ["plane", "teal", { kind: "air" }, "Airline"], "⚡": ["bolt", "green", { kind: "energy" }, "Energy"], "🏗️": ["crane", "violet", { kind: "mega" }, "Works"], "🏭": ["factory", "gold", { kind: "industry" }, "Factories"], "🏛️": ["suit", "gold", { kind: "office", dept: "csuite" }, "Head office"],
};
type Part = { name: string; icon: string; revenue: Cents; netProfit: Cents; pnl?: ReportLine[]; usual?: Cents };
/** Four columns side by side: from a hundred on without the part behind the point. */
const tight = (t: string) => t.replace(/(\d{3})\.(\d)(?=[KMBT])/, (_, a: string, b: string) => String(Number(a) + (Number(b) >= 5 ? 1 : 0)));
const cost = (v: Cents) => (Math.abs(v) < 100 ? "–" : tight(brief(v)));

/** What every company sold, what that cost and what was left. Tap one for its own lines. */
export function Companies({ parts, between = 0, revenue, profit }: { parts: Part[]; between?: Cents; revenue: Cents; profit: Cents }) {
  const [on, open] = useState<string | null>(null), list = [...parts].sort((a, b) => (a.icon === "🏛️" ? 1 : b.icon === "🏛️" ? -1 : b.revenue - a.revenue));
  return (
    <div className="co-books" role="table" aria-label="Sales, costs and net per company">
      <div className="co-row head" role="row"><span role="columnheader">Company</span><span role="columnheader">Sales</span><span role="columnheader">Costs</span><span role="columnheader">Net</span></div>
      {list.map((p) => { const c = COMPANY[p.icon], shown = on === p.icon; return (
        <div key={p.icon} className={`co-one ${shown ? "on" : ""}`}>
          <button className="co-row" role="row" disabled={!p.pnl?.length} aria-expanded={shown} onClick={() => open(shown ? null : p.icon)}>
            <span role="cell"><IconTile name={c?.[0] ?? "building"} tone={c?.[1] ?? "muted"} size={30} /><span className="co-name"><b>{c?.[3] ?? p.name}</b>{p.usual !== undefined && <small>usually <i className={tone(p.usual)}>{tight(signedShort(p.usual))}</i></small>}</span></span><span role="cell">{cost(p.revenue)}</span><span role="cell">{cost(p.revenue - p.netProfit)}</span><b role="cell" className={tone(p.netProfit)}>{tight(signedShort(p.netProfit))}</b>
          </button>
          {shown && <div className="co-lines">{p.pnl!.map((l) => <div key={l.label} className="wr-kv"><span>{l.label}</span><b>{signedShort(l.amount)}</b></div>)}</div>}
        </div>); })}
      {between > 0 && <div className="co-row in" role="row"><span role="cell">Paid to each other</span><span role="cell">−{brief(between)}</span><span role="cell">−{brief(between)}</span><span role="cell" /></div>}
      <div className="co-row total" role="row"><span role="cell">Together</span><span role="cell">{cost(revenue)}</span><span role="cell">{cost(revenue - profit)}</span><b role="cell" className={tone(profit)}>{tight(signedShort(profit))}</b></div>
    </div>
  );
}

/** What moved the result: per company when there are several. */
export const Changes = ({ list }: { list: Reason[] }) => <>{list.map((r) => { const c = r.icon ? COMPANY[r.icon] : undefined; return <div key={r.text + (r.icon ?? "")} className="wr-kv co-change">{c ? <span><Icon name={c[0]} size={21} /><span><b>{c[3]}</b>{r.sub && <small>{r.sub}</small>}</span></span> : <span>{r.text}</span>}<b className={tone(r.amount)}>{signedShort(r.amount)}</b></div>; })}</>;
