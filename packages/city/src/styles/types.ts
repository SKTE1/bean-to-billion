import type { Lot, PlanDistrict, Prop, PropKind, Rand } from "@b2b/plan";
import type { LayerName } from "../layers";
import type { MeshBuilder } from "../mesh";

export type RoofKind = "hip" | "gable" | "flat" | "terrace" | "mansard" | "pagoda" | "dome";
export type Mix<K extends string> = Partial<Record<K, number>>;

/** How the ordinary buildings of one district look. Lists are picked from at random, repeat an entry to see it more often. */
export interface DistrictLook {
  walls: string[];
  /** Façade tiles for the upper floors. */
  windows: LayerName[];
  /** Ground floor tiles. */
  ground: LayerName[];
  roof: Mix<RoofKind>;
}

/** The colours and materials that make a city recognisable. */
export interface CityStyle {
  looks: Record<PlanDistrict, DistrictLook>;
  /** Sloping roofs: colours and tile. */
  roofs: string[];
  roofLayer: LayerName;
  /** Flat roofs. */
  flats: string[];
  /** Glass and stone of the towers. */
  towers: { layers: LayerName[]; walls: string[]; crowns: string[] };
  /** Frames, cornices, balustrades. */
  trim: string;
  /** Awnings, signs and parasols. */
  accents: string[];
  ground: { asphalt: string; paving: string; plaza: string; cobble: string; lawn: string; grass: string; forest: string; sand: string; dirt: string; dock: string; quay: string; line: string };
  /** Foliage: [shade, light] per kind of tree. */
  leaves: Record<"tree" | "tree2" | "cypress" | "palm" | "pine" | "bush", [string, string]>;
  water: { deep: string; shallow: string };
  /** Sunlight colour and the sky behind the map edges. */
  sun: string;
  sky: string;
  /**
   * The city's own touch on every ordinary building: chimney pots, water towers, neon signs, stoops…
   * Same axes as a model (front = +z, ground = 0); `h` = height where the roof starts. Cheap things only: this runs ~900 times.
   */
  touch?: (b: MeshBuilder, lot: Lot, at: { w: number; d: number; h: number }, r: Rand) => void;
  /** The city's own version of a prop, or how a prop with an `x_…` name looks. Origin on the ground, front +z. */
  props?: Partial<Record<PropKind, (b: MeshBuilder, p: Prop) => void>>;
  /** What drives in the streets, picked by weight. */
  vehicles?: { kind: VehicleKind; color: string; weight: number }[];
}

export type VehicleKind = "car" | "taxi" | "van" | "bus" | "double_decker" | "tram" | "truck";
