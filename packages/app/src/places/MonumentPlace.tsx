import { MONUMENTS, type LandmarkId } from "@b2b/engine";
import { PlaceFrame } from "../components/PlaceFrame";
import { CITIES } from "@b2b/engine";

export function MonumentPlace({ id }: { id: LandmarkId }) {
  const m = MONUMENTS[id];
  return <PlaceFrame title={m.name} subtitle={CITIES[m.city].name} icon="monument"><p className="small muted">One of the sights of {CITIES[m.city].name}.</p></PlaceFrame>;
}
