import { useState } from "react";
import { createPortal } from "react-dom";
import { CITIES, type CityId } from "@b2b/engine";
import { SheetBar } from "../../components/SheetBar";
import { Art } from "../../ui/Art";
import { Icon } from "../../ui/Icon";

/** The city a page is about, as one button; it opens a sheet with all of them. `line` says what there is in a city. */
export function CityButton({ cities, city, onPick, line }: { cities: readonly CityId[]; city: CityId; onPick: (c: CityId) => void; line: (c: CityId) => string }) {
  const [open, setOpen] = useState(false);
  if (cities.length < 2) return null;
  return (
    <>
      <button className="of-city" aria-haspopup="dialog" onClick={() => setOpen(true)}><span className="flag" aria-hidden>{CITIES[city].flag}</span><b>{CITIES[city].name}</b><small>{line(city)}</small><Icon name="down" size={17} /></button>
      {open && createPortal(
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <SheetBar title="Which city?" onClose={() => setOpen(false)} />
            <div className="of-cities">{cities.map((c) => (
              <button key={c} className={c === city ? "on" : ""} aria-pressed={c === city} onClick={() => { setOpen(false); onPick(c); }}>
                <Art name={`city-${c}`} /><span className="wr-mid"><b><span className="flag">{CITIES[c].flag}</span> {CITIES[c].name}</b><small>{line(c)}</small></span><i>{c === city && <Icon name="check" size={16} />}</i>
              </button>
            ))}</div>
          </div>
        </div>, document.getElementById("root")!)}
    </>
  );
}
