import { DoubleSide, Mesh, OrthographicCamera, PCFShadowMap, Scene, SRGBColorSpace, WebGLRenderer } from "three";
import { Lights } from "../src/lights";
import { cityMaterial, makeUniforms } from "../src/material";
import { MeshBuilder, type P2, type V3 } from "../src/mesh";
import { shrub, tree } from "../src/models/kit";
import { STYLES } from "../src/styles";

/**
 * The app icon: a cup of coffee with a town growing out of it, higher and higher. Drawn with the shapes, colours and
 * light of the game's own cities, with big parts so that it still reads at the size of a thumb.
 */
const CUP = "#c9503a", RIM = "#e8735a", CREAM = "#fff6e6", COFFEE = "#6f3f25", CREMA = "#c98a4b";
const st = STYLES.lisbon, ctx = { w: 1, d: 1, seed: 0.42, style: st };

/** A block with a few big windows on the two sides you can see. */
function block(b: MeshBuilder, x: number, z: number, w: number, h: number, y: number, wall: string, glass: string, floors: number, bays: number): void {
  b.paint(wall).box(x, y, z, w, h, w, { foot: 0 });
  const fh = h / (floors + 0.35), bw = w / (bays + 0.3);
  for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++) {
    const yy = y + fh * (f + 0.42), at = (k - (bays - 1) / 2) * bw;
    b.paint(glass).box(x + at, yy, z + w / 2, bw * 0.58, fh * 0.6, 0.02, { foot: 0 }).box(x + w / 2, yy, z + at, 0.02, fh * 0.6, bw * 0.58, { foot: 0 });
  }
}

function draw(b: MeshBuilder, ground: MeshBuilder): void {
  const seg = 72;
  // Saucer.
  ground.paint(CREAM).lathe(0, 0, 0, [[0.62, 0], [0.98, 0.03], [1.28, 0.12], [1.32, 0.16], [1.28, 0.175], [0.95, 0.09], [0.001, 0.08]], seg);
  b.paint(CUP).lathe(0, 0.09, 0, [[0.001, -0.05], [0.56, -0.05], [0.57, 0.06], [0.7, 0.13], [0.86, 0.28], [0.96, 0.5], [1.01, 0.74], [1.03, 0.9]], seg);
  // A cream band and the rim.
  b.paint(CREAM).lathe(0, 0.09, 0, [[1.0, 0.655], [1.03, 0.665], [1.045, 0.765], [1.02, 0.775]], seg);
  b.paint(RIM).lathe(0, 0.09, 0, [[1.03, 0.88], [1.065, 0.9], [1.07, 0.935], [1.04, 0.955], [0.97, 0.95], [0.94, 0.9], [0.93, 0.84]], seg);
  // The handle, to the right of the picture.
  const ear: V3[][] = Array.from({ length: 41 }, (_, i) => {
    const a = Math.PI * (0.66 - (i / 40) * 1.32), mx = 0.98 + Math.cos(a) * 0.42, my = 0.6 + Math.sin(a) * 0.32, thick = 0.1;
    return Array.from({ length: 25 }, (_, k) => { const g = (k / 24) * 2 * Math.PI, out = Math.cos(g) * thick; return [mx + Math.cos(a) * out, my + Math.sin(a) * out, Math.sin(g) * thick * 1.15] as V3; });
  });
  b.push().turn(Math.PI / 4).paint(CUP).surface(ear).pop();
  // Coffee with a ring of crema, and the green island the town stands on.
  const disc = (r: number): P2[] => Array.from({ length: seg }, (_, i) => [Math.cos((i / seg) * 2 * Math.PI) * r, Math.sin((i / seg) * 2 * Math.PI) * r] as P2);
  b.paint(CREMA).flat(disc(0.945), 0.955); b.paint(COFFEE).flat(disc(0.9), 0.958);
  const y = 1.03; b.paint("#8fc06a").lathe(0, 0.95, 0, [[0.76, 0], [0.76, 0.05], [0.72, 0.08], [0.001, 0.08]], seg);

  // Three houses in a row across the picture, each one higher: from the first café to the tower.
  const across = (u: number, v: number): P2 => [(u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2];
  const [ax, az] = across(-0.46, 0.06), [bx, bz] = across(0.0, 0.0), [cx, cz] = across(0.45, -0.04);
  block(b, ax, az, 0.4, 0.36, y, "#ffe3ae", "#6b4a3a", 1, 2);
  b.paint("#d9653f", "tiles").hip(ax, y + 0.36, az, 0.4, 0.4, 0.24, { over: 0.05 });
  block(b, bx, bz, 0.42, 0.92, y, "#fff3df", "#4f9bc0", 3, 2);
  b.paint("#e58a4f", "tiles").hip(bx, y + 0.92, bz, 0.42, 0.42, 0.24, { over: 0.05 });
  block(b, cx, cz, 0.44, 1.52, y, "#3f97a8", "#d9f3f2", 5, 2);
  b.paint("#f2c14e").box(cx, y + 1.52, cz, 0.5, 0.07, 0.5, { foot: 0 }).box(cx, y + 1.59, cz, 0.28, 0.12, 0.28, { foot: 0 });
  for (const [u, v, s] of [[-0.2, 0.5, 0.56], [0.24, 0.5, 0.46]] as const) { const [x, z] = across(u, v); tree(b, ctx, x, z, s, y); }
  for (const [u, v] of [[0.02, 0.62], [0.5, 0.36], [-0.5, 0.4]] as const) { const [x, z] = across(u, v); shrub(b, ctx, x, y, z, 0.08); }
}

interface IconSpec { size: number; /** Height of the picture in the units of the scene. */ span: number; y: number; x?: number; pitch?: number; sky: [string, string]; clear?: boolean }
function render(s: IconSpec): string {
  const canvas = document.getElementById("i") as HTMLCanvasElement, u = makeUniforms(), scene = new Scene();
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.outputColorSpace = SRGBColorSpace; gl.setClearColor(0, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setPixelRatio(1); gl.setSize(s.size, s.size, false);
  const lights = new Lights(scene, { width: 2048, height: 2048 }); lights.apply("light", st, u); lights.aim(0, 0, 2.4, 2.4);
  const mat = cityMaterial(u); mat.shadowSide = DoubleSide; const b = new MeshBuilder(), g = new MeshBuilder(); b.fine = g.fine = 0; draw(b, g);
  for (const x of [g, b]) { const m = new Mesh(x.geometry(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const p = s.pitch ?? 0.5, h = s.span / 2, cam = new OrthographicCamera(-h + (s.x ?? 0), h + (s.x ?? 0), h, -h, 0.1, 80);
  cam.position.set(Math.SQRT1_2 * Math.cos(p) * 30, s.y + Math.sin(p) * 30, Math.SQRT1_2 * Math.cos(p) * 30); cam.lookAt(0, s.y, 0); cam.updateProjectionMatrix();
  gl.render(scene, cam);
  const out = document.createElement("canvas"); out.width = out.height = s.size; const c = out.getContext("2d")!;
  if (!s.clear) {
    const k = s.size, sky = c.createLinearGradient(0, 0, 0, k); sky.addColorStop(0, s.sky[0]); sky.addColorStop(1, s.sky[1]); c.fillStyle = sky; c.fillRect(0, 0, k, k);
    const sun = c.createRadialGradient(k * 0.3, k * 0.3, 0, k * 0.3, k * 0.3, k * 0.62); sun.addColorStop(0, "rgba(255,250,232,.7)"); sun.addColorStop(1, "rgba(255,248,222,0)"); c.fillStyle = sun; c.fillRect(0, 0, k, k);
    // The soft shadow under the saucer.
    c.save(); c.translate(k * (0.5 - (s.x ?? 0) / s.span) + k * 0.03, k * (0.5 + (s.y * Math.cos(p)) / s.span) + k * 0.02); c.scale(1, 0.5); const r = (k * 1.62) / s.span, soft = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r); soft.addColorStop(0, "rgba(96,52,24,.42)"); soft.addColorStop(1, "rgba(96,52,24,0)"); c.fillStyle = soft; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
  }
  c.drawImage(canvas, 0, 0); gl.dispose();
  return out.toDataURL("image/png");
}
Object.assign(window, { icon: render });
document.title = "ready";
