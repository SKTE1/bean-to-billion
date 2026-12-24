import type { CityStyle } from "./types";
import { CORAL, SUN, TEAL, THINGS, WHITE, board, burst } from "./los_angeles_things";
import { darken, lighten } from "../mesh";

/** Los Angeles: pastel stucco and flat white roofs, blue pools, tall thin palms, dry golden hills, warm light with a trace of haze. */
const PASTEL = ["#fbeed6", "#f6b393", "#f6d07e", "#9fd6c6", "#ef9d8c", "#fdf3e0", "#a5cbe6", "#f3b9b4", "#d8dca6", "#c9b6de"];

export const los_angeles: CityStyle = {
  looks: {
    old_town: { walls: [...PASTEL, "#ec8a70", "#74c2bb", "#f3bb4e"], windows: ["los_angeles_deco", "los_angeles_stucco", "los_angeles_modern", "los_angeles_deco"], ground: ["los_angeles_shop", "los_angeles_shop", "doors", "los_angeles_modern"], roof: { flat: 6, terrace: 3, hip: 1.4 } },
    shopping: { walls: ["#fdf3e0", "#f6b393", "#9fd6c6", "#f6d07e", "#ef9d8c", "#fbeed6", "#a5cbe6"], windows: ["los_angeles_deco", "los_angeles_deco", "los_angeles_stucco", "los_angeles_modern"], ground: ["los_angeles_shop"], roof: { flat: 7, terrace: 3, hip: 0.8 } },
    business: { walls: ["#fbeed6", "#f3c9a4", "#bcdcd6", "#f3dcc0"], windows: ["los_angeles_modern", "bands", "los_angeles_deco"], ground: ["los_angeles_shop", "arcade"], roof: { flat: 7, terrace: 2 } },
    university: { walls: ["#d99b78", "#e3b08c", "#f3dcb8", "#cf8d6c", "#fbeed6"], windows: ["los_angeles_stucco", "win_arch"], ground: ["arcade", "doors"], roof: { hip: 5, gable: 1, flat: 4 } },
    residential: { walls: PASTEL, windows: ["los_angeles_modern", "los_angeles_stucco", "los_angeles_modern"], ground: ["doors"], roof: { flat: 6, hip: 4, gable: 0.8 } },
  },
  roofs: ["#d9774f", "#cf6a45", "#e08a60", "#c9653f"],
  roofLayer: "tiles",
  flats: ["#f6eedd", "#eccdb2", "#f7f0e2", "#cfdcd0", "#f0dcae", "#e6bda6", "#e9e1d2"],
  towers: { layers: ["glass", "glass_dark", "bands", "grid", "glass_warm"], walls: ["#dcebee", "#f0e3cc", "#c5dfe6", "#ead2b4", "#e9ece6"], crowns: [WHITE, "#efe0c4", "#dfe9ea"] },
  trim: WHITE,
  accents: [CORAL, TEAL, SUN, "#e4688c", "#5a9fc4", "#8a70b4"],
  ground: { asphalt: "#a09a96", paving: "#ecdfc8", plaza: "#f3e2c2", cobble: "#e2cfac", lawn: "#b4cb7a", grass: "#a3c268", forest: "#a9b46c", sand: "#f9e3ae", dirt: "#d9bd8a", dock: "#d9c5a0", quay: "#ecdcba", line: "#fdf3dc" },
  leaves: { tree: ["#5f8f50", "#a9c469"], tree2: ["#6f8f4c", "#b3c46c"], cypress: ["#3f6b47", "#719a5e"], palm: ["#5b8f4a", "#a9c96b"], pine: ["#4f7f4d", "#94b266"], bush: ["#74904c", "#b2c06a"] },
  water: { deep: "#1f86ad", shallow: "#7fd8d2" },
  sun: "#ffe6bd",
  sky: "#f3dcc0",
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form === "villa") {
      // Carport under a thin slab, a path, an agave or two.
      const c = r.pick([WHITE, WHITE, "#d9774f", "#7fb0a4"]); b.paint(c, "plain").box(-w * 0.3, 0.27, d / 2 + 0.2, w * 0.5, 0.04, 0.42, { foot: 0 }); b.paint(WHITE, "plain").box(-w * 0.52, 0, d / 2 + 0.37, 0.03, 0.27, 0.03, { foot: 0 }).box(-w * 0.08, 0, d / 2 + 0.37, 0.03, 0.27, 0.03, { foot: 0 }); b.paint("#e6dac4", "plain").box(-w * 0.3, 0, d / 2 + 0.3, w * 0.4, 0.012, 0.6, { foot: 0 });
      if (r.chance(0.6)) { b.paint(r.pick([CORAL, "#5cb8c4", "#f7f1e2", SUN]), "plain").box(-w * 0.3, 0.05, d / 2 + 0.25, 0.19, 0.08, 0.4, { foot: 0 }); b.paint("#48545e", "plain").box(-w * 0.3, 0.13, d / 2 + 0.23, 0.16, 0.05, 0.17, { foot: 0 }); }
      if (r.chance(0.4)) b.paint(r.pick(["#e4688c", "#74904c"]), "leaf").box(w * 0.32, 0, d / 2 + 0.42, w * 0.36, 0.13, 0.1, { foot: 0 }); return;
    }
    if (lot.form === "tower" || lot.form === "campus" || lot.face > 1) return;
    const k = r.next();
    if (k < 0.1 && w > 1.1) { b.paint("#6d6a6a", "plain"); for (const x of [-0.36, 0.36]) b.beam([x, h, -0.1], [x, h + 0.36, 0], 0.045).beam([x, h, -0.45], [x, h + 0.5, 0], 0.03); b.push().move(0, h + 0.3, 0.04); board(b, Math.min(1.5, w * 0.95), 0.62, r.next()); b.pop(); }
    else if (k < 0.2) { const c = r.pick([CORAL, TEAL, SUN, "#e4688c"]), x = w / 2 - 0.12; b.paint(c, "plain").glow(0.85).box(x, 0.3, d / 2 + 0.12, 0.07, h + 0.1, 0.2, { foot: 0 }); burst(b, x, h + 0.55, d / 2 + 0.12, 0.17, c === SUN ? CORAL : SUN); }
    else if (k < 0.34 && lot.floors > 1 && lot.corner) { b.paint("#ffffff", "los_angeles_mural").quad([w / 2 + 0.012, 0.04, d * 0.46], [w / 2 + 0.012, 0.04, -d * 0.46], [w / 2 + 0.012, h - 0.03, -d * 0.46], [w / 2 + 0.012, h - 0.03, d * 0.46], [0, 0, Math.max(1, Math.round(d / h)), 1]); }
    else if (k < 0.5) { b.paint(lighten(r.pick(PASTEL), 0.3), "plain").box(0, h, d / 2 - 0.06, w * 0.5, 0.2, 0.09, { foot: 0 }).box(0, h + 0.2, d / 2 - 0.06, w * 0.26, 0.12, 0.09, { foot: 0 }); }
    if (r.chance(0.3)) b.paint(darken(WHITE, 0.14), "plain").box(-w * 0.2, h, -d * 0.2, 0.26, 0.14, 0.2, { foot: 0 });
  },
  props: THINGS,
  vehicles: [{ kind: "car", color: "#f7f1e2", weight: 4 }, { kind: "car", color: "#ee7a62", weight: 2 }, { kind: "car", color: "#5cb8c4", weight: 2 }, { kind: "car", color: "#55606a", weight: 1.5 }, { kind: "car", color: "#f5bd4f", weight: 1 }, { kind: "bus", color: "#f0803f", weight: 0.9 }, { kind: "truck", color: "#5a9fc4", weight: 0.6 }, { kind: "van", color: "#efe8da", weight: 1 }],
};
