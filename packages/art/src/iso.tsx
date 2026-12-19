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

/**
 * A building: an iso box with floors of windows on both visible faces, a door on the street side
 * and an optional roof cap. `windows`: "band" = glass ribbons (offices), "grid" = separate windows.
 */
export function IsoBuilding({ x, y, w, d, h, color, z = 0, floorH = 7, windows = "grid", glass = "#9cc7e3", roof, door = true }: {
  x: number; y: number; w: number; d: number; h: number; color: string; z?: number; floorH?: number;
  windows?: "band" | "grid" | "none"; glass?: string; roof?: string; door?: boolean;
}) {
  const floors = Math.max(1, Math.floor((h - 2) / floorH));
  const fh = (h - 2) / floors;
  const panes: string[] = [];
  const lit: string[] = [];
  const face = (along: "x" | "y", len: number) => {
    const cols = windows === "band" ? 1 : Math.max(1, Math.round(len / 0.28));
    const gap = 0.07;
    const cw = (len - gap * (cols + 1)) / cols;
    for (let f = door ? 1 : 0; f < floors; f++) {
      const z0 = z + 1 + f * fh + fh * 0.28, z1 = z + 1 + f * fh + fh * 0.78;
      for (let c = 0; c < cols; c++) {
        const a = gap + c * (cw + gap), b = a + cw;
        const q: [number, number][] = along === "x"
          ? [iso(x + a, y + d, z0), iso(x + b, y + d, z0), iso(x + b, y + d, z1), iso(x + a, y + d, z1)]
          : [iso(x + w, y + a, z0), iso(x + w, y + b, z0), iso(x + w, y + b, z1), iso(x + w, y + a, z1)];
        ((f * 7 + c * 3 + Math.round(x * 5 + y * 3)) % 5 === 0 ? lit : panes).push(pts(q));
      }
    }
  };
  if (windows !== "none") { face("x", w); face("y", d); }
  const dz1 = z + Math.min(fh * 0.85, 6);
  const dm = w / 2;
  const doorPts = pts([iso(x + dm - 0.09, y + d, z), iso(x + dm + 0.09, y + d, z), iso(x + dm + 0.09, y + d, dz1), iso(x + dm - 0.09, y + d, dz1)]);
  return (
    <g>
      <IsoBox x={x} y={y} w={w} d={d} h={h} color={color} z={z} />
      {panes.map((p, i) => <polygon key={i} points={p} fill={glass} opacity={0.9} />)}
      {lit.map((p, i) => <polygon key={`l${i}`} points={p} fill="#f7e4a8" />)}
      {door && <polygon points={doorPts} fill={shade(color, 0.45)} />}
      {roof && <IsoBox x={x - 0.03} y={y - 0.03} w={w + 0.06} d={d + 0.06} h={1.6} z={z + h} color={roof} />}
    </g>
  );
}

/** A striped shop awning on the street faces of a box. */
export function IsoAwning({ x, y, w, d, z, color }: { x: number; y: number; w: number; d: number; z: number; color: string }) {
  const out = 0.12;
  const front = pts([iso(x, y + d, z + 4), iso(x + w, y + d, z + 4), iso(x + w, y + d + out, z), iso(x, y + d + out, z)]);
  const side = pts([iso(x + w, y, z + 4), iso(x + w, y + d, z + 4), iso(x + w + out, y + d, z), iso(x + w + out, y, z)]);
  return (
    <g>
      <polygon points={front} fill={color} />
      <polygon points={side} fill={shade(color, 0.8)} />
    </g>
  );
}
