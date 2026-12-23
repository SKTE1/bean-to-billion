import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Sydney: borrowed layout until the city gets its own. */
export const sydney: CitySpec = {
  ...lisbon, city: "sydney", seed: 7107,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["opera_house", "harbour_bridge", "sydney_tower"] as const)[i]! })),
};
