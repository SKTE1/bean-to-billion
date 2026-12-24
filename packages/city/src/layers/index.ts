import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, SRGBColorSpace, UnsignedByteType } from "three";
import { BASE_LAYERS } from "./base";
import { GAME_LAYERS } from "./game";
import { CAFE_LAYERS } from "./cafe";
import { lisbon } from "./lisbon";
import { madrid } from "./madrid";
import { brussels } from "./brussels";
import { osaka } from "./osaka";
import { dubai } from "./dubai";
import { paris } from "./paris";
import { sydney } from "./sydney";
import { london } from "./london";
import { los_angeles } from "./los_angeles";
import { new_york } from "./new_york";
import { TILE, Tile, type Paint } from "./tile";

export { TILE, Tile, type Paint } from "./tile";

/** Every surface the cities can use (255 at most): shared ones, those of the game's own buildings, and those of one city. */
const ALL = { ...BASE_LAYERS, ...GAME_LAYERS, ...CAFE_LAYERS, ...lisbon, ...madrid, ...brussels, ...osaka, ...dubai, ...paris, ...sydney, ...london, ...los_angeles, ...new_york };
export type LayerName = keyof typeof ALL;
export const LAYER_NAMES = Object.keys(ALL) as LayerName[];
/** Layer name → number in the texture. */
export const LAYERS = Object.fromEntries(LAYER_NAMES.map((n, i) => [n, i])) as Record<LayerName, number>;

let made: { albedo: DataArrayTexture; mask: DataArrayTexture } | null = null;

/** Paint all tiles once and pack them in two texture arrays (colour + tint amount; glow + gloss). */
export function layerTextures(): { albedo: DataArrayTexture; mask: DataArrayTexture } {
  if (made) return made;
  const n = LAYER_NAMES.length, size = TILE * TILE * 4;
  const albedo = new Uint8Array(size * n), mask = new Uint8Array(size * n);
  const make = () => { const c = document.createElement("canvas"); c.width = c.height = TILE; return c.getContext("2d", { willReadFrequently: true })!; };
  const c = make(), m = make();
  LAYER_NAMES.forEach((name, k) => {
    c.globalAlpha = m.globalAlpha = 1;
    (ALL[name] as Paint)(new Tile(c, m));
    const a = c.getImageData(0, 0, TILE, TILE).data, b = m.getImageData(0, 0, TILE, TILE).data;
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const from = (y * TILE + x) * 4, to = k * size + ((TILE - 1 - y) * TILE + x) * 4;
      albedo[to] = a[from]!; albedo[to + 1] = a[from + 1]!; albedo[to + 2] = a[from + 2]!; albedo[to + 3] = b[from]!;
      mask[to] = b[from + 1]!; mask[to + 1] = b[from + 2]!; mask[to + 3] = 255;
    }
  });
  const tex = (data: Uint8Array, srgb: boolean) => {
    const t = new DataArrayTexture(data as Uint8Array<ArrayBuffer>, TILE, TILE, n);
    t.format = RGBAFormat; t.type = UnsignedByteType;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4;
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return (made = { albedo: tex(albedo, true), mask: tex(mask, false) });
}
