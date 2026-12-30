import { useEffect, useState, type ReactNode } from "react";
import { groupMoney } from "@b2b/engine";
import { type Cents } from "@b2b/engine";
import { Toggle } from "../components/ShopCards";
import { usd0, usdShort as short } from "../lib/format";
import { useApp } from "../store";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";

/** Building blocks of the pages of companies and institutions. */

/** Whole dollars when small, then "$4.8M" and "$250K" (never "$250.0K"). */
export const usdShort = (c: Cents) => (Math.abs(c) < 1_000_000 ? usd0(Math.round(c)) : short(Math.round(c)).replace(/\.0(?=[KMB])/, ""));
export const signed = (c: Cents) => `${c > 0 ? "+" : ""}${usdShort(c)}`;
export const goodBad = (v: number) => (v > 0 ? "pos" : v < 0 ? "neg" : "");
export const plain = (name: string) => name.replace(/[.\s]+$/, "");
/** Words of the engine as a sentence: a capital first and a full stop. */
export const sentence = (t: string) => (t ? t[0]!.toUpperCase() + t.slice(1).replace(/\.?\s*$/, ".") : t);
/** How long somebody works for you. */
export const tenure = (weeks: number) => `${weeks < 104 ? plural(weeks, "week") : plural(Math.floor(weeks / 52), "year")} here`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export interface Figure { label: string; value: ReactNode; sub?: ReactNode; tone?: string }
/** The state in one look: two or three big figures on a tinted panel. */
export function Glance({ items, tone = "gold", children }: { items: Figure[]; tone?: Tone; children?: ReactNode }) {
  return (
    <div className={`pg-over t-${tone}`} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(min-content, 1fr))` }}>
      {items.map((x) => <div key={x.label}><small>{x.label}</small><b className={x.tone} data-long={(items.length > 2 && typeof x.value === "string" && x.value.length > 7) || undefined}>{x.value}</b>{x.sub !== undefined && <small>{x.sub}</small>}</div>)}
      {children && <div className="pg-more">{children}</div>}
    </div>
  );
}

/** A row: picture, name with a line under it, value. Tappable with `onClick`. */
export function Item({ icon, tone = "accent", pic, title, sub, right, note, noteTone = "muted", onClick, children }: {
  icon?: string; tone?: Tone; /** Instead of an icon. */ pic?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode; note?: ReactNode; noteTone?: string; onClick?: () => void; /** After the value: a button or switch. */ children?: ReactNode;
}) {
  const inside = <>
    {pic ?? (icon && <IconTile name={icon} tone={tone} />)}
    <span className="grow"><b>{title}</b>{sub && <small className="muted">{sub}</small>}</span>
    {(right !== undefined || note !== undefined) && <span className="right"><b>{right}</b>{note !== undefined && <small className={noteTone}>{note}</small>}</span>}
    {children}{onClick && <Icon name="next" size={16} className="chev" />}
  </>;
  return onClick ? <button className="plain line" onClick={onClick}>{inside}</button> : <div className="line">{inside}</div>;
}

/** In a list: builders are busy here, with what and for how long. */
export const Works = ({ word, weeksLeft, paused }: { word: string; weeksLeft: number; paused?: boolean }) => (
  <span className={`pg-works ${paused ? "neg" : ""}`}><Icon name={paused ? "warning" : "hammer"} size={14} />{paused ? `${word} stopped` : `${word}: ${plural(weeksLeft, "week")}`}</span>
);

/** For what you can't take back: the first tap asks, the second does it. A quick double tap counts once, and after a while the button asks again. */
export function SureButton({ children, yes, onYes, className = "btn small ghost", disabled, label }: { children: ReactNode; yes: ReactNode; onYes: () => void; className?: string; disabled?: boolean; label?: string }) {
  const [at, setAt] = useState(0);
  useEffect(() => { if (!at) return; const t = setTimeout(() => setAt(0), 6000); return () => clearTimeout(t); }, [at]);
  return <button className={at ? "btn small danger" : className} disabled={disabled} aria-label={at ? undefined : label} data-sure={at ? "" : undefined} onClick={() => { if (!at) setAt(Date.now()); else if (Date.now() - at > 500) { setAt(0); onYes(); } }}>{at ? yes : children}</button>;
}

/** Label and value, one under the other. */
export const Facts = ({ rows }: { rows: ([ReactNode, ReactNode, string?] | false | null | undefined)[] }) => (
  <div className="kv">{rows.map((r, i) => r && <Pair key={i} k={r[0]} v={r[1]} tone={r[2]} />)}</div>
);
const Pair = ({ k, v, tone }: { k: ReactNode; v: ReactNode; tone?: string }) => <><span>{k}</span><b className={tone}>{v}</b></>;

/** Title of a card with an icon and something at the end. */
export const Head = ({ icon, tone, children, end }: { icon: string; tone?: Tone; children: ReactNode; end?: ReactNode }) => (
  <div className="pg-head"><IconTile name={icon} tone={tone} size={32} /><strong className="grow">{children}</strong>{end}</div>
);
/** Someone else decides this. */
export const By = ({ children }: { children: ReactNode }) => <span className="lock-chip"><Icon name="lock" size={12} /> {children}</span>;

export const Empty = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) => (
  <div className="card empty"><IconTile name={icon} size={52} tone="muted" /><b>{title}</b>{children && <span>{children}</span>}</div>
);

/** A share of a circle with a number in it: skill, score, how full. */
export function Ring({ value, size = 44, tone, label }: { /** 0..100 */ value: number; size?: number; tone?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value)), c = 2 * Math.PI * 19;
  return (
    <span className="pg-ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v)} of 100`}>
      <svg viewBox="0 0 44 44" width={size} height={size}>
        <circle cx="22" cy="22" r="19" fill="none" stroke="color-mix(in srgb, var(--text) 10%, var(--surface))" strokeWidth="4" />
        <circle cx="22" cy="22" r="19" fill="none" stroke={tone ?? (v >= 70 ? "var(--pos)" : v < 35 ? "var(--neg)" : "var(--caramel)")} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 22 22)" />
      </svg><b>{Math.round(value)}</b>
    </span>
  );
}

/** Someone who works for you or wants to: face, skill, what they cost, and buttons under it. */
export function Person({ name, role, star, skill, sub, pay, children }: { name: string; role: string; star?: boolean; skill: number; sub?: ReactNode; pay: Cents; children?: ReactNode }) {
  return (
    <div className="pg-person">
      <Portrait name={name} role={role} size={46} />
      <span className="grow"><b>{name}{star && <Icon name="star" size={15} className="warn-text" />}</b><small className="muted">{sub && <>{sub} · </>}{usd0(pay)} a week</small></span>
      <Ring value={skill * 100} size={38} label={`Skill ${Math.round(skill * 100)} of 100`} />
      {children && <div className="pg-acts">{children}</div>}
    </div>
  );
}

export interface Pick<T> { id: T; label: string; icon?: string; sub?: ReactNode; tone?: Tone; subTone?: string; off?: boolean }
/** One of a few options, each on its own tile. */
export function Picks<T extends string | number>({ value, options, onPick, cols = options.length }: { value: T | null; options: Pick<T>[]; onPick: (v: T) => void; cols?: number }) {
  return (
    <div className="pg-picks" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {options.map((o) => <button key={o.id} className={value === o.id ? "on" : ""} aria-pressed={value === o.id} disabled={o.off} onClick={() => onPick(o.id)}>
        {o.icon && <IconTile name={o.icon} tone={o.tone} size={34} />}<b>{o.label}</b>{o.sub && <small className={o.subTone}>{o.sub}</small>}</button>)}
    </div>
  );
}

/** The switch between the parts of a page. */
export function Tabs<T extends string>({ value, options, onPick }: { value: T; options: [T, string, ReactNode?][]; onPick: (v: T) => void }) {
  return <div className="seg pg-tabs">{options.map(([id, name, sub]) => <button key={id} className={value === id ? "on" : ""} aria-pressed={value === id} onClick={() => onPick(id)}>{name}{sub !== undefined && <small>{sub}</small>}</button>)}</div>;
}
/** A small switch between words. */
export function Seg<T extends string | number>({ value, options, onPick, label, off }: { value: T; options: [T, string][]; onPick: (v: T) => void; label?: string; off?: boolean }) {
  return <div className="pg-seg">{label && <small className="muted">{label}</small>}<div className="seg small">{options.map(([v, l]) => <button key={String(v)} className={value === v ? "on" : ""} aria-pressed={value === v} disabled={off} onClick={() => onPick(v)}>{l}</button>)}</div></div>;
}

/** A setting: name, what it does, and the control at the end. */
export const Setting = ({ title, sub, icon, children }: { title: ReactNode; sub?: ReactNode; icon?: string; children: ReactNode }) => (
  <div className="line">{icon && <IconTile name={icon} tone="muted" />}<span className="grow"><b>{title}</b>{sub && <small className="muted">{sub}</small>}</span>{children}</div>
);

/** How strong something is, as a bar with a word. */
export const Bar = ({ label, value, word, tone, color }: { label: ReactNode; /** 0..1 */ value: number; word: ReactNode; tone?: string; color?: string }) => (
  <div className="pg-bar"><span>{label}</span><i><u style={{ width: `${Math.max(3, Math.min(100, value * 100))}%`, background: color }} /></i><b className={tone}>{word}</b></div>
);

export const yearsBack = (years: number) => (Number.isFinite(years) && years < 50 ? `back in ${plural(Math.max(1, Math.round(years)), "year")}` : "never paid back");
export const DEMAND_TONE = { "Very high": "pos", High: "pos", Medium: "warn-text", Low: "neg" } as const;
const DEMAND_FILL = { "Very high": "var(--pos)", High: "var(--pos)", Medium: "var(--caramel)", Low: "var(--neg)" } as const;
export const DemandBar = ({ label, d }: { label: ReactNode; d: { score: number; label: keyof typeof DEMAND_TONE } }) => <Bar label={label} value={d.score / 1.5} word={d.label} tone={DEMAND_TONE[d.label]} color={DEMAND_FILL[d.label]} />;

export interface Alert { icon: string; tone: Tone; title: ReactNode; sub: ReactNode; go?: () => void }
/** What needs the player now. Nothing to do = nothing shown. */
export const Alerts = ({ list }: { list: (Alert | false | null | undefined)[] }) => {
  const some = list.filter((x): x is Alert => !!x);
  return some.length ? <div className="card lines pg-alerts">{some.slice(0, 4).map((a, i) => <Item key={i} icon={a.icon} tone={a.tone} title={a.title} sub={a.sub} onClick={a.go} />)}</div> : null;
};

/** Which of your executives look after this company too. */
type Chief = "coo" | "cmo" | "chro";
export const crewCount = (ex: Partial<Record<string, unknown>> | undefined, roles: Chief[]) => { const n = roles.filter((r) => ex?.[r]).length; return n ? plural(n, "chief") : "just you"; };
export function CrewCard({ duties }: { duties: Partial<Record<Chief, string>> }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), ex = game.executives ?? {};
  const list = (Object.keys(duties) as (keyof typeof duties)[]).filter((k) => ex[k]);
  if (!list.length) return <div className="card lines"><Item icon="suit" tone="blue" title="You run it all yourself" sub="Executives at your head office would take over prices and hiring" onClick={() => open({ kind: "office", dept: "csuite" })} /></div>;
  return <div className="card lines">{list.map((k) => <Item key={k} pic={<Portrait name={ex[k]!.name} role={k} size={40} />} title={ex[k]!.name} sub={duties[k]} right={<span className="badge quiet">{k.toUpperCase()}</span>} />)}</div>;
}

export interface Need { label: string; have: number; want: number; show: (v: number) => string }
/** A business you don't have yet: what it brings, how far you are, and the start. */
export function StartCompany({ icon, tone, headline, promises, needs, why, need, suffix, hint, onStart }: {
  icon: string; tone: Tone; headline: string; promises: [icon: string, title: string, text: string][]; needs: Need[]; /** Why not yet. */ why: string | null; /** What must be on the balance; it stays yours. */ need: Cents; suffix: string; hint: string; onStart: (name: string) => void;
}) {
  const game = useApp((s) => s.game)!, co = game.entities[game.mainCompanyId]!, cash = groupMoney(game);
  const [name, setName] = useState(`${plain(co.name)} ${suffix}`);
  return (
    <section className="stack">
      <Promise icon={icon} tone={tone} headline={headline} promises={promises} />
      {why ? <NeedsCard needs={needs} /> : (
        <div className="card">
          <strong>Your new company</strong>
          <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></label>
          <p className="small muted">It pays from the one balance of your group, so you don't have to put money in. {hint}</p>
          <button className="btn primary" disabled={cash < need || !name.trim()} onClick={() => onStart(name)}>Start {name}<span className="btn-sub">{cash < need ? `You need ${usdShort(need)} on your balance, you have ${usdShort(cash)}` : "Starting is free"}</span></button>
        </div>
      )}
    </section>
  );
}

/** What a place will bring you. */
export const Promise = ({ icon, tone, headline, promises }: { icon: string; tone: Tone; headline: string; promises: [icon: string, title: string, text: string][] }) => (
  <div className={`pg-promise t-${tone}`}>
    <div className="pg-promise-top"><h3>{headline}</h3><Icon name={icon} size={92} /></div>
    {promises.map(([i, t, x]) => <Item key={t} icon={i} tone={tone} title={t} sub={x} />)}
  </div>
);
/** How far you are on the way to something. */
export const NeedsCard = ({ needs, title = "What you need first", children }: { needs: Need[]; title?: string; children?: ReactNode }) => (
  <div className="card"><Head icon="target" tone="gold">{title}</Head>
    {needs.map((n) => { const ok = n.have >= n.want; return <div key={n.label} className="pg-need"><span>{n.label}</span><b className={ok ? "pos" : ""}>{ok && <Icon name="check" size={15} />}{n.show(n.have)} <small className="muted">of {n.show(n.want)}</small></b><i><u style={{ width: `${Math.max(2, Math.min(100, (n.have / n.want) * 100))}%` }} /></i></div>; })}
    {children}
  </div>
);
