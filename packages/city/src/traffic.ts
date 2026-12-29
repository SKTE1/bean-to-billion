import { DynamicDrawUsage, InstancedMesh, type Material, type Scene } from "three";
import { Rand, type AirStrip, type CityPlan, type Vec } from "@b2b/plan";
import { CURB } from "./buildings";
import { deckOf } from "./bridges";
import { lighten, MeshBuilder } from "./mesh";
import { car, hullShape } from "./props";
import { jet } from "./models/air";
import { WATER_Y } from "./shore";
import { along, drivable, streetsOf, type Way } from "./streets";
import type { CityStyle, VehicleKind } from "./styles/types";

type Fleet = NonNullable<CityStyle["vehicles"]>;
const FLEET: Fleet = [{ kind: "car", color: "#d9573f", weight: 2 }, { kind: "car", color: "#f3efe4", weight: 3 }, { kind: "car", color: "#3d6fa3", weight: 2 }, { kind: "taxi", color: "#e0a43a", weight: 2 }, { kind: "van", color: "#dfe3e0", weight: 1 }, { kind: "bus", color: "#2f8f83", weight: 1 }];
const LENGTH: Record<VehicleKind, number> = { car: 0.42, taxi: 0.42, van: 0.5, truck: 0.62, bus: 0.86, double_decker: 0.8, tram: 1.25 };
/** Cities that drive on the left. */
const LEFT = new Set(["london", "sydney", "osaka"]);
/** Height of the asphalt on ordinary streets and on boulevards. */
const LOW = 0.008, HIGH = CURB + 0.026;

function vehicle(b: MeshBuilder, kind: VehicleKind, color: string): void {
  const dark = "#2d3038", glass = "#9cc4d6", L = LENGTH[kind];
  // Contact shadow: the shadow map is not redrawn for things that move.
  const base = kind === "car" || kind === "taxi" ? 0.13 : 0.15;
  b.paint("#5f5d64", "plain").quad([-base, 0.004, L / 2 + 0.04], [base, 0.004, L / 2 + 0.04], [base, 0.004, -L / 2 - 0.04], [-base, 0.004, -L / 2 - 0.04]);
  const lights = (w: number, y: number) => {
    b.paint("#fff1c4", "plain").glow(1); for (const s of [-1, 1]) b.box(s * w, y, L / 2 + 0.002, 0.04, 0.03, 0.006, { foot: 0 });
    b.paint("#ff5b45", "plain").glow(0.8); for (const s of [-1, 1]) b.box(s * w, y, -L / 2 - 0.002, 0.04, 0.03, 0.006, { foot: 0 });
  };
  if (kind === "car" || kind === "taxi") { car(b, color); if (kind === "taxi") b.paint("#fff3cf", "plain").glow(1).box(0, 0.19, -0.02, 0.08, 0.03, 0.04, { foot: 0 }); return; }
  b.paint(dark, "plain").box(0, 0.015, 0, 0.2, 0.05, L - 0.06, { foot: 0 });
  if (kind === "van" || kind === "truck") {
    const box = kind === "truck" ? 0.27 : 0.2;
    b.paint(color, "plain").box(0, 0.05, L / 2 - 0.09, 0.2, 0.13, 0.18, { taper: 0.9, foot: 0.1 }).paint(glass, "plain").box(0, 0.11, L / 2 - 0.045, 0.17, 0.055, 0.1, { foot: 0 });
    b.paint(kind === "truck" ? lighten(color, 0.3) : color, "plain").box(0, 0.05, -0.1, 0.22, box, L - 0.22, { foot: 0.08, top: { color: lighten(color, 0.35) } });
  } else {
    const h = kind === "double_decker" ? 0.4 : kind === "tram" ? 0.29 : 0.25, parts = kind === "tram" ? 3 : 1, part = L / parts;
    for (let i = 0; i < parts; i++) {
      const z = -L / 2 + (i + 0.5) * part, l = part - (parts > 1 ? 0.035 : 0);
      b.paint(color, "plain").box(0, 0.04, z, 0.23, h, l, { foot: 0.08, top: { color: lighten(color, 0.4) } });
      for (const y of kind === "double_decker" ? [0.12, 0.29] : [0.14]) b.paint("#ffe9b8", "plain").glow(0.5).box(0, y, z, 0.236, 0.09, l - 0.08, { foot: 0 }).paint(glass, "plain").box(0, y + 0.004, z, 0.2, 0.09, l + 0.008, { foot: 0 });
    }
    if (kind === "tram") b.paint(dark, "plain").box(0, 0.06, 0, 0.18, 0.22, L - 0.1, { foot: 0 }).box(0, 0.33, -0.1, 0.14, 0.03, 0.3, { foot: 0 });
    else b.paint("#d3d6d4", "plain").box(0, 0.04 + h, -0.1, 0.14, 0.03, 0.26, { foot: 0 });
  }
  lights(0.07, 0.07);
}

function person(b: MeshBuilder, coat: string, legs: string): void {
  b.paint(legs, "plain").box(0, 0, 0, 0.03, 0.05, 0.022, { foot: 0 }).paint(coat, "plain").box(0, 0.045, 0, 0.044, 0.055, 0.03, { taper: 0.8, foot: 0 }).paint("#d9a27f", "plain").box(0, 0.102, 0, 0.026, 0.028, 0.026, { foot: 0, top: { color: "#5a4334" } });
}

function boat(b: MeshBuilder, kind: number, st: CityStyle): void {
  if (kind === 0) { // launch
    hullShape(b, 1, 0.34, 0.15, st.accents[1] ?? "#2f8f83"); b.paint("#f8f4ea", "doors").box(0, 0.13, -0.08, 0.22, 0.14, 0.42, { floors: 1, bay: 0.2 }).paint("#fffaf0", "plain").box(0, 0.27, -0.08, 0.27, 0.025, 0.5, { foot: 0 });
  } else if (kind === 1) { // ferry
    hullShape(b, 2.1, 0.62, 0.24, "#f6f1e6", "#2c4f78"); b.paint("#fffaf0", "bands").box(0, 0.24, -0.1, 0.48, 0.22, 1.25, { floors: 1, bay: 0.25 }).box(0, 0.46, -0.2, 0.36, 0.18, 0.8, { floors: 1, bay: 0.25 }); b.paint(st.accents[0]!, "plain").box(0, 0.62, -0.38, 0.14, 0.2, 0.18);
  } else { // sailing yacht
    hullShape(b, 1, 0.3, 0.14, "#f8f4ea"); b.paint("#8a6446", "plain").box(0, 0.1, 0.05, 0.024, 1.2, 0.024, { foot: 0 });
    b.paint("#fffaf0", "plain"); for (const [p, q] of [[0, -0.44], [-0.44, 0]] as const) b.tri([0, 0.24, p], [0, 0.24, q], [0, 1.24, 0.04]);
    b.paint("#f1c7a3", "plain"); for (const [p, q] of [[0.42, 0.09], [0.09, 0.42]] as const) b.tri([0.01, 0.22, p], [0.01, 0.22, q], [0.01, 1.02, 0.07]);
  }
  b.paint("#fff1c4", "plain").glow(1).box(0, kind === 1 ? 0.5 : 0.2, 0.36, 0.05, 0.05, 0.05, { foot: 0 });
}

/** A plane that starts or lands: it rolls over the runway, and climbs away over the map (or comes in from there). */
interface Flight extends Mover { x: number; z: number; /** Along the runway: +x, or towards the viewer. */ dx: number; dz: number; length: number; /** Seconds of one round, and where in it this one starts. */ round: number; from: number; lands: boolean }
interface Mover { mesh: InstancedMesh; slot: number }
/** The part of the map on screen, in screen axes: middle and half size. */
export interface Window { u: number; v: number; hu: number; hv: number }
interface Car extends Mover {
  len: number; v: number; lane: number; s: number;
  /** The lane after the next crossing; -1 = not chosen yet. */
  next: number;
  /** Progress on the crossing (0..1), or -1 when on a street. */
  turn: number; /** Seconds it has been stuck at a crossing. */ wait: number; path: Float64Array; node: number; big: boolean;
}
interface Lane { way: Way; dir: 1 | -1; start: number; end: number; node: number; cars: Car[]; side: number; y: number }
interface Walker extends Mover { line: Line; s: number; v: number; y: number; bob: number }
interface Line { pts: Vec[]; at: number[]; len: number; loop: boolean }

const line = (pts: Vec[], loop: boolean): Line => { const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1])); return { pts, at, len: at[at.length - 1]!, loop }; };

/** Cars, trams, boats and people of one city: one instanced mesh per kind and colour, moved a little every picture. */
export class Traffic {
  private readonly cars: Car[] = [];
  private readonly lanes: (Lane | null)[] = [];
  private readonly busy: Uint8Array;
  private readonly nodes: number[][];
  private readonly walkers: Walker[] = [];
  private readonly boats: Walker[] = [];
  private readonly meshes: InstancedMesh[] = [];
  private flights: Flight[] = [];
  private hangar: InstancedMesh[] = [];
  private readonly r: Rand;
  private view: Window = { u: 0, v: 0, hu: 0, hv: 0 };
  private readonly p = new Float64Array(5);
  private readonly q = new Float64Array(5);

  constructor(private readonly plan: CityPlan, st: CityStyle, private readonly mat: Material, private readonly scene: Scene) {
    const net = streetsOf(plan), good = drivable(plan), r = (this.r = new Rand(plan.lots.length * 7 + 11)), hand = LEFT.has(plan.city) ? -1 : 1;
    this.busy = new Uint8Array(net.crossings.length);
    this.nodes = net.crossings.map(() => []);
    net.ways.forEach((way, i) => { for (const dir of [1, -1] as const) {
      if (!good[i]) { this.lanes.push(null); continue; }
      const from = dir > 0 ? way.from : way.to;
      if (from >= 0) this.nodes[from]!.push(this.lanes.length);
      this.lanes.push({ way, dir, start: dir > 0 ? way.a : way.len - way.b, end: dir > 0 ? way.b : way.len - way.a, node: dir > 0 ? way.to : way.from, cars: [], side: (way.green ? (way.green + way.width / 2) / 2 : way.width * 0.23) * hand, y: way.kind === "boulevard" || way.kind === "tram" || way.kind === "motorway" ? HIGH : LOW });
    } });
    // Vehicles.
    const fleet = st.vehicles?.length ? st.vehicles : FLEET, total = fleet.reduce((a, f) => a + f.weight, 0), rows: Car[][] = fleet.map(() => []);
    for (let k = 0; k < this.lanes.length; k++) {
      const l = this.lanes[k];
      if (!l) continue;
      const main = l.way.kind !== "street", gap = main ? 4.6 : 7.5;
      for (let s = l.end - r.range(0.2, gap); s > l.start + 0.3; s -= r.range(gap * 0.5, gap * 1.5)) {
        let w = r.next() * total, i = 0;
        while (i < fleet.length - 1 && (w -= fleet[i]!.weight) > 0) i++;
        const len = LENGTH[fleet[i]!.kind], big = len > 0.7, front = l.cars[l.cars.length - 1];
        if ((big && !main) || (front && front.s - s < (front.len + len) / 2 + 0.2) || this.cars.length >= 1000) continue;
        const c: Car = { mesh: null as never, slot: 0, len, big, v: main ? 1.15 : 0.85, lane: k, s, next: -1, turn: -1, wait: 0, path: new Float64Array(11), node: -1 };
        l.cars.push(c); rows[i]!.push(c); this.cars.push(c);
      }
    }
    fleet.forEach((f, i) => this.make(rows[i]!, mat, (b) => vehicle(b, f.kind, f.color)));
    // People walk around the blocks.
    const looks = [["#d9573f", "#3b4252"], ["#f3e2bf", "#5a6b8c"], ["#3d7f8f", "#2f3440"], ["#e0a43a", "#4a4038"]] as const, folk: Walker[][] = looks.map(() => []);
    for (const b of plan.blocks) {
      const x = b.w / 2 - 0.13, z = b.d / 2 - 0.13, pts: Vec[] = [[b.x - x, b.z - z], [b.x + x, b.z - z], [b.x + x, b.z + z], [b.x - x, b.z + z], [b.x - x, b.z - z]];
      if (pts.some((p) => plan.shore(p[0], p[1]) < 0.4) || plan.groundAt(b.x + x, b.z) !== b.ground || plan.groundAt(b.x, b.z + z) !== b.ground) continue;
      const way = line(pts, true), n = Math.round(way.len / (b.district === "shopping" || b.district === "old_town" ? 5 : 11) + r.next() * 0.8);
      for (let i = 0; i < n; i++) folk[r.int(0, looks.length - 1)]!.push({ mesh: null as never, slot: 0, line: way, s: r.next() * way.len, v: r.range(0.1, 0.17) * (r.chance(0.5) ? 1 : -1), y: CURB + 0.01, bob: 0 });
    }
    looks.forEach((l, i) => { this.make(folk[i]!, mat, (b) => person(b, l[0], l[1])); this.walkers.push(...folk[i]!); });
    // Boats keep to the part of their lane that lies in open water.
    const fleetB: Walker[][] = [[], [], []];
    for (const lane of plan.boatLanes) {
      const whole = line([...lane], false), run: Vec[] = []; let best: Vec[] = [], under = false;
      for (let s = 0; s <= whole.len; s += 0.5) { along(whole, s, this.p); const w: Vec = [this.p[0]!, this.p[1]!]; if (plan.shore(w[0], w[1]) < -0.45) run.push(w); else { if (run.length > best.length) best = [...run]; run.length = 0; } }
      if (run.length > best.length) best = run;
      if (best.length < 8) continue;
      const open = line(best, Math.hypot(best[0]![0] - best[best.length - 1]![0], best[0]![1] - best[best.length - 1]![1]) < 1);
      for (const g of plan.bridges) for (const q of best) { const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], k = Math.max(0, Math.min(1, ((q[0] - g.a[0]) * dx + (q[1] - g.a[1]) * dz) / (dx * dx + dz * dz))); if (Math.hypot(q[0] - g.a[0] - dx * k, q[1] - g.a[1] - dz * k) < 1) under = true; }
      const wide = best.every((q) => plan.shore(q[0], q[1]) < -1.6), n = Math.max(1, Math.round(open.len / 20));
      for (let i = 0; i < n; i++) { const kind = under || !wide ? 0 : i % 3; fleetB[kind]!.push({ mesh: null as never, slot: 0, line: open, s: ((i + 0.5) * open.len) / n, v: kind === 2 ? 0.28 : 0.45, y: WATER_Y + 0.02, bob: 0.025 }); }
    }
    fleetB.forEach((f, i) => { this.make(f, mat, (b) => boat(b, i, st)); this.boats.push(...f); });
    this.step(0, 0, { u: 0, v: 0, hu: 0, hv: 0 });
  }

  /** Planes over the airport: `colors` = one for every kind that flies, `strips` = its runways. */
  setFlights(colors: readonly string[], strips: readonly AirStrip[]): void {
    for (const m of this.hangar) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); this.meshes.splice(this.meshes.indexOf(m), 1); }
    this.flights = []; this.hangar = [];
    const at = this.plan.sites.airport, round = 26, all: Flight[] = [];
    // One lands and one starts on every runway, never at the same moment.
    strips.forEach((q, i) => { for (const lands of [false, true]) all.push({ mesh: null as never, slot: 0, x: at.x + q.x, z: at.z + q.z, dx: q.side ? 0 : 1, dz: q.side ? 1 : 0, length: q.length, round, from: (i * 7.3 + (lands ? 0 : 13)) % round, lands }); });
    colors.forEach((c, k) => { const rows = all.filter((_, i) => i % colors.length === k), had = this.meshes.length; this.make(rows, this.mat, (b) => jet(b, 0, 0, 0, 0.72, c, -Math.PI / 2, false)); this.hangar.push(...this.meshes.slice(had)); });
    this.flights = all;
  }
  private fly(time: number): void {
    for (const f of this.flights) {
      const L = f.length;
      const t = ((time + f.from) % f.round) / f.round, run = f.lands ? 1 - t / 0.5 : t / 0.5;
      if (run < 0 || run > 1) continue;
      // `run` = 0 stands still at one end; it speeds up, leaves the ground at a third and climbs away. Landing is the same backwards.
      const way = run * run * 46, s = -L / 2 + 1 + way, up = Math.max(0, way - L * 0.62), y = CURB + 0.05 + up * up * 0.011, slope = Math.min(0.34, up * 0.022);
      const m = f.lands ? -s : s, tilt = f.lands ? -slope * 0.5 : slope, k = Math.max(0.001, Math.min(1, run / 0.08, (1 - run) / 0.06));
      this.put(f, f.x + f.dx * m, y, f.z + f.dz * m, f.dx, tilt, f.dz, k, 9);
    }
  }

  private make(rows: Mover[], mat: Material, draw: (b: MeshBuilder) => void): void {
    if (!rows.length) return;
    const b = new MeshBuilder(); b.seed = 200; draw(b);
    const m = new InstancedMesh(b.geometry(), mat, rows.length);
    m.instanceMatrix.setUsage(DynamicDrawUsage); m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false;
    rows.forEach((o, i) => { o.mesh = m; o.slot = i; });
    this.scene.add(m); this.meshes.push(m);
  }

  /** Write place and direction into the next free instance when it is on screen; `k` = size. */
  private put(o: Mover, x: number, y: number, z: number, dx: number, dy: number, dz: number, k: number, high = 0): void {
    const w = this.view;
    if (k < 0.01 || Math.abs((x - z) * Math.SQRT1_2 - w.u) > w.hu + 1.2 || Math.abs((x + z) * Math.SQRT1_2 - w.v) > w.hv + 2.5 + high * 1.4) return;
    const a = o.mesh.instanceMatrix.array, i = o.mesh.count++ * 16;
    a[i] = dz * k; a[i + 1] = 0; a[i + 2] = -dx * k; a[i + 3] = 0;
    a[i + 4] = 0; a[i + 5] = k; a[i + 6] = 0; a[i + 7] = 0;
    a[i + 8] = dx * k; a[i + 9] = dy * k; a[i + 10] = dz * k; a[i + 11] = 0;
    a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; a[i + 15] = 1;
  }

  /** Where a car is on a lane: x, z, direction x, z and height. */
  private spot(l: Lane, s: number, out: Float64Array): void {
    const w = l.way, t = l.dir > 0 ? s : w.len - s;
    along(w, t, out);
    out[2]! *= l.dir; out[3]! *= l.dir;
    out[0]! -= out[3]! * l.side; out[1]! += out[2]! * l.side;
    if (w.bridge) { const d = deckOf(this.plan, w.bridge), g = w.bridge, x = out[0]! - g.a[0], z = out[1]! - g.a[1]; out[4] = d.y((x * (g.b[0] - g.a[0]) + z * (g.b[1] - g.a[1])) / d.len) + 0.004; } else out[4] = l.y;
  }

  private choose(c: Car, l: Lane): number {
    const at = l.node < 0 ? null : this.nodes[l.node]!;
    let best = c.lane ^ 1, score = -9;
    if (at) {
      this.spot(l, l.end, this.p);
      for (const k of at) {
        if (k === (c.lane ^ 1)) continue;
        const n = this.lanes[k]!; this.spot(n, n.start, this.q);
        const ahead = this.p[2]! * this.q[2]! + this.p[3]! * this.q[3]!, v = ahead < -0.5 ? -5 : ahead * (c.big ? 2 : 0.35) + this.r.next() - (n.cars.length * 1.6) / (n.end - n.start + 0.5);
        if (v > score) { score = v; best = k; }
      }
    }
    return best;
  }

  private hidden(l: Lane): boolean {
    const p = this.p, w = this.view;
    this.spot(l, l.start, p); const u0 = (p[0]! - p[1]!) * Math.SQRT1_2 - w.u, v0 = (p[0]! + p[1]!) * Math.SQRT1_2 - w.v;
    this.spot(l, l.end, p); const u1 = (p[0]! - p[1]!) * Math.SQRT1_2 - w.u, v1 = (p[0]! + p[1]!) * Math.SQRT1_2 - w.v, U = w.hu + 1.5, V = w.hv + 3;
    return Math.min(u0, u1) > U || Math.max(u0, u1) < -U || Math.min(v0, v1) > V || Math.max(v0, v1) < -V;
  }
  /** A jam that does not clear: out of sight the first car moves to an empty street elsewhere. */
  private rescue(c: Car, l: Lane): boolean {
    const k = this.r.int(0, this.lanes.length - 1), n = this.lanes[k];
    if (!n || n.cars.length || n.end - n.start < c.len + 0.5 || !this.hidden(l) || !this.hidden(n)) return false;
    l.cars.shift(); n.cars.push(c); c.lane = k; c.s = (n.start + n.end) / 2; c.next = -1; c.wait = 0;
    return true;
  }

  /** Let everything move for `dt` seconds. No memory is used per picture. */
  step(dt: number, time: number, view: Window, folk = true): void {
    this.view = view;
    for (const m of this.meshes) m.count = 0;
    for (const l of this.lanes) if (l) for (let i = 0; i < l.cars.length; i++) {
      const c = l.cars[i]!;
      if (c.turn >= 0) continue;
      const front = i ? l.cars[i - 1]! : null, stop = front ? front.s - (front.len + c.len) / 2 - 0.14 : l.end;
      if (c.s < stop) c.s = Math.min(stop, c.s + c.v * dt);
      if (front || c.s < l.end || !dt) continue;
      if (c.next < 0) c.next = this.choose(c, l);
      const n = this.lanes[c.next]!, last = n.cars[n.cars.length - 1];
      if ((c.wait += dt) > 6 && this.rescue(c, l)) { i--; continue; }
      if (last && last.s - n.start < (last.len + c.len) / 2 + 0.14) { c.next = -1; continue; } // full: try another street next time
      if (l.node >= 0 && this.busy[l.node]) continue;
      // Over the crossing along a smooth curve.
      this.spot(l, l.end, this.p); this.spot(n, n.start, this.q);
      const d = Math.hypot(this.q[0]! - this.p[0]!, this.q[1]! - this.p[1]!), f = c.path;
      for (let k = 0; k < 5; k++) { f[k] = this.p[k]!; f[k + 5] = this.q[k]!; }
      f[10] = Math.max(0.3, d);
      l.cars.shift(); i--; n.cars.push(c);
      if (l.node >= 0) this.busy[l.node] = 1;
      c.node = l.node; c.lane = c.next; c.next = -1; c.s = n.start; c.turn = 0; c.wait = 0;
    }
    for (const c of this.cars) {
      const l = this.lanes[c.lane]!, p = this.p;
      if (c.turn >= 0) {
        const f = c.path, h = f[10]! * 0.45;
        c.turn += (c.v * 0.85 * dt) / f[10]!;
        const t = Math.min(1, c.turn), u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
        const x1 = f[0]! + f[2]! * h, z1 = f[1]! + f[3]! * h, x2 = f[5]! - f[7]! * h, z2 = f[6]! - f[8]! * h;
        const dx = u * u * (x1 - f[0]!) + 2 * u * t * (x2 - x1) + t * t * (f[5]! - x2), dz = u * u * (z1 - f[1]!) + 2 * u * t * (z2 - z1) + t * t * (f[6]! - z2), m = Math.hypot(dx, dz) || 1;
        this.put(c, b0 * f[0]! + b1 * x1 + b2 * x2 + b3 * f[5]!, f[4]! + (f[9]! - f[4]!) * t, b0 * f[1]! + b1 * z1 + b2 * z2 + b3 * f[6]!, dx / m, 0, dz / m, c.node < 0 ? 0.001 : 1);
        if (c.turn >= 1) { c.turn = -1; if (c.node >= 0) this.busy[c.node] = 0; }
        continue;
      }
      let slope = 0;
      if (l.way.bridge) { this.spot(l, Math.min(l.end, c.s + 0.1), this.q); this.spot(l, c.s, p); slope = Math.max(-0.4, Math.min(0.4, (this.q[4]! - p[4]!) / 0.1)); } else this.spot(l, c.s, p);
      // Where a street just ends, cars fade in and out.
      const back = l.dir > 0 ? l.way.from : l.way.to, k = Math.min(l.node < 0 ? (l.end - c.s) / 0.7 : 1, back < 0 ? (c.s - l.start) / 0.7 : 1, 1);
      this.put(c, p[0]!, p[4]!, p[1]!, p[2]!, slope, p[3]!, Math.max(0.001, k));
    }
    if (folk) this.walk(this.walkers, dt, time);
    this.walk(this.boats, dt, time);
    this.fly(time);
    for (const m of this.meshes) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } }
  }

  private walk(list: Walker[], dt: number, time: number): void {
    const p = this.p;
    for (const w of list) {
      const l = w.line.len; let k = 1;
      w.s += w.v * dt;
      if (w.line.loop) w.s = (w.s + l) % l;
      else { if (w.s > l) { w.s = l; w.v = -w.v; } else if (w.s < 0) { w.s = 0; w.v = -w.v; } k = Math.max(0.001, Math.min(1, w.s / 1.5, (l - w.s) / 1.5)); }
      along(w.line, w.s, p);
      const g = w.v < 0 ? -1 : 1;
      this.put(w, p[0]!, w.y + (w.bob ? Math.sin(time * 1.4 + w.slot * 2) * w.bob : 0), p[1]!, p[2]! * g, 0, p[3]! * g, k);
    }
  }

  dispose(): void { for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); } }
}

