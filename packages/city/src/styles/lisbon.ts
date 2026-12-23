import type { CityStyle } from "./types";

/** Lisbon: warm pastels, red roofs, pale stone squares, turquoise river. */
export const lisbon: CityStyle = {
  looks: {
    old_town: {
      walls: ["#f6e3bd", "#f3c98b", "#f2b8a0", "#f7efe0", "#e9d3a6", "#a9cdd0", "#f4d6c2", "#e8a883", "#fbf3e4", "#c5d8b8"],
      windows: ["win_classic", "win_balcony", "win_shutter", "win_arch", "win_balcony"], ground: ["shopfront", "shopfront", "arcade", "doors"], roof: { hip: 6, gable: 4, terrace: 1 },
    },
    shopping: {
      walls: ["#fbf0dd", "#f5cfa0", "#f0b59b", "#f7e2b6", "#b9d3d6", "#f3d8cb", "#e7c78e"],
      windows: ["win_balcony", "win_classic", "win_arch", "win_wide"], ground: ["shopfront"], roof: { hip: 4, terrace: 3, flat: 2, mansard: 1 },
    },
    business: {
      walls: ["#efe6d6", "#e3d2b8", "#d9dde0", "#f2dcc3", "#cfd9dc"],
      windows: ["bands", "grid", "win_wide"], ground: ["shopfront", "arcade"], roof: { flat: 5, terrace: 2 },
    },
    university: {
      walls: ["#f3e4c6", "#f0d0ac", "#e9c9b0", "#f6eedc", "#e6d9b4"],
      windows: ["win_classic", "win_arch", "win_wide"], ground: ["doors", "arcade", "shopfront"], roof: { hip: 5, gable: 2, terrace: 2 },
    },
    residential: {
      walls: ["#fdf5e6", "#f8dcb4", "#f6c7ab", "#f3e7c9", "#bcd6d6", "#f9e6d8", "#e8bb92"],
      windows: ["win_shutter", "win_shutter_b", "win_classic", "win_balcony"], ground: ["doors"], roof: { hip: 5, gable: 5, terrace: 1 },
    },
  },
  roofs: ["#d4744a", "#c9653f", "#dd8656", "#cf6f4c", "#c25d3d", "#e09365"],
  roofLayer: "tiles",
  flats: ["#e6d8c3", "#d9c9b2", "#e9dfcf", "#cfc4b4"],
  towers: { layers: ["glass", "glass", "bands", "grid", "glass_dark"], walls: ["#eef1ee", "#efe4d2", "#dfe6e6"], crowns: ["#f3ead9", "#dfe8ea", "#c9d8dc"] },
  trim: "#f7efe0",
  accents: ["#d9573f", "#2f8f83", "#e0a43a", "#3d6fa3", "#c65b7c"],
  ground: { asphalt: "#8f8b8c", paving: "#ddd0ba", plaza: "#efe2c9", cobble: "#d2c5b0", lawn: "#a9c777", grass: "#97bf6b", forest: "#7fae60", sand: "#f0dcae", dirt: "#d3b48a", dock: "#c9bda9", quay: "#e8dcc6", line: "#f6f0e2" },
  leaves: { tree: ["#4f8a4c", "#94c266"], tree2: ["#6b9a45", "#b9cf6a"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#3c7550", "#7fb06a"], bush: ["#5d9450", "#a6cb6e"] },
  water: { deep: "#2f8fb0", shallow: "#7fd3cf" },
  sun: "#fff0d2",
  sky: "#cfe8f0",
};
