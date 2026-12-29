import { describe, expect, it } from "vitest";
import { SPECS, planFor, uv, xz, type PlanCity } from "@b2b/plan";
import { IsoCamera } from "../src/camera";

/** An iPhone screen, and what the bars and buttons of the game take from it at the top and at the bottom. */
const W = 402, H = 874, TOP = 122, BOTTOM = 92;
const at = (u: number, v: number): [number, number, number] => { const [x, z] = xz(u, v); return [x, 0, z]; };

describe.each(Object.keys(SPECS) as PlanCity[])("the view on %s", (city) => {
  const plan = planFor(city), cam = (zoom = 1) => { const c = new IsoCamera(); c.setBounds(plan.roam); c.pad = [TOP, BOTTOM]; c.setSize(W, H); c.moveTo(0, 0, zoom); return c; };
  it("lets a finger go as far as the camera itself, on every side", () => {
    const { u, v, w, h } = plan.roam;
    for (const [du, dv] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const c = cam(), far = c.inside(u + du * w * 2, v + dv * h * 2);
      c.moveTo(u + du * w * 2, v + dv * h * 2);
      expect(far[0]).toBeCloseTo(c.u, 6); expect(far[1]).toBeCloseTo(c.v, 6);
      // The end of the map is at the edge of the screen.
      if (du) expect(Math.abs(c.u - u) + W / 2 / c.scale).toBeCloseTo(w / 2, 6);
    }
  });
  it("stops where the land is free from the buttons, not where it is under them", () => {
    for (const zoom of [0.6, 1, 2.2]) for (const s of [-1, 1]) {
      const c = cam(zoom), edge = plan.roam.v + (s * plan.roam.h) / 2; c.moveTo(0, edge * 3); const y = c.toScreen(...at(0, edge))[1];
      if (plan.roam.h * c.scale * 0.602 > H) expect(y).toBeCloseTo(s < 0 ? TOP : H - BOTTOM, 0);
    }
  });
  it("can show the airport and every field outside the city in the middle of the screen, at every zoom", () => {
    for (const zoom of [0.6, 1, 1.6, 2.2]) for (const id of ["airport", "air", "energy", "mega", "industry"] as const) {
      const c = cam(zoom), l = plan.sites[id]!, [u, v] = uv(l.x, l.z);
      c.moveTo(...c.inside(u, v)); const [x, y] = c.toScreen(l.x, 0, l.z);
      expect(x, id).toBeGreaterThan(60); expect(x, id).toBeLessThan(W - 60); expect(y, id).toBeGreaterThan(TOP + 80); expect(y, id).toBeLessThan(H - BOTTOM - 80);
    }
  });
});
