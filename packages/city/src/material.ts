import { Color, DataTexture, MeshLambertMaterial, RGBAFormat, UnsignedByteType, Vector2, Vector4, type DataArrayTexture } from "three";
import { layerTextures } from "./layers";

/** Range of the shore distance stored in the ground map, in world units each way. */
export const SHORE_RANGE = 5;

/** Values shared by all city materials of one renderer. */
export interface CityUniforms {
  uAlbedo: { value: DataArrayTexture };
  uMask: { value: DataArrayTexture };
  /** Per spot on the map: R = open sky (contact shadow), G = lamp light, B = shore distance, A = spare. */
  uGround: { value: DataTexture };
  /** Screen-axis rectangle the ground map covers: u0, v0, 1/width, 1/height. */
  uGroundRect: { value: Vector4 };
  /** 0 = day, 1 = night. */
  uNight: { value: number };
  uTime: { value: number };
  uSky: { value: Color };
  uDeep: { value: Color };
  uShallow: { value: Color };
  uFoam: { value: Color };
  /** Colour the map dissolves into beyond its edge, and half its width and height. */
  uHaze: { value: Color };
  /** Middle and half size of the map, along the screen axes. */
  uBounds: { value: Vector4 };
  /** How long before the upper and the lower edge it begins to fade. */
  uSoft: { value: Vector2 };
}

export function blankGround(): DataTexture {
  const t = new DataTexture(new Uint8Array([255, 0, 255, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  t.needsUpdate = true;
  return t;
}

export function makeUniforms(): CityUniforms {
  const { albedo, mask } = layerTextures();
  return {
    uAlbedo: { value: albedo }, uMask: { value: mask }, uGround: { value: blankGround() }, uGroundRect: { value: new Vector4(0, 0, 0, 0) },
    uNight: { value: 0 }, uTime: { value: 0 }, uSky: { value: new Color("#cfe6f2") },
    uDeep: { value: new Color("#2f86a6") }, uShallow: { value: new Color("#7fd0cf") }, uFoam: { value: new Color("#ffffff") },
    uHaze: { value: new Color("#cfe6f2") }, uBounds: { value: new Vector4(0, 0, 1e4, 1e4) }, uSoft: { value: new Vector2(1.5, 1.5) },
  };
}

const PARS = /* glsl */ `
uniform sampler2D uGround; uniform vec4 uGroundRect; uniform float uNight; uniform float uTime; uniform vec3 uSky; uniform vec3 uHaze; uniform vec4 uBounds; uniform vec2 uSoft;
varying vec3 vWPos;
vec4 groundInfo(vec2 p) { return texture2D(uGround, (vec2(p.x - p.y, p.x + p.y) * 0.70710678 - uGroundRect.xy) * uGroundRect.zw); }
float shoreAt(vec4 g) { return (g.b - 0.5) * ${(SHORE_RANGE * 2).toFixed(1)}; }
vec3 hazed(vec3 c, vec3 w) {
  vec2 p = vec2(w.x - w.z, w.x + w.z) * 0.70710678 - uBounds.xy, q = abs(p) - uBounds.zw;
  return mix(c, uHaze, max(smoothstep(-1.5, 3.0, q.x), smoothstep(p.y < 0.0 ? -uSoft.x : -uSoft.y, 3.0, q.y)));
}
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/**
 * The one material for buildings, trees, streets and props. Colour comes from the vertex colour and the
 * façade tile; windows light up at night; the ground map adds contact shadows and lamp light.
 * `cut` leaves out ground that lies in the water.
 */
export function cityMaterial(u: CityUniforms, o: { cut?: boolean } = {}): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ color: 0xffffff });
  if (o.cut) m.defines = { ...(m.defines ?? {}), CUT_WATER: "" };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec4 aColor; attribute vec4 aTex;
varying vec4 vCol; varying vec2 vTuv; flat varying vec4 vTexInfo; varying vec3 vWPos; uniform float uTime;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vCol = aColor; vTuv = uv; vTexInfo = aTex;
#ifdef USE_INSTANCING
  vec4 wp0 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
#else
  vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
#endif
transformed.x += aTex.z / 255.0 * 0.05 * sin(uTime * 1.3 + wp0.x * 0.7 + wp0.z * 0.5) * transformed.y;
vWPos = wp0.xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray uAlbedo; uniform sampler2DArray uMask;
varying vec4 vCol; varying vec2 vTuv; flat varying vec4 vTexInfo;
${PARS}`)
      .replace("#include <map_fragment>", `
vec4 gInfo = groundInfo(vWPos.xz);
#ifdef CUT_WATER
  if (shoreAt(gInfo) < 0.0 && vWPos.y < 0.4) discard;
#endif
vec4 alb = texture(uAlbedo, vec3(vTuv, vTexInfo.x));
vec4 msk = texture(uMask, vec3(vTuv, vTexInfo.x));
vec3 tint = pow(vCol.rgb, vec3(2.2));
vec3 base = alb.rgb * mix(vec3(1.0), tint, alb.a);
// Moonlight: colours fade towards blue, so that roofs stay readable.
vec3 warmBase = base;
base = mix(base, base * 0.62 + dot(base, vec3(0.36, 0.52, 0.12)) * vec3(0.26, 0.38, 0.52) + vec3(0.004, 0.012, 0.028), uNight);
float pane = hash21(floor(vTuv) + vTexInfo.y * 1.7);
base *= mix(1.0, 0.74 + 0.5 * pane, msk.r * (1.0 - uNight * 0.4));
base = mix(base, uSky, msk.g * (0.10 + 0.22 * pane * pane) * (1.0 - uNight * 0.75));
diffuseColor.rgb = base;`)
      .replace("#include <emissivemap_fragment>", `
float lit = smoothstep(0.46, 0.50, pane) * (0.62 + 0.5 * fract(pane * 13.7));
vec3 warm = mix(vec3(1.0, 0.66, 0.30), vec3(1.0, 0.86, 0.58), fract(pane * 7.3));
totalEmissiveRadiance += uNight * (msk.r * lit * warm * 0.95 + vCol.a * tint * 1.5);
totalEmissiveRadiance += vCol.a * tint * 0.10 * (1.0 - uNight);
totalEmissiveRadiance += uNight * gInfo.g * vec3(1.0, 0.60, 0.26) * (warmBase * 1.5 + 0.02) * (1.0 - smoothstep(0.1, 1.7, vWPos.y));`)
      .replace("#include <aomap_fragment>", `
float openSky = mix(gInfo.r, 1.0, smoothstep(0.0, 1.5, vWPos.y));
reflectedLight.indirectDiffuse *= openSky;
reflectedLight.directDiffuse *= mix(1.0, openSky, 0.35);`)
      .replace("#include <opaque_fragment>", "outgoingLight = hazed(outgoingLight, vWPos);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => `city${o.cut ? "-cut" : ""}`;
  return m;
}

/** Water: deeper colour away from the shore, a moving foam line and soft glints. Takes shadows. */
export function waterMaterial(u: CityUniforms): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam;
${PARS}
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `
vec4 gInfo = groundInfo(vWPos.xz);
float sea = -shoreAt(gInfo);
vec2 p = vec2(vWPos.x - vWPos.z, (vWPos.x + vWPos.z) * 1.6) * 0.7071;
float n1 = noise2(p * 0.55 + vec2(uTime * 0.05, uTime * 0.03));
float n2 = noise2(p * 1.9 - vec2(uTime * 0.12, -uTime * 0.05));
vec3 wcol = mix(uShallow, uDeep, smoothstep(0.0, 3.6, sea + (n1 - 0.5) * 1.4));
float n3 = noise2(p * vec2(0.16, 0.30) + vec2(-uTime * 0.015, uTime * 0.02));
wcol *= 0.94 + 0.13 * n3 + 0.05 * n1;
// Glints: small curved strokes in groups that come and go.
vec2 gp = vec2(p.x * 1.15 + sin(p.y * 1.7) * 0.25, p.y * 2.1); vec2 gi = floor(gp); vec2 gf = fract(gp) - 0.5;
float gr = hash21(gi); float gt = fract(gr * 9.7 + uTime * 0.13);
float gl = 0.16 + 0.24 * fract(gr * 5.1);
float bend = gf.y + 0.35 * gf.x * gf.x - 0.10 + (fract(gr * 3.3) - 0.5) * 0.4;
float glint = smoothstep(gl, gl - 0.10, abs(gf.x)) * smoothstep(0.085, 0.03, abs(bend)) * step(0.86, gr) * smoothstep(0.42, 0.60, n1) * smoothstep(0.0, 0.25, gt) * smoothstep(1.0, 0.7, gt);
wcol = mix(wcol, vec3(1.0), glint * 0.5 * (1.0 - uNight * 0.6) * smoothstep(0.7, 1.6, sea));
float edge = sea - 0.12 - 0.09 * sin(uTime * 0.8 + n2 * 5.0);
float foam = smoothstep(0.10, 0.02, abs(edge)) * 0.75 + smoothstep(0.12, 0.0, sea) * 0.5 + smoothstep(0.05, 0.0, abs(sea - 0.62 - 0.12 * sin(uTime * 0.6 + n1 * 7.0))) * 0.28;
wcol = mix(wcol, uFoam, clamp(foam, 0.0, 0.85));
diffuseColor.rgb = wcol;`)
      .replace("#include <emissivemap_fragment>", `
totalEmissiveRadiance += uNight * gInfo.g * vec3(1.0, 0.60, 0.28) * (0.10 + 0.22 * n2);
// The moon on the waves.
totalEmissiveRadiance += uNight * vec3(0.30, 0.42, 0.75) * smoothstep(0.70, 1.0, n2) * smoothstep(0.55, 0.9, n1) * 0.09;`)
      .replace("#include <opaque_fragment>", "outgoingLight = hazed(outgoingLight, vWPos);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "city-water";
  return m;
}
