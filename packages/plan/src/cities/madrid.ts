import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Madrid: borrowed layout until the city gets its own. */
export const madrid: CitySpec = {
  ...lisbon, city: "madrid", seed: 7102,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["royal_palace", "alcala_gate", "crystal_palace"] as const)[i]! })),
};
