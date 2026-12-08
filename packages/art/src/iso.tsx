/** Isometric helpers: 2:1 projection, x right-down, y left-down, z up. */
export const TILE_W = 40;
export const TILE_H = 20;

export function iso(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * (TILE_W / 2), (x + y) * (TILE_H / 2) - z];
}

const pts = (p: [number, number][]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** A flat iso diamond (floor tile / area) covering [x, x+w] × [y, y+d]. */
export function IsoTile({ x, y, w, d, fill, stroke }: { x: number; y: number; w: number; d: number; fill: string; stroke?: string }) {
  return <polygon points={pts([iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)])} fill={fill} stroke={stroke} strokeWidth={stroke ? 1 : 0} />;
}

/** An extruded iso box with lit top, mid left face and dark right face. */
export function IsoBox({ x, y, w, d, h, color, z = 0 }: { x: number; y: number; w: number; d: number; h: number; color: string; z?: number }) {
  const top = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)] as [number, number][];
  const left = [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)] as [number, number][];
  const right = [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)] as [number, number][];
  return (
    <g>
      <polygon points={pts(left)} fill={shade(color, 0.86)} />
      <polygon points={pts(right)} fill={shade(color, 0.7)} />
      <polygon points={pts(top)} fill={color} />
    </g>
  );
}
