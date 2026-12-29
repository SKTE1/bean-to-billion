import { Mesh, PCFShadowMap, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer, type BufferGeometry, type MeshLambertMaterial } from "three";
import { AIRFIELDS, uv, xz, type Bounds, type CityPlan, type LandmarkId, type Lot } from "@b2b/plan";
import { filler, CURB } from "./buildings";
import { COS, IsoCamera, PX, SIN } from "./camera";
import { bridgeMesh } from "./bridges";
import { groundChunk, WATER_Y, type GroundTile } from "./ground";
import { shoreChunk } from "./shore";
import { groundMap } from "./groundmap";
import { Lights, type Theme } from "./lights";
import { cityMaterial, makeUniforms, waterMaterial, type CityUniforms } from "./material";
import { MeshBuilder } from "./mesh";
import { drawModel, type ModelId } from "./models";
import { readLook } from "./models/airport";
import { monument } from "./monuments";
import { prop } from "./props";
import { STYLES } from "./styles";
import { Traffic, type Window } from "./traffic";

export type { Theme } from "./lights";

/** Something of the game on the map. */
export interface MapObject {
  /** Unique; returned by `pick`. */
  id: string;
  /** Lot it stands on. */
  lot: string;
  model: ModelId;
  floors?: number;
  look?: string;
  accent?: string;
  /** Under construction: 0..1. */
  progress?: number;
}

export interface Picked { kind: "object" | "landmark"; id: string }

interface Chunk { tile: GroundTile; ground?: Mesh; city?: Mesh; dirty: boolean; lots: Lot[]; plan: CityPlan }

const TILE_U = 20, TILE_V = 26;
const at3 = (b: Bounds): [number, number, number] => { const [x, z] = xz(b.u, b.v); return [x, 0, z]; };
/** Zoomed out further than this, small parts are hidden; closer than the second, everything shows. */
const FAR_ZOOM = 0.66, CLOSE_ZOOM = 1.15;

export interface RendererOptions {
  theme?: Theme;
  /** Sharpness limit: device pixels per CSS pixel. */
  maxDpr?: number;
  /** Cars, boats, waves. */
  motion?: boolean;
  transparent?: boolean;
}

/** Draws one city at a time in a canvas. Build once, then `setCity`, `setObjects` and move the camera. */
export class CityRenderer {
  readonly gl: WebGLRenderer;
  readonly scene = new Scene();
  readonly view = new IsoCamera();
  readonly u: CityUniforms = makeUniforms();
  private readonly lights: Lights;
  private readonly mat: MeshLambertMaterial;
  private readonly cut: MeshLambertMaterial;
  private readonly sea: Mesh;
  private chunks: Chunk[] = [];
  private extra: Mesh[] = [];
  private traffic: Traffic | null = null;
  private moment = 0;
  private readonly window: Window = { u: 0, v: 0, hu: 0, hv: 0 };
  private objects = new Map<string, MapObject>();
  private byLot = new Map<string, MapObject>();
  private plan: CityPlan | null = null;
  private theme: Theme;
  private raf = 0;
  private dirty = true;
  private shadowAt: [number, number, number] = [1e9, 1e9, 0];
  private building = 0;
  private last = 0;
  private paused = false;
  private size: [number, number] = [390, 844];
  private band: number | null = null;
  private glideJob = 0;
  private tops = new Map<string, number>();
  /** Called after every camera change, for pins that lie on top of the map. */
  onView: ((v: IsoCamera) => void) | null = null;
  /** Called when pieces of the map were (re)built: heights from `topOf` may have changed. */
  onBuilt: (() => void) | null = null;
  motion: boolean;

  constructor(readonly canvas: HTMLCanvasElement, private o: RendererOptions = {}) {
    this.theme = o.theme ?? "light"; this.motion = o.motion ?? true;
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: o.transparent ?? false, powerPreference: "high-performance" });
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    const big = this.gl.capabilities.maxTextureSize >= 8192;
    this.lights = new Lights(this.scene, { width: big ? 2048 : 1024, height: big ? 4096 : 2048 });
    this.mat = cityMaterial(this.u); this.cut = cityMaterial(this.u, { cut: true });
    this.sea = new Mesh(new PlaneGeometry(1, 1), waterMaterial(this.u)); this.sea.position.y = WATER_Y; this.sea.receiveShadow = true; this.sea.visible = false;
    this.scene.add(this.sea);
    // The phone may take the graphics memory away; three.js rebuilds it, we only have to draw again.
    canvas.addEventListener("webglcontextrestored", this.revive);
  }

  resize(w: number, h: number, dpr = Math.min(window.devicePixelRatio || 1, this.o.maxDpr ?? 2)): void {
    this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false);
    this.size = [w, h]; this.view.setSize(w, Math.min(this.band ?? h, h)); this.moved();
  }

  /**
   * Draw only in the top `px` of the canvas, because a page covers the rest; null = the whole canvas again.
   * What was on screen in that strip stays where it is, and the camera then works as if the strip is the screen.
   */
  setBand(px: number | null): void {
    const v = this.view, h = Math.min(px ?? this.size[1], this.size[1]), dv = (v.height - h) / 2 / v.scale / SIN, at = v.v;
    this.band = px;
    if (h === v.height) return;
    v.setSize(v.width, h); v.moveTo(v.u, at - dv); this.moved();
  }

  setTheme(t: Theme): void { this.theme = t; if (this.plan) this.look(); this.shadowAt[0] = 1e9; this.dirty = true; }

  /** Load a city. Pieces near the camera appear first; resolves when everything is built. */
  async setCity(plan: CityPlan, at?: { u: number; v: number; zoom?: number }): Promise<void> {
    const job = ++this.building;
    this.clear();
    this.plan = plan;
    const st = STYLES[plan.city];
    this.look(); const m0 = plan.bounds; this.u.uBounds.value.set(m0.u, m0.v, m0.w / 2, m0.h / 2); this.u.uSoft.value.set(...plan.soft);
    const gm = groundMap(plan);
    this.u.uGround.value.dispose(); this.u.uGround.value = gm.texture; this.u.uGroundRect.value.copy(gm.rect);
    this.sea.visible = plan.hasWater;
    this.sea.geometry.dispose(); this.sea.geometry = new PlaneGeometry(m0.w + 14, m0.h + 14).rotateX(-Math.PI / 2).rotateY(Math.PI / 4).translate(...at3(m0));
    this.view.setBounds(plan.roam);
    const s = at ?? { u: uv(plan.start[0], plan.start[1])[0], v: uv(plan.start[0], plan.start[1])[1] };
    this.view.moveTo(s.u, s.v, s.zoom ?? 1);
    const nu = Math.ceil((m0.w + 6) / TILE_U), nv = Math.ceil((m0.h + 6) / TILE_V), lw = (m0.w + 6) / nu, lh = (m0.h + 6) / nv, tu = m0.u - m0.w / 2 - 3, tv = m0.v - m0.h / 2 - 3;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const tile = { u0: tu + i * lw, v0: tv + j * lh, u1: tu + (i + 1) * lw, v1: tv + (j + 1) * lh };
      this.chunks.push({ tile, dirty: true, plan, lots: plan.lots.filter((l) => this.inTile(tile, l.x, l.z)) });
    }
    const b = new MeshBuilder(); b.cull = true; for (const g of plan.bridges) bridgeMesh(b, plan, st, g); this.addExtra(b);
    const m = new MeshBuilder(); m.cull = true; m.fine = 0.5;
    for (const l of plan.landmarks) { m.push().move(l.x, 0.1, l.z).turn(l.rot); m.seed = 90; m.top = 0; monument(l.id)(m, { w: l.w, d: l.d, seed: 0.5, style: st }); this.tops.set(l.id, m.top); m.pop(); m.seed = 0; }
    this.addExtra(m);
    this.moved();
    const near = [...this.chunks].sort((a, c) => this.far(a.tile) - this.far(c.tile));
    let t0 = performance.now();
    for (const c of near) {
      if (job !== this.building) return;
      if (c.dirty) this.build(c);
      if (performance.now() - t0 > 14) { this.dirty = true; await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
    }
    if (job !== this.building) return;
    this.traffic = new Traffic(plan, st, this.mat, this.scene); this.flights();
    this.shadowAt[0] = 1e9; this.dirty = true;
  }

  private look(): void {
    if (!this.plan) return;
    this.lights.apply(this.theme, STYLES[this.plan.city], this.u);
    this.gl.setClearColor(this.u.uHaze.value, this.o.transparent ? 0 : 1);
  }
  /**
   * A mesh that draws only the parts that are large enough to see at this zoom. The parts lie behind each other:
   * [shadow only, far, main, near, close, end], see `MeshBuilder.geometry`.
   */
  private layered(b: MeshBuilder, mat: MeshLambertMaterial): Mesh {
    const m = new Mesh(b.geometry(), mat), g = m.geometry, p = g.userData.parts as number[], view = this.view;
    const range = (from: number, to: number) => { g.drawRange.start = from; g.drawRange.count = to - from; };
    m.onBeforeRender = () => { const z = view.zoom; range(p[z < FAR_ZOOM ? 1 : 2]!, p[z < FAR_ZOOM ? 3 : z < CLOSE_ZOOM ? 4 : 5]!); };
    m.onBeforeShadow = () => range(p[0]!, p[3]!);
    return m;
  }

  private inTile(t: GroundTile, x: number, z: number): boolean { const [u, v] = uv(x, z); return u >= t.u0 && u < t.u1 && v >= t.v0 && v < t.v1; }
  private far(t: GroundTile): number { return Math.hypot((t.u0 + t.u1) / 2 - this.view.u, ((t.v0 + t.v1) / 2 - this.view.v) * 0.7); }
  private addExtra(b: MeshBuilder): void { if (!b.vertices) return; const m = this.layered(b, this.mat); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.extra.push(m); }

  /** (Re)build one piece of the map: ground, buildings, trees and the game's objects on it. */
  private build(c: Chunk): void {
    const st = STYLES[c.plan.city];
    if (!c.ground) {
      const g = new MeshBuilder(); g.cull = true; groundChunk(g, c.plan, st, c.tile);
      c.ground = this.layered(g, this.cut); c.ground.receiveShadow = true; this.scene.add(c.ground);
    }
    const b = new MeshBuilder(); b.cull = true;
    shoreChunk(b, c.plan, st, c.tile);
    for (const l of c.lots) {
      const o = this.byLot.get(l.id);
      if (o || l.site || l.arena !== undefined) {
        b.push().move(l.x, CURB, l.z).turn((l.face * Math.PI) / 2);
        const w = l.face % 2 ? l.d : l.w, d = l.face % 2 ? l.w : l.d;
        b.top = 0;
        if (o) drawModel(b, o.model, { w, d, seed: l.seed, style: st, floors: o.floors, look: o.look, accent: o.accent, progress: o.progress });
        else drawModel(b, l.site ?? "stadium", { w, d, seed: l.seed, style: st, ...(l.site === "airport" ? { look: this.plan!.city } : {}) });
        this.tops.set(o ? o.id : l.site ?? l.id, b.top);
        b.pop();
      } else filler(b, l, st);
    }
    for (const p of c.plan.props) if (this.inTile(c.tile, p.x, p.z)) {
      const wet = p.kind === "sailboat" || p.kind === "boat" || p.kind === "ship";
      prop(b, p, st, wet ? WATER_Y + 0.02 : 0.07);
    }
    if (c.city) { this.scene.remove(c.city); c.city.geometry.dispose(); }
    c.city = this.layered(b, this.mat); c.city.castShadow = c.city.receiveShadow = true;
    this.scene.add(c.city);
    c.dirty = false; this.dirty = true;
    this.onBuilt?.();
  }

  /** How high a game object, company site or monument reaches (world units), once it is built. Pins go above it. */
  topOf(id: string): number | undefined { return this.tops.get(id); }

  /** Put the game's places on the map. Only the pieces that changed are rebuilt. */
  setObjects(list: readonly MapObject[]): void {
    const key = (o?: MapObject) => (o ? `${o.model}|${o.floors}|${o.look}|${o.accent}|${o.progress}` : "");
    const next = new Map(list.map((o) => [o.lot, o]));
    const lots = new Set([...this.byLot.keys(), ...next.keys()]);
    const changed = new Set([...lots].filter((l) => key(this.byLot.get(l)) !== key(next.get(l))));
    this.byLot = next; this.objects = new Map(list.map((o) => [o.id, o]));
    for (const c of this.chunks) if (!c.dirty && c.lots.some((l) => changed.has(l.id))) this.build(c);
    if (changed.size) { this.shadowAt[0] = 1e9; this.dirty = true; }
    if (this.plan && changed.has(this.plan.sites.airport.id)) this.flights();
  }

  /** Who flies from the airport: a few others, and you as soon as you have an airline. */
  private flights(): void {
    const o = this.plan && this.byLot.get(this.plan.sites.airport.id), l = readLook(o?.look, this.plan?.city);
    this.traffic?.setFlights([o?.accent ?? "#6b7a8f", "#c2556b", ...(l.own && o?.accent ? [o.accent] : ["#3a4fa3"])], AIRFIELDS[l.city].strips.slice(0, l.runways));
  }

  /** What is under a tap: a game object or a monument (hits its whole height). */
  pick(sx: number, sy: number): Picked | null {
    if (!this.plan) return null;
    let best: Picked | null = null, bz = -Infinity;
    const test = (x: number, z: number, w: number, d: number, h: number, hit: Picked) => {
      const [cx, cy] = this.view.toScreen(x, 0, z), k = this.view.scale;
      // A whole field, such as the airport: exactly what lies under the finger, so that its neighbour can be touched too.
      if (Math.max(w, d) > 10) { if ([0, Math.min(h, 1)].some((y) => { const [gx, gz] = this.view.toGround(sx, sy, y); return Math.abs(gx - x) < w / 2 && Math.abs(gz - z) < d / 2; }) && x + z > bz) { bz = x + z; best = hit; } return; }
      const hw = ((w + d) * Math.SQRT1_2) / 2 * k, top = h * Math.sqrt(1 - SIN * SIN) * k, hv = hw * SIN;
      if (Math.abs(sx - cx) < hw * 0.92 && sy < cy + hv * 0.9 && sy > cy - top - hv * 0.9 && x + z > bz) { bz = x + z; best = hit; }
    };
    for (const o of this.objects.values()) { const l = this.plan.lots.find((q) => q.id === o.lot); if (l) test(l.x, l.z, l.w, l.d, (o.floors ?? 2) * 0.3 + 0.4, { kind: "object", id: o.id }); }
    for (const l of this.plan.landmarks) test(l.x, l.z, l.w, l.d, 3, { kind: "landmark", id: l.id as LandmarkId });
    return best;
  }

  /** Call after changing `view`. */
  moved(): void { this.dirty = true; this.onView?.(this.view); }

  private glide(u: number, v: number, zoom: number, ms: number): Promise<void> {
    const job = ++this.glideJob, from = { u: this.view.u, v: this.view.v, z: this.view.zoom }, t0 = performance.now();
    return new Promise((done) => {
      const step = () => {
        if (job !== this.glideJob) return done();
        const t = ms > 0 ? Math.min(1, (performance.now() - t0) / ms) : 1, e = 1 - Math.pow(1 - t, 3);
        this.view.moveTo(from.u + (u - from.u) * e, from.v + (v - from.v) * e, from.z * Math.pow(zoom / from.z, e)); this.moved();
        if (t < 1) requestAnimationFrame(step); else done();
      };
      step();
    });
  }
  /** Stop gliding, because the player takes over. */
  halt(): void { this.glideJob++; }
  /** Glide to a point of the map (world axes). */
  flyTo(x: number, z: number, zoom = this.view.zoom, ms = 650): Promise<void> { const [u, v] = uv(x, z); return this.glide(u, v, zoom, ms); }
  /** Back to a view you saved earlier (screen axes). */
  flyBack(at: { u: number; v: number; zoom: number }, ms = 500): Promise<void> { return this.glide(at.u, at.v, at.zoom, ms); }
  /**
   * Show one thing as large as fits: `size` = its footprint, `top` = its height, `pad` = pixels at the top and
   * bottom of the view that something else covers (buttons, the edge of a page).
   */
  focus(at: { x: number; z: number; size: number; top: number }, ms = 700, pad: readonly [number, number] = [64, 34]): Promise<void> {
    const { width: w, height: h } = this.view, need = at.top * COS + at.size * 1.25 * SIN;
    const zoom = Math.max(0.75, Math.min(2.1, (h - pad[0] - pad[1]) / (need * PX), (w - 60) / (at.size * Math.SQRT2 * PX)));
    const [u, v] = uv(at.x, at.z), low = (pad[0] - pad[1]) / 2 / (PX * zoom);
    return this.glide(u, v - (low + (at.top / 2) * COS) / SIN, zoom, ms);
  }

  start(): void { this.paused = false; if (!this.raf) this.raf = requestAnimationFrame(this.frame); }
  /** Stop drawing while something else covers the map. */
  pause(): void { this.paused = true; cancelAnimationFrame(this.raf); this.raf = 0; }

  private frame = (now: number): void => {
    this.raf = this.paused ? 0 : requestAnimationFrame(this.frame);
    // Moving water and traffic need no more than 30 pictures a second.
    if (!this.dirty && (!this.motion || now - this.last < 33)) return;
    this.last = now; this.render(now / 1000);
  };

  render(time = 0): void {
    this.u.uTime.value = time;
    const v = this.view, w = this.window, hu = (w.hu = v.width / 2 / v.scale), hv = (w.hv = v.height / 2 / v.scale / SIN);
    w.u = v.u; w.v = v.v;
    this.traffic?.step(this.motion ? Math.max(0, Math.min(0.1, time - this.moment)) : 0, this.motion ? time : 0, w, v.zoom > 0.72);
    this.moment = time;
    const [su, sv, sz] = this.shadowAt;
    if (Math.abs(v.u - su) > hu * 0.22 || Math.abs(v.v - sv) > hv * 0.16 || Math.abs(Math.log(v.zoom / (sz || 1))) > 0.16) {
      const [x, z] = xz(v.u, v.v);
      this.lights.aim(x, z, hu * 1.5 + 2, (hv * 1.3 + 8) * 0.92);
      this.gl.shadowMap.needsUpdate = true; this.shadowAt = [v.u, v.v, v.zoom];
    }
    this.gl.setViewport(0, this.size[1] - v.height, v.width, v.height);
    this.gl.setScissor(0, this.size[1] - v.height, v.width, v.height); this.gl.setScissorTest(v.height < this.size[1]);
    this.gl.render(this.scene, v.cam);
    this.dirty = false;
  }

  stats(): { calls: number; triangles: number; geometries: number } { const i = this.gl.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries }; }

  private clear(): void {
    const drop = (m?: Mesh) => { if (m) { this.scene.remove(m); (m.geometry as BufferGeometry).dispose(); } };
    for (const c of this.chunks) { drop(c.ground); drop(c.city); }
    this.extra.forEach(drop); this.traffic?.dispose(); this.traffic = null;
    this.chunks = []; this.extra = []; this.byLot = new Map(); this.objects = new Map(); this.tops = new Map();
  }
  private revive = (): void => { this.look(); this.shadowAt[0] = 1e9; this.dirty = true; if (this.paused) this.render(this.moment); };
  dispose(): void { this.canvas.removeEventListener("webglcontextrestored", this.revive); this.building++; this.pause(); this.clear(); this.gl.dispose(); }
}
