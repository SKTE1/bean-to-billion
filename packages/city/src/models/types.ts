import type { SiteId } from "@b2b/plan";
import type { MeshBuilder } from "../mesh";
import type { CityStyle } from "../styles";

/** What a model gets to know about its place. The model stands on the origin, front towards +z, ground at y = 0. */
export interface ModelCtx {
  /** Footprint: w along the front, d deep. Stay inside it (awnings and terraces may stick out about 0.4). */
  w: number; d: number;
  /** 0..1, fixed for the place. */
  seed: number;
  style: CityStyle;
  floors?: number;
  /** Chosen look, e.g. the exterior style of a café. */
  look?: string;
  /** Main colour of the owner or brand. */
  accent?: string;
  /** Building in progress: 0 = empty site, 1 = finished. */
  progress?: number;
}
export type ModelFn = (b: MeshBuilder, c: ModelCtx) => void;

/** Everything the game can put on a lot. */
export type ModelId =
  | SiteId | "cafe" | "restaurant" | "rival" | "to_let" | "land" | "for_sale" | "building" | "hotel" | "roastery" | "datacenter" | "stadium" | "construction";
