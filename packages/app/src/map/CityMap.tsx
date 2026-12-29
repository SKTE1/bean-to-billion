import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CITIES, type CityId, type GameState } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { useTheme } from "../lib/settings";
import { Icon } from "../ui/Icon";
import { PlaceList } from "./PlaceList";
import { MapTools } from "./MapTools";
import { inFilter, type Filter } from "./markers";
import { loadCityPart, preparePlans } from "./plans";
import { mapScene, ownPlaces, spotOf, type MapPin } from "./scene";
import { Stage, type Wish } from "./stage";
import { tint } from "./tint";

/**
 * The living map of one city: the 3D town, the markers on its roofs and the tools at its edge. An open page shows its own
 * spot in the strip above it. Everything that moves is done by `Stage`; React only renders when the game changes.
 */
export function CityMap({ game, city, place, covered, onOpen }: { game: GameState; city: CityId; place: Place | null; /** Something hides the map: stop drawing. */ covered: boolean; onOpen: (p: Place) => void }) {
  const box = useRef<HTMLDivElement>(null), surface = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), marks = useRef<HTMLDivElement>(null), veil = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  // Somebody without a café looks for an empty shop: that is what the map shows then.
  const home = (): Filter => (game.parts && !ownPlaces(game).size && useApp.getState().mentorOn ? "rent" : "all"), [filter, setFilter] = useState<Filter>(home);
  const [whole, setWhole] = useState(false), [broken, setBroken] = useState(false);
  const theme = useTheme();
  const spot = useMemo(() => spotOf(game, place, city), [game, place, city]);
  // A page about somewhere else takes the map there for as long as it is open.
  const shown = spot?.city ?? city;
  const scene = useMemo(() => mapScene(game, shown), [game, shown]);
  const names = useMemo(() => Object.fromEntries(Object.values(game.districts).filter((d) => d.city === shown).map((d) => [d.kind, d.name])), [game.districts, shown]);
  // A choice also brings the map to those places.
  const choose = (f: Filter) => { setFilter(f); if (f !== "all") stage.current?.focus(new Set(scene.pins.filter((p) => inFilter(p, f)).map((p) => p.key))); };
  const wish: Wish = { city: shown, spot, objects: scene.objects, pins: scene.pins, names, filter, theme, awake: !covered && !(place && !spot) };
  const latest = useRef({ wish, onOpen }); latest.current = { wish, onOpen };

  useEffect(() => {
    let dead = false;
    const el = box.current!, fit = () => stage.current?.resize(el.clientWidth, el.clientHeight), ro = new ResizeObserver(fit);
    void loadCityPart().then((part) => {
      if (dead) return;
      stage.current = new Stage(part, surface.current!, canvas.current!, marks.current!, matchMedia("(prefers-reduced-motion: reduce)").matches, {
        tap: (hit) => { if ("pin" in hit) latest.current.onOpen(hit.pin.place); },
        whole: setWhole,
        veil: (on) => veil.current?.toggleAttribute("data-on", on),
      });
      // Dev only: lets a test script move the camera.
      if (import.meta.env.DEV) (window as unknown as { __map: Stage }).__map = stage.current;
      fit(); ro.observe(el);
      stage.current.show(latest.current.wish);
    // No 3D on this device, or its file did not come through: a list does the same job.
    }).catch((e: unknown) => { if (!dead) { console.warn("No 3D map", e); setBroken(true); } });
    return () => { dead = true; ro.disconnect(); stage.current?.dispose(); stage.current = null; };
  }, []);

  // New places of yours get a small celebration as soon as the map can be seen.
  const known = useRef<{ game: string; own: Map<string, CityId> } | null>(null);
  useLayoutEffect(() => {
    const own = ownPlaces(game), id = `${game.seed}/${game.holdingId}`;
    // Whoever was looking for something to rent or buy has found it: the map shows everything again.
    if (known.current?.game === id) for (const [key, c] of own) if (!known.current.own.has(key)) { stage.current?.celebrate(key, c); setFilter("all"); }
    known.current = { game: id, own };
  }, [game]);
  // Another city may not have such a building.
  useEffect(() => { setFilter(home()); }, [city]);
  useLayoutEffect(() => { stage.current?.show(wish); }, [shown, spot?.key, scene, names, filter, theme, wish.awake]);
  useEffect(() => preparePlans([...new Set([city, ...game.cities])], () => stage.current?.busy() ?? false), [city, game.cities]);

  if (broken) return <div className="citymap" style={tint(shown)}>{!place && <PlaceList city={shown} pins={scene.pins} onOpen={onOpen} />}</div>;
  return (
    <div className={`citymap ${place ? "peek" : ""}`} ref={box} style={tint(shown)}>
      <div className="map-surface" ref={surface}>
        <canvas ref={canvas} aria-label={`Map of ${CITIES[shown].name}`} />
        <div className="marks" ref={marks}>{scene.pins.map((p) => <Marker key={p.key} pin={p} onOpen={onOpen} />)}</div>
      </div>
      <div className="map-veil" data-on="" ref={veil} aria-hidden><b>{CITIES[shown].name}</b></div>
      {!place && <MapTools whole={whole} onWhole={() => stage.current?.whole()} filter={filter} onFilter={choose} pins={scene.pins} />}
    </div>
  );
}

/** One marker. `MarkerLayer` decides where it is and how much of it shows; taps come from the map, a keyboard clicks. */
const Marker = memo(function Marker({ pin, onOpen }: { pin: MapPin; onOpen: (p: Place) => void }) {
  return (
    <button type="button" hidden data-key={pin.key} className={`mk k-${pin.kind}${"site" in pin.at ? ` s-${pin.at.site}` : ""}${pin.own ? " own" : ""}${pin.prime ? " prime" : ""}`} style={pin.color ? ({ "--p": pin.color } as CSSProperties) : undefined}
      onClick={() => onOpen(pin.place)} aria-label={[pin.name, pin.note, pin.badge ? "needs you" : ""].filter(Boolean).join(", ")}>
      <span className="mk-body">
        <span className="mk-plate">{pin.letter ?? <Icon name={pin.icon} size={21} />}</span>
        <span className="mk-text"><b>{pin.name}</b>{pin.note && <small className={pin.trend ?? ""}>{pin.note}</small>}</span>
        {pin.weeks ? <i className="mk-weeks">{pin.weeks}w</i> : pin.trend ? <i className={`mk-trend ${pin.trend}`} /> : null}
        {pin.badge ? <i className="mk-badge">{pin.badge}</i> : null}
      </span>
      <i className="mk-point" />
    </button>
  );
});
