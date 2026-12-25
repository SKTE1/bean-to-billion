import type { ReactNode } from "react";
import type { ChainKind, Formula } from "@b2b/engine";

/** Lighter (+) or darker (-) version of a #rrggbb colour. */
const shade = (hex: string, by: number) => `#${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)).toString(16).padStart(2, "0"); }).join("")}`;

type Goods = (x: number, y: number, c: string) => ReactNode;
/** Small things to sell, standing on the point (x, y). */
const SMALL: Record<ChainKind, Goods[]> = {
  food: [
    (x, y) => <g><path d={`M${x - 8} ${y - 6}h16l-1.500 6h-13z`} fill="#b98249" /><circle cx={x - 4} cy={y - 8} r="3.300" fill="#d94f3a" /><circle cx={x + 1} cy={y - 9} r="3.300" fill="#e8a02f" /><circle cx={x + 5} cy={y - 7.500} r="3" fill="#d94f3a" /></g>,
    (x, y) => <g><rect x={x - 3.500} y={y - 13} width="7" height="13" rx="2" fill="#5b9a4b" /><rect x={x - 1.700} y={y - 17} width="3.400" height="5" rx="1" fill="#3f7436" /><rect x={x - 3.500} y={y - 9} width="7" height="4.500" fill="#f6efdf" /></g>,
    (x, y) => <g><path d={`M${x - 8} ${y}c-2-9 4-10 8-10s10 1 8 10z`} fill="#cf8f45" /><path d={`M${x - 4} ${y - 8}l3 4M${x + 1} ${y - 9}l3 4`} stroke="#f0c88b" strokeWidth="1.500" strokeLinecap="round" /></g>,
    (x, y) => <g><path d={`M${x - 8} ${y - 6}h16l-1.500 6h-13z`} fill="#a87440" /><circle cx={x - 4} cy={y - 8} r="4" fill="#72ab55" /><circle cx={x + 3} cy={y - 8} r="4.400" fill="#8fc26b" /></g>,
  ],
  beauty: [
    (x, y, c) => <g><rect x={x - 5} y={y - 11} width="10" height="11" rx="2.500" fill={shade(c, 0.45)} /><rect x={x - 2} y={y - 15} width="4" height="4.500" fill="#d9b15a" /><rect x={x - 3} y={y - 7} width="6" height="3.500" rx="1" fill="#fff" opacity=".8" /></g>,
    (x, y) => <g><path d={`M${x} ${y - 13}l6 6.500-2.500 6.500h-7l-2.500-6.500z`} fill="#c9a7dc" /><circle cx={x} cy={y - 15} r="2.600" fill="#d9b15a" /></g>,
    (x, y) => <g><rect x={x - 3} y={y - 9} width="6" height="9" rx="1" fill="#2d2a3a" /><path d={`M${x - 2.300} ${y - 9}v-6l4.600 2.500v3.500z`} fill="#d64a6a" /></g>,
    (x, y) => <g><rect x={x - 6.500} y={y - 7} width="13" height="7" rx="2.500" fill="#f2d9cf" /><rect x={x - 7} y={y - 10} width="14" height="4" rx="1.500" fill="#d9b15a" /></g>,
  ],
  home: [
    (x, y) => <g><path d={`M${x} ${y}v-8`} stroke="#8a6a45" strokeWidth="2" /><path d={`M${x - 4} ${y}h8`} stroke="#8a6a45" strokeWidth="2" strokeLinecap="round" /><path d={`M${x - 7} ${y - 8}l3-8h8l3 8z`} fill="#f3c766" /></g>,
    (x, y, c) => <g><path d={`M${x - 3} ${y - 9}h6l3.500 5a5 5 0 0 1-4 4h-5a5 5 0 0 1-4-4z`} fill={shade(c, 0.2)} /><path d={`M${x} ${y - 9}c-1-6-6-6-6-9 4 0 6 3 6 6 0-4 3-6 6-6 0 5-4 5-6 9z`} fill="#5f9b54" /></g>,
    (x, y) => <g><rect x={x - 7} y={y - 6} width="14" height="6" rx="2" fill="#d98f5c" /><rect x={x - 6} y={y - 11} width="12" height="5.500" rx="2" fill="#efd9b4" /></g>,
    (x, y) => <g><circle cx={x} cy={y - 8} r="7" fill="#fff" stroke="#a87440" strokeWidth="2.200" /><path d={`M${x} ${y - 12}v4l3 2`} stroke="#4a3a2c" strokeWidth="1.400" fill="none" strokeLinecap="round" /></g>,
  ],
};
const BIG: Record<ChainKind, Goods> = {
  food: (x, y) => <g><ellipse cx={x} cy={y - 10} rx="17" ry="10" fill="#f0bd4e" /><path d={`M${x - 15} ${y - 10}q15-13 30 0`} stroke="#fbe2a0" strokeWidth="3" fill="none" /><path d={`M${x} ${y - 10}l17 -5v9z`} fill="#fbe6b2" /><circle cx={x + 11} cy={y - 10} r="1.600" fill="#d79c2d" /></g>,
  beauty: (x, y, c) => <g><path d={`M${x - 13} ${y}v-17q0-5 5-5h16q5 0 5 5v17z`} fill={shade(c, 0.4)} /><path d={`M${x - 13} ${y}v-9h26v9z`} fill={shade(c, 0.05)} opacity=".55" /><rect x={x - 5} y={y - 28} width="10" height="7" fill="#d9b15a" /><circle cx={x} cy={y - 32} r="5" fill="#ecca7b" /></g>,
  home: (x, y, c) => <g><path d={`M${x - 15} ${y}v-5M${x + 15} ${y}v-5`} stroke="#7a5a38" strokeWidth="3" strokeLinecap="round" /><rect x={x - 19} y={y - 15} width="38" height="11" rx="4.500" fill={shade(c, 0.12)} /><path d={`M${x - 15} ${y - 13}v-7q0-8 8-8h14q8 0 8 8v7z`} fill={shade(c, 0.32)} /></g>,
};

/** What stands in one window of 92 wide, on the sill at `y`. */
function Window({ x, y, kind, range, color }: { x: number; y: number; kind: ChainKind; range: Formula["range"]; color: string }) {
  const G = SMALL[kind];
  if (range === "special") return <g><rect x={x - 21} y={y - 9} width="42" height="9" rx="2" fill="#fff" opacity=".85" />{BIG[kind](x, y - 9, color)}<path className="sf-spark" d={`M${x + 29} ${y - 43}l1.800 4.700 4.700 1.800-4.700 1.800-1.800 4.700-1.800-4.700-4.700-1.800 4.700-1.800zM${x - 31} ${y - 30}l1.300 3.200 3.200 1.300-3.200 1.300-1.300 3.200-1.300-3.200-3.200-1.300 3.200-1.300z`} fill="#fff3bf" /></g>;
  if (range === "picked") return <g>{[-25, 0, 25].map((d, i) => <g key={d} transform={`translate(${x + d} ${y}) scale(1.300)`}>{G[i]!(0, 0, color)}</g>)}</g>;
  return <g>{[0, 1].map((r) => <g key={r}>{[-34, -17, 0, 17, 34].map((d, i) => <g key={d}>{G[(i + r * 2) % 4]!(x + d, y - r * 25, color)}</g>)}{r === 0 && <rect x={x - 43} y={y - 25} width="86" height="2.200" fill="#8a6a45" opacity=".6" />}</g>)}</g>;
}

const FACE = "#e8b48a";
/** Who stands at the door: someone friendly, an expert, or nobody but a stack of baskets. */
function AtTheDoor({ service, color }: { service: Formula["service"]; color: string }) {
  if (service === "self") return <g>{[0, 1, 2].map((i) => <g key={i} transform={`translate(0 ${-i * 5})`}><path d="M247 216h26l-3 11h-20z" fill={shade(color, i * 0.12)} /><path d="M250 216q10-13 20 0" stroke={shade(color, -0.3)} strokeWidth="1.600" fill="none" /></g>)}</g>;
  const pro = service === "expert";
  return <g><ellipse cx="260" cy="228" rx="13" ry="3" fill="#000" opacity=".16" /><path d="M254 226v-13M266 226v-13" stroke="#39404f" strokeWidth="5.500" strokeLinecap="round" /><path d="M249 215v-15q0-9 11-9t11 9v15z" fill={pro ? "#fbfaf6" : "#f3e6d2"} />
    {pro ? <><path d="M256 191l4 6 4-6z" fill={color} /><path d="M260 197v18" stroke="#d9d3c6" strokeWidth="1.200" /><rect x="263.500" y="201" width="5" height="3.400" rx=".8" fill="#d9b15a" /><path d="M270 199l3 12" stroke="#fbfaf6" strokeWidth="5" strokeLinecap="round" /></> : <><path d="M252.500 215v-13h15v13z" fill={color} /><path d="M270 198l9-10" stroke="#f3e6d2" strokeWidth="5" strokeLinecap="round" /><circle className="sf-wave" cx="280.500" cy="186" r="3.200" fill={FACE} /></>}
    <path d="M250 199l-3 12" stroke={pro ? "#fbfaf6" : "#f3e6d2"} strokeWidth="5" strokeLinecap="round" /><circle cx="260" cy="182" r="7.800" fill={FACE} /><path d="M252 181q0-9.500 8-9.500t8 9.500q-4-4.500-8-4.500t-8 4.500z" fill={pro ? "#5b4a3f" : "#7a4a2c"} />{pro && <path d="M254.500 183h4.500m2 0h4.500" stroke="#3a3340" strokeWidth="1.500" />}<path d="M257.500 185.800q2.500 2 5 0" stroke="#8a4b34" strokeWidth="1.200" fill="none" strokeLinecap="round" /></g>;
}

/** A store you thought up: the look, the shelves, the people at the door and the prices, all as you chose them. */
export function StoreFront({ name, kind, color, formula: f, crop }: { name: string; kind: ChainKind; color: string; formula: Formula; /** Only the sign and the windows, for in a list. */ crop?: boolean }) {
  const warm = f.feel === "warm", modern = f.feel === "modern", grand = f.feel === "grand", wall = warm ? "#e9d2ae" : modern ? "#f1f2f0" : "#e8dfd0", dark = shade(color, -0.32), long = name.length > 13;
  const sign = <text x="200" y={grand ? 90 : 88} textAnchor="middle" {...(long ? { textLength: 186, lengthAdjust: "spacingAndGlyphs" as const } : {})} className={`sf-name ${f.feel}`} fontSize={long ? 19 : 23} fill={modern ? dark : grand ? "#f3d38a" : "#fff8ea"}>{name || "Your name"}</text>;
  const glass = (x: number) => <g key={x}><rect x={x - 50} y="116" width="100" height="92" rx={warm ? 9 : 2} fill={modern ? "#3d4756" : grand ? "#b68d44" : "#83562f"} /><rect className="sf-glass" x={x - 45} y="121" width="90" height="82" rx={warm ? 5 : 1} /><path d={`M${x - 45} 160l39-39h16l-55 55z`} fill="#fff" opacity=".28" /><Window x={x} y={203} kind={kind} range={f.range} color={color} /></g>;
  return (
    <svg className="storefront" viewBox={crop ? "14 44 372 158" : "0 0 400 250"} preserveAspectRatio={crop ? "xMidYMid slice" : "xMidYMax slice"} role="img" aria-label={`The front of ${name || "your store"}`}>
      <rect className="sf-sky" width="400" height="250" /><circle className="sf-sun" cx="336" cy="38" r="19" />
      <g className="sf-cloud"><ellipse cx="70" cy="42" rx="26" ry="9" /><ellipse cx="88" cy="35" rx="17" ry="10" /><ellipse cx="262" cy="26" rx="22" ry="7" /></g>
      <g className="sf-far"><rect x="-10" y="86" width="70" height="140" /><rect x="342" y="72" width="80" height="154" />{[100, 128, 156, 184].map((y) => <g key={y} className="sf-far-win"><rect x="8" y={y} width="13" height="16" rx="1.500" /><rect x="352" y={y} width="13" height="16" rx="1.500" /><rect x="376" y={y} width="13" height="16" rx="1.500" /></g>)}</g>
      <rect className="sf-pave" y="222" width="400" height="30" /><path className="sf-line" d="M0 231h400M40 231l-14 21M120 231l-6 21M200 231v21M280 231l6 21M360 231l14 21" />
      {/* The building */}
      {grand && <><path d="M44 58L200 20l156 38z" fill={shade(wall, -0.06)} /><path d="M72 55L200 26l128 29z" fill={shade(wall, 0.25)} /><circle cx="200" cy="45" r="8" fill="#d9b15a" /></>}
      <rect x="40" y={grand ? 56 : 50} width="320" height={grand ? 172 : 178} rx={warm ? 5 : 0} fill={wall} />
      {warm && <g stroke={shade(wall, -0.12)} strokeWidth="1.500">{[64, 78, 92, 106, 120, 134, 148, 162, 176, 190, 204].map((y) => <path key={y} d={`M40 ${y}h320`} />)}</g>}
      {warm && <path d="M34 50h332v-9q0-4-4-4H38q-4 0-4 4z" fill="#8b5b33" />}{modern && <path d="M34 50h332v-6H34z" fill="#3d4756" />}
      <rect x="40" y="208" width="320" height="19" fill={warm ? "#a87440" : modern ? "#d5dad9" : "#cdbfa6"} />
      <rect className="sf-night" x="30" y="16" width="340" height="212" />
      {glass(100)}{glass(300)}
      {/* The door */}
      <path d={grand ? "M170 228v-88q0-24 30-24t30 24v88z" : warm ? "M172 228v-102q0-8 8-8h40q8 0 8 8v102z" : "M168 228V116h64v112z"} fill={modern ? "#3d4756" : grand ? "#b68d44" : "#7a4c28"} />
      <path className="sf-glass door" d={grand ? "M175 226v-85q0-20 25-20t25 20v85z" : warm ? "M178 224v-96q0-4 4-4h36q4 0 4 4v96z" : "M172 226V120h56v106z"} />
      {(grand || modern) && <path d={grand ? "M200 121v105" : "M200 120v106"} stroke={modern ? "#3d4756" : "#b68d44"} strokeWidth="3" />}<path d={warm ? "M216 176v10" : "M194 172v14M206 172v14"} stroke="#e9c56a" strokeWidth="3" strokeLinecap="round" />
      {/* Columns, awning or a thin roof, and the sign */}
      {grand && [52, 160, 240, 348].map((x) => <g key={x}><rect x={x - 6} y="106" width="12" height="118" fill="#f6efe2" /><path d={`M${x - 2} 108v114M${x + 2} 108v114`} stroke="#d8cbb4" strokeWidth="1.200" /><rect x={x - 9} y="100" width="18" height="7" rx="1.500" fill="#d9b15a" /><rect x={x - 9} y="221" width="18" height="7" fill="#e3d6be" /></g>)}
      {warm && <g>{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${46 + i * 18.120} 104h18.120v15a9.060 7 0 0 1-18.120 0z`} fill={i % 2 ? "#fff8ea" : color} />)}<path d="M46 104h308v4H46z" fill="#000" opacity=".12" /></g>}
      {modern && <g><rect x="36" y="104" width="328" height="7" rx="1" fill={color} /><rect x="36" y="111" width="328" height="3" fill="#000" opacity=".16" /></g>}
      {warm ? <rect x="88" y="62" width="224" height="37" rx="18.500" fill={color} stroke={dark} strokeWidth="2" /> : grand ? <rect x="78" y="64" width="244" height="37" rx="3" fill={shade(color, -0.45)} stroke="#d9b15a" strokeWidth="2.500" /> : null}
      {sign}
      {warm && [60, 340].map((x) => <g key={x}><path d={`M${x - 11} 214h22l-3 13h-16z`} fill="#b5673e" /><circle cx={x - 6} cy="208" r="8" fill="#5f9b54" /><circle cx={x + 6} cy="207" r="8.500" fill="#72ab55" /><circle cx={x} cy="200" r="8" fill="#82ba63" /></g>)}
      {grand && [64, 336].map((x) => <g key={x}><path d={`M${x - 8} 214h16l-2 13h-12z`} fill="#3b3f4c" /><circle cx={x} cy="206" r="10" fill="#4d8a4b" /><circle cx={x} cy="192" r="7" fill="#5f9b54" /></g>)}
      {f.price === "sharp" && <g transform="rotate(-9 112 135)"><rect x="66" y="123" width="60" height="23" rx="5" fill="#d8412f" /><text x="96" y="140" textAnchor="middle" className="sf-name modern" fontSize="16" fill="#fff">SALE</text></g>}
      {f.price === "dear" && <g><circle cx="332" cy="137" r="15" fill="#d9b15a" stroke="#fff3cf" strokeWidth="2" /><path d="M323.500 142.500l-1.500-10 5.500 4 4.500-7 4.500 7 5.500-4-1.500 10z" fill="#fff8e2" /></g>}
      <AtTheDoor service={f.service} color={color} />
    </svg>
  );
}
