import { describe, expect, it } from "vitest";
import { planFor, type LandmarkId } from "@b2b/plan";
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
  it.each(Object.keys(MODELS) as ModelId[])("%s fits its lot in every size", (id) => {
    for (const [w, d] of [[1.3, 1.5], [1.9, 1.9], [3.2, 2.8], [4.6, 4.4]] as const) for (const progress of [undefined, 0, 0.5]) {
      const b = new MeshBuilder();
      drawModel(b, id, { w, d, seed: 0.37, style: STYLES.lisbon, floors: 6, progress });
      check(b, w, d, id, 6000);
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
