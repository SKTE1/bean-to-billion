import type { SiteId } from "@b2b/plan";
import { office } from "./standin";
import type { ModelFn } from "./types";

/** The ten fixed places: your head office and the institutions of the city. */
export const sites: Record<SiteId, ModelFn> = {
  office: office("#f7efe0", 6, "glass_warm", "#b5543c"), bank: office("#efe4cc", 3, "win_arch", "#2f6f5a"), exchange: office("#e4dccb", 4, "win_arch", "#2f4f8a"),
  hub: office("#ffffff", 3, "win_wide", "#7a5bd0"), fund: office("#dfe6ea", 7, "glass_dark", "#2b3f5c"), law: office("#f0e2c8", 3, "win_classic", "#7a4a2c"),
  dining: office("#f6d9b0", 3, "win_balcony", "#c65b3c"), property: office("#e6eef0", 6, "glass", "#3d6fa3"), hotels: office("#fbf1df", 5, "win_balcony", "#c9a03c"), ai: office("#e9eef2", 4, "bands", "#4aa3b8"),
};
