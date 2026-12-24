import { useEffect, useRef } from "react";
import { useApp, type Department } from "../../store";
import { Icon } from "../../ui/Icon";
import { storeys, type Room } from "./rooms";

const says = (r: Room) => `${r.label}: ${r.fact}${r.waits ? `, ${r.waits} waiting` : ""}`;

/** The head office cut open: one storey per group, one room per department. */
export function House() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  return (
    <nav className="of-house" aria-label="Departments">
      <div className="of-roof" aria-hidden><i /><span>{game.companyName}</span><i /></div>
      {storeys(game).map((f) => (
        <div key={f.name} className={`of-storey t-${f.tone} ${f.rooms.length === 1 ? "ground" : ""}`}>
          <small className="of-plate">{f.name}</small>
          <div className="of-rooms">
            {f.rooms.map((r) => (
              <button key={r.id} className={`of-room ${r.locked ? "dark" : ""}`} aria-label={says(r)} onClick={() => open({ kind: "office", dept: r.id })}>
                <span className="of-room-icon"><Icon name={r.icon} size={27} />{r.waits > 0 && <i className="of-wait">{r.waits}</i>}</span>
                <b>{r.label}</b><small>{r.locked && <Icon name="lock" size={11} />}{r.fact}</small>
              </button>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

/** Inside a department: the way to all others in one slim line. */
export function RoomStrip({ at }: { at: Department }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = box.current, on = el?.querySelector<HTMLElement>(".on"); if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; }, [at]);
  return (
    <div className="chips of-strip" ref={box}>
      <button onClick={() => open({ kind: "office", dept: "desk" })}><Icon name="building" size={18} />Desk</button>
      {storeys(game).map((f) => <span key={f.name} className={`of-strip-group t-${f.tone}`}>{f.rooms.map((r) => (
        <button key={r.id} className={`${r.id === at ? "on" : ""} ${r.locked ? "shut" : ""}`} aria-label={says(r)} aria-current={r.id === at ? "page" : undefined} onClick={() => open({ kind: "office", dept: r.id })}><Icon name={r.locked ? "lock" : r.icon} size={18} />{r.label}{r.waits > 0 && <i className="of-wait">{r.waits}</i>}</button>
      ))}</span>)}
    </div>
  );
}
