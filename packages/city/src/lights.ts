import { Color, DirectionalLight, HemisphereLight, Scene, Vector3 } from "three";
import type { CityUniforms } from "./material";
import type { CityStyle } from "./styles";

export type Theme = "light" | "dark";

/** Direction towards the sun: low from the left, so shadows fall to the right. */
export const SUN = new Vector3(-0.36, 0.66, 0.6).normalize();

/** Sun, sky and bounce light for day and night. */
export class Lights {
  readonly sun = new DirectionalLight("#fff0d2", 3);
  readonly sky = new HemisphereLight("#cfe2ff", "#e9d3b4", 1.9);
  readonly fill = new DirectionalLight("#ffe3c2", 0.75);
  constructor(scene: Scene, shadow: { width: number; height: number }) {
    scene.add(this.sun, this.sun.target, this.sky, this.fill);
    this.fill.position.set(1, 0.7, 0.25);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadow.width, shadow.height);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 2.2;
  }
  apply(theme: Theme, st: CityStyle, u: CityUniforms): void {
    const night = theme === "dark";
    u.uNight.value = night ? 1 : 0;
    this.sun.color.set(night ? "#a8c6ff" : st.sun); this.sun.intensity = night ? 0.95 : 3;
    this.sky.color.set(night ? "#6a8fd8" : "#cfe2ff"); this.sky.groundColor.set(night ? "#3c4a80" : "#ecd6b8"); this.sky.intensity = night ? 1.15 : 1.9;
    this.fill.color.set(night ? "#7f8fe0" : "#ffe0bd"); this.fill.intensity = night ? 0.35 : 0.75;
    u.uSky.value.set(night ? "#33457c" : st.sky);
    u.uHaze.value.set(night ? "#1c2a54" : st.sky);
    u.uDeep.value = new Color(st.water.deep); u.uShallow.value = new Color(st.water.shallow);
    if (night) { u.uDeep.value.lerp(new Color("#16356a"), 0.8); u.uShallow.value.lerp(new Color("#2f6496"), 0.75); }
    u.uFoam.value.set(night ? "#a9c4e8" : "#ffffff");
  }
  /** Fit the shadow map to a ground rectangle on screen axes; `snap` avoids shimmering while moving. */
  aim(cx: number, cz: number, halfU: number, halfV: number): void {
    const s = this.sun, c = s.shadow.camera, texel = Math.max((2 * halfU) / s.shadow.mapSize.x, (2 * halfV) / s.shadow.mapSize.y) * 4;
    const x = Math.round(cx / texel) * texel, z = Math.round(cz / texel) * texel;
    s.target.position.set(x, 0, z); s.position.copy(s.target.position).addScaledVector(SUN, 90);
    c.up.set(-1, 0, -1).normalize();
    c.left = -halfU; c.right = halfU; c.top = halfV; c.bottom = -halfV; c.near = 10; c.far = 190;
    c.updateProjectionMatrix(); s.target.updateMatrixWorld(); s.updateMatrixWorld();
  }
}
