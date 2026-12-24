import { shell, FLOOR, GROUND_FLOOR } from "../buildings";
import type { ModelFn } from "./types";

/** Simple stand-in for a shop unit with a coloured sign. */
export const sign = (color: string): ModelFn => (b, c) => {
  shell(b, c.w * 0.96, c.d * 0.9, 0, GROUND_FLOOR, "#e6dfd2", "shopfront", "stucco", 1, { bay: 0.62 });
  shell(b, c.w * 0.96, c.d * 0.9, GROUND_FLOOR, FLOOR, "#efe8da", "win_classic", "stucco", 1);
  b.paint(c.style.roofs[0]!, c.style.roofLayer).hip(0, GROUND_FLOOR + FLOOR, 0, c.w * 0.96, c.d * 0.9, 0.34);
  b.paint(color, "sign").glow(0.5).box(0, GROUND_FLOOR - 0.02, c.d * 0.45 + 0.03, c.w * 0.5, 0.13, 0.04, { foot: 0 });
};
