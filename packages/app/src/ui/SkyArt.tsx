import { useId, type ReactNode } from "react";
import type { CrisisKind, DialMood } from "@b2b/engine";
import "../css/world.css";

export type Weather = DialMood | CrisisKind;
const SKY: Record<Weather, [string, string]> = {
  quiet: ["#8fd0e6", "#fdeccb"], watch: ["#9fb6c6", "#f3dfc4"], storm: ["#5a6786", "#c6b2ae"],
  freeze: ["#8da9c9", "#e6eef5"], oil: ["#e0a56c", "#f8dfb0"], banks: ["#77718f", "#e2bfa4"], ai: ["#7c78b8", "#f2cfc6"], home: ["#5d78a8", "#f3c9a5"],
};
const BAD = new Set<Weather>(["freeze", "oil", "banks", "ai", "home"]);

/** Windows of a house: lit, dark, or with somebody who waves. */
function Windows({ x, y, cols, rows, w = 10, h = 13, gx = 17, gy = 22, lit }: { x: number; y: number; cols: number; rows: number; w?: number; h?: number; gx?: number; gy?: number; lit: (i: number) => boolean }) {
  return <>{Array.from({ length: cols * rows }, (_, i) => { const on = lit(i); return <rect key={i} x={x + (i % cols) * gx} y={y + Math.floor(i / cols) * gy} width={w} height={h} rx="2" fill={on ? "#ffe39a" : "#7f97a8"} opacity={on ? 1 : 0.75} />; })}</>;
}
const Cloud = ({ x, y, s = 1, fill = "#fffdf8", o = 1 }: { x: number; y: number; s?: number; fill?: string; o?: number }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M-30 12a13 13 0 0 1 2-26 19 19 0 0 1 35-6 15 15 0 0 1 23 13 10 10 0 0 1-2 19z" fill={fill} opacity={o} />;
/** Somebody in the street, from the shoes up. */
const Walker = ({ x, y = 210, c = "#c9614a", hair = "#6b4636", flip, children }: { x: number; y?: number; c?: string; hair?: string; flip?: boolean; children?: ReactNode }) => (
  <g transform={`translate(${x} ${y})${flip ? " scale(-1 1)" : ""}`}><path d="M-3.500-9 -4.500 0M3-9 4 0" stroke="#4a4a5e" strokeWidth="3" strokeLinecap="round" /><path d="M-6-9v-9q0-6 6-6t6 6v9z" fill={c} /><circle cy="-28.500" r="5" fill="#f0c6a0" /><path d="M-5.400-29q0-6 5.400-6t5.400 6q-3-3-5.400-2.600t-5.400 2.600z" fill={hair} />{children}</g>
);
const Snow = () => <g fill="#fff" className="sk-snow">{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 73) % 400} cy={(i * 47) % 236} r={1.400 + (i % 3) * 0.700} opacity={0.95} style={{ animationDelay: `${-(i % 9) * 0.7}s` }} />)}</g>;
const Rain = () => <g stroke="#dfeaf2" strokeWidth="1.600" strokeLinecap="round" opacity=".75" className="sk-rain">{Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${(i * 67) % 410} ${(i * 41) % 190}l-4 13`} />)}</g>;
const Car = ({ x, c, y = 226 }: { x: number; c: string; y?: number }) => <g transform={`translate(${x} ${y})`}><path d="M-19-4v-8q0-3 4-3l5-8q1-2 4-2h9q3 0 5 3l5 7q6 1 6 5v6z" fill={c} /><path d="M-8-15l4-7h5v7zM3-15v-7h2q2 0 3 2l3 5z" fill="#d7edf4" /><circle cx="-10" cy="-3" r="4.500" fill="#3c3b4a" /><circle cx="10" cy="-3" r="4.500" fill="#3c3b4a" /><circle cx="-10" cy="-3" r="1.700" fill="#c9ccd6" /><circle cx="10" cy="-3" r="1.700" fill="#c9ccd6" /></g>;

/** The same street in every weather: with a sun over it, before a storm, and in five kinds of bad times. */
export function SkyArt({ w, label }: { w: Weather; label?: string }) {
  const id = useId(), [a, b] = SKY[w], bad = BAD.has(w), shut = w === "freeze" || w === "home" || w === "banks", white = w === "freeze", people = !["home", "freeze", "ai"].includes(w);
  const lit = (n: number) => (i: number) => (w === "home" ? (i * n) % 3 !== 1 : w === "storm" || w === "banks" ? (i * n) % 4 === 1 : false);
  // A shop at the foot of a house: open under its awning, or behind a shutter.
  const shop = (x: number, W: number, c: string, open: boolean) => <g><rect x={x} y="166" width={W} height="30" fill={open ? "#fff3d6" : "#a8a9b3"} />{open ? <><rect x={x + 4} y="172" width={W - 24} height="18" rx="2" fill="#bfe0ec" /><rect x={x + W - 16} y="170" width="12" height="26" rx="2" fill="#7b4f35" /></> : <path d={[171, 176, 181, 186, 191].map((y) => `M${x + 3} ${y}h${W - 6}`).join("")} stroke="#8a8b98" strokeWidth="1.600" />}
    <path d={`M${x - 3} 166l4-11h${W - 2}l4 11z`} fill={c} />{Array.from({ length: Math.floor(W / 14) }, (_, i) => <path key={i} d={`M${x + 7 + i * 14} 155h7l1.500 11h-8.500z`} fill="#fffaf0" opacity=".85" />)}</g>;
  return (
    <div className="sky-art" role="img" aria-label={label}>
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
        <rect width="400" height="250" fill={`url(#${id})`} />
        {(w === "quiet" || w === "watch" || w === "oil") && <g className="sk-sun"><circle cx={w === "oil" ? 318 : 74} cy={w === "watch" ? 56 : 48} r="34" fill="#ffd65c" opacity=".35" /><circle cx={w === "oil" ? 318 : 74} cy={w === "watch" ? 56 : 48} r="22" fill={w === "oil" ? "#f7b24a" : "#ffd65c"} /></g>}
        {w === "home" && <><circle cx="330" cy="44" r="17" fill="#fff3cf" /><circle cx="337" cy="39" r="15" fill="#6b82ad" /></>}
        {w === "quiet" && <><Cloud x={180} y={44} s={0.7} o={0.9} /><Cloud x={336} y={62} s={0.9} o={0.9} /></>}
        {w === "watch" && <><Cloud x={104} y={66} s={1.1} fill="#e9e6e4" /><Cloud x={226} y={42} s={1.2} fill="#d5d6da" /><Cloud x={344} y={64} s={1.3} fill="#c2c6cf" /></>}
        {w === "storm" && <><Cloud x={70} y={48} s={1.7} fill="#454c68" /><Cloud x={204} y={40} s={1.9} fill="#525a78" /><Cloud x={338} y={52} s={1.7} fill="#3f4661" /><path d="M262 70l-13 24h9l-8 25 24-32h-11l8-17z" fill="#ffdf6e" className="sk-flash" /></>}
        {w === "banks" && <><Cloud x={64} y={44} s={1.3} fill="#5f5a78" /><Cloud x={344} y={50} s={1.4} fill="#6a6482" /></>}
        {white && <><Cloud x={80} y={44} s={1.4} fill="#dfe8f1" /><Cloud x={300} y={38} s={1.6} fill="#d3dfeb" /></>}
        <path d="M0 196V120h22v-16h20v22h18V92h24v30h20v-18h26v34h22V84h9l6-14 6 14h9v40h26V96h22v24h20V78h26v36h18v-14h26v28h20v68z" fill={a} opacity=".55" />
        {/* The houses of the street. */}
        <rect x="6" y="104" width="72" height="92" fill="#f2c9a6" /><path d="M2 104h80l-8-12H10z" fill="#c9614a" /><Windows x={17} y={114} cols={3} rows={2} gx={20} lit={lit(2)} />{shop(12, 60, "#c0533d", !shut)}
        <rect x="82" y="74" width="56" height="122" fill="#efe6d6" /><path d="M78 74h64l-5-8H83z" fill="#7f8ba1" /><Windows x={91} y={84} cols={3} rows={3} gx={15} w={9} lit={lit(5)} />{shop(87, 46, "#3f8f86", w === "quiet" || w === "watch" || w === "oil")}
        <rect x="146" y="112" width="100" height="84" fill="#e9dcc3" /><path d="M138 112h116l-58-30z" fill="#d8c5a2" /><path d="M156 107h80l-40-20z" fill="#efe3ca" /><rect x="142" y="110" width="108" height="8" fill="#cdb78f" />{[152, 170, 214, 232].map((x) => <rect key={x} x={x} y="118" width="9" height="70" fill="#fbf3e0" />)}<rect x="184" y="136" width="24" height="52" rx="2" fill={w === "banks" ? "#5d4034" : "#8a5a3f"} /><rect x="140" y="188" width="112" height="8" fill="#cdb78f" />
        <circle cx="196" cy="100" r="5.500" fill="#e6b450" />
        <rect x="256" y="84" width="60" height="112" fill="#d9c0ae" /><path d="M252 84h68l-6-10h-56z" fill="#8a5a52" /><Windows x={266} y={94} cols={3} rows={3} gx={16} gy={21} w={10} lit={lit(7)} />{shop(262, 48, "#d59b2f", w !== "freeze" && w !== "home" && w !== "ai" && w !== "banks")}
        <rect x="320" y="110" width="74" height="86" fill="#f6e2bd" /><path d="M316 110h82l-9-13h-64z" fill="#5d6b7f" /><Windows x={332} y={120} cols={3} rows={1} gx={20} h={15} lit={lit(4)} />{shop(327, 60, "#6d5a9e", !shut && w !== "ai")}
        <rect y="196" width="400" height="16" fill={white ? "#eef4f9" : "#dccbb3"} /><rect y="212" width="400" height="38" fill={white ? "#c9d6e2" : w === "storm" || w === "banks" ? "#7e7a86" : "#a39a93"} /><path d="M8 231h34M66 231h34M124 231h34M182 231h34M240 231h34M298 231h34M356 231h34" stroke={white ? "#eef4f9" : "#efe6d6"} strokeWidth="3" opacity={0.8} />
        {white && <path d="M10 92h64q6 0 8 6-6 6-10 1-6 9-13 1-7 8-14 0-7 9-14 0-8 8-13 0-8 6-12-2 1-6 4-6zM83 66h54q5 0 5 6-6 5-10 0-6 8-13 0-6 8-13 0-7 7-13 0-6 5-14-1 0-5 4-5zM254 74h60q6 0 6 6-6 5-11 0-6 8-13 0-6 8-13 0-7 8-14 0-6 5-19-1 0-5 4-5zM325 97h64q6 0 9 7-6 6-11 1-7 8-14 0-7 9-14 0-7 8-14 0-7 6-24 0-1-8 4-8zM196 79l62 32q-6 7-14 1-8 6-14-2-9 4-14-4-10 1-20-6-10 7-20 6-5 8-14 4-6 8-14 2-8 6-14-1z" fill="#fff" />}

        {people && <><Walker x={w === "banks" ? 92 : 104} c="#3f8f86" /><Walker x={w === "banks" ? 292 : 270} c="#d59b2f" hair="#2f2b33" flip /></>}
        {w === "quiet" && <><Walker x={44} c="#c9614a" hair="#c98a4a" /><Walker x={60} c="#6d5a9e" hair="#3a2c28" flip /><Walker x={350} c="#3b6fa8" hair="#8a5a3a" /><Car x={196} c="#d9714e" /><path d="M20 210v-12h12v12zM17 196h18v3H17z" fill="#7a5a45" /></>}
        {w === "watch" && <><Walker x={352} c="#3b6fa8"><path d="M-12-37q12-13 24 0zM0-38v18" fill="#d9714e" stroke="#7b4f35" strokeWidth="1.500" /></Walker><Car x={216} c="#6f8fb0" /><path d="M150 176l12-5 3 8-12 5zM232 152l10 3-3 8-10-3z" fill="#fffaf0" stroke="#cbb9a0" className="sk-paper" /></>}
        {w === "storm" && <><Rain /><Walker x={196} c="#c9614a"><path d="M-13-37q13-15 26 0zM0-38v18" fill="#3f8f86" stroke="#2f2b33" strokeWidth="1.500" /></Walker><Walker x={348} c="#3b6fa8" flip /></>}
        {w === "freeze" && <><Snow />
          <g transform="translate(128 212)"><circle cy="-11" r="13" fill="#fff" stroke="#c8d6e4" /><circle cy="-30" r="9" fill="#fff" stroke="#c8d6e4" /><path d="M-8-37h16l-2-10H-6z" fill="#4a4a5e" /><path d="M-11-37h22" stroke="#4a4a5e" strokeWidth="3" /><circle cx="-3" cy="-31" r="1.200" fill="#4a4a5e" /><circle cx="3" cy="-31" r="1.200" fill="#4a4a5e" /><path d="M0-28l7 2-7 1z" fill="#e58a3c" /><path d="M-3-24q3-2 6 0" fill="none" stroke="#4a4a5e" strokeWidth="1.300" /><path d="M-1-20l1 10 2-10z" fill="#c9614a" /><rect x="14" y="-12" width="17" height="12" rx="2" fill="#8a5a3f" /><path d="M19-12v-3h7v3" fill="none" stroke="#6b4636" strokeWidth="2" /></g>
          <g transform="translate(290 210)"><path d="M-16 0v-8h32v8M-16-8h32M-13-16h26v5h-26z" stroke="#7b5a45" strokeWidth="3" fill="#a87c5b" /><path d="M-17-18h34q2 4-3 5h-28q-6-1-3-5z" fill="#fff" /></g></>}
        {w === "oil" && <><g transform="translate(356 212)"><rect x="-13" y="-40" width="24" height="40" rx="3" fill="#c9614a" /><rect x="-9" y="-35" width="16" height="11" rx="2" fill="#fffaf0" /><path d="M-5-30h8" stroke="#c9614a" strokeWidth="2.500" /><path d="M11-30q10 1 9 12v9q0 4-4 3" fill="none" stroke="#3c3b4a" strokeWidth="3" /><rect x="-19" y="-3" width="36" height="5" fill="#8a7a70" /></g>
          {["#6f8fb0", "#d59b2f", "#3f8f86", "#c9614a", "#6d5a9e", "#e4d3b8"].map((c, i) => <Car key={c} x={314 - i * 56} c={c} y={230} />)}
          <g transform="translate(66 246)"><circle cx="-10" cy="-8" r="8" fill="none" stroke="#3c3b4a" strokeWidth="2.200" /><circle cx="12" cy="-8" r="8" fill="none" stroke="#3c3b4a" strokeWidth="2.200" /><path d="M-10-8l6-12h12l4 12M-4-20l5 12h-11" fill="none" stroke="#c9614a" strokeWidth="2.400" /><path d="M-5-21v-13q0-5 5-5t5 5l3 9" fill="#3f8f86" /><circle cx="1" cy="-44" r="5" fill="#f0c6a0" /><path d="M-5-45q0-7 6-7t6 6z" fill="#e6b450" /></g></>}
        {w === "banks" && <><rect x="176" y="150" width="40" height="15" rx="3" fill="#fffaf0" stroke="#8a5a3f" strokeWidth="1.500" transform="rotate(-5 196 157)" /><text x="196" y="161" textAnchor="middle" transform="rotate(-5 196 157)" fontSize="9.500" fontWeight="800" fill="#a8433b">CLOSED</text><path d="M218 88l-7 12 8 6-9 12 5 6" fill="none" stroke="#9b8560" strokeWidth="2.200" />
          {["#c9614a", "#3b6fa8", "#6d5a9e", "#d59b2f", "#3f8f86", "#a8433b", "#5d6b7f"].map((c, i) => <Walker key={c} x={212 + (i < 1 ? 0 : i * 15 - 4)} y={211 + (i % 2) * 2} c={c} hair={["#6b4636", "#2f2b33", "#c98a4a", "#8a8b98"][i % 4]} flip />)}
          {["#3f8f86", "#d59b2f", "#6f8fb0"].map((c, i) => <Walker key={c} x={176 - i * 16} y={211 + (i % 2) * 2} c={c} hair={["#2f2b33", "#8a5a3a", "#b0a08a"][i]} />)}</>}
        {w === "ai" && <>{([[64, 62, 25, 1], [150, 38, 18, 0], [236, 58, 30, 1], [334, 42, 22, 0], [300, 108, 13, 0], [112, 104, 12, 0]] as const).map(([x, y, r, bot], i) => <g key={i} className="sk-bub" style={{ animationDelay: `${-i * 1.3}s` }}><circle cx={x} cy={y} r={r} fill="#ffffff" opacity=".28" /><circle cx={x} cy={y} r={r} fill="none" stroke="#fff" strokeWidth="1.600" opacity=".9" /><path d={`M${x - r * 0.6} ${y - r * 0.2}q${r * 0.1}-${r * 0.4} ${r * 0.45}-${r * 0.45}`} fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />{bot ? <g transform={`translate(${x} ${y})`}><rect x="-8" y="-7" width="16" height="13" rx="4" fill="#dfe6ee" stroke="#7f8ba1" /><circle cx="-3" cy="-1" r="1.700" fill="#3c3b4a" /><circle cx="3" cy="-1" r="1.700" fill="#3c3b4a" /><path d="M0-7v-5" stroke="#7f8ba1" strokeWidth="1.600" /><circle cy="-13" r="1.800" fill="#d9714e" /></g> : null}</g>)}
          <g stroke="#fff" strokeWidth="2.600" strokeLinecap="round"><path d="M192 104l-8-5M200 92v-9M212 96l6-7M214 108l9 2M192 116l-7 5" /></g>
          <g transform="translate(120 212)"><rect x="-21" y="-14" width="42" height="14" fill="#b98a5e" /><path d="M-21-14h42l-4-5h-34z" fill="#d3a473" /><rect x="-10" y="-37" width="20" height="19" rx="4" fill="#dfe6ee" stroke="#7f8ba1" /><rect x="-12" y="-56" width="24" height="18" rx="6" fill="#eef2f6" stroke="#7f8ba1" /><circle cx="-4.500" cy="-47" r="2.200" fill="#3c3b4a" /><circle cx="4.500" cy="-47" r="2.200" fill="#3c3b4a" /><path d="M-4-41q4-3 8 0" fill="none" stroke="#3c3b4a" strokeWidth="1.500" /><path d="M0-56v-6" stroke="#7f8ba1" strokeWidth="2" /><circle cy="-64" r="2.500" fill="#b0b8c4" /><path d="M10-30l12-6" stroke="#7f8ba1" strokeWidth="3.500" strokeLinecap="round" /><rect x="17" y="-62" width="52" height="26" rx="3" fill="#fffaf0" stroke="#b98a5e" strokeWidth="1.500" /><text x="43" y="-51" textAnchor="middle" fontSize="8.500" fontWeight="800" fill="#4a3022">will think</text><text x="43" y="-41" textAnchor="middle" fontSize="8.500" fontWeight="800" fill="#4a3022">for power</text></g>
          <Walker x={304} c="#3b6fa8" /></>}
        {w === "home" && <>{([[29, 127], [106, 102], [287, 120], [357, 133]] as const).map(([x, y], i) => <g key={i}><circle cx={x - 7} cy={y - 5} r="3" fill="#a8694a" /><path d={`M${x - 11} ${y}q4-4 8 0`} fill="#c9614a" /></g>)}
          <g transform="translate(212 224)"><path d="M-16-6q-13 2-18-5 7 1 13-5z" fill="#d9773f" /><path d="M-33-11q-4-1-3-3l5 2z" fill="#fff" /><path d="M-18-15q12-4 28-1l4 5-3 4h-26q-5-3-3-8z" fill="#e0834a" /><path d="M-14-8v8M-8-8v8M5-8v8M10-9v9" stroke="#8a4a2a" strokeWidth="2.600" strokeLinecap="round" /><path d="M8-15l2-9 3-7 4 5 5-4v8l7 5-8 4-8 1z" fill="#e0834a" /><path d="M18-14l11-3-8 4z" fill="#fff" /><circle cx="19.500" cy="-20" r="1.200" fill="#3c2a22" /></g>
          <path d="M340 212v-46M334 166h12l-2-9h-8z" stroke="#4a4a5e" strokeWidth="2.500" fill="#ffe39a" /><circle cx="340" cy="163" r="15" fill="#ffe39a" opacity=".3" /></>}
      </svg>
      {bad && w !== "oil" && <i className="sk-veil" />}
    </div>
  );
}
