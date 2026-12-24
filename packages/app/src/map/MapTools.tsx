import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import { FILTERS, type Filter } from "./markers";

/** Small buttons at the edge of the map: what to show, and the whole city. */
export function MapTools({ filter, onFilter, count, whole, onWhole }: { /** The whole city shows. */ whole: boolean; onWhole: () => void; filter: Filter; onFilter: (f: Filter) => void; count: (f: Filter) => number }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  const now = FILTERS.find((f) => f.id === filter)!;
  // A touch anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [open]);
  return (
    <div className="map-tools" ref={box}>
      {open && (
        <div className="map-filter" role="menu" aria-label="Show on the map">
          {FILTERS.map((f) => (
            <button key={f.id} role="menuitemradio" aria-checked={f.id === filter} onClick={() => { onFilter(f.id); setOpen(false); }}>
              <span className={`swatch-pin f-${f.id}`}><Icon name={f.icon} size={17} /></span><b>{f.label}</b><small>{f.id === "all" ? "" : count(f.id)}</small>
            </button>
          ))}
        </div>
      )}
      <div className="map-buttons">
        {!open && <button className="map-tool" onClick={onWhole} aria-pressed={whole} aria-label={whole ? "Back to where you were" : "Show the whole city"}><Icon name={whole ? "zoom_in" : "zoom_out"} size={20} /></button>}
        {filter === "all" || open
          ? <button className="map-tool" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Choose what the map shows"><Icon name={open ? "close" : "filter"} size={20} /></button>
          : <span className="map-lens"><button onClick={() => setOpen(true)} aria-label={`The map shows: ${now.label}. Change`}><Icon name={now.icon} size={18} /><b>{now.label}</b></button><button onClick={() => onFilter("all")} aria-label="Show everything again"><Icon name="close" size={14} /></button></span>}
      </div>
    </div>
  );
}
