import { describe, expect, it } from "vitest";
import { AIRFIELDS, ENERGY_FIELD, INDUSTRY_FIELD, ISLE, MEGA_FIELD, planFor, type LandmarkId } from "@b2b/plan";
import { MeshBuilder } from "../src/mesh";
import { MODELS, drawModel, type ModelId } from "../src/models";
import { monument } from "../src/monuments";
import { STYLES } from "../src/styles";
import type { PlanCity } from "@b2b/plan";

/** Every model must stay inside its footprint (with a little room for awnings) and within its budget. */
const check = (b: MeshBuilder, w: number, d: number, name: string, maxTris: number) => {
  const g = b.geometry(); g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  expect(g.index!.count / 3, `${name}: triangles`).toBeLessThan(maxTris);
  expect(g.index!.count, name).toBeGreaterThan(0);
  expect(Math.max(-min.x, max.x), `${name}: width`).toBeLessThan(w / 2 + 0.6);
  expect(Math.max(-min.z, max.z), `${name}: depth`).toBeLessThan(d / 2 + 0.6);
  for (const v of g.getAttribute("position").array) if (!Number.isFinite(v)) throw new Error(`${name}: broken vertex`);
};

describe("models of the game", () => {
  it.each((Object.keys(MODELS) as ModelId[]).filter((id) => !["airport", "energy", "mega", "isle", "industry"].includes(id)))("%s fits its lot in every size", (id) => {
    for (const [w, d] of [[1.3, 1.5], [1.9, 1.9], [3.2, 2.8], [4.6, 4.4]] as const) for (const progress of [undefined, 0, 0.5]) {
      const b = new MeshBuilder();
      drawModel(b, id, { w, d, seed: 0.37, style: STYLES.lisbon, floors: 6, progress });
      check(b, w, d, id, 6000);
    }
  });
});

describe("airports", () => {
  it.each(Object.keys(AIRFIELDS) as PlanCity[])("%s fits its field from the first day to the last work", (city) => {
    const f = AIRFIELDS[city], full = `${city}.${f.halls.length}.${f.strips.length}.1.1.1.1`, looks: [string, number?][] = [[city], [full]];
    for (const work of ["hall", "runway", "tower", "shops", "train"]) for (const progress of [0, 0.5, 0.95]) looks.push([`${city}......1.${work}`, progress]);
    const size = (look: string, progress?: number) => { const b = new MeshBuilder(); drawModel(b, "airport", { w: f.w, d: f.d, seed: 0.37, style: STYLES[city], floors: 1, look, progress }); check(b, f.w, f.d, `${look} ${progress ?? ""}`, 42000); return b.geometry().index!.count; };
    const n = looks.map(([l, p]) => size(l, p));
    expect(n[1], "everything built is more than the first day").toBeGreaterThan(n[0]!);
  });
});

describe("the power field", () => {
  it("fits its field, empty, full and with everything still being built", () => {
    const { w, d } = ENERGY_FIELD, size = (look: string, progress?: number) => { const b = new MeshBuilder(); drawModel(b, "energy", { w, d, seed: 0.37, style: STYLES.london, floors: 1, look, progress, accent: "#2f7d6b" }); check(b, w, d, look, 30000); return b.geometry().index!.count; };
    const empty = size(""), full = size("6.4.2.0.0.0.1"); expect(full).toBeGreaterThan(empty * 2);
    for (const progress of [0, 0.5, 0.97]) { size("0.0.0.6.4.2.1", progress); size("1.1.1.1.1.1.1", progress); }
  });
});

describe("the field for a factory", () => {
  const { w, d } = INDUSTRY_FIELD, size = (look: string, progress?: number) => { const b = new MeshBuilder(); drawModel(b, "industry", { w, d, seed: 0.37, style: STYLES.osaka, floors: 1, look, progress, accent: "#8a5a3c" }); check(b, w, d, look, 30000); return b.geometry().getAttribute("position").count; };
  it.each(["stone", "goods", "chips", "planes"] as const)("%s grows, and fits its field in every size", (kind) => {
    const n = [0, 1, 2, 3].map((l) => size(`${kind}.${l}.0.1`)); expect(size("plan")).toBeGreaterThan(0); expect(n[1]!).toBeGreaterThan(n[0]!); expect(n[3]!).toBeGreaterThan(n[1]!); expect(new Set(n).size).toBe(4);
    for (const l of [0, 1, 2]) for (const p of [0, 0.4, 0.97]) size(`${kind}.${l}.1.1`, p);
    // No smoke when it stands still.
    expect(size(`${kind}.3.0.0`)).toBeLessThan(n[3]! + 1);
  });
});

describe("the field for big plans and the island", () => {
  const size = (id: "mega" | "isle", look: string, progress?: number) => { const { w, d } = id === "mega" ? MEGA_FIELD : ISLE, b = new MeshBuilder(); drawModel(b, id, { w, d, seed: 0.37, style: STYLES.dubai, floors: 1, look, progress, accent: "#7a4d8f" }); if (b.geometry().index!.count) check(b, w, d, `${look} ${progress ?? ""}`, 30000); return b.geometry().index!.count; };
  it("fits, from the first stick in the ground to the last rocket", () => {
    const empty = size("mega", "plan"); for (const look of ["rail.4.0", "space.2.2.2.2.1"]) expect(size("mega", look)).toBeGreaterThan(empty);
    for (const look of ["rail.0.1", "rail.2.1", "space.1.0.0.0.0", "space.2.1.0.0.0", "space.2.2.1.0.0", "space.2.2.2.1.2"]) for (const p of [0, 0.3, 0.6, 0.97]) size("mega", look, p);
  });
  it("lets an island grow out of the sea", () => {
    expect(size("isle", "")).toBe(0);
    for (const style of ["beach", "homes", "port"]) { const n = ["1.0.0.0.0", "2.0.0.0.0", "2.2.0.0.0", "2.2.2.0.0", "2.2.2.2.0", "2.2.2.2.2"].map((l) => size("isle", `${style}.${l}`)); for (let i = 2; i < n.length; i++) expect(n[i]!, style).toBeGreaterThan(n[i - 1]!); for (const l of ["2.1.0.0.0", "2.2.1.0.0", "2.2.2.1.0", "2.2.2.2.1"]) for (const p of [0, 0.5, 0.97]) size("isle", `${style}.${l}`, p); }
  });
});

describe("property of the game", () => {
  const looks = [["building", "residential"], ["building", "office"], ["building", "mall"], ["building", "retail"], ["for_sale", "office"], ["hotel", "1"], ["hotel", "2"], ["hotel", "3"], ["hotel", "4"], ["hotel", "5"], ["roastery", ""], ["datacenter", ""], ["to_let", ""], ["land", ""]] as const;
  it.each(looks)("%s %s: every variant, height and step of the work", (id, look) => {
    for (const [w, d] of [[1.4, 1.5], [2.4, 1.9], [4.6, 4.4]] as const) for (const floors of [1, 2, 5, 9, 18, 40]) for (let v = 0; v < 5; v++) for (const progress of v ? [undefined] : [undefined, 0, 0.1, 0.3, 0.7, 0.8, 0.95, 1]) {
      const b = new MeshBuilder();
      drawModel(b, id, { w, d, seed: (v + 20.5) / 997, style: STYLES[v % 2 ? "sydney" : "lisbon"], floors, look, progress });
      check(b, w, d, `${id} ${look} ${w}x${d}, ${floors} floors, variant ${v}, progress ${progress}`, floors > 12 ? 9000 : 6000);
    }
  });
});

describe("monuments", () => {
  const all = (Object.keys(STYLES) as PlanCity[]).flatMap((c) => planFor(c).landmarks.map((l) => [c, l.id, l.w, l.d] as const));
  it.each(all)("%s: %s", (city, id, w, d) => {
    const b = new MeshBuilder();
    monument(id as LandmarkId)(b, { w, d, seed: 0.5, style: STYLES[city] });
    check(b, w, d, id, 16000);
  });
});
