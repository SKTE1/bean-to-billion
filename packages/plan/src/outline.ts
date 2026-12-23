import { polyBox, segDist } from "./geom";
import type { Vec } from "./types";

const STEP = 8;

/**
 * A long line or outline that is asked for its distance many thousand times. Pieces that are too far away are
 * skipped by their box, the answer is exactly that of checking every segment.
 */
export class Outline {
  private readonly pieces: { x0: number; z0: number; x1: number; z1: number; from: number; to: number; w: number }[] = [];
  private last = 0;
  /** `half` = half the width at every point (rivers); a closed outline has none. */
  constructor(private readonly pts: readonly Vec[], private readonly closed: boolean, private readonly half?: readonly number[]) {
    const first = closed ? 0 : 1;
    for (let from = first; from < pts.length; from += STEP) {
      const to = Math.min(pts.length, from + STEP), own: Vec[] = [], ws: number[] = [];
      for (let i = from; i < to; i++) { const j = i ? i - 1 : pts.length - 1; own.push(pts[j]!, pts[i]!); ws.push(half?.[j] ?? 0, half?.[i] ?? 0); }
      this.pieces.push({ ...polyBox(own), from, to, w: Math.max(...ws) });
    }
  }
  private near(k: number, x: number, z: number, best: number): number {
    const p = this.pieces[k]!, { pts, half } = this;
    for (let i = p.from; i < p.to; i++) {
      const j = i ? i - 1 : pts.length - 1, { d, t } = segDist(x, z, pts[j]!, pts[i]!);
      best = Math.min(best, half ? d - (half[j]! + (half[i]! - half[j]!) * t) : d);
    }
    return best;
  }
  /** Distance to the line (minus half the width of a river). */
  dist(x: number, z: number): number {
    let at = this.last, best = this.near(at, x, z, Infinity);
    for (let k = 0; k < this.pieces.length; k++) {
      if (k === this.last) continue;
      const p = this.pieces[k]!, dx = Math.max(p.x0 - x, 0, x - p.x1), dz = Math.max(p.z0 - z, 0, z - p.z1);
      if (Math.sqrt(dx * dx + dz * dz) - p.w > best + 1e-9) continue;
      const d = this.near(k, x, z, best);
      if (d < best) { best = d; at = k; }
    }
    this.last = at;
    return best;
  }
  /** Distance to a closed outline: negative inside. */
  signed(x: number, z: number): number {
    let c = false;
    if (this.closed) for (const p of this.pieces) {
      if (z < p.z0 || z > p.z1) continue;
      for (let i = p.from; i < p.to; i++) { const a = this.pts[i]!, b = this.pts[i ? i - 1 : this.pts.length - 1]!; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
    }
    const d = this.dist(x, z);
    return c ? -d : d;
  }
}
