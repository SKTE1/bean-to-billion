import type { Rand } from "./geom";

/**
 * City plans: where water, streets, parks, buildings and monuments are.
 *
 * World axes: x runs to the lower right of the screen, z to the lower left, y up.
 * Screen axes on the ground: u = right, v = towards the viewer (see `uv` / `xz` in geom.ts).
 * The camera looks from +x +z, so only the +z and +x sides of a building are visible.
 */
export type PlanCity =
  | "lisbon" | "madrid" | "brussels" | "osaka" | "dubai" | "paris" | "sydney" | "london" | "los_angeles" | "new_york";
export type PlanDistrict = "old_town" | "business" | "university" | "residential" | "shopping";
/** Fixed places of the player's company and the city's institutions. */
export type SiteId = "office" | "bank" | "exchange" | "hub" | "fund" | "law" | "dining" | "property" | "hotels" | "ai" | "roastery" | "stores" | "sports" | "air" | "airport" | "energy" | "mega" | "industry" | "isle";

/** A point on the ground: [x, z] in world units (or [u, v] where a field says so). */
export type Vec = readonly [number, number];

export type GroundKind =
  | "asphalt" | "paving" | "plaza" | "cobble" | "grass" | "lawn" | "sand" | "dirt" | "crop" | "wood" | "dock" | "forest" | "court" | "water";

/** What kind of ordinary building fills a lot when nothing of the game stands there. */
export type BuildForm = "row" | "block" | "tower" | "villa" | "hall" | "campus" | "empty"
  /** Outside the city: a factory with a chimney, a warehouse with trucks at the doors, tanks with pipes, and silos. */
  | "works" | "depot" | "tanks" | "silos"
  /** What a quarter has of its own, in the style of the city. */
  | "church" | "school" | "market" | "clinic" | "firehouse" | "cinema";

export interface Lot {
  /** Stable name: saves refer to it. Keep ids stable when a layout changes. */
  id: string;
  /** Centre and footprint: w along x, d along z. */
  x: number; z: number; w: number; d: number;
  /** Side the front door is on: 0 = +z (lower left), 1 = +x (lower right), 2 = −z, 3 = −x. */
  face: 0 | 1 | 2 | 3;
  district: PlanDistrict;
  size: "s" | "m" | "l";
  form: BuildForm;
  /** Floors of the filler building. */
  floors: number;
  /** Fixed pseudo-random number 0..1 (colours, variations). */
  seed: number;
  /** 0..1: how central and busy the spot is within its district. */
  prime: number;
  corner: boolean;
  /** The game may put something here: the front faces the viewer. */
  play: boolean;
  site?: SiteId;
  /** Ground of a stadium: a whole block, nothing else can stand here. 0 is the biggest of the city. */
  arena?: number;
  /** Only something to look at: outside the city, or the church on the square of a quarter. */
  edge?: true;
  /** A place of the game in the outer quarter, around the airport and the fields. For the game it lies there, whatever `district` says about its looks. */
  out?: true;
}

export interface Block { x: number; z: number; w: number; d: number; ground: GroundKind; district: PlanDistrict; pattern: Pattern }

/** A flat patch of ground drawn over the base (parks, squares, beaches, islands' lawns). */
export interface Area { poly: Vec[]; ground: GroundKind; /** Height above the street. */ lift: number; name?: string }

export type RoadKind = "street" | "avenue" | "boulevard" | "path" | "promenade" | "rail" | "tram" | "motorway";
export interface Road { pts: Vec[]; width: number; kind: RoadKind }

export type BridgeStyle = "stone" | "flat" | "arch" | "suspension" | "tower";
export interface Bridge { a: Vec; b: Vec; width: number; style: BridgeStyle; name?: string }

export type PropKind =
  | "tree" | "tree2" | "cypress" | "palm" | "pine" | "bush" | "hedge" | "flowers" | "lamp" | "bench" | "fountain" | "kiosk"
  | "umbrella" | "boat" | "sailboat" | "ship" | "crane" | "container" | "flag" | "statue" | "rock" | "hill" | "pitch" | "pool" | "car" | "playground" | "stalls"
  /** Things only one city has; its style file draws them (`props` in CityStyle). */
  | `x_${string}`;
export interface Prop { kind: PropKind; x: number; z: number; rot: number; s: number; seed: number }

export interface LandmarkSite {
  /** Matches the engine's landmark list and the model of the same name. */
  id: LandmarkId;
  x: number; z: number;
  /** Turn around the vertical axis in radians (0 = front towards +z). */
  rot: number;
  w: number; d: number;
}

/** A rectangle along the screen axes: its middle and its size. */
export interface Bounds { u: number; v: number; w: number; h: number }

export interface CityPlan {
  city: PlanCity;
  /** Size of the city along the screen axes, with [0, 0] in the middle. */
  w: number; h: number;
  /** The whole map that is drawn: the city, the land with the airport on one side of it, and what fades away behind that. */
  bounds: Bounds;
  /** The part that a finger can bring under the free middle of the screen, between the buttons. */
  roam: Bounds;
  /** How long before the upper and the lower edge of `bounds` the land begins to fade. */
  soft: readonly [number, number];
  /** Camera start [x, z]. */
  start: Vec;
  blocks: Block[];
  areas: Area[];
  roads: Road[];
  bridges: Bridge[];
  lots: Lot[];
  props: Prop[];
  landmarks: LandmarkSite[];
  sites: Record<SiteId, Lot>;
  /** Grounds for the stadiums, one for every sport of the city. */
  arenas: Lot[];
  /** The middle of every quarter with a church, a school and a market of its own. `square` = around a small square or park. */
  hearts: { x: number; z: number; square: boolean; lots: string[] }[];
  /** Centre of every district [x, z], for labels. */
  districts: Record<PlanDistrict, Vec>;
  /** Loops or lines boats sail along. */
  boatLanes: Vec[][];
  /** Signed distance to the shore: positive on land, negative in the water. */
  shore(x: number, z: number): number;
  /** Topmost ground at a point. */
  groundAt(x: number, z: number): GroundKind;
  hasWater: boolean;
}

export type Pattern = "perimeter" | "rows" | "towers" | "garden" | "campus" | "mall" | "plots" | "plaza" | "park" | "estate";

/** Monuments, three per city. Ids are shared by plan, 3D model and game data. */
export type LandmarkId =
  | "belem_tower" | "castle_hill" | "triumph_arch"
  | "royal_palace" | "alcala_gate" | "crystal_palace"
  | "atomium" | "town_hall" | "jubilee_arch"
  | "osaka_castle" | "billiken_tower" | "harbor_wheel"
  | "needle_tower" | "sail_hotel" | "golden_frame"
  | "iron_tower" | "star_arch" | "cathedral"
  | "opera_house" | "harbour_bridge" | "sydney_tower"
  | "clock_tower" | "tower_bridge" | "river_wheel"
  | "observatory" | "pier_wheel" | "city_hall"
  | "liberty_statue" | "empire_tower" | "brooklyn_bridge";

// ───────────────────────── What a city designer writes ─────────────────────────

/** All positions in a spec are in screen axes [u, v]: u right, v down, [0, 0] = middle of the map. */
export type WaterSpec =
  /** A river or canal along a smoothed line. `width` may vary along the line. */
  | { kind: "river"; pts: Vec[]; width: number | number[] }
  /** Sea, bay or harbour: a closed outline (may run outside the map). */
  | { kind: "sea"; poly: Vec[]; smooth?: boolean }
  | { kind: "lake"; at: Vec; rx: number; ry: number; turn?: number };

export type ParkSpec = {
  /** A block-aligned park (`snap` rounds it to the street grid) or a free outline. */
  at?: Vec; w?: number; d?: number; snap?: boolean;
  poly?: Vec[]; smooth?: boolean;
  /** Fill the whole street blocks that lie in the outline, so that the park is bordered by streets instead of cutting them off. */
  fit?: boolean;
  ground?: GroundKind;
  /** Trees per 100 square units. */
  trees?: number;
  species?: PropKind[];
  paths?: Vec[][];
  pond?: { at: Vec; rx: number; ry: number; turn?: number };
  extras?: { kind: PropKind; at: Vec; rot?: number; s?: number }[];
  name?: string;
};

export interface ZoneSpec {
  district: PlanDistrict;
  at: Vec;
  /** Reach: a zone with a bigger r wins more blocks. */
  r: number;
  /** Mix of block patterns (weights). */
  mix?: Partial<Record<Pattern, number>>;
  /** Floors at the edge and in the middle of the zone. */
  floors?: [number, number];
}

export interface CitySpec {
  city: PlanCity;
  seed: number;
  /** Map size in units (one phone screen is about 19 units wide at normal zoom). */
  w: number; h: number;
  start?: Vec;
  grid: {
    /** Block size range along x and z. */
    x: [number, number]; z: [number, number];
    street: number;
    /** Every n-th street is an avenue. */
    avenueEvery?: number; avenue?: number;
    /** Another rhythm for the streets that run along x (default: avenueEvery). */
    crossEvery?: number;
    /** Shift the grid. */
    offset?: Vec;
  };
  water?: WaterSpec[];
  /** Land inside the water. */
  islands?: { poly: Vec[]; ground?: GroundKind; smooth?: boolean; build?: boolean }[];
  zones: ZoneSpec[];
  parks?: ParkSpec[];
  /** Squares, beaches, docks… flat ground without buildings. */
  areas?: { poly: Vec[]; ground: GroundKind; lift?: number; smooth?: boolean; name?: string; clear?: boolean }[];
  /** Diagonal or curved main roads. */
  boulevards?: { pts: Vec[]; width?: number; kind?: RoadKind; smooth?: boolean }[];
  bridges?: { a: Vec; b: Vec; width?: number; style?: BridgeStyle; snap?: boolean; name?: string }[];
  landmarks: { id: LandmarkId; at: Vec; rot?: number; w: number; d: number; /** Ground around it. */ ground?: GroundKind; margin?: number; onWater?: boolean }[];
  /** Extra trees along avenues, lamps, boats… */
  streetTree?: PropKind;
  props?: { kind: PropKind; at: Vec; rot?: number; s?: number }[];
  boatLanes?: Vec[][];
  /** How many stadiums the city has (default 2). */
  arenas?: number;
  /** The first one stands where the city already had one of its own, this wide. */
  arenaAt?: number;
  /**
   * Last touches only this city needs, in its own file: runs when streets, lots and props exist and before the
   * company sites are chosen. Add, move or take away what you like. World axes here (use `toXZ` for screen axes).
   */
  finish?: (d: PlanDraft) => void;
}

export interface PlanDraft {
  blocks: Block[]; areas: Area[]; roads: Road[]; bridges: Bridge[]; lots: Lot[]; props: Prop[];
  readonly landmarks: readonly LandmarkSite[];
  shore(x: number, z: number): number;
  /** Fixed random numbers for this city. */
  rand: Rand;
}
