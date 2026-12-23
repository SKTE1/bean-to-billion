import { Rand } from "@b2b/plan";
import { flatRoof, shell, FLOOR, GROUND_FLOOR } from "../buildings";
import { darken } from "../mesh";
import type { LayerName } from "../layers";
import type { ModelFn } from "./types";

/** Simple stand-in for a public building; every institution gets its own model. */
export const office = (wall: string, floors: number, layer: LayerName, crown: string): ModelFn => (b, c) => {
  const r = new Rand(Math.floor(c.seed * 1e9)), h = GROUND_FLOOR + (floors - 1) * FLOOR;
  shell(b, c.w * 0.9, c.d * 0.86, 0, GROUND_FLOOR, darken(wall, 0.05), "arcade", "arcade", 1);
  shell(b, c.w * 0.9, c.d * 0.86, GROUND_FLOOR, h - GROUND_FLOOR, wall, layer, layer, floors - 1);
  flatRoof(b, r, c.style, c.w * 0.9, c.d * 0.86, h, wall, false);
  b.paint(crown, "sign").glow(0.6).box(0, h + 0.05, c.d * 0.43 - 0.06, c.w * 0.4, 0.3, 0.08, { foot: 0 });
};

/** Simple stand-in for a shop unit with a coloured sign. */
export const sign = (color: string): ModelFn => (b, c) => {
  shell(b, c.w * 0.96, c.d * 0.9, 0, GROUND_FLOOR, "#e6dfd2", "shopfront", "stucco", 1, { bay: 0.62 });
  shell(b, c.w * 0.96, c.d * 0.9, GROUND_FLOOR, FLOOR, "#efe8da", "win_classic", "stucco", 1);
  b.paint(c.style.roofs[0]!, c.style.roofLayer).hip(0, GROUND_FLOOR + FLOOR, 0, c.w * 0.96, c.d * 0.9, 0.34);
  b.paint(color, "sign").glow(0.5).box(0, GROUND_FLOOR - 0.02, c.d * 0.45 + 0.03, c.w * 0.5, 0.13, 0.04, { foot: 0 });
};
