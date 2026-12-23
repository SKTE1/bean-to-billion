import type { CityStyle } from "./types";
import { lisbonThings } from "./lisbon_things";

/** Lisbon: white and pastel houses, tiled fronts in blue, red roofs, pale stone squares, bright river light. */
export const lisbon: CityStyle = {
  looks: {
    old_town: {
      walls: ["#f8efdf", "#f8efdf", "#f6dfae", "#f3c4ae", "#f5d3c4", "#a9c8dd", "#f0d9a8", "#fbf4e6", "#e9b692", "#cfdcc0"],
      windows: ["win_classic", "win_balcony", "win_shutter", "lisbon_azulejo", "lisbon_lozenge", "win_balcony"], ground: ["shopfront", "shopfront", "doors", "arcade"], roof: { hip: 6, gable: 5, terrace: 0.5 },
    },
    shopping: {
      walls: ["#f8efdf", "#86aed2", "#f4cf9c", "#efb6a2", "#f8efdf", "#93bfb4", "#f6e0b0", "#f2d0c2"],
      windows: ["lisbon_lozenge", "lisbon_azulejo", "win_balcony", "win_classic", "win_arch"], ground: ["shopfront"], roof: { hip: 6, gable: 2, terrace: 1.4, mansard: 1 },
    },
    business: {
      walls: ["#f6eee0", "#f1dfc4", "#e3e4df", "#f5e6cd", "#ecd3bd"],
      windows: ["win_wide", "win_classic", "win_balcony", "balcony_modern"], ground: ["shopfront", "arcade"], roof: { hip: 5, gable: 1.5, terrace: 1.6, flat: 0.8 },
    },
    university: {
      walls: ["#f6ead2", "#f3d8b6", "#efcdb6", "#f9f1e1", "#eadcb8", "#c3d6de"],
      windows: ["win_classic", "win_arch", "win_shutter", "lisbon_lozenge"], ground: ["doors", "arcade", "shopfront"], roof: { hip: 6, gable: 3, terrace: 0.8 },
    },
    residential: {
      walls: ["#fbf4e6", "#f8dfb8", "#f5ccb4", "#f4e9cf", "#b9d2dc", "#f9e6d8", "#ecc39c"],
      windows: ["win_shutter", "win_shutter_b", "win_classic", "win_balcony", "lisbon_azulejo"], ground: ["doors", "doors", "shopfront"], roof: { hip: 5, gable: 5, terrace: 0.7 },
    },
  },
  roofs: ["#d67c52", "#cc6c46", "#de8d62", "#d27553", "#c56443", "#e39a70"],
  roofLayer: "tiles",
  flats: ["#ecdfca", "#dfcfb8", "#efe5d5", "#d9ccb8"],
  towers: { layers: ["glass", "glass", "bands", "balcony_modern", "glass_dark"], walls: ["#f3f1ea", "#f4ead9", "#e6ecec"], crowns: ["#f6efe2", "#e6eeef", "#d3e1e4"] },
  trim: "#fbf3e4",
  accents: ["#d9573f", "#2f7f9c", "#e3a93f", "#3d6fa3", "#c65b7c", "#2f8f83"],
  ground: { asphalt: "#938f90", paving: "#e2d6c1", plaza: "#f3e7d0", cobble: "#dbcfba", lawn: "#aecb7c", grass: "#9cc470", forest: "#83b063", sand: "#f2dfb4", dirt: "#d8bb92", dock: "#cfc4b1", quay: "#ede1cb", line: "#f8f2e4" },
  leaves: { tree: ["#4d8a4f", "#93c36a"], tree2: ["#6f9f4a", "#bed272"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#3f7a4d", "#86b566"], bush: ["#5d9450", "#a9cd72"] },
  water: { deep: "#2f93b8", shallow: "#84d8d6" },
  sun: "#fff1d6",
  sky: "#cfe8f2",
  // Only cheap touches: washing on a line, a lantern at the door, a purple climber.
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form !== "row" || h < 0.9) return;
    const z = d / 2, k = r.next();
    if (k < 0.24 && lot.district !== "business") {
      const y = 0.36 + 0.3 * Math.floor(r.range(1, Math.max(1.1, (h - 0.5) / 0.3))) + 0.06, L = w * 0.74, n = Math.round(L / 0.17);
      b.paint("#efe9dc").box(0, y, z + 0.13, L, 0.012, 0.012, { foot: 0 });
      for (let i = 0; i < n; i++) { const c = ["#fbf6ec", "#7fb0dc", "#fbf6ec", "#e4685a", "#f2c45c", "#fbf6ec", "#7dbfae"][Math.floor(r.next() * 7)]!, x = -L / 2 + ((i + 0.5) * L) / n, t = r.range(0.09, 0.17); b.paint(c).sway(0.35).quad([x - 0.06, y - t, z + 0.13], [x + 0.06, y - t, z + 0.13], [x + 0.06, y, z + 0.13], [x - 0.06, y, z + 0.13]); }
    } else if (k < 0.32) {
      for (const [x, y, s] of [[-w / 2 + 0.12, h * 0.5, 0.13], [-w / 2 + 0.2, h * 0.68, 0.15], [-w / 2 + 0.1, h * 0.3, 0.1]] as const) b.paint(x > -w / 2 + 0.15 ? "#c9559b" : "#b0468a", "leaf").push().move(x, y, z + 0.02).scale(1, 1, 0.45).ball(0, 0, 0, s, 6, 4).pop();
    }
    if (k > 0.55 && k < 0.85) b.paint("#ffd98c").glow(1).box(w * 0.32, 0.3, z + 0.07, 0.05, 0.07, 0.05, { foot: 0 });
  },
  props: lisbonThings,
  vehicles: [
    { kind: "tram", color: "#f4c02c", weight: 2.2 }, { kind: "bus", color: "#f0b429", weight: 1 }, { kind: "taxi", color: "#ece0c4", weight: 1.6 }, { kind: "van", color: "#f7f0e2", weight: 1 },
    { kind: "car", color: "#f7f0e2", weight: 2 }, { kind: "car", color: "#5f93b8", weight: 1.4 }, { kind: "car", color: "#d2604a", weight: 1.1 }, { kind: "car", color: "#7f8a90", weight: 1.4 }, { kind: "car", color: "#7fae9a", weight: 0.8 },
  ],
};
