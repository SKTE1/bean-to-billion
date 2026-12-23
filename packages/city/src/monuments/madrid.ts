import type { LandmarkId } from "@b2b/plan";
import type { ModelFn } from "../models/types";

/** Monuments of Madrid: royal_palace, alcala_gate, crystal_palace. */
export const madrid: Partial<Record<LandmarkId, ModelFn>> = {};
