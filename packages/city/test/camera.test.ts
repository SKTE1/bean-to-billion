import { describe, expect, it } from "vitest";
import { SPECS, planFor, uv, type PlanCity } from "@b2b/plan";
import { IsoCamera } from "../src/camera";

/** An iPhone screen, and what the bars and buttons of the game take from it at the top and at the bottom. */
const W = 402, H = 874, TOP = 130, BOTTOM = 210;

describe.each(Object.keys(SPECS) as PlanCity[])("the view on %s", (city) => {
  const plan = planFor(city), cam = () => { const c = new IsoCamera(); c.setBounds(plan.bounds); c.setSize(W, H); c.moveTo(0, 0, 1); return c; };
  it("lets a finger go as far as the camera itself, on every side", () => {
    const { u, v, w, h } = plan.bounds;
    for (const [du, dv] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const c = cam(), far = c.inside(u + du * w * 2, v + dv * h * 2);
      c.moveTo(u + du * w * 2, v + dv * h * 2);
      expect(far[0]).toBeCloseTo(c.u, 6); expect(far[1]).toBeCloseTo(c.v, 6);
      // The end of the map is at the edge of the screen.
      if (du) expect(Math.abs(c.u - u) + W / 2 / c.scale).toBeCloseTo(w / 2, 6);
    }
  });
  it("can show the airport and every field outside the city free from the buttons", () => {
    for (const id of ["airport", "air", "energy", "mega", "industry"] as const) {
      const c = cam(), l = plan.sites[id]!, [u, v] = uv(l.x, l.z);
      // Pull it towards the middle of the free part of the screen, as far as the map allows.
      c.moveTo(...c.inside(u, v + (BOTTOM - TOP) / 2 / c.scale / 0.6)); const [x, y] = c.toScreen(l.x, 0, l.z);
      expect(x, id).toBeGreaterThan(60); expect(x, id).toBeLessThan(W - 60); expect(y, id).toBeGreaterThan(TOP + 120); expect(y, id).toBeLessThan(H - BOTTOM - 60);
    }
  });
});
