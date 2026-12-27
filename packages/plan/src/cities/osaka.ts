import { hash2, uv } from "../geom";
import type { CitySpec, Lot, PlanDraft, Vec } from "../types";
import { addLot, clearLine, cutStreet, fillGaps, keepOnly, plots, put, streetLines } from "./quayside";

/*
 * Osaka, turned so that the bay in the west lies at the lower left and the castle in the east at the upper right.
 * Two arms of the river hold a long island with the city hall; an L-shaped canal closes off the merchants' quarter;
 * the railway loop on its viaduct ties together the towers around the station, the castle, the old streets and the harbour.
 * Everything follows the street grid, so places are written on world axes (x = south, z = west). The numbers fit the street
 * lines of this seed: x … −40.3 −34.3 −26.6 | river | −6.4 0 6.6 12.7 | canal | 25.9 32.7 39.3 45.3 53 …, z … −29.9 −23.7 −17.6 −11.8 −6.1 0 6.2 …
 */
const g = (x: number, z: number): Vec => uv(x, z);
const rect = (x0: number, z0: number, x1: number, z1: number): Vec[] => [g(x0, z0), g(x1, z0), g(x1, z1), g(x0, z1)];
const onGrid = (pts: [number, number][]): Vec[] => pts.map(([x, z]) => g(x, z));

const CASTLE = { x: 5, z: -46 }, KOFUN = { x: 69.2, z: 9.3 }, TEMPLE = { x: 46, z: -9 };

/** Outline of a keyhole tomb, `m` units wider than the mound itself: round at one end, a trapezoid at the other. */
const keyhole = (m: number): Vec[] => {
  const cx = KOFUN.x - 3.4, r = 3.5 + m, out: [number, number][] = [];
  for (let i = 0; i <= 14; i++) { const a = 0.7 + (i / 14) * (Math.PI * 2 - 1.4); out.push([cx + Math.cos(a) * r, KOFUN.z + Math.sin(a) * r]); }
  out.push([KOFUN.x + 6.4 + m, KOFUN.z - 3.9 - m], [KOFUN.x + 6.4 + m, KOFUN.z + 3.9 + m]);
  return onGrid(out);
};

/** The raked court of the temple: soft edges in the moss, wide before the hall, narrow at the gate. */
const sandGarden = (): Vec[] => {
  const key: [number, number][] = [[-1, 8.1], [-1.2, 6.4], [-3, 5.2], [-5.2, 4.6], [-5.7, 2.2], [-5.3, -0.2], [-3.6, -0.9], [-3.4, -2.4], [-3.5, -5.4], [-2.4, -6.3], [2.4, -6.3], [3.5, -5.4], [3.4, -2.4], [3, -0.6], [1.7, 0.6], [1.5, 3], [1.2, 6.4], [1, 8.1]], out: Vec[] = [], n = key.length;
  for (let i = 0; i < n; i++) {
    if (i === n - 1) { out.push(g(TEMPLE.x + key[i]![0], TEMPLE.z + key[i]![1])); break; }
    const p = key[Math.max(0, i - 1)]!, a = key[i]!, b = key[i + 1]!, q = key[Math.min(n - 1, i + 2)]!;
    for (let k = 0; k < 4; k++) { const t = k / 4, f = (j: 0 | 1) => 0.5 * (2 * a[j] + (b[j] - p[j]) * t + (2 * p[j] - 5 * a[j] + 4 * b[j] - q[j]) * t * t + (3 * a[j] - p[j] - 3 * b[j] + q[j]) * t ** 3); out.push(g(TEMPLE.x + f(0), TEMPLE.z + f(1))); }
  }
  return out;
};

/** Middle line of the railway loop: a box with round corners, in pieces of about 2.7 units. */
const LOOP: Vec[] = (() => {
  const x0 = -38.85, x1 = 34.15, z0 = -28.45, z1 = 39.35, r = 5.4, out: Vec[] = [];
  const line = (a: Vec, b: Vec) => { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.7); for (let i = 0; i < n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); };
  const bend = (cx: number, cz: number, from: number) => { for (let i = 0; i < 4; i++) { const a = from + (i / 4) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  line([x1, z0 + r], [x1, z1 - r]); bend(x1 - r, z1 - r, 0);
  line([x1 - r, z1], [x0 + r, z1]); bend(x0 + r, z1 - r, Math.PI / 2);
  line([x0, z1 - r], [x0, z0 + r]); bend(x0 + r, z0 + r, Math.PI);
  line([x0 + r, z0], [x1 - r, z0]); bend(x1 - r, z0 + r, Math.PI * 1.5);
  return [...out, out[0]!];
})();
const STATIONS: Vec[] = [[-38.85, 0], [8, -28.45], [34.15, 9.2], [2.8, 39.35]];

/** The shopping canal: houses with their signs right on the quay, a bridge at every street. */
function canal(d: PlanDraft): void {
  const here = (p: { x: number; z: number }) => p.x > 13.1 && p.x < 25.1 && p.z > -12.3 && p.z < 47;
  keepOnly(d.lots, (l) => !here(l)); keepOnly(d.props, (p) => !here(p) || p.kind === "lamp");
  for (const k of d.blocks) if (here(k)) { k.ground = "paving"; k.pattern = "plaza"; }
  const zs = streetLines(d, "z").filter((l) => l.at > -12.5 && l.at < 45);
  zs.forEach((l, i) => {
    if (l.w > 1.2 || i % 2 === 0) d.bridges.push({ a: [16.4, l.at], b: [21.6, l.at], width: l.w > 1.2 ? 2 : 1.25, style: "flat" });
    else put(d, "x_footbridge", 19, l.at, Math.PI / 2, 5.4);
    const next = zs[i + 1];
    if (!next) return;
    const from = l.at + l.w / 2 + 0.34, to = next.at - next.w / 2 - 0.34;
    plots(d, from, to, 1.5, 2.2).forEach(([z, w], k) => addLot(d, { id: `canal${i}.${k}`, x: 14.75, z, w: 2.5, d: w - 0.04, face: 1, district: "shopping", form: "block", floors: d.rand.int(5, 8), prime: 0.95 }));
    plots(d, from, to, i < 2 || i > 6 ? 2.1 : 1.4, i < 2 || i > 6 ? 3 : 2.4).forEach(([z, w], k) => addLot(d, { id: `quay${i}.${k}`, x: 23.35, z, w: 2.6, d: w - 0.04, face: 1, district: "old_town", form: "row", floors: d.rand.int(2, 3), prime: 0.8 }));
    for (let z = from; z < to; z += 2.1) { put(d, "x_quaylights", 16.95, z + 0.5, 0); put(d, "x_quaylights", 21.05, z + 0.5, 0); put(d, "lamp", 16.5, z + 1.4, Math.PI / 2); put(d, "lamp", 21.5, z + 0.2, -Math.PI / 2); }
    for (let z = from - 0.2; z < to; z += 0.68) put(d, "x_glimmer", 17.35 + hash2(i, Math.round(z * 9)) * 0.3, z, 0, z + 2.6 < next.at - next.w / 2 ? 1.1 : 0.6);
    if (i % 2 === 0) put(d, "x_cruise", 18.2 + (i % 3) * 0.7, (from + to) / 2, i % 4 ? 0 : Math.PI);
  });
  // The short canal from the river: a quiet quay with cherry trees on both sides.
  for (let x = -6; x < 24; x += 1.5) for (const z of [-16.75, -12.65]) if (d.shore(x, z) > 0.4) put(d, Math.round(x / 1.5) % 4 === 0 ? "lamp" : "tree2", x, z, z < -14 ? 0 : Math.PI, Math.round(x / 1.5) % 4 === 0 ? 1 : 0.8);
  for (let x = -5; x < 12; x += 1.5) if (d.shore(x, -15.8) < 0) put(d, "x_glimmer", x, -15.9, 0, 0.7);
  put(d, "x_cruise", 3, -14.7, Math.PI / 2);
}

function railway(d: PlanDraft): void {
  clearLine(d, LOOP, 0.95);
  const xs = streetLines(d, "x"), zs = streetLines(d, "z");
  const street = (x: number, z: number, m: number) => xs.some((l) => Math.abs(l.at - x) < l.w / 2 + m) || zs.some((l) => Math.abs(l.at - z) < l.w / 2 + m);
  const len: number[] = [0];
  for (let i = 1; i < LOOP.length; i++) {
    const [ax, az] = LOOP[i - 1]!, [bx, bz] = LOOP[i]!, l = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2;
    len.push(len[i - 1]! + l);
    const station = STATIONS.some((s) => Math.hypot(s[0] - x, s[1] - z) < 3.6);
    const shops = !station && Math.abs((ax - bx) * (az - bz)) < 0.01 && d.shore(x, z) > 1.6 && !street(x, z, 1.1) && hash2(i, 77) < 0.72;
    put(d, shops ? "x_viaduct_shops" : d.shore(x, z) < 0 ? "x_viaduct_wet" : "x_viaduct", x, z, Math.atan2(bx - ax, bz - az), l + 0.04);
  }
  const total = len[len.length - 1]!;
  const at = (s: number): [number, number, number] => { const q = ((s % total) + total) % total; let i = 1; while (len[i]! < q) i++; const a = LOOP[i - 1]!, b = LOOP[i]!, t = (q - len[i - 1]!) / (len[i]! - len[i - 1]!); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  STATIONS.forEach(([x, z], i) => { put(d, i ? "x_station" : "x_station_big", x, z, i % 2 ? Math.PI / 2 : 0); });
  // Trains keep left: outer track one way, inner track the other.
  [12, 47, 88, 121, 158, 203, 246].forEach((s, k) => { const side = k % 2 ? 1 : -1; for (let c = 0; c < 4; c++) { const [mx, mz, a] = at(s + c * 1.62), x = mx + Math.cos(a) * 0.27 * side, z = mz - Math.sin(a) * 0.27 * side; put(d, d.shore(x, z) < 0 ? "x_train_wet" : "x_train", x, z, a, c === 0 || c === 3 ? 1 : 0.99); } });
}

/** The long island: roses at the point, the red hall and the city hall, then two office towers. */
function island(d: PlanDraft): void {
  put(d, "fountain", -16.4, -18.6);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) put(d, "x_roses", -18.5 + k * 2.1, -16.2 + i * 1.15, 0, 1);
  put(d, "x_redhall", -16.5, -9); put(d, "x_cityhall", -16.5, -3.6);
  addLot(d, { id: "isle0", x: -16.6, z: 4.2, w: 5, d: 3.4, face: 0, district: "business", form: "campus", floors: 3, prime: 0.9 });
  addLot(d, { id: "isle1", x: -16.6, z: 15.9, w: 4.4, d: 4, face: 0, district: "business", form: "tower", floors: 17, prime: 0.9 });
  addLot(d, { id: "isle2", x: -16.6, z: 21.2, w: 4.4, d: 4, face: 0, district: "business", form: "tower", floors: 13, prime: 0.9 });
  for (let z = -19; z < 30; z += 1.6) for (const s of [-1, 1]) { const x = -16.5 + s * 3.35; if (d.shore(x, z) > 0.45 && ![-11.8, 0, 12.1, 25.2].some((b) => Math.abs(b - z) < 1.4)) put(d, Math.round(z) % 5 === 0 ? "lamp" : "tree2", x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.round(z) % 5 === 0 ? 1 : 0.8); }
  for (const [x, z] of [[-17.6, 8], [-15.2, 9.3], [-16.8, 10], [-16.2, 28], [-17.4, 27.4]] as const) put(d, "tree", x, z);
}

/** Temple grounds: wall, red gate, pagoda, main hall, gravel garden and a pond garden. */
function temple(d: PlanDraft): void {
  const { x, z } = TEMPLE, F = z + 7.7, R = x + 5.8;
  put(d, "x_gate", x, F); put(d, "x_wall", x - 3.75, F, Math.PI / 2, 4.6); put(d, "x_wall", x + 3.75, F, Math.PI / 2, 4.6);
  for (const k of [-6, -1.8, 2.4]) put(d, "x_wall", R, z + k + 1.6, 0, 4.2);
  put(d, "x_temple", x, z - 3.6); put(d, "x_pagoda", x - 4, z + 2.2); put(d, "x_gravel", x + 3.5, z + 3.4);
  for (const s of [-1, 1]) for (const k of [5.6, 3.9, 2.2, 0.5]) put(d, "x_lantern", x + s * 0.85, z + k);
  for (const [a, b] of [[-5, 6], [-2.4, 5.8], [-5.1, -1.2], [-4.6, -4.4], [4.9, -1.6], [2.2, 0.4], [4.8, -6.4], [-4.8, -7.2], [1.9, 6.4]] as const) put(d, "tree2", x + a, z + b, 0, 1.05);
  for (const [a, b] of [[-2.2, 4.4], [1.9, 5.2], [-5, 3.8], [-2, 0.2], [2, 0.9], [4, -2.6], [-4.2, -2.6], [5, 6.4]] as const) put(d, "lamp", x + a, z + b);
  for (let k = 0; k < 9; k++) { put(d, k % 3 ? "bush" : "pine", x - 5.5, z - 7.4 + k * 0.8 + (k > 6 ? 0.3 : 0), 0, 0.8); put(d, k % 2 ? "tree2" : "tree", x - 4.4 + k * 1.1, z - 7.5, 0, 0.85); }
  for (const [a, b] of [[4.9, 0.4], [3.9, -0.6], [-3.3, -0.4], [5, -4.2], [-3.4, -7]] as const) put(d, "pine", x + a, z + b, 0, 1.1);
}

function harbour(d: PlanDraft): void {
  // Container terminal with its cranes and a freighter at the quay.
  for (let a = 0; a < 5; a++) for (let c = 0; c < 2; c++) for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) if (hash2(a * 40 + i, c * 40 + k) > 0.12) put(d, "container", 27.6 + a * 3.35 + i * 0.33, 49.3 + c * 2.9 + k * 0.7);
  for (const x of [29.5, 34.8, 40]) put(d, "x_gantry", x, 56.4);
  put(d, "x_freighter", 35, 60, Math.PI / 2);
  // The pier of the wheel.
  for (let x = -4; x < 8.5; x += 1.55) if (Math.abs(x - 2.2) > 1.2) put(d, x % 3 < 1 ? "lamp" : "tree", x, 57.4, Math.PI, 0.8);
  for (const [x, z] of [[-3.6, 49], [-3.6, 51], [7.6, 49], [7.6, 55], [-3.8, 55.4]] as const) put(d, "tree2", x, z);
  for (const [x, z] of [[-1.6, 48.8], [6, 48.6], [7, 51.4], [-2.4, 56]] as const) put(d, "kiosk", x, z);
  put(d, "ship", 11.3, 53.5, Math.PI, 1.35); put(d, "x_warehouse", 9.6, 45.7, 0); put(d, "x_warehouse", 3.4, 45.7, 0);
  // The island in the bay.
  for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) if (hash2(i + 5, k + 9) > 0.25) put(d, "container", 14.6 + (i % 3) * 0.33 + Math.floor(i / 3) * 1.7, 69.2 + k * 0.72 + (k > 2 ? 1 : 0));
  for (const x of [15.5, 20.5]) put(d, "x_gantry", x, 76.6);
  for (let i = 0; i < 7; i++) put(d, "pine", 10.2 + (i % 2) * 0.8, 68.4 + i * 1.3);
}

/** Lamps under the blossom: in the evening the cherry trees shine. */
function blossomLight(d: PlanDraft): void {
  const lit: Vec[] = [], lamps = d.props.filter((q) => q.kind === "lamp"), grid = d.roads.filter((r) => r.pts.length === 2 && (r.pts[0]![0] === r.pts[1]![0] || r.pts[0]![1] === r.pts[1]![1]));
  for (const p of [...d.props]) {
    if (p.kind !== "tree2" || lamps.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2) || lit.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 2.1)) continue;
    const x = p.x + 0.42, z = p.z + 0.42;
    if (d.lots.some((l) => Math.abs(l.x - x) < l.w / 2 + 0.12 && Math.abs(l.z - z) < l.d / 2 + 0.12)) continue;
    if (d.shore(x, z) < 0.35 || grid.some((r) => Math.abs((r.pts[0]![0] === r.pts[1]![0] ? x - r.pts[0]![0] : z - r.pts[0]![1])) < r.width / 2 + 0.1)) continue;
    lit.push([p.x, p.z]); put(d, "lamp", x, z, Math.PI / 4);
  }
  // Along the paths of the long park and the pond park, and by the keyhole tomb.
  for (let z = 8; z < 24; z += 2.6) put(d, "lamp", 4.35, z, -Math.PI / 2);
  for (let x = 46.6; x < 52; x += 1.8) put(d, "lamp", x, 15.6, 0);
  for (let x = 61.5; x < 78; x += 2.6) put(d, "lamp", x, 2, 0);
  // Around the inner moat, and lanterns over the way to the gate.
  for (let k = -50; k <= -40; k += 3.3) put(d, "lamp", 14.7, k, -Math.PI / 2);
  for (let k = -2; k <= 12; k += 3.5) if (Math.abs(k - 5) > 1.4) put(d, "lamp", k, -36.4, 0);
}

/** Food stalls where people stroll: under the tower, on the pier, before the temple and the castle. */
function stalls(d: PlanDraft): void {
  for (const [x, z, a] of [[-2.8, 54, 1], [-2.8, 52.4, 1], [0.6, 57, 0], [4.4, 57, 0], [TEMPLE.x - 4.6, TEMPLE.z + 5.6, 0], [TEMPLE.x - 2.6, TEMPLE.z + 5.6, 0], [CASTLE.x - 3, -31, 0], [CASTLE.x + 3, -31, 0], [50.6, 9, 1], [50.6, 10.6, 1]] as const) {
    keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > 0.8); put(d, "x_stall", x, z, (a * Math.PI) / 2);
  }
}

/** Outer works of the castle: gate, corner turrets and white walls along the moat. */
function castleGrounds(d: PlanDraft): void {
  const F = CASTLE.z + 10.9, R = CASTLE.x + 9.9;
  put(d, "x_gate", CASTLE.x, F); put(d, "x_yagura", R, F); put(d, "x_yagura", CASTLE.x - 8.4, F); put(d, "x_yagura", R, F - 24);
  put(d, "x_wall", CASTLE.x - 4.6, F + 0.35, Math.PI / 2, 5.8); put(d, "x_wall", CASTLE.x + 5.3, F + 0.35, Math.PI / 2, 7.4);
  for (let k = 0; k < 4; k++) put(d, "x_wall", R + 0.35, F - 3.8 - k * 5.4, 0, 5.4);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) put(d, "x_lantern", CASTLE.x + s * 1.1, F + 1.9 + k * 0.9);
}

/** Narrow houses side by side, lanterns over the lanes and small shrines: the streets around the lucky tower. */
function oldStreets(d: PlanDraft): void {
  const extra: Lot[] = [];
  // More blossom between the wooden houses.
  for (const p of d.props) if (p.kind === "tree" && p.x > 24 && p.z < 46 && hash2(Math.round(p.x * 13), Math.round(p.z * 17)) < 0.45) p.kind = "tree2";
  keepOnly(d.lots, (l) => {
    const along = l.face % 2 ? l.d : l.w;
    if (l.form !== "row" || (l.district !== "old_town" && l.district !== "residential") || along < 1.36 || l.id.startsWith("quay") || (l.size === "l" && l.seed > 0.12) || l.seed > (l.face > 1 ? 0.75 : 0.42)) return true;
    for (const s of [-1, 1]) { const o = (s * along) / 4, w = along / 2 - 0.02; extra.push({ ...l, id: `${l.id}${s < 0 ? "a" : "b"}`, x: l.face % 2 ? l.x : l.x + o, z: l.face % 2 ? l.z + o : l.z, w: l.face % 2 ? l.w : w, d: l.face % 2 ? w : l.d, size: "s", play: false, corner: false, seed: hash2(Math.round(l.seed * 1e6), s + 2), floors: Math.max(1, l.floors + (s > 0 ? 0 : l.seed > 0.2 ? 1 : -1)) }); }
    return false;
  });
  d.lots.push(...extra);
  // A tiny shrine here and there between the houses.
  let shrines = 0;
  keepOnly(d.lots, (l) => {
    const m = Math.min(l.w, l.d);
    if (shrines > 17 || l.face > 1 || m < 1.2 || m > 2 || l.form !== "row" || l.id.startsWith("quay") || l.district === "business" || hash2(Math.round(l.x * 31), Math.round(l.z * 37)) > 0.09) return true;
    shrines++; put(d, "x_shrine", l.x, l.z, (l.face * Math.PI) / 2, m); return false;
  });
  // Cherry trees along three avenues.
  for (const p of d.props) if (p.kind === "tree" && (Math.abs(p.x - 25.9) < 1.5 || Math.abs(p.z - 25.2) < 1.5 || Math.abs(p.z) < 1.5)) p.kind = "tree2";
  for (const [axis, at, from, to] of [["z", 12.1, 27.4, 45], ["z", 18.3, 27.4, 45], ["x", 32.7, 1.6, 24]] as const)
    for (let k = from; k < to; k += 1.75) { const x = axis === "z" ? k : at, z = axis === "z" ? at : k; if (Math.abs(x - 34.15) > 1.2 || axis === "x") put(d, "x_chochin", x, z, axis === "z" ? Math.PI / 2 : 0); }
}

export const osaka: CitySpec = {
  city: "osaka", arenas: 3,
  seed: 7104,
  w: 116, h: 140,
  start: [9.6, 22],
  grid: { x: [5, 6.6], z: [4.5, 5.6], street: 0.95, avenueEvery: 4, avenue: 1.7 },
  water: [
    { kind: "river", pts: onGrid([[-27, -96], [-21, -66], [-15.4, -45], [-16.5, -27], [-16.5, -14], [-16.5, 22], [-16.5, 36], [-16.5, 58]]), width: [9, 8.4, 8, 9.4, 15.4, 15.4, 13.4, 17] },
    { kind: "sea", smooth: false, poly: onGrid([[-80, 47.4], [-5, 47.4], [-5, 58], [8.5, 58], [8.5, 47.4], [26, 47.4], [26, 57.5], [44, 57.5], [44, 47.4], [52, 47.4], [52, 51], [110, 51], [110, 140], [-80, 140]]) },
    { kind: "sea", smooth: false, poly: onGrid([[-10, -16.2], [20.9, -16.2], [20.9, 49], [17.1, 49], [17.1, -13.2], [-10, -13.2]]) },
    // Moats: a ring with a causeway around the keep, an outer one in two pieces.
    { kind: "sea", smooth: false, poly: onGrid([[4.2, -37.1], [-3.9, -37.1], [-3.9, -54.9], [13.9, -54.9], [13.9, -37.1], [5.8, -37.1], [5.8, -39.4], [11.6, -39.4], [11.6, -52.6], [-1.6, -52.6], [-1.6, -39.4], [4.2, -39.4]]) },
    { kind: "sea", smooth: false, poly: onGrid([[-4.6, -34.3], [3.9, -34.3], [3.9, -32], [-4.6, -32]]) },
    { kind: "sea", smooth: false, poly: onGrid([[6.1, -34.3], [15.7, -34.3], [15.7, -61], [17.7, -61], [17.7, -32], [6.1, -32]]) },
    { kind: "sea", smooth: false, poly: keyhole(1.7) },
    { kind: "lake", at: g(48.9, 12), rx: 2.6, ry: 1.7 },
  ],
  islands: [
    { poly: onGrid([[-16.3, -21], [-14.4, -17], [-13.1, -12.6], [-12.7, -8], [-12.7, 20], [-13.2, 25.5], [-14.6, 29], [-16.4, 31], [-18.3, 29], [-19.8, 25.5], [-20.3, 20], [-20.3, -8], [-19.9, -12.6], [-18.5, -17]]), ground: "grass", smooth: false },
    { poly: rect(9.4, 67, 23, 78), ground: "dock", smooth: false },
    { poly: keyhole(0), ground: "forest", smooth: false },
  ],
  zones: [
    { district: "old_town", at: g(30, 14), r: 1.05, floors: [2, 4], mix: { perimeter: 9, plaza: 0.15, plots: 0.6 } },
    { district: "shopping", at: g(4, 6), r: 0.95, floors: [3, 7], mix: { perimeter: 6, rows: 1.4, mall: 0.7, plaza: 0.2, plots: 0.7 } },
    { district: "shopping", at: g(8, 38), r: 0.6, floors: [2, 4], mix: { mall: 3, plots: 2, perimeter: 3 } },
    { district: "business", at: g(-36, 6), r: 1.2, floors: [13, 48], mix: { towers: 12, perimeter: 1.2, plaza: 0.2, plots: 0.6 } },
    { district: "university", at: g(-44, -36), r: 1.1, floors: [2, 5], mix: { campus: 2.4, perimeter: 4, park: 0.5, plots: 0.8 } },
    { district: "residential", at: g(54, 6), r: 1.25, floors: [1, 3], mix: { perimeter: 6, garden: 2, estate: 0.8, park: 0.3, plots: 0.9 } },
    { district: "residential", at: g(28, -42), r: 0.9, floors: [1, 4], mix: { perimeter: 5, garden: 2, estate: 1.4, plots: 0.6 } },
  ],
  parks: [
    { poly: rect(-5.9, -65.3, 18.3, -30.4), smooth: false, trees: 84, species: ["tree2", "tree2", "tree2", "tree", "pine"], paths: [onGrid([[5, -30.6], [5, -34], [5, -37.6]]), onGrid([[-4.9, -36], [5, -36.1], [14.6, -36.1]]), onGrid([[14.7, -36.4], [14.8, -46], [14.7, -56.4], [5, -56.6], [-4.9, -56.4]])], name: "Castle park" },
    { poly: rect(-25.7, -98, -17, -24.7), smooth: false, trees: 72, species: ["tree2", "tree2", "tree"], name: "Cherry bank" },
    { poly: rect(-17, -98, -6.9, -24.7), smooth: false, trees: 72, species: ["tree2", "tree2", "tree"] },
    { poly: rect(0.9, 6.7, 6.1, 24.3), smooth: false, trees: 46, species: ["tree", "tree", "tree2"], paths: [onGrid([[3.5, 7], [3.2, 15], [3.6, 24]])], extras: [{ kind: "fountain", at: g(3.4, 15.4) }], name: "Long park" },
    { poly: rect(45.8, 6.7, 52.1, 24.3), smooth: false, trees: 46, species: ["tree", "tree2", "pine"], paths: [onGrid([[46, 16.6], [49, 16.9], [52, 16.4]]), onGrid([[49, 16.9], [48.8, 20], [49.4, 24]])], name: "Pond park" },
    { poly: rect(60, 0.9, 78.7, 17.8), smooth: false, trees: 34, species: ["tree", "pine", "tree2"], name: "Keyhole tomb" },
    { poly: rect(-53, -11.3, -47.5, 5.6), smooth: false, trees: 46, species: ["tree", "tree2", "tree"], paths: [onGrid([[-52.6, -9], [-50, -3], [-48, 5.4]])], pond: { at: g(-50.6, 2.6), rx: 1.7, ry: 1 } },
  ],
  areas: [
    { poly: rect(-5, 47, 8.5, 58), ground: "plaza", lift: 0.06, name: "Wheel pier" },
    { poly: rect(26, 47, 44, 57.5), ground: "dock", lift: 0.06, name: "Containers" },
    { poly: rect(TEMPLE.x - 6.15, TEMPLE.z - 8.1, TEMPLE.x + 6.1, TEMPLE.z + 8.1), ground: "grass", lift: 0.08, name: "Temple" },
    { poly: sandGarden(), ground: "sand", lift: 0.1 },
  ],
  bridges: [
    { a: g(-23, -23.7), b: g(-10, -23.7), width: 1.9, style: "stone" }, { a: g(-25.4, -11.8), b: g(-7.6, -11.8), width: 1.3, style: "stone" },
    { a: g(-25.4, 0), b: g(-7.6, 0), width: 2, style: "stone" }, { a: g(-25.4, 12.1), b: g(-7.6, 12.1), width: 1.3, style: "stone" },
    { a: g(-25.4, 25.2), b: g(-7.6, 25.2), width: 2, style: "stone" }, { a: g(-25.4, 44), b: g(-7.6, 44), width: 1.4, style: "arch" },
    { a: g(-6.4, -17), b: g(-6.4, -12.4), width: 1.3, style: "flat" }, { a: g(0, -17), b: g(0, -12.4), width: 2, style: "flat" }, { a: g(12.7, -17), b: g(12.7, -12.4), width: 1.3, style: "flat" },
    { a: g(12.7, 46.4), b: g(12.7, 68), width: 1.5, style: "suspension", name: "Harbour bridge" },
  ],
  landmarks: [
    { id: "osaka_castle", at: g(CASTLE.x, CASTLE.z), w: 13, d: 13, onWater: true, margin: 0 },
    { id: "billiken_tower", at: g(29.4, 15.2), w: 3.4, d: 3.4, ground: "paving", margin: 0.95 },
    { id: "harbor_wheel", at: g(2.6, 53), rot: Math.PI / 4, w: 10.5, d: 3.6, ground: "plaza", margin: 0.3 },
  ],
  streetTree: "tree",
  boatLanes: [onGrid([[19, -9], [19, 20], [19, 52]]), onGrid([[-22.2, 50], [-22.2, 10], [-21, -20], [-15.4, -45], [-24, -80]]), onGrid([[-60, 62], [0, 64], [30, 66], [60, 58]])],
  props: [
    ...([[-14, 60, 0.6], [-22, 64, 2.2], [-6, 66, 1.1], [30, 68, 2.7], [-30, 58, 0.3]] as const).map(([x, z, rot]) => ({ kind: "sailboat" as const, at: g(x, z), rot })),
    { kind: "x_skygate", at: g(-43.6, 15.2) }, { kind: "x_kofun", at: g(KOFUN.x, KOFUN.z) }, { kind: "x_footbridge", at: g(6.6, -14.7), rot: 0, s: 4.4 }, { kind: "x_redbridge", at: g(48.9, 12), rot: 0 },
  ],
  finish: (d) => {
    canal(d); railway(d); island(d); temple(d); harbour(d); castleGrounds(d); oldStreets(d); blossomLight(d); stalls(d);
    // The covered shopping street: no cars, a glass roof over every stretch between two side streets.
    cutStreet(d, "z", -6.1, -6.4, 12.7);
    for (const [a, b] of [[-5.9, -0.9], [0.9, 6.1], [7.1, 12.2]] as const) { d.areas.push({ poly: [[a, -6.62], [b, -6.62], [b, -5.58], [a, -5.58]], ground: "plaza", lift: 0.07 }); put(d, "x_arcade", (a + b) / 2, -6.1, Math.PI / 2, b - a - 0.3); }
    keepOnly(d.props, (p) => !(p.kind === "lamp" && Math.abs(p.z + 6.1) < 0.9 && p.x > -6 && p.x < 12.4));
    // Room for the twin towers, and a line of red gates through the park.
    keepOnly(d.lots, (l) => Math.abs(l.x + 43.6) > 3.4 || Math.abs(l.z - 15.2) > 3); keepOnly(d.props, (p) => p.kind === "x_skygate" || p.kind === "lamp" || Math.abs(p.x + 43.6) > 3 || Math.abs(p.z - 15.2) > 2.6);
    for (let i = 0; i < 9; i++) put(d, "x_torii", 46.8 + i * 0.6, 20.6, Math.PI / 2, 0.62);
    keepOnly(d.props, (p) => p.kind === "x_torii" || Math.abs(p.z - 20.6) > 0.7 || p.x < 46 || p.x > 52);
    fillGaps(d, { green: ["tree", "tree2", "bush", "tree"], paved: ["tree", "tree2", "bench", "x_vending", "tree", "bush"], busy: (x, z) => LOOP.some((p, i) => i > 0 && Math.abs(p[0] - x) < 1.6 && Math.abs(p[1] - z) < 1.6) });
  },
};
