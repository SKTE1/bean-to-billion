import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** New York: borrowed layout until the city gets its own. */
export const new_york: CitySpec = {
  ...lisbon, city: "new_york", seed: 7110,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["liberty_statue", "empire_tower", "brooklyn_bridge"] as const)[i]! })),
};
