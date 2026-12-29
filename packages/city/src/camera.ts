import { OrthographicCamera, Vector3 } from "three";
import { uv, xz, type Bounds } from "@b2b/plan";

/** How far the camera looks down (radians above the horizon). */
export const PITCH = (37 * Math.PI) / 180;
export const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
/** World units across a phone screen (390 px) at normal zoom. */
export const UNITS_PER_SCREEN = 19;
/** CSS pixels per world unit at zoom 1. */
export const PX = 390 / UNITS_PER_SCREEN;
const FAR = 160;

/**
 * Isometric view. `u`, `v` = the ground point in the middle of the screen (screen axes), `zoom` = 1 at normal size.
 * One world unit is `PX * zoom` CSS pixels wide; heights and depth are foreshortened by COS and SIN.
 */
export class IsoCamera {
  readonly cam = new OrthographicCamera(-1, 1, 1, -1, 1, FAR * 2);
  u = 0; v = 0; zoom = 1;
  width = 390; height = 844;
  /** Allowed ground rectangle (half sizes) and zoom range. */
  halfU = 50; halfV = 60; /** Its middle. */ midU = 0; midV = 0; minZoom = 0.4; maxZoom = 2.6;
  /** Extra room beyond the map edge (units): for the soft edge under a finger and while a page slides over the map. */
  slack = 0;
  /** CSS pixels at the top and at the bottom of the screen that buttons cover: the edge of the map can be pulled free from them, at every zoom. */
  pad: readonly [number, number] = [0, 0];

  get scale(): number { return PX * this.zoom; }
  setSize(w: number, h: number): void { this.width = w; this.height = h; this.apply(); }
  setBounds(b: Bounds): void { this.halfU = b.w / 2; this.halfV = b.h / 2; this.midU = b.u; this.midV = b.v; this.apply(); }
  /** Smallest zoom at which the map still fills the screen. */
  get fitZoom(): number { return Math.max(this.minZoom, this.width / (2 * this.halfU * PX), this.height / (2 * this.halfV * SIN * PX)); }
  moveTo(u: number, v: number, zoom = this.zoom): void { this.u = u; this.v = v; this.zoom = zoom; this.apply(); }
  panBy(dx: number, dy: number): void { this.moveTo(this.u - dx / this.scale, this.v - dy / (this.scale * SIN)); }
  zoomAt(factor: number, sx: number, sy: number): void {
    const z = Math.max(this.fitZoom, Math.min(this.maxZoom, this.zoom * factor)), a = this.scale, b = PX * z;
    const dx = sx - this.width / 2, dy = sy - this.height / 2;
    this.moveTo(this.u + dx / a - dx / b, this.v + (dy / a - dy / b) / SIN, z);
  }
  /** Where the middle of the view may be at this zoom, without slack: from and to along u, from and to along v. */
  get reach(): [number, number, number, number] {
    const mu = Math.max(0, this.halfU - this.width / 2 / this.scale), k = this.scale * SIN, a = this.midV - this.halfV + (this.height / 2 - this.pad[0]) / k, b = this.midV + this.halfV - (this.height / 2 - this.pad[1]) / k, m = (a + b) / 2;
    return a > b ? [this.midU - mu, this.midU + mu, m, m] : [this.midU - mu, this.midU + mu, a, b];
  }
  /** The nearest point the middle of the view may be at. The middle of the map is not always zero: land outside the city lies on one side. */
  inside(u: number, v: number): [number, number] {
    const [a, b, c, d] = this.reach;
    return [Math.max(a, Math.min(b, u)), Math.max(c, Math.min(d, v))];
  }
  private apply(): void {
    this.zoom = Math.max(this.fitZoom, Math.min(this.maxZoom, this.zoom));
    const hw = this.width / 2 / this.scale, hh = this.height / 2 / this.scale;
    const [a, b, e, d] = this.reach, s = this.slack;
    this.u = Math.max(a - s, Math.min(b + s, this.u)); this.v = Math.max(e - s, Math.min(d + s, this.v));
    const [x, z] = xz(this.u, this.v), c = this.cam;
    c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh;
    c.position.set(x + (FAR * COS) / Math.SQRT2, FAR * SIN, z + (FAR * COS) / Math.SQRT2);
    c.up.set(0, 1, 0); c.lookAt(x, 0, z);
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** World point → CSS pixels in the view. */
  toScreen(x: number, y: number, z: number): [number, number] {
    const [u, v] = uv(x, z);
    return [this.width / 2 + (u - this.u) * this.scale, this.height / 2 + ((v - this.v) * SIN - y * COS) * this.scale];
  }
  /** CSS pixels → point on the ground [x, z]. */
  toGround(sx: number, sy: number, y = 0): [number, number] {
    return xz(this.u + (sx - this.width / 2) / this.scale, this.v + ((sy - this.height / 2) / this.scale + y * COS) / SIN);
  }
  /** Direction from the ground towards the camera. */
  static readonly toEye = new Vector3(COS / Math.SQRT2, SIN, COS / Math.SQRT2);
}
