import type { CitySpec } from "../types";

/** Lisbon: hills of red roofs above a wide river, a long bridge and an open square on the water. */
export const lisbon: CitySpec = {
  city: "lisbon",
  seed: 7101,
  w: 104, h: 132,
  start: [-2, 14],
  grid: { x: [5.2, 7.6], z: [5, 6.8], street: 0.95, avenueEvery: 4, avenue: 1.7 },
  water: [
    { kind: "sea", poly: [[-70, 38], [-46, 36], [-24, 39], [-4, 36], [18, 39], [40, 34], [72, 36], [80, 90], [-80, 90]] },
  ],
  zones: [
    { district: "old_town", at: [-4, 18], r: 1.25, floors: [3, 5] },
    { district: "shopping", at: [20, 4], r: 1, floors: [3, 6] },
    { district: "business", at: [-28, -14], r: 1.05, floors: [5, 15] },
    { district: "university", at: [8, -34], r: 1 },
    { district: "residential", at: [36, -26], r: 1.15 },
    { district: "residential", at: [-40, 18], r: 0.9 },
  ],
  parks: [
    { at: [-6, -12], w: 13, d: 20, trees: 40, species: ["tree", "tree2", "cypress"], paths: [[[-14, -12], [-6, -9], [3, -12]], [[-6, -22], [-7, -12], [-5, -2]]], name: "Parque" },
    { at: [40, 14], w: 12, d: 12, trees: 44, species: ["pine", "tree", "cypress"], pond: { at: [40, 14], rx: 3, ry: 1.8 } },
    { at: [-42, -40], w: 18, d: 16, trees: 60, species: ["pine", "tree2"], ground: "forest" },
  ],
  landmarks: [
    { id: "triumph_arch", at: [2, 27], rot: 0, w: 3.4, d: 1.6, ground: "plaza", margin: 2.2 },
    { id: "castle_hill", at: [17, 20], rot: 0, w: 7, d: 6, ground: "grass", margin: 1 },
    { id: "belem_tower", at: [-34, 34.4], rot: 0, w: 2.4, d: 2.4, ground: "paving", margin: 0.6 },
  ],
  bridges: [{ a: [-22, 30], b: [-22, 74], width: 1.8, style: "suspension", name: "Long bridge" }],
  streetTree: "tree",
  boatLanes: [[[-60, 48], [-10, 46], [60, 48]], [[60, 58], [0, 55], [-60, 60]]],
  props: [
    { kind: "sailboat", at: [8, 43], rot: 0.4 }, { kind: "sailboat", at: [14, 46], rot: 0.9 }, { kind: "sailboat", at: [-8, 45], rot: 2.4 },
    { kind: "ship", at: [34, 46], rot: 0.2 },
  ],
};
