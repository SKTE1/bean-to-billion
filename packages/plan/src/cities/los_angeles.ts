import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Los Angeles: borrowed layout until the city gets its own. */
export const los_angeles: CitySpec = {
  ...lisbon, city: "los_angeles", seed: 7109,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["observatory", "pier_wheel", "city_hall"] as const)[i]! })),
};
