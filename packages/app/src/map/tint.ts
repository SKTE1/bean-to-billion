import type { CSSProperties } from "react";
import type { CityId } from "@b2b/engine";

/** Two soft colours of every city, its ground and its water or sky: what you see until the city itself is there. */
const TINT: Record<CityId, readonly [string, string]> = {
  lisbon: ["#f0dcbc", "#8fcbd2"], madrid: ["#eed5b0", "#c3d19e"], brussels: ["#e6d8c3", "#b3c6a2"], osaka: ["#ecdfcd", "#edb9bd"], dubai: ["#f2e1bd", "#8ed3d2"],
  paris: ["#ece3cf", "#b2c6d3"], sydney: ["#ebe0c6", "#7fc5d8"], london: ["#e0d1be", "#abbdb0"], los_angeles: ["#f3dbb8", "#98ced6"], new_york: ["#e2d4c2", "#9cb9c8"],
};
export const tint = (c: CityId) => ({ "--land": TINT[c][0], "--water": TINT[c][1] }) as CSSProperties;
