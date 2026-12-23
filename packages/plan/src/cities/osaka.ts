import type { CitySpec } from "../types";
import { lisbon } from "./lisbon";

/** Osaka: borrowed layout until the city gets its own. */
export const osaka: CitySpec = {
  ...lisbon, city: "osaka", seed: 7104,
  landmarks: lisbon.landmarks.map((l, i) => ({ ...l, id: (["osaka_castle", "billiken_tower", "harbor_wheel"] as const)[i]! })),
};
