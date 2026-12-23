import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Paris: borrowed layout until the city gets its own. */
export const paris: CitySpec = {
  ...lisbon, city: "paris", seed: 7106,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["iron_tower", "star_arch", "cathedral"] as const)[i]! })),
};
