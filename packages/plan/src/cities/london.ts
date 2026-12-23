import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** London: borrowed layout until the city gets its own. */
export const london: CitySpec = {
  ...lisbon, city: "london", seed: 7108,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["clock_tower", "tower_bridge", "river_wheel"] as const)[i]! })),
};
