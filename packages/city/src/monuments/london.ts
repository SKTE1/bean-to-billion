import type { LandmarkId } from "@b2b/plan";
import type { ModelFn } from "../models/types";

/** Monuments of London: clock_tower, tower_bridge, river_wheel. */
export const london: Partial<Record<LandmarkId, ModelFn>> = {};
