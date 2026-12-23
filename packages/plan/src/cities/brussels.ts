import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Brussels: borrowed layout until the city gets its own. */
export const brussels: CitySpec = {
  ...lisbon, city: "brussels", seed: 7103,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["atomium", "town_hall", "jubilee_arch"] as const)[i]! })),
};
