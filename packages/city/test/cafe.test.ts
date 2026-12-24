import { describe, expect, it } from "vitest";
import { MeshBuilder } from "../src/mesh";
import { drawModel, type ModelId } from "../src/models";
import { OUTSIDE_IDS } from "../src/models/cafe";
import { STYLES } from "../src/styles";

const all = [...OUTSIDE_IDS.map((l) => ["cafe", l] as const), ...["bistro", "brasserie", "fine"].map((l) => ["restaurant", l] as const), ["rival", ""] as const];
describe("cafés and restaurants", () => {
  it.each(all)("%s %s fits every lot", (id, look) => {
    for (const [w, d] of [[1.3, 1.5], [1.9, 1.9], [3.2, 2.8]] as const) for (const progress of [undefined, 0.1, 0.4, 0.8, 0.95]) {
      const b = new MeshBuilder();
      drawModel(b, id as ModelId, { w, d, seed: 0.37, style: STYLES.dubai, look, progress, accent: id === "rival" ? "#2f6b8f" : undefined });
      const g = b.geometry(), { min, max } = g.boundingBox!;
      expect(g.index!.count / 3).toBeLessThan(6000);
      expect(Math.max(-min.x, max.x)).toBeLessThan(w / 2 + 0.5); expect(Math.max(-min.z, max.z)).toBeLessThan(d / 2 + 0.5);
      if (progress === undefined) { expect(max.y, "stays low").toBeLessThan(2.1); expect(g.index!.count / 3).toBeLessThan(5000); }
    }
  });
});
