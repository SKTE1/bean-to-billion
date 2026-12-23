import type { LandmarkId } from "@b2b/plan";
import type { ModelFn } from "../models/types";

/** Monuments of Brussels: atomium, town_hall, jubilee_arch. */
export const brussels: Partial<Record<LandmarkId, ModelFn>> = {};
