import { arrange, familyOf, openGroup, stepOf, type Arranged, type District, type Filter, type Mark, type Shown } from "./markers";
import type { MapPin } from "./scene";

/** What the layer needs to know about the camera. */
export interface Eye { zoom: number; width: number; height: number; toScreen(x: number, y: number, z: number): [number, number] }
/** What a tap found. */
export type Hit = { pin: MapPin } | { group: Mark[] };

interface Item { el: HTMLElement; s: Shown; seen: boolean }

/** Markers this far outside the screen are taken out of the page (pixels). */
const MARGIN = 70;
const LEAVE_MS = 170;

/**
 * Keeps the markers on their roofs. React draws them once; from then on this class decides which ones show and where.
 * While the map moves only the layer itself is shifted and one variable (the zoom) is updated.
 */
export class MarkerLayer {
  private marks = new Map<string, Mark>();
  private order: Mark[] = [];
  private districts: District[] = [];
  private cache = new Map<string, Arranged>();
  private items = new Map<string, Item>();
  private groups = new Map<string, HTMLElement>();
  private towns: HTMLElement[] = [];
  private filter: Filter = "all";
  private step: number | undefined;
  private zoom = 0;
  private asleep = false;
  private pressed: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private font: string | null = null;
  private pen = document.createElement("canvas").getContext("2d");
  private widths = new Map<string, number>();

  constructor(private host: HTMLElement, private onGroup: (g: Mark[]) => void) {}

  /** New places, or places that moved up because their building grew. */
  sync(marks: Mark[], districts: District[], filter: Filter): void {
    this.marks = new Map(marks.map((m) => [m.pin.key, m]));
    this.order = marks; this.districts = districts; this.filter = filter;
    this.cache.clear();
    for (const g of this.groups.values()) g.remove();
    this.groups.clear();
    this.step = undefined;
  }

  /** A page covers the map: leave the markers alone until it closes. */
  sleep(on: boolean): void { this.asleep = on; if (!on) this.step = undefined; }

  /** The camera moved. */
  view(v: Eye): void {
    const [x, y] = v.toScreen(0, 0, 0), st = this.host.style;
    if (v.zoom !== this.zoom) { this.zoom = v.zoom; st.setProperty("--z", v.zoom.toFixed(4)); }
    st.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (this.asleep) return;
    const step = stepOf(v.zoom, this.step);
    if (step !== this.step) { this.step = step; this.apply(this.at(step)); }
    for (const i of this.items.values()) {
      const px = x + i.s.x * v.zoom, py = y + i.s.y * v.zoom, b = i.s.box;
      const seen = px + b[2] > -MARGIN && px + b[0] < v.width + MARGIN && py + b[3] > -MARGIN && py + b[1] < v.height + MARGIN;
      if (seen !== i.seen) { i.seen = seen; i.el.hidden = !seen; }
    }
  }

  /** The marker under a finger. Every marker can be hit in an area of at least 44 × 44 px; of two the nearer one counts. */
  hit(x: number, y: number, v: Eye): Hit | null {
    const [ox, oy] = v.toScreen(0, 0, 0);
    let best: Item | null = null, near = Infinity;
    for (const i of this.items.values()) {
      if (!i.seen) continue;
      const px = x - ox - i.s.x * v.zoom, py = y - oy - i.s.y * v.zoom, [x0, y0, x1, y1] = i.s.box;
      const wx = Math.max(0, (44 - (x1 - x0)) / 2), wy = Math.max(0, (44 - (y1 - y0)) / 2);
      if (px < x0 - wx || px > x1 + wx || py < y0 - wy || py > y1 + wy) continue;
      const d = Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(y0 - py, 0, py - y1)) * 100 + Math.hypot(px - (x0 + x1) / 2, py - (y0 + y1) / 2);
      if (d < near) { near = d; best = i; }
    }
    if (!best) return null;
    return best.s.group ? { group: best.s.group.map((k) => this.marks.get(k)!) } : { pin: this.marks.get(best.s.key)!.pin };
  }

  press(at: { x: number; y: number } | null, v: Eye): void {
    this.pressed?.removeAttribute("data-down");
    const h = at && this.hit(at.x, at.y, v), key = h && ("pin" in h ? h.pin.key : `g:${h.group[0]!.pin.key}`);
    this.pressed = key ? this.items.get(key)?.el ?? null : null;
    this.pressed?.setAttribute("data-down", "");
  }

  /** Where a tapped group wants the camera (pixels at zoom 1). */
  static open(g: Mark[], v: Eye): { x: number; y: number; zoom: number } { return openGroup(g, v.zoom, v.width, v.height); }

  /** Rings and a handful of beans around a new place, for a moment. */
  celebrate(key: string, still: boolean): void {
    const m = this.marks.get(key);
    if (!m) return;
    const p = document.createElement("span");
    p.className = "mk-party"; p.setAttribute("aria-hidden", "true");
    p.style.setProperty("--x", `${m.x.toFixed(1)}px`); p.style.setProperty("--y", `${m.y.toFixed(1)}px`);
    p.innerHTML = "<i class=\"ring\"></i><i class=\"ring late\"></i>" + Array.from({ length: still ? 0 : 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.2, far = 44 + ((i * 37) % 40);
      return `<i class="bean c${i % 4}" style="--dx:${(Math.cos(a) * far).toFixed(0)}px;--dy:${(Math.sin(a) * far * 0.7 - 34).toFixed(0)}px;--r:${(i * 83) % 360}deg;animation-delay:${(i % 4) * 40}ms"></i>`;
    }).join("");
    this.host.append(p);
    const el = this.node(key);
    el?.setAttribute("data-new", "");
    setTimeout(() => { p.remove(); el?.removeAttribute("data-new"); }, 3200);
  }

  dispose(): void { clearTimeout(this.timer); for (const g of this.groups.values()) g.remove(); for (const t of this.towns) t.remove(); }

  private node(key: string): HTMLElement | null { return this.host.querySelector<HTMLElement>(`[data-key="${key}"]`); }
  private at(step: number): Arranged {
    let a = this.cache.get(`${step}`);
    if (!a) this.cache.set(`${step}`, (a = arrange(this.order, step, this.filter, (p) => this.measure(p), this.districts)));
    return a;
  }
  /** Width of the text next to an icon, without asking the page (that would cost a layout). */
  private measure(p: MapPin): number {
    const id = `${p.name}|${p.note ?? ""}`;
    let w = this.widths.get(id);
    if (w === undefined) {
      this.font ??= getComputedStyle(document.body).fontFamily;
      const size = (text: string, font: string) => { if (!this.pen) return text.length * 6.6; this.pen.font = `${font} ${this.font}`; return this.pen.measureText(text).width; };
      w = Math.min(150, Math.ceil(Math.max(size(p.name, "700 12.5px"), p.note ? size(p.note, "600 11px") : 0))) + 21;
      this.widths.set(id, w);
    }
    return w;
  }

  /** Show exactly these markers; what goes fades out, what comes pops up. */
  private apply({ shown, districts }: Arranged): void {
    const old = this.items, zs = [...shown].sort((a, b) => a.y - b.y);
    this.items = new Map();
    zs.forEach((s, i) => {
      const id = s.group ? `g:${s.key}` : s.key, el = s.group ? this.groupNode(s) : this.node(s.key);
      if (!el) return;
      const st = el.style;
      st.setProperty("--x", `${s.x.toFixed(1)}px`); st.setProperty("--y", `${s.y.toFixed(1)}px`); st.setProperty("--lift", `${s.lift}px`); st.zIndex = String(i + 2);
      el.dataset.form = s.form; el.dataset.side = s.side; el.toggleAttribute("data-small", s.small); el.toggleAttribute("data-lift", s.lift > 0);
      el.removeAttribute("data-off");
      const was = old.get(id);
      this.items.set(id, { el, s, seen: was?.el === el ? was.seen : !el.hidden });
      old.delete(id);
    });
    for (const i of old.values()) i.el.setAttribute("data-off", "");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { for (const el of this.host.querySelectorAll<HTMLElement>("[data-off]")) el.hidden = true; }, LEAVE_MS);

    districts.forEach((d, i) => {
      const t = (this.towns[i] ??= this.host.appendChild(Object.assign(document.createElement("span"), { className: "mk-town" })));
      t.textContent = d.name; t.style.setProperty("--x", `${d.x.toFixed(1)}px`); t.style.setProperty("--y", `${d.y.toFixed(1)}px`);
    });
    this.towns.forEach((t, i) => t.toggleAttribute("data-off", i >= districts.length));
    this.towns.forEach((t, i) => { if (i < districts.length) t.hidden = false; });
  }

  /** A group looks like its most important member with a number next to it. */
  private groupNode(s: Shown): HTMLElement | null {
    let el = this.groups.get(s.key);
    const members = s.group!.map((k) => this.marks.get(k)!);
    if (!el) {
      const leader = this.node(s.key);
      if (!leader) return null;
      el = leader.cloneNode(true) as HTMLElement;
      el.dataset.key = `g:${s.key}`; el.dataset.group = ""; el.hidden = true; el.removeAttribute("data-off"); el.removeAttribute("data-new");
      for (const x of el.querySelectorAll(".mk-trend, .mk-weeks, .mk-badge")) x.remove();
      this.host.append(el);
      this.groups.set(s.key, el);
    }
    el.querySelector(".mk-text")!.innerHTML = `<b>${members.length}</b>`;
    el.setAttribute("aria-label", `${members.length} ${{ mine: "of your places", offers: "places on offer", rivals: "rival cafés", site: "sites", sight: "sights" }[familyOf(members[0]!.pin)]}, tap to zoom in`);
    const needs = members.reduce((a, m) => a + (m.pin.badge ?? 0), 0);
    let badge = el.querySelector(".mk-badge");
    if (needs && !badge) { badge = document.createElement("i"); badge.className = "mk-badge"; el.querySelector(".mk-body")!.append(badge); }
    if (badge) { if (needs) badge.textContent = String(needs); else badge.remove(); }
    el.onclick = () => this.onGroup(members);
    return el;
  }
}
