import type { ReactNode } from "react";
import { type CityId, type GameState, type Shop } from "@b2b/engine";
import { Icon, IconTile, type Tone } from "../../ui/Icon";
import { Portrait } from "../../ui/Portrait";

export { brief, change, Fold, minus, Section, signed, signedShort, tone, WeekBars } from "../../components/report/parts";

export const shortName = (game: GameState, s: Shop) => s.name.replace(`${game.companyName} · `, "");
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const weeks = (n: number) => plural(n, "week");

/** The state of a department in one look: one big figure, what it means, and at most three more. */
export function Look({ tone = "gold", icon, label, value, note, facts, children }: { tone?: Tone; icon: string; label: string; value: ReactNode; note?: ReactNode; facts?: [value: ReactNode, label: string][]; children?: ReactNode }) {
  return (
    <div className={`of-look t-${tone}`}>
      <div className="of-look-top"><div><small>{label}</small><b className="of-big">{value}</b></div><span className="of-emblem" aria-hidden><Icon name={icon} size={46} /></span></div>
      {note && <p>{note}</p>}
      {children}
      {!!facts?.length && <div className="of-facts">{facts.map(([v, l]) => <div key={l}><b>{v}</b><small>{l}</small></div>)}</div>}
    </div>
  );
}

/** Label and value on one line. */
export const KV = ({ k, v, className = "" }: { k: ReactNode; v: ReactNode; className?: string }) => <div className={`wr-kv ${className}`}><span>{k}</span><b>{v}</b></div>;

/** Label with something to set at the end of the line. */
export const Setting = ({ name, note, off, children }: { name: ReactNode; note?: ReactNode; off?: boolean; children: ReactNode }) => (
  <div className={`of-set ${off ? "off" : ""}`}><span className="wr-mid"><b>{name}</b>{note && <small>{note}</small>}</span>{children}</div>
);

/** Why this is not open yet, and where to go for it. */
export function Locked({ text, action, onClick }: { text: ReactNode; action?: string; onClick?: () => void }) {
  return <div className="of-locked"><IconTile name="lock" tone="muted" size={40} /><span className="grow">{text}</span>{action && <button className="mini dark" onClick={onClick}>{action}</button>}</div>;
}

export const Bar = ({ v, tone }: { v: number; tone?: string }) => <span className="meter"><span style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: tone }} /></span>;

/** Candidates for one chair, side by side. */
export function Compare({ people, role, onHire }: { people: { id: string; name: string; skill: number; facts: [value: string, label: string][]; note?: string; off?: boolean }[]; role: string; onHire: (id: string) => void }) {
  return (
    <div className="of-compare" style={{ gridTemplateColumns: `repeat(${people.length}, minmax(0, 1fr))` }}>
      {people.map((c) => (
        <div key={c.id}>
          <Portrait name={c.name} role={role} size={58} /><b>{c.name}</b>
          <span className="of-skill"><Bar v={c.skill} /><b>{Math.round(c.skill * 100)}</b></span>
          {c.facts.map(([v, l]) => <span key={l}><strong>{v}</strong><small>{l}</small></span>)}
          <button className="mini dark" disabled={c.off} aria-label={`Hire ${c.name}`} onClick={() => onHire(c.id)}>Hire</button>
          {c.note && <small>{c.note}</small>}
        </div>
      ))}
    </div>
  );
}

/** Cafés per city, the biggest group first. */
export function byCity(shops: Shop[]): { city: CityId; list: Shop[] }[] {
  const m = new Map<CityId, Shop[]>();
  for (const s of shops) m.set(s.city, [...(m.get(s.city) ?? []), s]);
  return [...m].map(([city, list]) => ({ city, list })).sort((a, b) => b.list.length - a.list.length);
}

/** How long a plan needs to earn its money back: "7 months", "1.8 years". */
export const payback = (w: number | null | undefined) => (!w ? "never" : w > 78 ? `${(w / 52).toFixed(1)} years` : plural(Math.max(1, Math.round(w / 4.3)), "month"));
/** How sure the advisor is of a plan. */
export const Sure = ({ c }: { c: "low" | "medium" | "high" }) => <span className="of-sure" data-c={c}><i /><i /><i /><small>{c === "high" ? "sure" : c === "medium" ? "fairly sure" : "a guess"}</small></span>;
