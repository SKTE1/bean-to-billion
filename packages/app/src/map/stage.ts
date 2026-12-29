import type { CityRenderer, Gestures, MapObject, Theme } from "@b2b/city";
import type { CityId } from "@b2b/engine";
import { AIRFIELDS, lotById, planFor, uv, xz, type CityPlan } from "@b2b/plan";
import { bandHeight, between, flightTime, reframe, stripView, within, type Lens, type Thing, type View } from "./flight";
import { MarkerLayer, type Hit } from "./layer";
import { districtSpots, firstLook, type Filter, type Mark } from "./markers";
import type { At, MapPin, Spot } from "./scene";

type CityPart = typeof import("@b2b/city");

/** What the map should show right now. */
export interface Wish {
  city: CityId;
  /** The place an open page is about: the map shows it in the strip above the page. */
  spot: Spot | null;
  objects: MapObject[];
  pins: MapPin[];
  /** Names of the districts by kind. */
  names: Record<string, string>;
  filter: Filter;
  theme: Theme;
  /** False while something hides the map completely: stop drawing. */
  awake: boolean;
}

export interface StageEvents {
  tap(hit: Hit): void;
  /** The whole city shows because of the button (true), or the player moved closer again (false). */
  whole(on: boolean): void;
  /** Another city is being built (true) or can be seen (false). */
  veil(on: boolean, city: CityId): void;
}

/** Guess for the height of something that is not built yet. */
const TOP = 1.4;
/** The same for the strip above a page: its own buttons, and the edge of the paper. */
const STRIP = [58, 34] as const;

/** The living map without React: the renderer, the camera's flights, the markers and the fingers. */
export class Stage {
  private r: CityRenderer;
  private layer: MarkerLayer;
  private hands: Gestures;
  private lens: Lens;
  private wish: Wish | null = null;
  private city: CityId | null = null;
  /** Where the player was before a page moved the map. */
  private home: { city: CityId; at: View } | null = null;
  /** The last view of every city, so that switching back and forth does not lose your place. */
  private last = new Map<CityId, View>();
  /** Where the player was before looking at the whole city. */
  private above: View | null = null;
  private job = 0;
  private flying = false;
  private size: [number, number] = [390, 844];
  private grown = 0;
  private party: { key: string; city: CityId } | null = null;
  /** True while a new city is prepared behind the curtain. */
  private curtain = false;
  private wait: ReturnType<typeof setTimeout> | undefined;
  private lifting: ReturnType<typeof setTimeout> | undefined;
  private quarters = new Map<CityId, ReturnType<typeof districtSpots>>();

  constructor(part: CityPart, private surface: HTMLElement, canvas: HTMLCanvasElement, markers: HTMLElement, private still: boolean, private on: StageEvents) {
    this.lens = { px: part.PX, sin: part.SIN, cos: part.COS };
    this.r = new part.CityRenderer(canvas, { theme: "light", motion: !still });
    this.layer = new MarkerLayer(markers, (g) => this.open(g));
    this.r.onView = (v) => {
      this.layer.view(v);
      if (this.above && !this.flying && !this.curtain && !this.wish?.spot && v.zoom > v.fitZoom * 1.15) this.leaveWhole();
    };
    this.r.onBuilt = () => {
      this.grown ||= requestAnimationFrame(() => { this.grown = 0; this.place(); });
      if (this.curtain) this.lifting ??= setTimeout(() => this.lift(), 90);
    };
    this.hands = part.mapGestures(surface, { view: this.r.view, moved: () => this.r.moved(), halt: () => this.halt() }, {
      still,
      press: (at) => this.layer.press(at, this.r.view),
      tap: (x, y) => {
        const hit = this.layer.hit(x, y, this.r.view) ?? this.building(x, y);
        if (!hit) return false;
        if ("group" in hit) this.open(hit.group); else on.tap(hit);
        return true;
      },
    });
  }

  busy(): boolean { return this.hands.busy() || this.flying; }

  /** Bring the map to what the app wants to see. */
  show(w: Wish): void {
    const old = this.wish, moved = this.city !== w.city, r = this.r;
    this.wish = w;
    if (old?.theme !== w.theme) r.setTheme(w.theme);
    if (w.spot && !this.home && this.city) this.home = { city: this.city, at: this.now() };
    if (moved) this.enter(w);
    else {
      if (old?.objects !== w.objects) r.setObjects(w.objects);
      if (old?.pins !== w.pins || old.filter !== w.filter || old.names !== w.names) this.place();
      if (old?.spot?.key !== w.spot?.key && !this.curtain) {
        if (w.spot) this.toStrip(w.spot); else this.back();
      }
    }
    if (w.awake) r.start(); else r.pause();
    this.cheer();
  }

  resize(w: number, h: number): void {
    this.size = [w, h];
    document.documentElement.style.setProperty("--band", `${bandHeight(h)}px`);
    this.halt();
    this.r.setBand(null); this.r.view.pad = this.bars(); this.r.resize(w, h);
    const spot = this.wish?.spot;
    if (spot && this.city) { this.jump(this.strip(spot)); this.settleBand(); }
  }

  /** Fly to a point (screen axes on the ground). */
  goTo(to: View, ms?: number): Promise<void> { return this.fly(this.inside(to), ms); }
  /** Bring all of these places on the screen: one from close by, more of them as near as they fit. */
  focus(keys: ReadonlySet<string>): void {
    const g = this.marks().filter((m) => keys.has(m.pin.key));
    if (!g.length || this.curtain) return;
    const { px, sin } = this.lens, [w, h] = this.size, xs = g.map((m) => m.x), ys = g.map((m) => m.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const zoom = Math.min(1.4, (w - 120) / Math.max(1, x1 - x0), (h - 380) / Math.max(1, y1 - y0));
    this.leaveWhole();
    void this.goTo({ u: (x0 + x1) / 2 / px, v: (y0 + y1) / 2 / px / sin, zoom });
  }
  /** Show the whole city, or go back to where the player was before. */
  whole(): void {
    const back = this.above;
    if (back) { this.leaveWhole(); void this.goTo(back); return; }
    this.above = this.now(); this.on.whole(true);
    // The fixed buildings stand together in the middle of the picture.
    const plan = planFor(this.city!), us = Object.values(plan.sites).filter((l) => !["airport", "air", "energy", "mega", "industry", "isle"].includes(l.site!)).map((l) => uv(l.x, l.z)[0]);
    void this.goTo({ u: (Math.min(...us) + Math.max(...us)) / 2, v: plan.roam.v, zoom: 0 });
  }
  private leaveWhole(): void { if (this.above) { this.above = null; this.on.whole(false); } }
  /** Where the camera is now. */
  now(): View { const v = this.r.view; return { u: v.u, v: v.v, zoom: v.zoom }; }
  get screen(): [number, number] { return this.size; }

  /** A new place of yours: show it off as soon as the map can be seen. */
  celebrate(key: string, city: CityId): void { this.party = { key, city }; this.cheer(); }

  dispose(): void { this.job++; clearTimeout(this.wait); clearTimeout(this.lifting); cancelAnimationFrame(this.grown); this.hands.off(); this.layer.dispose(); this.r.dispose(); }

  // ── Cities ──
  private enter(w: Wish): void {
    const r = this.r;
    if (this.city && !this.home) this.last.set(this.city, this.now());
    this.halt();
    if (!w.spot && !this.home) this.leaveWhole();
    this.city = w.city; this.curtain = true;
    this.on.veil(true, w.city);
    clearTimeout(this.wait); clearTimeout(this.lifting); this.lifting = undefined;
    r.view.slack = 0; r.setBand(null);
    const back = !w.spot && this.home?.city === w.city ? this.home.at : this.last.get(w.city);
    if (!w.spot) this.home = null;
    // Let the browser draw the curtain before the heavy work starts.
    this.wait = setTimeout(() => {
      const plan = planFor(w.city), now = this.wish!;
      r.view.setBounds(plan.roam); r.view.pad = this.bars();
      if (now.spot) r.view.slack = 1e3;
      void r.setCity(plan, now.spot ? this.strip(now.spot) : back ?? this.first(plan)).then(() => { if (this.city === w.city) this.lift(); });
      r.setObjects(now.objects);
      this.place();
    }, 30);
  }
  /** The part of the city on screen stands: show it. The rest grows while the curtain fades. */
  private lift(): void {
    if (!this.curtain) return;
    this.curtain = false; this.lifting = undefined;
    this.place();
    const spot = this.wish!.spot;
    if (spot) { this.jump(this.strip(spot)); this.settleBand(); }
    this.on.veil(false, this.city!);
    this.cheer();
  }

  /** Where a city opens for the first time. */
  private first(plan: CityPlan): View | undefined {
    const [u, v] = uv(plan.start[0], plan.start[1]), { px, sin } = this.lens, at = firstLook(this.marks(), this.wish!.filter, { x: u * px, y: v * sin * px }, ...this.size);
    return at ? this.inside({ u: at.x / px, v: at.y / px / sin, zoom: 1 }) : undefined;
  }
  private marks(): Mark[] {
    const { px, sin, cos } = this.lens;
    return this.wish!.pins.flatMap((pin): Mark[] => { const t = this.thing(pin.at, pin.key); return t ? [{ pin, x: t.u * px, y: (t.v * sin - (t.top + 0.08) * cos) * px }] : []; });
  }

  /** Put the markers on their roofs. */
  private place(): void {
    const w = this.wish;
    if (!w || !this.city) return;
    const { px, sin, cos } = this.lens, plan = planFor(this.city);
    const flat = (x: number, y: number, z: number): [number, number] => { const [u, v] = uv(x, z); return [u * px, (v * sin - y * cos) * px]; };
    let q = this.quarters.get(this.city);
    if (!q) this.quarters.set(this.city, (q = districtSpots(plan)));
    const dry = (x: number, y: number) => plan.shore(...xz(x / px, y / px / sin)) > 1;
    const districts = q.map((d) => { const [x, y] = flat(d.x, 1, d.z); return { name: w.names[d.kind] ?? "", x, y, dry }; });
    this.layer.sync(this.marks(), districts, w.filter);
    this.layer.sleep(!!w.spot);
    this.layer.view(this.r.view);
  }

  /** Middle, footprint and height of a spot. */
  private thing(at: At, key: string): Thing | null {
    const plan = planFor(this.city!);
    if ("landmark" in at) { const l = plan.landmarks.find((x) => x.id === at.landmark); if (!l) return null; const [u, v] = uv(l.x, l.z); return { u, v, size: Math.max(l.w, l.d), top: this.r.topOf(l.id) ?? 4 }; }
    const l = "site" in at ? plan.sites[at.site] : lotById(this.city!, at.lot);
    if (!l) return null;
    // An airport is mostly grass: look at its halls and the tower.
    if ("site" in at && at.site === "airport") { const f = AIRFIELDS[plan.city], [u, v] = uv(l.x + (f.halls[0]!.x + f.tower[0]) / 2, l.z - f.d / 2 + 3.6); return { u, v, size: f.w > 25 ? 11 : 9, top: 2 }; }
    const [u, v] = uv(l.x, l.z);
    return { u, v, size: Math.max(l.w, l.d), top: ("site" in at ? this.r.topOf(at.site) : undefined) ?? this.r.topOf(key) ?? TOP };
  }

  /** A tap on a building instead of its marker. */
  private building(x: number, y: number): Hit | null {
    const hit = this.r.pick(x, y), key = hit && (hit.kind === "landmark" ? `sight:${hit.id}` : hit.id), pin = key && this.wish?.pins.find((p) => p.key === key);
    if (pin) return { pin };
    // A field where nothing stands yet.
    const [gx, gz] = this.r.view.toGround(x, y), plan = planFor(this.city!);
    const field = this.wish?.pins.find((p) => { const l = "site" in p.at && plan.sites[p.at.site]; return !!l && Math.max(l.w, l.d) > 10 && Math.abs(gx - l.x) < l.w / 2 && Math.abs(gz - l.z) < l.d / 2; });
    return field ? { pin: field } : null;
  }
  private open(g: Mark[]): void {
    const to = MarkerLayer.open(g, this.r.view), { px, sin } = this.lens;
    void this.goTo({ u: to.x / px, v: to.y / px / sin, zoom: to.zoom });
  }

  // ── Flights ──
  private strip(s: Spot): View {
    const [w, h] = this.size, band = bandHeight(h), t = this.thing(s.at, s.key), v = this.r.view;
    if (!t) return this.now();
    const a = stripView(t, this.lens, w, h, band);
    // Stay on the map, judged by the strip: the rest is under the paper.
    return reframe(within(reframe(a, h, band, this.lens), this.lens, w, band, v, STRIP), band, h, this.lens);
  }
  private inside(a: View): View { const [w, h] = this.size, v = this.r.view; return within({ ...a, zoom: Math.max(v.fitZoom, Math.min(v.maxZoom, a.zoom)) }, this.lens, w, h, v); }
  private jump(to: View): void { const v = this.r.view; v.slack = 1e3; v.moveTo(to.u, to.v, to.zoom); this.r.moved(); }
  /** From now on draw the strip only; the picture in it stays where it is. */
  private settleBand(): void { this.r.setBand(bandHeight(this.size[1])); this.r.view.pad = STRIP; this.r.view.slack = 0; this.r.moved(); }
  /** What the buttons take from the screen, with a little air: measured, because every phone has its own clock and home bar. */
  private bars(): readonly [number, number] { const px = (q: string, or: number) => (document.querySelector<HTMLElement>(q)?.offsetHeight || or) + 12; return [px(".hud-top", 122), px(".hud-bottom", 92)]; }

  private halt(): void { if (this.flying) { this.job++; this.flying = false; this.r.view.slack = 0; } }
  private fly(to: View, ms = flightTime(this.now(), to)): Promise<void> {
    const from = this.now(), v = this.r.view, t0 = performance.now(), job = ++this.job;
    this.flying = true; v.slack = 1e3;
    return new Promise((done) => {
      const step = () => {
        if (job !== this.job) return;
        const t = this.still || ms <= 0 ? 1 : Math.min(1, (performance.now() - t0) / ms), c = between(from, to, t);
        v.moveTo(c.u, c.v, c.zoom); this.r.moved();
        if (t < 1) { requestAnimationFrame(step); return; }
        this.flying = false; v.slack = 0; this.r.moved();
        done();
      };
      step();
    });
  }
  /** A page opens: its place glides up into the strip while the paper slides over the rest. */
  private toStrip(s: Spot): void {
    this.layer.sleep(true);
    this.r.view.slack = 1e3; this.r.setBand(null); this.r.view.pad = this.bars();
    void this.fly(this.strip(s), Math.min(620, flightTime(this.now(), this.strip(s)))).then(() => { this.r.view.slack = 1e3; this.settleBand(); this.cheer(); });
  }
  /** The page is gone: back to where the player was. */
  private back(): void {
    const home = this.home;
    this.home = null;
    this.r.view.slack = 1e3; this.r.setBand(null); this.r.view.pad = this.bars();
    this.layer.sleep(false);
    if (this.party?.city === this.city) return this.cheer(); // straight on to the new place
    if (!home) { this.r.view.slack = 0; this.r.moved(); return; }
    const to = this.inside(home.at);
    void this.fly(to, Math.min(520, flightTime(this.now(), to))).then(() => this.cheer());
  }

  /** The new place gets its moment when the map is free: no page over it, nothing moving. */
  private cheer(): void {
    const p = this.party, w = this.wish;
    if (!p || !w?.awake || this.city !== p.city || this.flying || this.curtain) return;
    const pin = w.pins.find((x) => x.key === p.key), t = pin && this.thing(pin.at, pin.key);
    if (!t) return;
    if (w.spot) { if (w.spot.key === p.key) { this.party = null; this.layer.celebrate(p.key, this.still); } return; }
    this.party = null;
    const zoom = Math.max(1.35, Math.min(1.8, this.now().zoom));
    void this.fly(this.inside({ u: t.u, v: t.v - (t.top * this.lens.cos * 0.6) / this.lens.sin, zoom }), 900).then(() => this.layer.celebrate(p.key, this.still));
  }
}
