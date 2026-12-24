import { useState } from "react";
import { CITIES, type CityId } from "@b2b/engine";
import { Icon } from "../ui/Icon";
import { familyOf, type Family } from "./markers";
import { loadCityPart } from "./plans";
import type { MapPin } from "./scene";
import type { Place } from "../store";

const GROUPS: readonly [Family, string][] = [["mine", "Your places"], ["site", "Offices and institutions"], ["offers", "To rent and buy"], ["sight", "Sights"], ["rivals", "Rivals"]];

/** Everything on the map as a list: for phones that cannot draw the city, and while there is no connection to fetch it. */
export function PlaceList({ city, pins, onOpen }: { city: CityId; pins: readonly MapPin[]; onOpen: (p: Place) => void }) {
  const [busy, setBusy] = useState(false);
  const again = () => { setBusy(true); void loadCityPart().then(() => location.reload(), () => setBusy(false)); };
  return (
    <div className="map-list">
      <h1>{CITIES[city].name}</h1>
      <p>The 3D map cannot be shown right now. Everything still works from this list. <button onClick={again} disabled={busy}>{busy ? "One moment" : "Try again"}</button></p>
      {GROUPS.map(([family, title]) => {
        const all = pins.filter((p) => familyOf(p) === family);
        return all.length > 0 && (
          <section key={family}>
            <h2>{title}</h2>
            {all.map((p) => (
              <button key={p.key} className={`map-row k-${p.kind}${p.own ? " own" : ""}${p.prime ? " prime" : ""}`} onClick={() => onOpen(p.place)}>
                <span className="map-row-icon" style={p.color ? { background: p.color } : undefined}>{p.letter ?? <Icon name={p.icon} size={20} />}</span>
                <span className="map-row-text"><b>{p.name}</b>{p.note && <small className={p.trend === "up" ? "pos" : p.trend === "down" ? "neg" : ""}>{p.note}</small>}</span>
                {p.badge ? <i className="dot-badge">{p.badge}</i> : null}
                <Icon name="next" size={18} />
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}
