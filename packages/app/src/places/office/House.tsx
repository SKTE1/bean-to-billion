import { useState } from "react";
import { TowerLobby, TowerRoof } from "../../components/OfficeParts";
import { useApp, type Department } from "../../store";
import { Icon } from "../../ui/Icon";
import { Portrait } from "../../ui/Portrait";
import { RoomArt } from "./RoomArt";
import { floorsOf, isSmall, SMALL_FLOORS, type Floor } from "./rooms";

/** The floor you were on last, so that coming back from a room shows it again. */
let lastFloor: string | null = null;

const Wait = ({ n }: { n: number }) => (n > 0 ? <i className="of-wait" aria-label={`${n} waiting`}>{n}</i> : null);

/** The head office cut open. Tap a floor to see its rooms. */
export function House() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [shown, setShown] = useState<string | null>(lastFloor), small = isSmall(game);
  const floors = floorsOf(game).filter((f) => !small || SMALL_FLOORS.includes(f.id));
  const tap = (f: Floor) => { const only = f.rooms.length === 1 ? f.rooms[0]! : null; lastFloor = only || shown === f.id ? null : f.id; if (only) open({ kind: "office", dept: only.id }); else setShown(lastFloor); };
  return (
    <nav className="tower house" aria-label="Your head office">
      {small ? <svg className="house-next" viewBox="0 0 360 74" aria-hidden><path d="M24 74V14M92 74V14M180 74V14M268 74V14M336 74V14M18 20h324M18 48h324" stroke="var(--of-ghost)" strokeWidth={3} strokeLinecap="round" /><path d="M24 48l68-28M180 20l88 28" stroke="var(--of-ghost)" strokeWidth={2} /><path d="M100 46V32h22v14zM126 46V36h22v10z" fill="var(--caramel)" opacity={.75} /><path d="M284 47l4-15h8l4 15" fill="none" stroke="var(--accent)" strokeWidth={2.500} strokeLinejoin="round" /></svg> : <TowerRoof />}
      <div className="tower-body">
        {small && <p className="house-soon">More floors come with your first café</p>}
        {floors.map((f) => { const on = shown === f.id, only = f.rooms.length === 1; return (
          <div key={f.id} className={`tower-floor ${on ? "open" : ""}`}>
            <button onClick={() => tap(f)} aria-expanded={only ? undefined : on}>
              <RoomArt rooms={f.rooms} />
              {f.id === "desk" && <Portrait name={game.playerName || "You"} role="player" size={50} />}
              <span className="tower-tag"><b>{f.name}</b><small>{f.line}</small><Wait n={f.waits} /><Icon name="next" size={18} /></span>
            </button>
            {on && !only && <div className={`house-rooms n${f.rooms.length}`}>{f.rooms.map((r) => (
              <button key={r.id} onClick={() => open({ kind: "office", dept: r.id })}><RoomArt rooms={[r]} width={f.rooms.length === 2 ? 122 : 112} /><span><b>{r.label}</b><small>{r.fact}</small></span><Wait n={r.waits} /></button>
            ))}</div>}
          </div>
        ); })}
      </div>
      <TowerLobby />
    </nav>
  );
}

/** Inside a room: the two or three rooms of the same floor. */
export function Neighbours({ at }: { at: Department }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), rooms = floorsOf(game).find((f) => f.rooms.some((r) => r.id === at))?.rooms ?? [];
  if (rooms.length < 2) return null;
  return <div className="seg of-near" role="group" aria-label="Rooms on this floor">{rooms.map((r) => <button key={r.id} className={r.id === at ? "on" : ""} aria-pressed={r.id === at} onClick={() => open({ kind: "office", dept: r.id })}><span>{r.label}{r.id !== at && <Wait n={r.waits} />}</span></button>)}</div>;
}
