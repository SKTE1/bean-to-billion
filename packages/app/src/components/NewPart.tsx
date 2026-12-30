import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { groupMoney, partInfo, partsAhead, tipNow, type GameState, type PartAhead, type TipId } from "@b2b/engine";
import { useApp } from "../store";
import { PART_HOW, PART_LOOK, TIPS, startMoney, type How } from "../lib/guide";
import { usdShort } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { Confetti } from "./Confetti";
import "../css/moments.css";
import "../css/guide.css";

const COLOR: Record<string, string> = { accent: "var(--accent)", gold: "var(--gold)", blue: "var(--blue)", teal: "var(--teal)", violet: "var(--violet)", green: "var(--green)", rose: "var(--rose)" };

/** How it works: three points. */
const Points = ({ how }: { how: How }) => <ul className="new-how">{how.map(([icon, text]) => <li key={text}><Icon name={icon} size={23} /><span>{text}</span></li>)}</ul>;

/** A feature that turns up later in the game: told once. */
export function NewTip({ id }: { id: TipId }) {
  const act = useApp((s) => s.act), open = useApp((s) => s.open), T = TIPS[id], box = useRef<HTMLDivElement>(null), done = () => act({ type: "tipSeen", id });
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [id]);
  return (
    <div ref={box} tabIndex={-1} key={id} className="mom mom-new" role="dialog" aria-modal="true" aria-label={`New: ${T.name}`} style={{ "--mo": COLOR[T.tone] } as CSSProperties}>
      <Confetti count={22} />
      <div className="mom-card">
        <span className="new-sign"><Icon name={T.icon} size={54} /></span>
        <small className="mom-tag">New for you</small>
        <h2>{T.name}</h2>
        <p>{T.line}</p>
        <Points how={T.how} />
        {T.place ? <><button className="btn primary" onClick={() => { done(); open(T.place!); }}>Take a look</button><button className="btn ghost" onClick={done}>Later</button></> : <button className="btn primary" onClick={done}>Good to know</button>}
      </div>
    </div>
  );
}

/** Tells about a later feature once nothing else is on the screen. */
export function Tip({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, id = useMemo(() => (ready ? tipNow(game) : null), [game, ready]), [up, setUp] = useState(false);
  useEffect(() => {
    if (!id) return setUp(false);
    const t = setInterval(() => { if (!document.querySelector(".mom")) setUp(true); }, 700);
    return () => clearInterval(t);
  }, [id]);
  return up && id ? <NewTip id={id} /> : null;
}

/** Your company is big enough for something new: what it is, and what you need to begin. */
export function NewPart() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), id = game.partsNew![0]!, d = partInfo(id), look = PART_LOOK[id], box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [id]);
  const need = startMoney(id), cash = groupMoney(game), done = () => act({ type: "partSeen" });
  return (
    <div ref={box} tabIndex={-1} key={id} className="mom mom-new" role="dialog" aria-modal="true" aria-label={`New: ${d.name}`} style={{ "--mo": COLOR[look.tone] } as CSSProperties}>
      <Confetti count={22} />
      <div className="mom-card">
        <span className="new-sign"><Icon name={look.icon} size={54} /></span>
        <small className="mom-tag">New for you</small>
        <h2>{d.name}</h2>
        <p>{d.line}</p>
        <Points how={PART_HOW[id]} />
        {need !== null && <div className="new-need"><span>To begin you need<b>{usdShort(need)}</b></span><i><u style={{ width: `${Math.max(3, Math.min(100, (cash / need) * 100))}%` }} /></i><small>{cash >= need ? "You have it. It stays yours." : `You have ${usdShort(cash)}. Save up, there is no hurry.`}</small></div>}
        <button className="btn primary" onClick={() => { done(); open(look.place); }}>Take a look</button>
        <button className="btn ghost" onClick={done}>Later</button>
      </div>
    </div>
  );
}

const goal = (p: PartAhead) => (p.worth !== undefined ? usdShort(p.worth) : `${p.cafes} cafés`);
const have = (p: PartAhead) => (p.worth !== undefined ? usdShort(p.have) : `${p.have}`);
/** One part that still comes, and how far you are. */
const Row = ({ p, first }: { p: PartAhead; first: boolean }) => (
  <div className={`road-row ${first ? "" : "far"}`}>
    <IconTile name={PART_LOOK[p.id].icon} tone={PART_LOOK[p.id].tone} size={42} />
    <span><b>{p.name}</b><small>{first ? p.line : p.worth !== undefined ? `when your company is worth ${goal(p)}` : `with ${goal(p)}`}</small>
      {first && <><i><u style={{ width: `${Math.max(3, p.share * 100)}%` }} /></i><small className="road-far">{p.worth !== undefined ? `worth ${have(p)} of ${goal(p)}` : `${have(p)} of ${goal(p)}`}</small></>}</span>
  </div>
);

/** What still comes, the nearest first. */
export function Road({ game }: { game: GameState }) {
  const all = partsAhead(game);
  if (!all.length) return null;
  return <div className="card road">{all.slice(0, 4).map((p, i) => <Row key={p.id} p={p} first={i === 0} />)}{all.length > 4 && <p className="road-more">And {all.length - 4} more after that. Keep growing.</p>}</div>;
}

/** The next thing you work towards, as one line on another page. */
export function NextPart() {
  const game = useApp((s) => s.game)!, how = useApp((s) => s.setHow), p = partsAhead(game)[0];
  return p ? (
    <button className="menu-item next-part" onClick={() => how("road")}><IconTile name={PART_LOOK[p.id].icon} tone={PART_LOOK[p.id].tone} />
      <span className="wr-mid"><b>Next: {p.name}</b><i><u style={{ width: `${Math.max(3, p.share * 100)}%` }} /></i><small>{p.worth !== undefined ? `when your company is worth ${goal(p)}, now ${have(p)}` : `with ${goal(p)}, now ${have(p)}`}</small></span><Icon name="next" size={18} className="chev" /></button>
  ) : null;
}
