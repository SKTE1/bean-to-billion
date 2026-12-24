import { SIN, type IsoCamera } from "./camera";

export interface GestureTarget { view: IsoCamera; moved(): void; /** The player takes over: stop flying. */ halt?(): void }

export interface GestureEvents {
  /** A short touch without movement. Return true when it opened something; otherwise a second one zooms in. */
  tap(x: number, y: number): boolean;
  /** A finger went down here; null = lifted, or it became a drag. */
  press?(at: { x: number; y: number } | null): void;
  /** Two fingers keep closing although the map cannot get any smaller. */
  far?(): void;
  /** No glide and no animated zoom (the player asked for less movement). */
  still?: boolean;
}

export interface Gestures { /** Remove all listeners. */ off(): void; /** A finger is down or the map still glides. */ busy(): boolean }

interface P { x: number; y: number }
/** A finger may tremble this much and it is still a tap (pixels); a mouse is steadier. */
const SLOP = { touch: 9, mouse: 4 };
const TAP_MS = 650, DOUBLE_MS = 320, DOUBLE_PX = 36;
/** How much speed is left after a millisecond of gliding, and beyond the edge of the map. */
const GLIDE = 0.9968, BRAKE = 0.982;

/**
 * Finger, mouse and trackpad control for the map: drag with a natural glide, a soft edge, pinch around the fingers,
 * double tap (or tap and pull) to zoom, wheel. A tap is only a tap when the finger did not move and nothing was moving.
 */
export function mapGestures(el: HTMLElement, t: GestureTarget, on: GestureEvents): Gestures {
  const v = t.view, pts = new Map<number, P>();
  /** Where the camera would be without a soft edge. */
  const free = { u: 0, v: 0, zoom: 1 };
  let trail: (P & { t: number })[] = [], start: P & { t: number } = { x: 0, y: 0, t: 0 };
  let drag = false, multi = false, caught = false, tight = 1, raf = 0;
  let lastTap: (P & { t: number }) | null = null, pull = false, lastPad = -1e9, wheelTo = 0, wheelAt: P = { x: 0, y: 0 };
  const now = () => performance.now();
  const at = (e: PointerEvent | WheelEvent): P => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  // ── Moving the camera ──
  const grab = () => { free.u = v.u; free.v = v.v; free.zoom = v.zoom; };
  /** Beyond the edge the map follows less and less. */
  const soft = (x: number, m: number) => { const over = Math.abs(x) - m, room = (v.width * 0.3) / v.scale; return over <= 0 ? x : Math.sign(x) * (m + room * (1 - 1 / (1 + (over * 0.6) / room))); };
  const show = () => { v.slack = 1e3; v.moveTo(v.u, v.v, free.zoom); const [mu, mv] = v.reach; v.moveTo(soft(free.u, mu), soft(free.v, mv), free.zoom); t.moved(); };
  const outside = () => { const [mu, mv] = v.reach; return Math.abs(free.u) > mu + 1e-3 || Math.abs(free.v) > mv + 1e-3; };
  const pan = (dx: number, dy: number) => { free.u -= dx / v.scale; free.v -= dy / (v.scale * SIN); };
  const zoom = (f: number, x: number, y: number) => {
    const z = Math.max(v.fitZoom, Math.min(v.maxZoom, free.zoom * f)), a = v.scale, b = (a / v.zoom) * z, dx = x - v.width / 2, dy = y - v.height / 2;
    free.u += dx / a - dx / b; free.v += (dy / a - dy / b) / SIN; free.zoom = z;
  };
  const rest = () => { cancelAnimationFrame(raf); raf = 0; };
  /** Run `f` every frame with the milliseconds since the last one, until it returns false. */
  const run = (f: (dt: number) => boolean) => {
    rest();
    let then = now();
    const step = () => { const n = now(), dt = Math.min(64, n - then); then = n; raf = 0; if (f(dt)) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  /** Back inside the map, gently. */
  const settle = () => {
    if (!outside()) { v.slack = 0; return; }
    const from = { u: v.u, v: v.v }, t0 = now();
    run(() => {
      const [mu, mv] = v.reach, k = on.still ? 1 : Math.min(1, (now() - t0) / 340), e = 1 - Math.pow(1 - k, 3);
      free.u = from.u + (Math.max(-mu, Math.min(mu, from.u)) - from.u) * e; free.v = from.v + (Math.max(-mv, Math.min(mv, from.v)) - from.v) * e;
      v.moveTo(free.u, free.v, free.zoom); t.moved();
      if (k >= 1) v.slack = 0;
      return k < 1;
    });
  };
  const zoomBy = (f: number, x: number, y: number, ms = 280) => {
    t.halt?.(); grab();
    const t0 = now(), total = Math.log(f);
    let done = 0;
    run(() => {
      const k = on.still ? 1 : Math.min(1, (now() - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      zoom(Math.exp(total * (e - done)), x, y); done = e; show();
      if (k >= 1) settle();
      return k < 1;
    });
  };
  const glide = (vx: number, vy: number, vz: number, c: P) => run((dt) => {
    pan(vx * dt, vy * dt);
    if (vz) { zoom(Math.exp(vz * dt), c.x, c.y); vz *= Math.pow(0.988, dt); if (Math.abs(vz) < 1e-4) vz = 0; }
    show();
    const f = Math.pow(outside() ? BRAKE : GLIDE, dt); vx *= f; vy *= f;
    if (Math.hypot(vx, vy) > 0.02 || vz) return true;
    settle();
    return false;
  });

  // ── Fingers ──
  const two = (): [P, P] => { const [a, b] = [...pts.values()]; return [a!, b!]; };
  let spread = 1, middle: P = { x: 0, y: 0 }, pinch: { t: number; z: number }[] = [];
  const measure = () => { const [a, b] = two(); spread = Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)); middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const p = at(e), n = now();
    if (!pts.size) {
      caught = raf !== 0; rest(); t.halt?.(); grab();
      drag = multi = false; tight = 1; start = { ...p, t: n }; trail = [start];
      // A second touch right after a tap that hit nothing: zoom in, or pull to zoom with one finger.
      pull = !!lastTap && n - lastTap.t < DOUBLE_MS && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < DOUBLE_PX;
      if (!caught && !pull) on.press?.(p);
    }
    pts.set(e.pointerId, p);
    if (pts.size === 2) { if (!multi) start = { ...start, t: n }; multi = true; pull = false; on.press?.(null); measure(); pinch = [{ t: n, z: free.zoom }]; }
    try { el.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
  };
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const q = at(e), n = now();
    if (pts.size === 1) {
      const slop = e.pointerType === "mouse" ? SLOP.mouse : SLOP.touch;
      const way = Math.hypot(q.x - start.x, q.y - start.y);
      if (!drag && !multi && way <= slop) return;
      // The first bit only told that this is a drag: start from there, without a jump.
      const k = drag || multi ? 1 : (way - slop) / way;
      if (!drag) { drag = true; on.press?.(null); }
      if (pull) zoom(Math.exp((q.y - p.y) * k * 0.008), start.x, start.y); else pan((q.x - p.x) * k, (q.y - p.y) * k);
      pts.set(e.pointerId, q); trail.push({ ...q, t: n }); show();
      return;
    }
    pts.set(e.pointerId, q);
    if (pts.size > 2 && ![...pts.keys()].slice(0, 2).includes(e.pointerId)) return;
    const s0 = spread, m0 = middle;
    measure();
    if (!drag && Math.abs(spread - s0) < 1.5 && Math.hypot(middle.x - m0.x, middle.y - m0.y) < 1.5 && n - start.t < 120) { spread = s0; middle = m0; return; }
    drag = true;
    const z0 = free.zoom, f = spread / s0;
    pan(middle.x - m0.x, middle.y - m0.y); zoom(f, middle.x, middle.y);
    tight = free.zoom <= v.fitZoom * 1.001 && f < 1 ? tight * (f / (free.zoom / z0)) : Math.min(1, tight * f);
    pinch.push({ t: n, z: free.zoom }); show();
  };
  const up = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    pts.delete(e.pointerId);
    const n = now(), ok = e.type === "pointerup";
    if (pts.size) {
      // One finger stays: it goes on as a drag from where it is.
      if (pts.size === 1) { const q = two()[0]; trail = [{ ...q, t: n }]; } else measure();
      return;
    }
    on.press?.(null);
    if (multi) {
      if (ok && !drag && n - start.t < 300) return zoomBy(1 / 1.9, middle.x, middle.y); // a tap with two fingers
      if (ok && tight < 0.72 && on.far) { settle(); on.far(); return; }
      const past = pinch.filter((x) => n - x.t < 90), a = past[0], b = past.at(-1), vz = a && b && b.t - a.t > 12 ? Math.log(b.z / a.z) / (b.t - a.t) : 0;
      if (ok && !on.still && Math.abs(vz) > 6e-4) return glide(0, 0, Math.max(-0.004, Math.min(0.004, vz)), middle);
      return settle();
    }
    if (!drag) {
      if (!ok || n - start.t > TAP_MS || caught) return settle();
      if (pull) { lastTap = null; return zoomBy(1.9, p.x, p.y); }
      lastTap = on.tap(start.x, start.y) ? null : { ...start, t: n };
      return;
    }
    if (pull) { lastTap = null; pull = false; return settle(); }
    // Speed of the last moments; a finger that rests before it lifts does not throw the map.
    trail.push({ ...p, t: n });
    const near = trail.filter((x) => n - x.t < 100), a = near[0]!, ms = n - a.t, before = trail.at(-2);
    const vx = ms > 8 ? (p.x - a.x) / ms : 0, vy = ms > 8 ? (p.y - a.y) / ms : 0;
    if (!ok || on.still || !before || n - before.t > 60 || Math.hypot(vx, vy) < 0.08) return settle();
    const max = Math.min(1, 4 / Math.hypot(vx, vy));
    glide(vx * max, vy * max, 0, p);
  };
  /** The page lost the fingers (another app, a call): forget them. */
  const lost = () => { if (!pts.size) return; pts.clear(); on.press?.(null); settle(); };

  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (pts.size) return;
    const p = at(e), n = now(), unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? v.height : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
    // Pinching on a trackpad arrives as a wheel with ctrl held.
    if (e.ctrlKey) { rest(); t.halt?.(); grab(); zoom(Math.exp(-dy * 0.01), p.x, p.y); show(); return settle(); }
    // Two fingers on a trackpad come in small steps and move the map; a mouse wheel turns in big ones and zooms.
    if (e.deltaMode === 0 && (dx !== 0 || Math.abs(dy) < 40 || n - lastPad < 350)) {
      lastPad = n; rest(); t.halt?.(); grab(); pan(-dx, -dy);
      const [mu, mv] = v.reach; free.u = Math.max(-mu, Math.min(mu, free.u)); free.v = Math.max(-mv, Math.min(mv, free.v));
      show(); v.slack = 0;
      return;
    }
    if (raf === 0) wheelTo = 0;
    wheelTo = Math.max(-1.4, Math.min(1.4, wheelTo - dy * 0.0022)); wheelAt = p;
    if (on.still) { t.halt?.(); grab(); zoom(Math.exp(wheelTo), p.x, p.y); wheelTo = 0; show(); return settle(); }
    if (raf) return;
    t.halt?.(); grab();
    run((dt) => { const part = wheelTo * (1 - Math.pow(0.984, dt)); wheelTo -= part; zoom(Math.exp(part), wheelAt.x, wheelAt.y); show(); if (Math.abs(wheelTo) > 0.004) return true; wheelTo = 0; settle(); return false; });
  };
  /** Safari would zoom the page, select text or show its magnifier. */
  const no = (e: Event) => { if (e.cancelable) e.preventDefault(); };
  const list: [string, (e: never) => void, AddEventListenerOptions?][] = [
    ["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["wheel", wheel, { passive: false }],
    ["touchstart", no, { passive: false }], ["gesturestart", no, { passive: false }], ["gesturechange", no, { passive: false }], ["contextmenu", no], ["selectstart", no], ["dragstart", no],
  ];
  for (const [n, f, o] of list) el.addEventListener(n, f as EventListener, o);
  window.addEventListener("blur", lost); document.addEventListener("visibilitychange", lost);
  return {
    busy: () => pts.size > 0 || raf !== 0,
    off: () => {
      rest(); v.slack = 0;
      for (const [n, f] of list) el.removeEventListener(n, f as EventListener);
      window.removeEventListener("blur", lost); document.removeEventListener("visibilitychange", lost);
    },
  };
}
