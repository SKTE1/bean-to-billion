import type { ReactNode } from "react";
import { GROUNDS, type GroundId } from "@b2b/engine";
import "../css/energy.css";

/** What the picture shows: how deep the hole is, and what was found. */
export interface DrillView {
  ground: GroundId; /** Layers that are drilled. */ layer: number;
  /** The bit is on its way through the next layer. */ going?: boolean;
  /** Oil in the last layer that was drilled, and how much of it is left (1 = all). */ oil?: number;
  /** A platform stands there: being built, or pumping. */ rig?: "drill" | "works" | "pump" | "rust" | "none";
  /** Play the drilling of the last layer once. */ play?: boolean;
}
const EARTH: Record<GroundId, [string, string, string, string]> = { desert: ["#e6bd7c", "#d49f5e", "#b97d49", "#8d5b3a"], coast: ["#cdae80", "#ad8764", "#896850", "#66493e"], deep: ["#b79a78", "#96765c", "#77594a", "#573f3a"], ice: ["#b4c1cb", "#93a1b0", "#748292", "#555f70"] };
/** Where the ground starts, and how high one layer is. */
const TOP = 106, H = 35, X = 200, wave = (y: number, n: number) => `M0 ${y}q${400 / n / 2} -5 ${400 / n} 0${`t${400 / n} 0`.repeat(n - 1)}V260H0z`;

/** The ground cut open: three layers, the hole you drill, and what lies in them. */
export function DrillArt({ ground, layer, going, oil, rig = "drill", play, children }: DrillView & { children?: ReactNode }) {
  const E = EARTH[ground], G = GROUNDS[ground], wet = ground === "coast" || ground === "deep", end = TOP + layer * H - (oil !== undefined ? H * 0.42 : 6), from = TOP + Math.max(0, layer - 1) * H, L = Math.max(0, end - TOP), found = oil !== undefined && layer > 0;
  const steel = rig === "rust" ? "#8a5a3f" : "#5b6472", red = rig === "rust" ? "#9c5f3f" : "#d9573f", deck = wet ? 68 : TOP - 8;
  return (
    <div className={`dr-art ${ground} ${play ? "play" : ""}`}>
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" role="img" aria-label={found ? "Oil" : `${layer} of 3 layers drilled`}>
        <defs><linearGradient id="dr-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="dr-s1" /><stop offset="1" className="dr-s2" /></linearGradient></defs>
        <rect width="400" height="120" fill="url(#dr-sky)" />
        <circle className="dr-sun" cx="322" cy="38" r="15" />
        {ground === "desert" && <><path className="dr-far" d="M0 108V92q50-24 108-4t120-6 172 12v14z" /><path fill="#7f9a55" d="M62 106V92a3 3 0 0 1 6 0v14zm-7-8a2 2 0 0 1 4 0v2h6v4h-7q-3 0-3-3zM318 106V96a3 3 0 0 1 5 0v10z" /></>}
        {ground === "ice" && <path className="dr-ice" d="M0 108V90l34-22 24 16 30-28 40 34 38 6h90l36-24 30 14 26-18 52 30v10z" />}
        {wet && <><rect className="dr-sea" y={ground === "deep" ? 72 : 78} width="400" height="60" /><path className="dr-wave" d={wave(ground === "deep" ? 73 : 79, 10)} /></>}
        {/* The layers */}
        <path d={wave(TOP, 5)} fill={E[0]} />
        {[1, 2, 3].map((i) => <path key={i} d={wave(TOP + i * H, 4 + i)} fill={E[i]} />)}
        <g className="dr-bits">{[[72, 124, 0], [112, 130, 0], [300, 120, 0], [326, 132, 0], [66, 160, 1], [128, 154, 1], [276, 164, 1], [324, 158, 1], [54, 196, 2], [112, 190, 2], [296, 198, 2], [322, 192, 2]].map(([x, y, k], i) => <path key={i} d={`M${x} ${y}l6-4 7 2 1 6-7 3-6-3z`} fill={E[(k! + 1) as 1 | 2 | 3]} opacity=".5" />)}</g>
        {/* Oil, or a question mark for what nobody has seen yet */}
        {found && <g className="dr-pool"><path d={`M96 ${end + 6}q40-17 104-15t106 14q12 9-10 13t-96 5-96-6-8-11z`} fill={E[Math.min(3, layer) as 1 | 2 | 3]} stroke="rgba(0,0,0,.25)" strokeWidth="1.5" />
          <clipPath id="dr-left"><rect x="80" y={end - 12 + (1 - oil) * 30} width="240" height="60" /></clipPath><g clipPath="url(#dr-left)"><path d={`M96 ${end + 6}q40-17 104-15t106 14q12 9-10 13t-96 5-96-6-8-11z`} fill="#1d1a22" /><path d={`M118 ${end + 3}q34-10 70-9`} stroke="#6d6680" strokeWidth="2.6" strokeLinecap="round" fill="none" /></g></g>}
        {[0, 1, 2].map((i) => {
          const y = TOP + i * H + 24, seen = i < layer, here = found && i === layer - 1;
          return <g key={i} className={`dr-tag ${i === layer - 1 ? "last" : ""}`}><text x="386" y={y} textAnchor="end" className="dr-depth">{G.layers[i]!.toLocaleString("en-US")} m</text>
            {!seen && !found && <text x="20" y={y + 2} className="dr-q">?</text>}{seen && !here && <text x="16" y={y} className="dr-dry">Dry</text>}</g>;
        })}
        {/* The hole */}
        {layer > 0 && <><rect x={X - 3.5} y={TOP - 6} width="7" height={L + 6} fill="#2a2530" opacity=".55" /><rect className="dr-pipe" x={X - 1.8} y={deck} width="3.6" height={L + TOP - deck} fill="#c9ced6" style={{ transformOrigin: `${X}px ${deck}px`, ["--from" as string]: String((from - deck) / Math.max(1, end - deck)) }} /></>}
        {going && <g className="dr-go"><rect x={X - 1.8} y={deck} width="3.6" height={TOP + layer * H + 18 - deck} fill="#c9ced6" /><path d={`M${X - 6} ${TOP + layer * H + 16}h12l-3 9h-6z`} fill="#e6b450" /></g>}
        {!going && layer > 0 && !found && rig === "drill" && <path className="dr-bit" d={`M${X - 6} ${end - 2}h12l-3 9h-6z`} fill="#e6b450" />}
        {/* What stands on it */}
        {rig !== "none" && <g className={rig === "drill" && !going && !play ? "" : "dr-rig"}>
          {ground === "coast" && <><path d="M168 72v40M232 72v40M168 84l64 20M232 84l-64 20" stroke={red} strokeWidth="4" fill="none" /><rect x="156" y="62" width="88" height="11" rx="3" fill={steel} /></>}
          {ground === "deep" && <path d="M142 68h116l-10 13q-2 3-6 3h-82q-5 0-8-4z" fill={red} />}
          {ground === "deep" && <rect x="226" y="52" width="20" height="16" rx="2" fill="#f4f1ea" />}
          {!wet && <rect x="162" y={TOP - 11} width="76" height="9" rx="2" fill={steel} />}
          {rig !== "pump" && <path d={`M${X - 15} ${deck}L${X - 5} ${deck - 42}h10L${X + 15} ${deck}M${X - 12} ${deck - 12}L${X + 9} ${deck - 26}M${X + 12} ${deck - 12}L${X - 9} ${deck - 26}`} stroke={rig === "works" ? "#e6b450" : steel} strokeWidth="3.4" fill="none" strokeLinejoin="round" />}
          {rig === "works" && <path d={`M${X + 34} ${deck}V${deck - 48}M${X + 10} ${deck - 44}h52M${X + 54} ${deck - 44}v16`} stroke="#e6b450" strokeWidth="3" fill="none" />}
          {rig === "pump" && (wet ? <><rect x="170" y={deck - 16} width="24" height="16" rx="2" fill="#f4f1ea" /><path d={`M212 ${deck}v-26M208 ${deck}v-26`} stroke={steel} strokeWidth="3" /><path className="dr-flame" d={`M210 ${deck - 27}q-7-8 0-17 7 9 0 17z`} fill="#f2a33c" /></>
            : <g className="dr-nod"><path d={`M${X + 26} ${deck}l-9-26h-4l-9 26`} stroke={steel} strokeWidth="4" fill="none" /><g className="dr-beam" style={{ transformOrigin: `${X + 15}px ${deck - 26}px` }}><path d={`M${X - 8} ${deck - 27}h50`} stroke={red} strokeWidth="6" strokeLinecap="round" /><path d={`M${X - 9} ${deck - 33}q-9 6 0 14z`} fill={red} /></g></g>)}
        </g>}
        {play && found && <g className="dr-gush"><path d={`M${X - 4} ${deck - 40}q-4-30-34-34 22-6 32 14-2-30 6-34 8 4 6 34 10-20 32-14-30 4-34 34z`} fill="#1d1a22" /></g>}
      </svg>
      {children}
    </div>
  );
}
