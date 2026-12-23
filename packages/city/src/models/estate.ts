import { office, sign } from "./standin";
import type { ModelFn, ModelId } from "./types";

const land: ModelFn = (b, c) => {
  b.paint(c.style.ground.dirt, "gravel").box(0, 0, 0, c.w, 0.03, c.d, { foot: 0 });
  b.paint("#e9e2d4", "plain"); for (const s of [-1, 1]) { b.box(0, 0.03, s * c.d / 2, c.w, 0.12, 0.03, { foot: 0 }).box((s * c.w) / 2, 0.03, 0, 0.03, 0.12, c.d, { foot: 0 }); }
  b.paint("#3f9d6b", "plain").box(0, 0.03, c.d / 2 - 0.2, 0.7, 0.42, 0.05, { foot: 0 });
};
const block: ModelFn = (b, c) => office("#f2e6d2", c.floors ?? 5, "win_balcony", c.accent ?? "#3d6fa3")(b, c);

/** Property on the map: units to let, land, buildings, hotels, factories and building sites. */
export const estate = {
  to_let: sign("#3f9d6b"), land, for_sale: block, building: block, construction: land,
  hotel: (b, c) => office("#fbf1df", c.floors ?? 7, "win_balcony", "#c9a03c")(b, c),
  roastery: office("#d98d66", 3, "win_brick", "#5b3a26"), datacenter: office("#dfe4e8", 2, "bands", "#4aa3b8"),
} satisfies Partial<Record<ModelId, ModelFn>>;
