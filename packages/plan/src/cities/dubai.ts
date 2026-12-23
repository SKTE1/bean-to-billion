import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Dubai: borrowed layout until the city gets its own. */
export const dubai: CitySpec = {
  ...lisbon, city: "dubai", seed: 7105,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["needle_tower", "sail_hotel", "golden_frame"] as const)[i]! })),
};
