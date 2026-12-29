/**
 * The way the camera takes when a page opens or closes. The map keeps filling the whole screen during the flight while the
 * page slides over it; `h` is the height of the screen, `band` the height of the strip that stays visible. Pure.
 * A view is the ground point in the middle of the screen (screen axes u, v) and a zoom, like the camera of the city.
 */
export interface View { u: number; v: number; zoom: number }
/** The camera's constants: pixels per unit at zoom 1, and how much depth and height shrink on the screen. */
export interface Lens { px: number; sin: number; cos: number }
/** Something on the ground: middle (screen axes), size of its footprint and height. */
export interface Thing { u: number; v: number; size: number; top: number }

/** Height of the strip of map that stays visible above a page. */
export const bandHeight = (screen: number) => Math.round(Math.min(250, Math.max(170, screen * 0.29)));

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * The view that shows a thing in the strip as large as fits, below the buttons and above the edge of the paper.
 * The result is for the whole screen: the strip is its upper part.
 */
export function stripView(t: Thing, l: Lens, w: number, h: number, band: number, pad: readonly [number, number] = [58, 34]): View {
  const need = t.top * l.cos + t.size * 1.25 * l.sin, room = band - pad[0] - pad[1];
  const zoom = clamp(Math.min(room / (need * l.px), (w - 60) / (t.size * Math.SQRT2 * l.px)), 0.8, 2.1), k = l.px * zoom;
  // The middle of the thing goes to the middle of the free part. Something taller than the strip shows its lower part and its sign.
  const y = need * k > room ? band - pad[1] - (t.size * 0.62 * l.sin) * k : pad[0] + room / 2 + (t.top / 2) * l.cos * k;
  return { u: t.u, v: t.v - (y - h / 2) / k / l.sin, zoom };
}

/** The same picture seen by a camera whose screen is `to` high instead of `from` (both start at the top). */
export const reframe = (a: View, from: number, to: number, l: Lens): View => ({ ...a, v: a.v - (from - to) / 2 / (l.px * a.zoom) / l.sin });

/**
 * A point between two views, `t` = 0..1. The ground under the target keeps a straight and even way over the screen,
 * also while the zoom changes.
 */
export function between(a: View, b: View, t: number): View {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, zoom = a.zoom * Math.pow(b.zoom / a.zoom, e);
  // Where on the screen (in units of zoom 1) the target lies now, and at the end: 0.
  const gu = (b.u - a.u) * a.zoom * (1 - e), gv = (b.v - a.v) * a.zoom * (1 - e);
  return { u: b.u - gu / zoom, v: b.v - gv / zoom, zoom };
}

/** Milliseconds for a flight: short hops are quick, a flight over the whole city takes a little longer. */
export const flightTime = (a: View, b: View) => Math.round(clamp(300 + Math.hypot(a.u - b.u, a.v - b.v) * 7 + Math.abs(Math.log2(b.zoom / a.zoom)) * 90, 360, 900));

/** The map: its middle and half its size, along the screen axes, and the pixels at the top and the bottom of the screen that buttons cover. */
export interface Edges { midU: number; midV: number; halfU: number; halfV: number; pad?: readonly [number, number] }
/** The nearest view that does not look over the edge of the map: that edge may come as far as the buttons. */
export function within(a: View, l: Lens, w: number, h: number, e: Edges, [top, low] = e.pad ?? [0, 0]): View {
  const k = l.px * a.zoom, ky = k * l.sin, mu = Math.max(0, e.halfU - w / 2 / k), v0 = e.midV - e.halfV + (h / 2 - top) / ky, v1 = e.midV + e.halfV - (h / 2 - low) / ky;
  return { zoom: a.zoom, u: clamp(a.u, e.midU - mu, e.midU + mu), v: v0 > v1 ? (v0 + v1) / 2 : clamp(a.v, v0, v1) };
}
