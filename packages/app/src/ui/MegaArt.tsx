import { useId, type ReactNode } from "react";
import { CITIES, MEGA, RAIL_CITIES, inWork, openParts, type IsleStyle, type MegaKind, type MegaProject } from "@b2b/engine";
import "../css/mega.css";

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const Frame = ({ kind, label, children, over }: { kind: string; label: string; children: ReactNode; over?: ReactNode }) => <div className={`mg-art ${kind}`}><svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" role="img" aria-label={label}>{children}</svg>{over}</div>;
const Sky = ({ id, a, b }: { id: string; a: string; b: string }) => <><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs><rect width="400" height="250" fill={`url(#${id})`} /></>;

// ───────────────────────── The railway ─────────────────────────

const STOPS = [38, 118, 222, 286, 366], Y = 168;
/** The rails from the first to the last city, with a dip below the sea. */
const LEG = [`M38 ${Y}H118`, `M118 ${Y}H222`, `M222 ${Y}H286`, `M286 ${Y}c14 0 16 26 32 26h14c16 0 18-26 34-26`];
/** Houses of a city, each a little different, around the station. */
function Town({ i, on }: { i: number; on: boolean }) {
  const x = STOPS[i]!, W = ["#f6e2bd", "#f2c9a6", "#efe6d6", "#e8b79a", "#d9c0ae"][i]!, R = ["#d9714e", "#c9614a", "#7f8ba1", "#8a5a52", "#5d6b7f"][i]!;
  return (
    <g className={on ? "mg-town on" : "mg-town"}>
      {[[-25, 22, 12], [-13, 32, 11], [11, 27, 12], [22, 18, 11]].map(([dx, h, w], k) => <g key={k}><rect x={x + dx! - 1} y={Y - 5 - h!} width={w} height={h} fill={W} />{k % 2 ? <rect x={x + dx! - 2} y={Y - 8 - h!} width={w! + 2} height="4" fill={R} /> : <path d={`M${x + dx! - 3} ${Y - 5 - h!}h${w! + 4}l-${w! / 2 + 2} -8z`} fill={R} />}{[0, 1].map((n) => <rect key={n} className="mg-win" x={x + dx! + 1.5 + n * 4.5} y={Y - h!} width="2.6" height="4" />)}</g>)}
      {i === 0 && <path d={`M${x - 3} ${Y - 5}v-34l5-7 5 7v34z`} fill="#fbf3e2" stroke="#d9714e" strokeWidth="1.5" />}
      {i === 1 && <><rect x={x - 5} y={Y - 47} width="12" height="42" fill="#f8ead0" /><path d={`M${x - 7} ${Y - 47}h16l-8-10z`} fill="#6b7790" /></>}
      {i === 2 && <path d={`M${x - 11} ${Y - 5}q8-22 10-62h3q2 40 10 62h-5q-2-10-6.5-10t-6.5 10zM${x - 6} ${Y - 26}h13M${x - 3.5} ${Y - 43}h8`} fill="#8d7a6b" stroke="#8d7a6b" strokeWidth="1.8" />}
      {i === 3 && <><path d={`M${x - 4} ${Y - 5}v-38l5-18 5 18v38z`} fill="#efe0c4" /><circle cx={x + 1} cy={Y - 62} r="2" fill="#e6b450" /></>}
      {i === 4 && <><rect x={x - 5} y={Y - 52} width="12" height="47" fill="#e8cf9f" /><path d={`M${x - 6} ${Y - 52}h14l-7-13z`} fill="#5d6b7f" /><circle cx={x + 1} cy={Y - 44} r="4" fill="#fffdf6" stroke="#7a6448" strokeWidth="1.2" /></>}
    </g>
  );
}
/** Half of Europe from the side: five cities, mountains, a sea, and the parts of the line that are ready. */
export function RailArt({ open = [], busy = [], names = true }: { open?: readonly string[]; busy?: readonly string[]; names?: boolean }) {
  const id = useId(), P = MEGA.rail.parts, on = P.map((p) => open.includes(p.id)), still = calm();
  // The longest open run gets the train.
  let best: [number, number] | null = null; for (let i = 0; i < 4; i++) for (let j = i; j < 4 && on[j]; j++) if (!best || j - i > best[1] - best[0]) best = [i, j];
  const path = best && LEG.slice(best[0], best[1] + 1).map((l, i) => (i ? l.replace(/^M[\d.]+ [\d.]+/, "") : l)).join(""), secs = best ? 3 + (best[1] - best[0]) * 2.4 : 0;
  return (
    <Frame kind="rail" label={open.length ? `The railway: ${open.length} of 4 parts are open` : "The railway you could build"}>
      <Sky id={id} a="#a9d8ea" b="#fdeed3" /><circle cx="64" cy="66" r="15" fill="#ffe199" />
      <path className="mg-cloud" d="M296 62a9 9 0 0 1 17-4 8 8 0 0 1 14 5 6 6 0 0 1-1 12h-28a7 7 0 0 1-2-13zM168 44a6 6 0 0 1 12-3 6 6 0 0 1 10 4 5 5 0 0 1-1 9h-19a5 5 0 0 1-2-10z" />
      <path d="M0 160q40-34 92-20t96-12 92 14 120-12v60H0z" fill="#bcd9a4" /><path d="M0 172q60-22 130-10t140-6 130 6v40H0z" fill="#9cc985" />
      {/* The mountains, with a hole in them */}
      <path d="M126 170 152 116l12 16 14-30 18 34 8-10 14 44z" fill="#a7a3b5" /><path d="M126 170 152 116l6 8-8 46zM178 102l-10 68h-14l10-38z" fill="#bdb9c9" /><path d="M178 102l8 15-8 5-7-5zM152 116l6 8-6 5-4-5z" fill="#fff" />
      {/* The sea between the last two cities, cut open */}
      <path d="M0 170h302q4 18 12 24h22q8-6 12-24h52v80H0z" fill="#8f7a62" /><path d="M0 170h302q1 5 3 10H0zM350 170h50v10h-53z" fill="#86b56b" /><path d="M0 214q100-10 200 0t200 0v36H0z" fill="#7a6552" /><path d="M302 171h48q-4 17-13 22h-22q-9-5-13-22z" fill="#62b4cd" /><path className="mg-wave" d="M302 173q6-4 12 0t12 0 12 0 12 0" fill="none" stroke="#c4e8f0" strokeWidth="2" />
      <path d="M320 168l2-5h14l-3 5z" fill="#d9573f" /><path d="M326 163v-7h6v7" fill="#fff" />
      {STOPS.map((_, i) => <Town key={i} i={i} on={!!on[i - 1] || !!on[i]} />)}
      {LEG.map((d, i) => <g key={i} className={on[i] ? "mg-leg on" : busy.includes(P[i]!.id) ? "mg-leg busy" : "mg-leg"}>{(i === 1 || i === 3) && <path className="bore" d={d} />}<path className="bed" d={d} /><path className="top" d={d} /></g>)}
      {[137, 206].map((x) => <path key={x} d={`M${x - 6} ${Y + 2}v-7a6 6 0 0 1 12 0v7z`} fill="#4a4558" />)}
      {P.map((p, i) => busy.includes(p.id) && <g key={p.id} className="mg-crane" transform={`translate(${[78, 172, 254, 316][i]} ${i === 1 ? 152 : Y})`}><path d="M0 0v-46M-9-40h34M0-46l22 6M0-46l-9 6M19-40v13" stroke="#e6a93a" strokeWidth="3" fill="none" strokeLinecap="round" /><rect x="15" y="-27" width="8" height="6" rx="1" fill="#c9824a" /></g>)}
      {path && <g><g transform="translate(0 -5)">{[0, 1, 2, 3].map((k) => <g key={k}>{!still && <animateMotion dur={`${secs}s`} begin={`${-secs + k * 0.055 * (secs / 3)}s`} repeatCount="indefinite" path={path} rotate="auto" keyPoints="0;1;1;0;0" keyTimes="0;.44;.5;.94;1" calcMode="spline" keySplines=".45 0 .55 1;0 0 1 1;.45 0 .55 1;0 0 1 1" />}<rect x={still ? STOPS[best![0]]! + 14 - k * 9 : -5} y={still ? Y - 3 : -3} width="10" height="7" rx="2.5" fill={k === 0 || k === 3 ? "#7a4d8f" : "#fffdf8"} stroke="#5b3f70" strokeWidth=".8" /></g>)}</g></g>}
      {STOPS.map((x, i) => <g key={x}><circle cx={x} cy={Y} r="5.5" className={on[i - 1] || on[i] ? "mg-stop on" : "mg-stop"} />{names && <text x={i === 3 ? 270 : Math.max(27, Math.min(373, x))} y={Y + 24} textAnchor="middle" className="mg-name">{CITIES[RAIL_CITIES[i]!].name}</text>}</g>)}
    </Frame>
  );
}

// ───────────────────────── The island ─────────────────────────

const Palm = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M0 0q4-14 1-27" stroke="#a57f56" strokeWidth="3" fill="none" /><path className="mg-leaf" d="M1-27q-12-9-19 2 10-5 19-2zm0 0q12-9 19 2-10-5-19-2zm0 0q-9 1-11 12 5-8 11-12zm0 0q9 1 11 12-5-8-11-12z" fill="#5f9a4c" /></g>;
export function IsleArt({ style = "beach", stage = 5 }: { style?: IsleStyle; /** How many parts are there: 0 = sea, 1 = sand, 2 = streets, then the two sides and the tower. */ stage?: number }) {
  const id = useId(), col = ["#c9573f", "#3f7fae", "#e0a93c", "#4d9a5b"];
  return (
    <Frame kind="isle" label="An island in the sea">
      <Sky id={id} a="#9fd4ea" b="#fdeccb" /><circle cx="330" cy="62" r="17" fill="#ffdf8a" /><path className="mg-cloud" d="M60 70a9 9 0 0 1 17-4 8 8 0 0 1 14 5 6 6 0 0 1-1 12H62a7 7 0 0 1-2-13z" />
      <path d="M0 138h26v-14h10v14h12v-22h9v22h10v-10h14v10h319v112H0z" fill="#8fc3d3" /><rect y="138" width="400" height="112" fill="#49a8c6" /><path className="mg-wave" d={`M-20 150${"q10-5 20 0t20 0".repeat(11)}`} fill="none" stroke="#8fd0e0" strokeWidth="2.5" /><path className="mg-wave b" d={`M-20 226${"q12-6 24 0t24 0".repeat(10)}`} fill="none" stroke="#83c9dc" strokeWidth="3" />
      {stage > 0 && <><path d="M62 190q22-36 138-36t138 36q-30 26-138 26T62 190z" fill="#a6dbe0" /><path d="M74 186q22-32 126-32t126 32q-30 22-126 22T74 186z" fill="#f0dcae" /></>}
      {stage > 1 && <><path d="M94 180q20-23 106-23t106 23q-26 15-106 15T94 180z" fill="#93c77d" /><path d="M192 158h12l12 48h-34z" fill="#c8c3b6" /></>}
      {stage > 4 && <><path d="M196 164l-9-6 5-98 9-14 9 14 5 98-9 6z" fill="#e9f2f5" /><path d="M201 46v118l-14-6 5-98z" fill="#bcd6e0" />{[74, 92, 110, 128, 146].map((y) => <path key={y} d={`M${190.5 - (y - 60) * 0.04} ${y}h${21 + (y - 60) * 0.08}`} stroke="#7a4d8f" strokeWidth="2" opacity=".55" />)}<path d="M201 46V32" stroke="#e6b450" strokeWidth="2.5" /></>}
      {[1, -1].map((s) => (s > 0 ? stage > 2 : stage > 3) && <g key={s}>
        {style === "beach" && [[34, 46, 17], [56, 58, 18], [78, 36, 17]].map(([dx, h, w], i) => <g key={i}><rect x={201 + s * dx! - w! / 2} y={176 - h!} width={w} height={h} fill={i % 2 ? "#fff" : "#fbf1df"} /><rect x={201 + s * dx! - w! / 2 - 1.5} y={172 - h!} width={w! + 3} height="5" rx="1" fill={i % 2 ? "#7a4d8f" : "#e98d6b"} />{Array.from({ length: Math.floor(h! / 9) }, (_, k) => <path key={k} d={`M${201 + s * dx! - w! / 2 + 3} ${181 - h! + k * 9}h${w! - 6}`} stroke="#8fc0d6" strokeWidth="3.5" />)}</g>)}
        {style === "homes" && [[30, 0], [50, 5], [70, 1], [88, 6], [40, 14], [62, 15]].map(([dx, dy], i) => <g key={i} transform={`translate(${201 + s * dx!} ${168 + dy!})`}><rect x="-7" y="-10" width="14" height="11" fill={["#f6e3c5", "#cfe0d8", "#f3c9b0"][i % 3]} /><path d="M-10-10h20l-10-9z" fill={i % 2 ? "#c9694a" : "#8a5f52"} /><rect x="-2" y="-6" width="4" height="7" fill="#7a5a44" /></g>)}
        {style === "port" && <>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={201 + s * (30 + (i % 4) * 15) - 7} y={174 - Math.floor(i / 4) * 8} width="14" height="7.5" fill={col[(i + (s > 0 ? 1 : 0)) % 4]} />)}<path d={`M${201 + s * 94} 182v-40M${201 + s * 104} 182v-40M${201 + s * 82} 142h${s * 46}M${201 + s * 99} 142v-12l${s * 26} 12`} stroke="#7a4d8f" strokeWidth="3.5" fill="none" /></>}
      </g>)}
      {stage === 1 && <><path d="M150 176q30-34 54-10 14-10 40 12z" fill="#e6cd98" /><g><path d="M34 214h54l-7 14H42z" fill="#b5443a" /><rect x="40" y="201" width="13" height="13" fill="#f4f0e6" /><path d="M84 214q14-50 78-42" stroke="#e9cf98" strokeWidth="6" fill="none" strokeLinecap="round" className="mg-spray" /></g></>}
      {stage > 1 && style !== "port" && <><Palm x={92} y={190} /><Palm x={308} y={190} k={0.9} /><Palm x={122} y={202} k={0.8} /><Palm x={280} y={203} k={0.85} /></>}
      <g className="mg-boat"><path d="M326 224h36l-6 11h-25z" fill="#fff" /><path d="M343 222v-32l15 30zM340 222v-26l-10 24z" fill={stage ? "#f4efe2" : "#fff"} /></g>
      {stage === 0 && <><path d="M190 176l4 20h12l4-20z" fill="#e2603f" /><path d="M200 176v-14" stroke="#4a4558" strokeWidth="2.5" /><path d="M200 162l16 5-16 5z" fill="#7a4d8f" /></>}
    </Frame>
  );
}

// ───────────────────────── The spaceport ─────────────────────────

function Rocket({ big, people }: { big?: boolean; people?: boolean }) {
  const h = big ? 104 : 76, r = big ? 15 : 10;
  return <g><path d={`M${-r} 0V${-h * 0.72}q0-${h * 0.24} ${r}-${h * 0.3}q${r} ${h * 0.06} ${r} ${h * 0.3}V0z`} fill="#fdfbf5" /><path d={`M0 0v${-h}q${r} ${h * 0.06} ${r} ${h * 0.28}V0z`} fill="#dfe3ea" /><rect x={-r} y={-h * 0.3} width={r * 2} height={h * 0.075} fill="#7a4d8f" /><rect x={-r} y={-h * 0.68} width={r * 2} height={h * 0.05} fill="#7a4d8f" />{people ? <><circle cx="0" cy={-h * 0.8} r={r * 0.36} fill="#6fb6cf" stroke="#4a5568" strokeWidth="1.2" /><circle cx="0" cy={-h * 0.56} r={r * 0.3} fill="#6fb6cf" stroke="#4a5568" strokeWidth="1.2" /></> : null}<path d={`M${-r} ${-h * 0.2} ${-r * 1.9} 4h${r * 0.7}zM${r} ${-h * 0.2} ${r * 1.9} 4h${-r * 0.7}z`} fill="#5b4168" /><path d={`M${-r * 0.7} 0h${r * 1.4}l${r * 0.2} 5h${-r * 1.8}z`} fill="#444a57" /></g>;
}
/** The coast with a pad. `go`: the rocket leaves, or it does not get far. */
export function SpaceArt({ stage = 4, big, people, go, sky = 0 }: { /** 0 = nothing, 1 = pads, 2 = halls, 3 = a rocket, 4 = the big one. */ stage?: number; big?: boolean; people?: boolean; go?: "up" | "lost"; sky?: 0 | 1 | 2 }) {
  const id = useId(), dark = sky === 2;
  return (
    <Frame kind={`space ${go ?? ""}`} label="A rocket on its pad">
      <Sky id={id} a={dark ? "#5f6f8c" : "#38508f"} b={dark ? "#a7b0bd" : "#f7c9a2"} />
      {!dark && [[40, 40], [92, 74], [148, 34], [262, 52], [322, 30], [368, 78], [222, 22], [20, 92]].map(([x, y], i) => <circle key={i} className="mg-star" style={{ animationDelay: `${-i * 0.7}s` }} cx={x} cy={y} r={i % 3 ? 1.3 : 2} fill="#fff" />)}
      {!dark && <><circle cx="338" cy="70" r="16" fill="#fdf3d6" /><circle cx="333" cy="66" r="3" fill="#ecdcb2" /><circle cx="343" cy="75" r="2.2" fill="#ecdcb2" /></>}
      {sky > 0 && <path className="mg-cloud fast" d="M-10 74a13 13 0 0 1 25-6 12 12 0 0 1 21 8 9 9 0 0 1-2 17H-6a10 10 0 0 1-4-19zM232 52a13 13 0 0 1 25-6 12 12 0 0 1 21 8 9 9 0 0 1-2 17h-40a10 10 0 0 1-4-19zM96 40a9 9 0 0 1 17-4 8 8 0 0 1 14 5 6 6 0 0 1-1 12H98a7 7 0 0 1-2-13z" style={dark ? { fill: "#7f8a9d", opacity: 1 } : undefined} />}
      {dark && <path className="mg-flash" d="M258 72l-12 26h10l-8 24 22-32h-11l9-18z" fill="#ffe28a" />}
      <path d="M0 186q120-10 400 0v64H0z" fill="#4d87a5" /><path d="M0 196q100-16 210-8t190 6v56H0z" fill="#d9c08d" /><path d="M0 214q120-10 400 2v34H0z" fill="#c4a874" />
      {stage > 1 && <><rect x="28" y="150" width="56" height="54" fill="#f3efe4" /><rect x="25" y="145" width="62" height="7" rx="1.5" fill="#7a4d8f" /><path d="M40 160h32v44H40z" fill="#c9ced6" /><path d="M40 171h32M40 182h32M40 193h32" stroke="#aeb5bf" strokeWidth="1.5" /><rect x="94" y="186" width="44" height="18" fill="#f8f5ec" /><path d="M99 192h34" stroke="#ffd98a" strokeWidth="5" /><rect x="92" y="182" width="48" height="5" fill="#7a4d8f" /><path d="M326 204v-20M312 170q14 18 30 4-6-16-24-14z" stroke="#e8ebef" strokeWidth="4" fill="#fff" /><circle cx="366" cy="192" r="11" fill="#f8f5ec" /></>}
      {stage === 0 && <><path d="M170 206v-24M250 206v-24" stroke="#8a6a4c" strokeWidth="4" /><rect x="158" y="158" width="104" height="30" rx="3" fill="#fffdf6" stroke="#8a6a4c" strokeWidth="2" /><path d="M210 162c6 6 7 14 4 21h-8c-3-7-2-15 4-21z" fill="#7a4d8f" /></>}
      {stage > 0 && <g><ellipse cx="216" cy="209" rx="58" ry="9" fill="#a9a59b" /><ellipse cx="216" cy="206" rx="58" ry="9" fill="#d6d2c8" /><g stroke={stage > 2 ? "#7a4d8f" : "#e0a53a"} strokeWidth="2.5" fill="none"><path d="M172 206V96M184 206V96M172 200l12-14-12-14 12-14-12-14 12-14-12-14 12-14M168 96h20" />{stage > 2 && <path className="mg-arm" d="M184 128h18M184 158h18" />}</g></g>}
      {stage > 2 && <>
        <g className="mg-smoke"><circle cx="196" cy="208" r="12" /><circle cx="236" cy="208" r="13" /><circle cx="216" cy="212" r="15" /><circle cx="176" cy="212" r="10" /><circle cx="257" cy="212" r="11" /></g>
        <g className="mg-ship"><path className="mg-fire" d={big ? "M206 206h20l-4 34-6 20-6-20z" : "M209 206h14l-3 26-4 16-4-16z"} fill="#ffb13d" /><path className="mg-fire b" d={big ? "M211 206h10l-5 34z" : "M212.5 206h7l-3.5 26z"} fill="#fff3c4" /><g transform="translate(216 202)"><Rocket big={big} people={people} /></g></g>
        <g className="mg-burst"><circle cx="216" cy="96" r="30" fill="#ff9d3c" /><circle cx="200" cy="110" r="17" fill="#ffcf6b" /><circle cx="236" cy="106" r="19" fill="#ff7b46" /><circle cx="214" cy="88" r="15" fill="#fff0c0" />{[[-44, 26], [46, 32], [-26, 52], [28, 58], [54, 2], [-52, -4]].map(([x, y], i) => <path key={i} d={`M${216 + x! * 0.5} ${96 + y! * 0.5}L${216 + x!} ${96 + y!}`} stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />)}</g>
      </>}
    </Frame>
  );
}

/** The picture of each big plan: as it could be, or as far as yours is. */
export function MegaArt({ kind, p }: { kind: MegaKind; p?: MegaProject }) {
  const open = p ? openParts(p) : MEGA[kind].parts.map((d) => d.id), busy = inWork(p).map((q) => q.id);
  return kind === "rail" ? <RailArt open={open} busy={busy} names={false} /> : kind === "isle" ? <IsleArt style={p?.style ?? "beach"} stage={open.length || (p ? 1 : 0)} /> : <SpaceArt big={open.includes("big")} stage={open.length || (p ? 1 : 0)} />;
}
