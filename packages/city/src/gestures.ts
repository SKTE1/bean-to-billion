import type { IsoCamera } from "./camera";

export interface GestureTarget { view: IsoCamera; moved(): void; halt?(): void }

/**
 * Finger and mouse control for the map: drag with a little glide, pinch or wheel to zoom,
 * and a tap that is only a tap when the finger did not move. Returns a function that removes it again.
 */
export function mapGestures(el: HTMLElement, t: GestureTarget, onTap: (x: number, y: number) => void): () => void {
  const pts = new Map<number, { x: number; y: number }>();
  let vx = 0, vy = 0, last = 0, glide = 0, travel = 0, downAt = 0, multi = false;
  const at = (e: PointerEvent | WheelEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const stop = () => { cancelAnimationFrame(glide); glide = 0; t.halt?.(); };
  const down = (e: PointerEvent) => {
    stop(); pts.set(e.pointerId, at(e));
    if (pts.size === 1) { travel = 0; vx = vy = 0; downAt = last = performance.now(); multi = false; } else multi = true;
    el.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const q = at(e), now = performance.now(), dt = Math.max(1, now - last);
    if (pts.size === 1) {
      const dx = q.x - p.x, dy = q.y - p.y;
      travel += Math.hypot(dx, dy);
      if (travel > 6 || multi) { t.view.panBy(dx, dy); t.moved(); }
      vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4; last = now;
    } else {
      const [a, b] = [...pts.entries()].slice(0, 2) as [[number, { x: number; y: number }], [number, { x: number; y: number }]];
      const other = a[0] === e.pointerId ? b[1] : a[1];
      const d0 = Math.hypot(p.x - other.x, p.y - other.y), d1 = Math.hypot(q.x - other.x, q.y - other.y);
      const mx = (q.x + other.x) / 2, my = (q.y + other.y) / 2;
      t.view.panBy((q.x - p.x) / 2, (q.y - p.y) / 2);
      if (d0 > 8) t.view.zoomAt(d1 / d0, mx, my);
      t.moved();
    }
    pts.set(e.pointerId, q);
  };
  const up = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    pts.delete(e.pointerId);
    if (pts.size) return;
    if (e.type === "pointerup" && !multi && travel <= 6 && performance.now() - downAt < 600) return onTap(p.x, p.y);
    if (multi || performance.now() - last > 60 || Math.hypot(vx, vy) < 0.05) return;
    let then = performance.now();
    const step = () => {
      const now = performance.now(), dt = now - then; then = now;
      t.view.panBy(vx * dt, vy * dt); t.moved();
      const f = Math.pow(0.9955, dt); vx *= f; vy *= f;
      glide = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    glide = requestAnimationFrame(step);
  };
  const wheel = (e: WheelEvent) => { e.preventDefault(); stop(); const p = at(e); t.view.zoomAt(Math.exp(-e.deltaY * 0.0016), p.x, p.y); t.moved(); };
  const on: [string, (e: never) => void, AddEventListenerOptions?][] = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["wheel", wheel, { passive: false }]];
  for (const [n, f, o] of on) el.addEventListener(n, f as EventListener, o);
  return () => { stop(); for (const [n, f] of on) el.removeEventListener(n, f as EventListener); };
}
