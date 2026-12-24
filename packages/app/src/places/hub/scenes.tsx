import type { ReactNode } from "react";
import type { StartupSector } from "@b2b/engine";

/** Every branch has its own colour and drawing, so you know a startup before you read its name. White text stands on these colours. */
export const HUE: Record<StartupSector, string> = {
  food: "#5f7424", fintech: "#2b689f", health: "#b0395a", climate: "#23784f", ai: "#6650a8", logistics: "#8a5c12", consumer: "#b9541a", proptech: "#146f6e",
};

export const C = { paper: "#fff6e6", sun: "#f5c652", red: "#e0644a", ink: "#33251d", leaf: "#8fbf5a", dark: "rgba(0,0,0,.2)", mist: "rgba(255,255,255,.28)" };
export const Floor = ({ w = 48 }: { w?: number }) => <ellipse cx="70" cy="90" rx={w} ry="5" fill={C.dark} />;

export const SCENES: Record<StartupSector, ReactNode> = {
  food: <>
    <Floor w={38} />
    <g><ellipse cx="50" cy="41" rx="17" ry="9" transform="rotate(-38 50 41)" fill={C.leaf} /><ellipse cx="74" cy="32" rx="19" ry="9" transform="rotate(-72 74 32)" fill="#b7d977" /><ellipse cx="96" cy="42" rx="17" ry="9" transform="rotate(32 96 42)" fill={C.leaf} /></g>
    <circle cx="62" cy="45" r="9" fill={C.red} /><circle cx="84" cy="46" r="8" fill={C.red} /><circle cx="59" cy="42" r="2.4" fill={C.mist} />
    <path d="M26 50h88a44 38 0 0 1-88 0Z" fill={C.paper} /><path d="M31 63h78q-3 7-7 11H38q-4-4-7-11Z" fill={C.sun} /><rect x="55" y="84" width="30" height="6" rx="3" fill={C.paper} />
  </>,
  fintech: <>
    <Floor />
    <g transform="rotate(-9 62 50)"><rect x="18" y="26" width="84" height="54" rx="9" fill={C.paper} /><rect x="18" y="37" width="84" height="10" fill={C.ink} opacity=".82" /><rect x="27" y="56" width="17" height="13" rx="3" fill={C.sun} /><rect x="52" y="60" width="34" height="5" rx="2.5" fill={C.dark} /></g>
    {[84, 76, 68, 60].map((y) => <g key={y}><ellipse cx="108" cy={y} rx="17" ry="7" fill="#c98e1e" /><ellipse cx="108" cy={y - 4} rx="17" ry="7" fill={C.sun} /></g>)}<ellipse cx="108" cy="56" rx="9" ry="3.4" fill="#fbe3a0" />
  </>,
  health: <>
    <Floor w={36} />
    <path d="M70 86C44 68 32 55 32 40c0-12 9-20 19-20 8 0 15 4 19 12 4-8 11-12 19-12 10 0 19 8 19 20 0 15-12 28-38 46Z" fill={C.paper} />
    <path d="M64 34h12v11h11v12H76v11H64V57H53V45h11Z" fill={C.red} /><path d="M42 34q3-6 9-6" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <g transform="rotate(-32 114 74)"><rect x="98" y="67" width="32" height="14" rx="7" fill={C.sun} /><path d="M114 67h9a7 7 0 0 1 0 14h-9Z" fill={C.paper} /></g>
  </>,
  climate: <>
    <circle cx="100" cy="32" r="16" fill={C.sun} />
    <path d="M6 92q30-32 62-12 34-26 66 12Z" fill={C.leaf} /><path d="M6 92q40-20 78-6 26-10 50 6Z" fill="#b7d977" />
    {([[50, 32, 1], [88, 48, 0.72]] as const).map(([x, y, k]) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`}><path d="M-2 0h4l2 54h-8Z" fill={C.paper} />{[12, 132, 252].map((a) => <path key={a} d="M-3 0Q-5-18 0-31 5-18 3 0Z" transform={`rotate(${a})`} fill="#fff" />)}<circle r="4" fill={C.red} /></g>)}
  </>,
  ai: <>
    <Floor w={34} />
    <path d="M70 24V13" stroke={C.paper} strokeWidth="4" strokeLinecap="round" /><circle cx="70" cy="11" r="6" fill={C.sun} />
    <rect x="25" y="44" width="10" height="22" rx="5" fill={C.sun} /><rect x="105" y="44" width="10" height="22" rx="5" fill={C.sun} />
    <rect x="33" y="24" width="74" height="60" rx="19" fill={C.paper} /><rect x="42" y="35" width="56" height="34" rx="13" fill={C.ink} /><circle cx="58" cy="50" r="6" fill="#7fe0dc" /><circle cx="82" cy="50" r="6" fill="#7fe0dc" /><path d="M62 60q8 5 16 0" fill="none" stroke="#7fe0dc" strokeWidth="3" strokeLinecap="round" />
    <path d="m121 20 2.6 6.4L130 29l-6.4 2.6L121 38l-2.6-6.4L112 29l6.4-2.6ZM17 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill={C.sun} />
  </>,
  logistics: <>
    <rect x="4" y="85" width="132" height="6" rx="3" fill={C.dark} />
    <rect x="16" y="30" width="68" height="48" rx="6" fill={C.paper} /><path d="M16 58h68v9H16Z" fill={C.red} /><path d="M36 44h26m-8-7 8 7-8 7" fill="none" stroke={C.ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity=".75" />
    <path d="M87 42h19q4 0 6 3l11 17v16H87Z" fill={C.sun} /><path d="M94 49h11l8 13H94Z" fill="#cfe8f0" />
    {[38, 104].map((x) => <g key={x}><circle cx={x} cy="80" r="11" fill={C.ink} /><circle cx={x} cy="80" r="4.5" fill={C.paper} /></g>)}
  </>,
  consumer: <>
    <Floor w={46} />
    <path d="M50 38V28a15 15 0 0 1 30 0v10" fill="none" stroke={C.paper} strokeWidth="5" strokeLinecap="round" /><path d="M32 36h66l6 47q0 5-5 5H31q-5 0-5-5Z" fill={C.paper} /><circle cx="50" cy="45" r="3" fill={C.ink} /><circle cx="80" cy="45" r="3" fill={C.ink} /><path d="M52 58q13 14 26 0" fill="none" stroke={C.red} strokeWidth="5" strokeLinecap="round" />
    <path d="M99 60v-5a8 8 0 0 1 16 0v5" fill="none" stroke={C.sun} strokeWidth="4" /><path d="M90 60h34l3 25q0 4-4 4H91q-4 0-4-4Z" fill={C.sun} />
  </>,
  proptech: <>
    <rect x="4" y="85" width="132" height="6" rx="3" fill={C.dark} />
    <rect x="14" y="48" width="36" height="39" fill={C.sun} /><path d="M8 50 32 28l24 22Z" fill={C.red} /><rect x="26" y="66" width="12" height="21" rx="2" fill={C.ink} opacity=".75" />
    <rect x="54" y="20" width="36" height="67" rx="3" fill={C.paper} />{[28, 43, 58].map((y) => <g key={y} fill="#7fc4cf"><rect x="61" y={y} width="9" height="9" rx="1.5" /><rect x="75" y={y} width="9" height="9" rx="1.5" /></g>)}<rect x="66" y="73" width="12" height="14" rx="2" fill={C.ink} opacity=".75" />
    <rect x="94" y="54" width="34" height="33" fill={C.paper} /><path d="M89 56l22-20 22 20Z" fill={C.red} /><rect x="101" y="62" width="9" height="9" rx="1.5" fill={C.sun} /><rect x="114" y="62" width="9" height="9" rx="1.5" fill={C.sun} />
  </>,
};

export const StartupScene = ({ sector }: { sector: StartupSector }) => <svg className="hub-scene" viewBox="0 0 140 96" aria-hidden><circle cx="78" cy="50" r="56" fill="rgba(255,255,255,.13)" />{SCENES[sector]}</svg>;
