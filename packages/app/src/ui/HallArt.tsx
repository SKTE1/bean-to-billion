import type { ReactNode } from "react";
import { VOTES, type Hearing } from "@b2b/engine";
import { Portrait } from "./Portrait";
import { You } from "./You";
import "../css/politics.css";

/** Sixty seats in four rows, from the left to the right as you look at them. */
const ROWS: [r: number, n: number][] = [[72, 10], [95, 13], [118, 17], [141, 20]], CX = 200, CY = 178;
const SEAT = ROWS.flatMap(([r, n], row) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (1 - i / (n - 1)); return { x: CX + Math.cos(a) * r, y: CY - Math.sin(a) * r * 0.98, turn: 90 - (a * 180) / Math.PI, a, row }; })).sort((p, q) => q.a - p.a || p.row - q.row);

export interface HallProps { forYou: number; against: number; /** The doubters choose, one after the other: so many come to you, the others don't. */ vote?: { came: number; left: number }; /** The room around it: walls, windows and flags. */ room?: boolean; accent?: string; children?: ReactNode }
/** A parliament: blue is for you, red is against you, and the light ones in between don't know yet. The line is the middle: with red over it, they win. */
export function Hall({ forYou, against, vote, room, accent = "#7a5a45", children }: HallProps) {
  const open = VOTES - forYou - against, side = (i: number) => (i < forYou ? "you" : i >= VOTES - against ? "them" : "open");
  // The doubters stand up in a mixed order, so that it stays exciting until the last one.
  const order = (i: number) => { const k = i - forYou, step = open % 7 === 0 ? 5 : 7; return (k * step) % Math.max(1, open); };
  return (
    <div className={`hall ${room ? "room" : ""}`} role="img" aria-label={`${forYou} seats for you, ${open} undecided, ${against} against you`}>
      <svg viewBox={room ? "0 0 400 236" : "46 26 308 164"} preserveAspectRatio="xMidYMax slice">
        {room && <>
          <rect width="400" height="236" className="hl-wall" /><rect y="186" width="400" height="50" className="hl-floor" />
          {[46, 122, 200, 278, 354].map((x, i) => <g key={x}><path d={`M${x - 17} 96V30q0-17 17-17t17 17v66z`} className="hl-win" /><path d={`M${x} 13v83M${x - 17} 52h34`} className="hl-bar" />{i < 4 && <rect x={x + 33} y="4" width="11" height="104" className="hl-col" />}</g>)}
          <path d="M0 108Q200 74 400 108V196H0z" className="hl-bench" />
          {[38, 362].map((x) => <g key={x}><path d={`M${x} 196V58`} className="hl-pole" /><path d={`M${x} 60q${x < 200 ? 22 : -22} 6 ${x < 200 ? 30 : -30} 0v26q${x < 200 ? -12 : 12} 7 ${x < 200 ? -30 : 30} 0z`} fill={accent} className="hl-flag" /></g>)}
        </>}
        <path d={`M${CX} ${CY - 158}V${CY - 52}`} className="hl-half" />
        {SEAT.map((s, i) => { const w = side(i), late = w === "open" && vote ? (i - forYou < vote.came ? "to-you" : "to-them") : ""; return <g key={i} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.turn.toFixed(1)})`}><g className={`hl-seat ${w} ${late}`} style={late ? { animationDelay: `${0.4 + order(i) * 0.09}s` } : undefined}><rect x="-8.6" y="-9" width="17.2" height="17" rx="5.5" /><rect x="-6.2" y="-1.4" width="12.4" height="8" rx="3.6" className="lit" /></g></g>; })}
        {room && <><path d="M166 236v-28q0-7 7-7h54q7 0 7 7v28z" fill={accent} /><path d="M160 201h80v8h-80z" className="hl-top" /></>}
      </svg>
      {children}
    </div>
  );
}
/** What the colours mean, with the number in each. */
export const HallKey = ({ forYou, against }: { forYou: number; against: number }) => <div className="hl-key"><span className="you"><i /><b>{forYou}</b> for you</span><span className="open"><i /><b>{VOTES - forYou - against}</b> don't know</span><span className="them"><i /><b>{against}</b> against</span></div>;

/** Three members behind a long table, and you in front of it. The one who speaks sits in the light. */
export function HearingArt({ h, now }: { h: Hearing; now: number }) {
  return (
    <div className="hear"><div className="hear-wall" />
      <div className="hear-row">{h.members.map((m, i) => { const q = h.asks.find((x) => x.by === i), mood = q?.mood; return <span key={m.name} className={i === now ? "on" : ""}><Portrait name={m.name} role="politician" size={i === now ? 78 : 62} />{mood !== undefined && i !== now && <i className={mood > 0 ? "good" : mood < 0 ? "bad" : ""} aria-hidden />}</span>; })}</div>
      <div className="hear-table"><b>{h.members[now]?.name ?? "The members"}</b></div><You size={46} className="hear-you" /></div>
  );
}
