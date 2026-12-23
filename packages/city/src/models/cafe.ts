import { parasol, shell, FLOOR, GROUND_FLOOR } from "../buildings";
import { darken } from "../mesh";
import { sign } from "./standin";
import type { ModelFn, ModelId } from "./types";

const cafe: ModelFn = (b, c) => {
  const accent = c.accent ?? "#b5543c", h = GROUND_FLOOR + 0.06, w = c.w, d = c.d * 0.86;
  b.push().move(0, 0, -c.d * 0.07);
  shell(b, w, d, 0, h, accent, "shopfront", "stucco", 1, { bay: 0.62 });
  shell(b, w, d, h, FLOOR, "#fbf1df", "win_balcony", "stucco", 1);
  b.paint(c.style.trim, "plain").box(0, h - 0.02, 0, w + 0.06, 0.05, d + 0.06, { foot: 0 }).box(0, h + FLOOR - 0.03, 0, w + 0.08, 0.06, d + 0.08, { foot: 0 });
  b.paint(accent, "stripes").awning(0, h - 0.04, d / 2, w * 0.94, 0.34, 0.14);
  b.paint(darken(accent, 0.2), "tiles").hip(0, h + FLOOR + 0.03, 0, w, d, 0.34);
  // Cup on the roof: your cafés are easy to spot.
  b.paint("#fffaf0", "plain").glow(0.35).lathe(0, h + FLOOR + 0.42, 0, [[0.1, 0], [0.2, 0.08], [0.23, 0.26], [0.21, 0.26], [0.17, 0.12], [0.001, 0.1]], 14);
  b.paint("#7a4a2c", "plain").cyl(0, h + FLOOR + 0.42, 0, 0.18, 0.21, { seg: 14 });
  b.pop();
  for (const x of [-w * 0.28, w * 0.28]) parasol(b, x, 0, c.d / 2 + 0.14, 0.16, accent);
};

/** Where people eat and drink: your cafés and restaurants, and those of the rival chains. */
export const food = {
  cafe, restaurant: (b, c) => cafe(b, { ...c, accent: c.accent ?? "#6d3f5b" }), rival: (b, c) => sign(c.accent ?? "#59606e")(b, c),
} satisfies Partial<Record<ModelId, ModelFn>>;
