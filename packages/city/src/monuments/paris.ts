import type { LandmarkId } from "@b2b/plan";
import type { ModelFn } from "../models/types";

/** Monuments of Paris: iron_tower, star_arch, cathedral. */
export const paris: Partial<Record<LandmarkId, ModelFn>> = {};
