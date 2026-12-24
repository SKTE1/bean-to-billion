import { Group, Mesh, OrthographicCamera, Scene, SRGBColorSpace, PCFShadowMap, WebGLRenderer, DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, type BufferAttribute, type MeshLambertMaterial } from "three";
import type { PlanCity as CityId } from "@b2b/plan";
import { Lights, type Theme } from "./lights";
import { cityMaterial, makeUniforms, type CityUniforms } from "./material";
import { MeshBuilder, type P2, type Rgb } from "./mesh";
import { drawModel, type ModelId } from "./models";
import { apronOf, machine, person, room, type Person, type RoomSpec } from "./models/interior";
import { bit, court, lamp, tree } from "./models/kit";
import { STYLES } from "./styles";

/** What a small stage can show. */
export type DioramaScene =
  | { kind: "outside"; city: CityId; look: string; model?: ModelId; w?: number; d?: number; accent?: string; progress?: number }
  | ({ kind: "inside"; city: CityId } & Omit<RoomSpec, "style">)
  | { kind: "machine"; city: CityId; tier: number };

export interface DioramaOptions { theme?: Theme; motion?: boolean; maxDpr?: number }

/** Remembers where every painted part starts, so that a scene can be put together piece by piece. */
class Parts extends MeshBuilder {
  marks: number[] = [];
  override fine = 0;
  override paint(color: string | Rgb, layer?: Parameters<MeshBuilder["paint"]>[1]): this { if (this.marks.at(-1) !== this.vertices) this.marks.push(this.vertices); return super.paint(color, layer); }
}
interface Assembly { at: BufferAttribute; home: Float32Array; parts: { from: number; to: number; c: [number, number, number]; t: number; done: boolean }[] }
interface Actor { mesh: Mesh; p: Person }

const PITCH = 0.6, MIDDLE = Math.PI / 4, MAX_TURN = 0.62;
let current: Diorama | null = null;

/**
 * One café (outside, inside, or only a machine) on a small stage, with the same materials and light as the city.
 * There is never more than one: making a new one puts the old one away. Call `dispose` when the page closes.
 */
export class Diorama {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  private readonly u: CityUniforms = makeUniforms();
  private readonly lights: Lights;
  private readonly mat: MeshLambertMaterial;
  private readonly stage = new Group();
  private actors: Actor[] = [];
  private build: { list: Assembly[]; t0: number; ms: number; done: () => void } | null = null;
  private spec: DioramaScene | null = null;
  private box = { w: 3, d: 3, h: 1.4 };
  private lampsAt: P2[] = [];
  private turn = 0;
  private size: [number, number] = [300, 200];
  private raf = 0;
  private last = 0;
  private dirty = true;
  private seen = true;
  private gone = false;
  private theme: Theme;
  private motion: boolean;

  constructor(readonly canvas: HTMLCanvasElement, private o: DioramaOptions = {}) {
    current?.dispose(); current = this;
    this.theme = o.theme ?? "light"; this.motion = o.motion ?? true;
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.gl.outputColorSpace = SRGBColorSpace; this.gl.setClearColor(0, 0);
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    this.lights = new Lights(this.scene, { width: 1024, height: 1024 });
    this.mat = cityMaterial(this.u); this.scene.add(this.stage);
    canvas.addEventListener("webglcontextrestored", this.revive);
  }
  private revive = (): void => { this.gl.shadowMap.needsUpdate = true; this.dirty = true; };

  resize(w: number, h: number, dpr = Math.min(window.devicePixelRatio || 1, this.o.maxDpr ?? 2)): void { this.size = [w, h]; this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); this.frameUp(); }
  setTheme(t: Theme): void { this.theme = t; this.light(); }
  /** Turn by finger, in radians. */
  turnBy(a: number): void { this.turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, this.turn + a)); this.frameUp(); }
  /** Tell whether anybody can see it: off screen nothing is drawn. */
  setSeen(on: boolean): void { this.seen = on; if (on) this.start(); else this.stop(); }

  /** Show a scene. With `ms` it is put together piece by piece; the promise resolves when it stands. */
  show(s: DioramaScene, ms = 0): Promise<void> {
    this.finish(); this.clear(); this.spec = s;
    const st = STYLES[s.city], fixed = new Parts(), b = new Parts();
    let people: Person[] = [], apron: string | Rgb = "#2f6b5a"; this.lampsAt = [];
    if (s.kind === "inside") {
      const r = room(fixed, b, { ...s, style: st }); people = r.people; this.lampsAt = r.lamps; this.box = { w: r.w, d: r.d, h: r.h }; apron = apronOf(s.look);
    } else if (s.kind === "outside") {
      const w = s.w ?? 2.2, d = s.d ?? 2.1, W = w + 0.75, D = d + 0.7;
      // A piece of the pavement and the street.
      fixed.paint(st.ground.paving, "paving").box(0, -0.12, 0, W, 0.12, D, { foot: 0 }); bit(fixed.paint(st.ground.asphalt, "asphalt"), 0, -0.12, D / 2 + 0.16, W, 0.07, 0.32);
      fixed.paint("#f3ead6"); for (let i = 0; i < 4; i++) fixed.box(((i + 0.5) / 4 - 0.5) * W, -0.05, D / 2 + 0.22, W * 0.12, 0.004, 0.03, { foot: 0 });
      b.top = 0; drawModel(b, s.model ?? "cafe", { w, d, seed: 0.37, style: st, look: s.look, accent: s.accent, progress: s.progress });
      const c = { w: W, d: D, seed: 0.3, style: st }; tree(b, c, -W / 2 + 0.2, D / 2 - 0.2, 0.62, 0); lamp(b, W / 2 - 0.12, 0, D / 2 - 0.12, 0.62); this.lampsAt = [[W / 2 - 0.12, D / 2 - 0.12], [0, d / 2 - 0.25], [-w * 0.3, d / 2 - 0.2]];
      this.box = { w: W, d: D + 0.3, h: Math.min(1.5, b.top) };
    } else {
      court(fixed, { w: 1, d: 0.62, seed: 0.4, style: st }, "#e8cfa6", [], "wood"); machine(b, s.tier, 0, 0.03, 0); this.box = { w: 0.72, d: 0.46, h: 0.42 };
    }
    const a = this.add(fixed, false), c = this.add(b, true);
    for (const p of people) { const q = new Parts(); person(q, p, apron); const m = this.add(q, true); m.position.set(p.x, p.barista ? 0.09 : 0, p.z); m.rotation.y = p.turn; this.actors.push({ mesh: m, p }); }
    this.light(); this.frameUp();
    if (ms <= 0) { this.start(); return Promise.resolve(); }
    const parts = [this.assembly(a, fixed), this.assembly(c, b)], n1 = parts[0]!.parts.length, n2 = parts[1]!.parts.length;
    parts[0]!.parts.forEach((p, i) => { p.t = (i / n1) * 0.12; }); parts[1]!.parts.forEach((p, i) => { p.t = 0.1 + (i / n2) * 0.72; });
    for (const x of this.actors) x.mesh.visible = false;
    return new Promise((done) => { this.build = { list: parts, t0: performance.now(), ms, done }; this.step(0); this.start(); });
  }
  /** Skip the building animation. */
  finish(): void { const b = this.build; if (!b) return; this.step(2); this.build = null; for (const x of this.actors) x.mesh.visible = true; this.gl.shadowMap.needsUpdate = true; this.dirty = true; b.done(); }

  private add(b: MeshBuilder, shadow: boolean): Mesh { const m = new Mesh(b.geometry(), this.mat); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; this.stage.add(m); return m; }
  private assembly(m: Mesh, b: Parts): Assembly {
    const at = m.geometry.getAttribute("position") as BufferAttribute, home = new Float32Array(at.array as Float32Array), marks = [...b.marks, b.vertices];
    const parts = marks.slice(0, -1).map((from, i) => { const to = marks[i + 1]!, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = from; k < to; k++) for (let q = 0; q < 3; q++) { const v = home[k * 3 + q]!; if (v < lo[q]!) lo[q] = v; if (v > hi[q]!) hi[q] = v; } return { from, to, c: [(lo[0]! + hi[0]!) / 2, lo[1]!, (lo[2]! + hi[2]!) / 2] as [number, number, number], t: 0, done: false }; }).filter((p) => p.to > p.from);
    return { at, home, parts };
  }
  /** Every part drops into its place and springs a little. t runs from 0 to 1. */
  private step(t: number): void {
    for (const a of this.build?.list ?? []) {
      const P = a.at.array as Float32Array;
      for (const p of a.parts) {
        if (p.done) continue;
        const k = Math.max(0, Math.min(1, (t - p.t) / 0.17)), q = k - 1, s = k <= 0 ? 0 : 1 + 2.4 * q * q * q + 1.4 * q * q, y = (1 - k) * (1 - k) * 0.55; p.done = k >= 1;
        for (let i = p.from; i < p.to; i++) for (let c = 0; c < 3; c++) { const h = a.home[i * 3 + c]!; P[i * 3 + c] = p.done ? h : p.c[c]! + (h - p.c[c]!) * s + (c === 1 ? y : 0); }
      }
      a.at.needsUpdate = true;
    }
  }

  private light(): void {
    if (!this.spec) return;
    const L = this.lights, night = this.theme === "dark", inside = this.spec.kind !== "outside"; L.apply(this.theme, STYLES[this.spec.city], this.u);
    if (inside) { // Lamps make the evening warm; it is never blue in here.
      this.u.uNight.value = night ? 0.5 : 0;
      L.sun.color.set(night ? "#ffd3a0" : "#fff1d8"); L.sun.intensity = night ? 1.25 : 2.5; L.sky.color.set(night ? "#ffcf9c" : "#eef4ff"); L.sky.groundColor.set(night ? "#8a6a70" : "#f0dcc0"); L.sky.intensity = night ? 1.35 : 2; L.fill.color.set(night ? "#ff9f66" : "#ffe3c2"); L.fill.intensity = night ? 0.6 : 0.8;
    }
    // Pools of light under the lamps.
    const n = 64, R = Math.max(this.box.w, this.box.d) * 1.1, data = new Uint8Array(n * n * 4), s2 = Math.SQRT1_2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2 * R, v = (j / (n - 1) - 0.5) * 2 * R, x = (u + v) * s2, z = (v - u) * s2; let g = 0; for (const [lx, lz] of this.lampsAt) g += Math.exp(-((x - lx) ** 2 + (z - lz) ** 2) / 0.28); const k = (j * n + i) * 4; data[k] = 255; data[k + 1] = Math.min(1, g * 0.62) * 255; data[k + 2] = data[k + 3] = 255; }
    const t = new DataTexture(data, n, n, RGBAFormat, UnsignedByteType); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; this.u.uGround.value.dispose(); this.u.uGround.value = t; this.u.uGroundRect.value.set(-R, -R, 1 / (2 * R), 1 / (2 * R));
    L.aim(0, 0, R, R); this.gl.shadowMap.needsUpdate = true; this.dirty = true;
  }
  private frameUp(): void {
    const { w, d, h } = this.box, [pw, ph] = this.size, a = MIDDLE + this.turn, S = Math.sin(PITCH), C = Math.cos(PITCH);
    // Room for every angle it can be turned to.
    const hu = ((w + d) / 2) * Math.SQRT1_2 * 1.03, hv = ((w + d) / 2) * Math.SQRT1_2 * S, top = h * C, k = Math.max((2 * hu) / pw, (2 * hv + top + 0.1) / ph) * 1.1, W = (pw * k) / 2, H = (ph * k) / 2, c = this.cam, y = (h - 0.1) / 2;
    c.left = -W; c.right = W; c.top = H; c.bottom = -H; c.position.set(Math.sin(a) * C * 30, y + S * 30, Math.cos(a) * C * 30); c.up.set(0, 1, 0); c.lookAt(0, y, 0); c.updateProjectionMatrix(); this.dirty = true; this.start();
  }

  /** The people of the room at time t (seconds). */
  private act(t: number): void {
    for (const { mesh: m, p } of this.actors) {
      const k = p.seed * 20;
      if (p.path) {
        const [a, e] = [p.path[0]!, p.path[1]!], len = p.barista ? 9 : 14, q = ((t + k) % len) / len, move = 0.12, away = q > 0.5, f = q < move ? 1 - q / move : q < 0.5 ? 0 : q < 0.5 + move ? (q - 0.5) / move : 1, e2 = f * f * (3 - 2 * f), walking = f > 0 && f < 1;
        const dir = Math.atan2(e[0] - a[0], e[1] - a[1]), rest = p.barista ? (away ? Math.PI * (p.seed > 0.5 ? 1 : 0) : 0) : p.turn;
        m.position.set(a[0] + (e[0] - a[0]) * e2, (p.barista ? 0.09 : 0) + (walking ? Math.abs(Math.sin(t * 9)) * 0.012 : 0), a[1] + (e[1] - a[1]) * e2); const want = walking ? (away ? dir : dir + Math.PI) : rest + Math.sin(t * 0.9 + k) * 0.12; const diff = Math.atan2(Math.sin(want - m.rotation.y), Math.cos(want - m.rotation.y)); m.rotation.y += diff * 0.25;
      } else { m.rotation.y = p.turn + Math.sin(t * 0.7 + k) * 0.16 * Math.max(0, Math.sin(t * 0.23 + k)); m.rotation.x = Math.sin(t * 0.8 + k * 2) * 0.03; }
    }
  }
  private start(): void { if (!this.raf && this.seen && !this.gone) this.raf = requestAnimationFrame(this.frame); }
  private stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }
  private frame = (now: number): void => {
    this.raf = 0;
    const lively = this.build !== null || (this.motion && this.actors.length > 0);
    if (this.build) { const t = (now - this.build.t0) / this.build.ms; if (t >= 1) this.finish(); else { this.step(t); this.gl.shadowMap.needsUpdate = true; this.dirty = true; } }
    // Twenty pictures a second are enough for people who drink coffee.
    if (this.dirty || (lively && now - this.last > 48)) this.render(now / 1000);
    if (lively || this.dirty) this.start();
  };
  render(t: number): void {
    this.last = t * 1000; this.u.uTime.value = this.motion ? t : 0; if (this.motion && this.actors.length && !this.build) { this.act(t); this.gl.shadowMap.needsUpdate = true; }
    this.dirty = false; this.gl.render(this.scene, this.cam);
  }
  private clear(): void { for (const m of [...this.stage.children] as Mesh[]) { this.stage.remove(m); m.geometry.dispose(); } this.actors = []; }
  dispose(): void {
    if (this.gone) return; this.finish(); this.gone = true; this.stop(); this.clear(); this.canvas.removeEventListener("webglcontextrestored", this.revive);
    this.u.uGround.value.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); if (current === this) current = null;
  }
}
