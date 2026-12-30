import { useState, type ReactNode } from "react";
import { trophies, weekToDate, wishNow, type Trophy, type YearPage } from "@b2b/engine";
import { Crest } from "../../components/Crest";
import { useApp } from "../../store";
import { Icon } from "../../ui/Icon";
import { You } from "../../ui/You";
import { usdShort } from "../parts";
import "../../css/trophies.css";

const hash = (t: string) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** A cup in one of three shapes, always the same one for the same competition, with the badge of the club on it. */
export function Cup({ t, size = 64 }: { t?: Trophy; size?: number }) {
  const k = t ? (t.big ? 3 : hash(t.head) % 3) : 0, gold = !t || t.big || hash(t.head) % 4 !== 1, a = gold ? "#f3c452" : "#d9dee6", b = gold ? "#c98a26" : "#97a2b3";
  const cup = [
    <><path d="M14 8h28v12c0 11-6 17-14 17S14 31 14 20z" fill={a} /><path d="M14 11H7c0 9 3 14 9 15M42 11h7c0 9-3 14-9 15" fill="none" stroke={b} strokeWidth="3" /><path d="M25 37h6v9h-6z" fill={b} /></>,
    <><path d="M16 6h24l-3 24c-1 6-4 8-9 8s-8-2-9-8z" fill={a} /><path d="M25 38h6v8h-6z" fill={b} /><path d="M13 6h30v4H13z" fill={b} /></>,
    <><path d="M11 12c0-3 34-3 34 0 0 13-6 23-17 23S11 25 11 12z" fill={a} /><ellipse cx="28" cy="11" rx="17" ry="4" fill={b} /><path d="M26 34h4l2 12h-8z" fill={b} /></>,
    <><path d="M15 4h26c2 9-1 15-5 21l-3 15H23l-3-15C16 19 13 13 15 4z" fill={a} /><path d="M15 6C3 4 3 24 20 27M41 6c12-2 12 18-5 21" fill="none" stroke={b} strokeWidth="3.500" /><path d="M23 40h10v6H23z" fill={b} /></>,
  ][k];
  return (
    <svg className={`tr-cup ${t ? "" : "ghost"}`} viewBox="0 0 56 62" width={size} height={size * 1.1} aria-hidden>{cup}<path d="M31 8c4 0 7 0 8 1-1 9-2 15-7 21 1-8 1-14-1-22z" fill="#fff" opacity=".28" /><path d="M16 46h24v5H16z" fill={b} /><path d="M12 51h32v10H12z" fill="#5d3b2a" /></svg>
  );
}
const KIND: Partial<Record<Trophy["kind"], { icon: string; tone: string }>> = {
  verdict: { icon: "gavel", tone: "caramel" }, exit: { icon: "handshake", tone: "green" }, bell: { icon: "bell", tone: "gold" }, ribbon: { icon: "scissors", tone: "rose" }, model: { icon: "ai", tone: "violet" }, year: { icon: "check", tone: "teal" },
  rival: { icon: "swords", tone: "accent" }, monument: { icon: "monument", tone: "caramel" }, worth: { icon: "medal", tone: "gold" }, rich: { icon: "crown", tone: "gold" }, crown: { icon: "crown", tone: "gold" }, crisis: { icon: "world", tone: "blue" },
};
/** Shelves with so many things next to each other, and one more tap for the rest. */
function Shelves({ list, first, children }: { list: ReactNode[]; first: number; children?: ReactNode }) {
  const [all, show] = useState(false), seen = all ? list : list.slice(0, first), rows = Array.from({ length: Math.ceil(seen.length / 4) }, (_, i) => seen.slice(i * 4, i * 4 + 4));
  return <div className="tr-case">{rows.map((r, i) => <div key={i} className="tr-shelf">{r}</div>)}{children}{list.length > first && !all && <button className="tr-more" onClick={() => show(true)}>Show all {list.length}</button>}</div>;
}

/** The trophy room: cups in the cabinet, covers and years on the wall, and what the business brought home. */
export function TrophyRoom() {
  const game = useApp((s) => s.game)!, all = trophies(game), [sel, pick] = useState<string | null>(null), wish = wishNow(game), years = [...(game.years ?? [])].reverse();
  const cups = all.filter((t) => t.kind === "cup"), covers = all.filter((t) => t.kind === "cover"), rest = all.filter((t) => t.kind !== "cup" && t.kind !== "cover"), key = (t: Trophy) => `${t.kind}:${t.week}:${t.head}:${t.club ?? ""}`, on = all.find((t) => key(t) === sel), y = years.find((p) => `year:${p.year}` === sel);
  const tap = (k: string) => pick(sel === k ? null : k);
  return (
    <div className="tr">
      {wish && <section className={`tr-wish ${wish.done ? "ok" : ""}`}><Icon name={wish.done ? "check" : "target"} size={34} /><span><small>What you want from {wish.year}</small><b>{wish.goal.label}</b><small>{wish.text}</small></span></section>}
      <h3>Cups{cups.length > 0 && <em>{cups.length}</em>}</h3>
      {cups.length ? <Shelves first={8} list={cups.map((t) => <button key={key(t)} className={sel === key(t) ? "on" : ""} onClick={() => tap(key(t))} aria-label={`${t.head}, ${t.club}`}><Cup t={t} size={t.big ? 70 : 60} /><Crest name={t.club ?? ""} color={t.color} size={24} /></button>)} />
        : <div className="tr-case"><div className="tr-shelf">{[0, 1, 2, 3].map((i) => <span key={i}><Cup size={60} /></span>)}</div><p>Empty for now. A club of yours can change that.</p></div>}
      {(covers.length > 0 || years.length > 0) && <><h3>On the wall</h3>
        <div className="tr-wall">
          {covers.map((t) => <button key={key(t)} className={`tr-frame ${sel === key(t) ? "on" : ""}`} onClick={() => tap(key(t))}><span className="tr-cover"><i>The Ladder</i><You size={92} /><b>{t.head}</b></span></button>)}
          {years.map((p) => <button key={p.year} className={`tr-frame ${sel === `year:${p.year}` ? "on" : ""}`} onClick={() => tap(`year:${p.year}`)}><span className="tr-year"><strong>{p.year}</strong><b>{p.head}</b></span></button>)}
        </div></>}
      <h3>From the business{rest.length > 0 && <em>{rest.length}</em>}</h3>
      {rest.length ? <Shelves first={12} list={rest.map((t) => { const k = KIND[t.kind]!; return <button key={key(t)} className={`tr-thing ${sel === key(t) ? "on" : ""}`} onClick={() => tap(key(t))}><i style={{ color: `var(--${k.tone})`, background: `color-mix(in srgb, var(--${k.tone}) 22%, #fffaf0)` }}><Icon name={k.icon} size={34} /></i><small>{t.head}</small></button>; })} />
        : <div className="tr-case"><p>Win a case, beat a rival or cut a ribbon, and it stands here.</p></div>}
      {(on || y) && <div className="tr-note" role="status"><button className="tr-x" onClick={() => pick(null)} aria-label="Close"><Icon name="close" size={16} /></button>{on ? <>{on.kind === "cup" ? <Crest name={on.club ?? ""} color={on.color} size={44} /> : <Icon name={on.kind === "cover" ? "paper" : KIND[on.kind]!.icon} size={38} />}<span><b>{on.head}</b><small>{on.sub}</small><small>{on.kind === "rich" ? "" : weekToDate(on.week)}</small></span></> : <><Icon name="calendar" size={38} /><span><b>{y!.year}: {y!.head}</b><small>{about(y!)}</small></span></>}</div>}
    </div>
  );
}
const about = (y: YearPage) => `${usdShort(y.profit)} a week, and worth ${usdShort(y.worth)} at the end${y.cups.length ? `. ${y.cups.length} cup${y.cups.length === 1 ? "" : "s"}` : ""}`;
