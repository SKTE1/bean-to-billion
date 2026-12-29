import { useEffect, useRef, useState } from "react";
import { CRISES, partsAhead, skyNow } from "@b2b/engine";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import "../css/world.css";
import { AROUND, YOURS, inFilter, kindsNow, townFilters, type Filter, type FilterDef } from "./markers";
import type { MapPin } from "./scene";

const SKY = { quiet: ["sun", "Quiet"], watch: ["cloud", "Clouds"], storm: ["warning", "A storm in the air"], crisis: ["world", ""] } as const;
/** The weather of the world, always in sight: a sun, a cloud, or what is going on. */
function Sky() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), sky = skyNow(game), waits = !!game.crises?.now?.ask;
  return sky && <button className={`map-tool sky ${sky.mood}`} onClick={() => open({ kind: "world" })} aria-label={`The world: ${sky.mood === "crisis" ? CRISES[sky.kind].name : SKY[sky.mood][1]}${waits ? ", needs you" : ""}`}><Icon name={sky.mood === "crisis" ? CRISES[sky.kind].icon : SKY[sky.mood][0]} size={22} />{waits && <i>1</i>}</button>;
}

/** Under the list: what will stand in it later. */
function Later() {
  const game = useApp((s) => s.game)!, how = useApp((s) => s.setHow), next = partsAhead(game);
  return next.length > 0 && <button className="find-later" onClick={() => how("road")}><Icon name="lock" size={17} /><span>{next.length === 1 ? "One more thing comes later" : `${next.length} more things come later`}</span><Icon name="next" size={15} /></button>;
}

/** Small buttons at the edge of the map: what to show or find, and the whole city. */
export function MapTools({ filter, onFilter, pins, whole, onWhole }: { /** The whole city shows. */ whole: boolean; onWhole: () => void; filter: Filter; onFilter: (f: Filter) => void; pins: readonly MapPin[] }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), kinds = kindsNow(useApp((s) => s.game)!);
  const town = townFilters(pins), now = [...YOURS, ...town, ...AROUND].find((f) => f.id === filter);
  // A touch anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [open]);
  const pick = (f: Filter) => { onFilter(f); setOpen(false); };
  const group = (title: string, list: readonly FilterDef[], look: (f: FilterDef) => string) => (
    <section>
      <h3>{title}</h3>
      <div className="find-grid">{list.map((f) => {
        const mine = pins.filter((p) => inFilter(p, f.id)), n = mine.length, one = f.id.startsWith("site:");
        return (
          <button key={f.id} role="menuitemradio" aria-checked={f.id === filter} disabled={!n} onClick={() => pick(f.id === filter ? "all" : f.id)}>
            <span className={`find-icon ${look(f)}${one && mine[0]?.own ? " own" : ""}`}><Icon name={f.icon} size={22} />{!one && n > 0 && <i>{n}</i>}</span><b>{f.label}</b>
          </button>
        );
      })}</div>
    </section>
  );
  return (
    <div className="map-tools" ref={box}>
      {open && (
        <div className="map-find" role="menu" aria-label="Show on the map">
          {group("In town", town, (f) => `k-site s-${f.id.slice(5)}`)}
          {group("Yours", kinds.yours, () => "k-mine")}
          {group("Around", kinds.around, (f) => `k-${f.id === "sights" ? "sight" : f.id === "rivals" ? "rival" : f.id}`)}
          <Later />
        </div>
      )}
      <div className="map-buttons">
        {!open && <Sky />}
        {!open && <button className="map-tool" onClick={onWhole} aria-pressed={whole} aria-label={whole ? "Back to where you were" : "Show the whole city"}><Icon name={whole ? "pin" : "map"} size={20} /></button>}
        {!now || open
          ? <button className="map-tool" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Find a place on the map"><Icon name={open ? "close" : "filter"} size={20} /></button>
          : <span className="map-lens"><button onClick={() => setOpen(true)} aria-label={`The map shows: ${now.label}. Change`}><Icon name={now.icon} size={18} /><b>{now.label}</b></button><button onClick={() => onFilter("all")} aria-label="Show everything again"><Icon name="close" size={14} /></button></span>}
      </div>
    </div>
  );
}
