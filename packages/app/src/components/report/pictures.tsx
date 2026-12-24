import type { ReactNode } from "react";
import type { StartupSector } from "@b2b/engine";
import { C, Floor, HUE, SCENES } from "../../places/hub/scenes";

type More = "coffee" | "luxury" | "hotels" | "travel" | "tech" | "media" | "industry" | "telecom" | "up" | "down" | "rich" | "deal";
/** What a story in the paper is about, as a drawing. */
export type Picture = StartupSector | More;

/** The colour behind each drawing; white text stands on it. */
export const PAPER_HUE: Record<Picture, string> = {
  ...HUE,
  coffee: "#7b4a2b", luxury: "#8a4470", hotels: "#a5413f", travel: "#1f6c96", tech: "#46549c", media: "#8a3d90", industry: "#54606b", telecom: "#28688a", up: "#2a7450", down: "#46506a", rich: "#875a10", deal: "#5b3fb0",
};

const star = (x: number, y: number, k = 1) => <path key={`${x}-${y}`} d="m0-8 2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L0 4.4l-5 2.8 1.2-5.6L-8-2.2l5.6-.6Z" transform={`translate(${x} ${y}) scale(${k})`} fill={C.sun} />;
const Ground = () => <rect x="4" y="87" width="132" height="6" rx="3" fill={C.dark} />;
const glass = "#7fc4cf", gold = "#c98e1e";

const MORE: Record<More, ReactNode> = {
  coffee: <>
    <Floor w={50} />
    <path d="M52 30q-7-8 0-15t0-13M72 28q-7-8 0-15t0-13" fill="none" stroke={C.mist} strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="64" cy="83" rx="46" ry="8" fill={C.paper} /><ellipse cx="64" cy="81" rx="30" ry="4.5" fill={C.dark} />
    <path d="M94 48h8a11 11 0 0 1 0 22H90" fill="none" stroke={C.paper} strokeWidth="7" strokeLinecap="round" />
    <path d="M32 40h64v14a32 29 0 0 1-64 0Z" fill={C.paper} /><ellipse cx="64" cy="40" rx="32" ry="7.5" fill={C.paper} /><ellipse cx="64" cy="41" rx="27" ry="5.4" fill="#4b2a18" />
    <circle cx="64" cy="62" r="8" fill={C.red} />
    <g transform="rotate(-24 121 82)"><ellipse cx="121" cy="82" rx="10" ry="6.5" fill={gold} /><path d="M112 82q5-3 9 0t9 0" fill="none" stroke={C.ink} strokeWidth="1.8" /></g>
  </>,
  luxury: <>
    <Floor w={40} />
    <path d="M34 80q36-14 72 0l4 8H30Z" fill={C.red} /><path d="M34 80q36 10 72 0" fill="none" stroke={C.dark} strokeWidth="2.5" />
    <path d="M42 34 56 18h30l14 16-29 42Z" fill="#cfe8f0" /><path d="M42 34h58L71 76Z" fill={C.paper} /><path d="M58 34h26L71 76Z" fill="#a9dbe6" /><path d="M56 18 58 34 71 18 84 34 86 18Z" fill="#fff" />
    {star(26, 34, 1)}{star(116, 24, 1.2)}{star(112, 58, 0.7)}
  </>,
  hotels: <>
    <Ground />
    {[26, 114].map((x) => <g key={x}><rect x={x - 2} y="72" width="4" height="16" fill={C.ink} /><circle cx={x} cy="66" r="12" fill={C.leaf} /><circle cx={x - 3} cy="62" r="5" fill="#b7d977" /></g>)}
    <rect x="40" y="24" width="60" height="64" rx="3" fill={C.paper} /><rect x="36" y="20" width="68" height="7" rx="3" fill={C.sun} />
    {star(54, 10, 0.75)}{star(70, 8, 0.9)}{star(86, 10, 0.75)}
    {[34, 49].map((y) => [48, 64, 80].map((x, i) => <rect key={`${x}${y}`} x={x} y={y} width="12" height="10" rx="2" fill={(i + y) % 2 ? glass : C.sun} />))}
    <rect x="60" y="70" width="20" height="18" rx="2" fill={C.ink} opacity=".8" /><path d="M54 70l4-8h24l4 8Z" fill={C.red} />
  </>,
  travel: <>
    <g fill={C.mist}><ellipse cx="34" cy="80" rx="26" ry="9" /><ellipse cx="50" cy="73" rx="17" ry="10" /><ellipse cx="112" cy="24" rx="20" ry="6" /><ellipse cx="103" cy="19" rx="11" ry="7" /></g>
    <g transform="rotate(-17 70 52)">
      <path d="M70 46 58 22h10l25 24Z" fill="#e7d9c1" /><path d="M24 48 12 24h12l20 20Z" fill={C.red} />
      <path d="M16 52q0-10 14-10h66q20 0 28 10-8 10-28 10H36q-20 0-20-10Z" fill={C.paper} /><path d="M106 43q12 2 18 9h-16Z" fill={C.ink} opacity=".8" />
      {[48, 60, 72, 84].map((x) => <circle key={x} cx={x} cy="50" r="3" fill={glass} />)}
      <path d="M66 55 46 86h13l34-31Z" fill={C.sun} />
    </g>
  </>,
  tech: <>
    <Floor w={56} />
    <rect x="30" y="16" width="80" height="58" rx="7" fill={C.ink} /><rect x="36" y="22" width="68" height="46" rx="3" fill="#cfe8f0" />
    <path d="m42 58 14-12 11 7 18-20 12 8" fill="none" stroke={C.red} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /><rect x="42" y="28" width="20" height="4" rx="2" fill={C.ink} opacity=".5" /><rect x="42" y="35" width="13" height="4" rx="2" fill={C.ink} opacity=".28" />
    <path d="M20 74h100l7 10q0 5-6 5H19q-6 0-6-5Z" fill={C.paper} /><path d="M58 74h24l-3 5H61Z" fill={C.dark} />
  </>,
  media: <>
    <Floor w={46} />
    <rect x="28" y="42" width="84" height="46" rx="6" fill={C.paper} /><path d="M61 53v24l21-12Z" fill={C.red} />
    <g transform="rotate(-11 30 40)"><rect x="28" y="26" width="84" height="14" rx="3" fill={C.ink} />{[34, 56, 78, 98].map((x) => <path key={x} d={`M${x} 40l8-14h9l-8 14Z`} fill={C.paper} />)}</g>
    {star(120, 22, 1.1)}{star(18, 24, 0.7)}
  </>,
  industry: <>
    <Ground />
    <g fill={C.mist}><circle cx="102" cy="13" r="8" /><circle cx="113" cy="7" r="6" /><circle cx="120" cy="22" r="7" /><circle cx="130" cy="16" r="5" /></g>
    <path d="M94 88V24h13v64Z" fill={C.red} /><path d="M94 32h13v7H94Z" fill={C.paper} /><path d="M111 88V34h12v54Z" fill={C.red} /><path d="M111 42h12v7h-12Z" fill={C.paper} />
    <path d="M14 88V56l26-16v16l26-16v16l26-16v48Z" fill={C.paper} />{[22, 46, 70].map((x) => <rect key={x} x={x} y="64" width="14" height="10" rx="2" fill={C.sun} />)}<rect x="45" y="79" width="16" height="9" fill={C.ink} opacity=".7" />
  </>,
  telecom: <>
    <Floor w={34} />
    <path d="M55 17a18 18 0 0 0 0 22M43 8a32 32 0 0 0 0 40M85 17a18 18 0 0 1 0 22M97 8a32 32 0 0 1 0 40" fill="none" stroke={C.sun} strokeWidth="5" strokeLinecap="round" />
    <path d="M70 32 50 88M70 32l20 56M63 52h14M57 68h26M63 52l20 16M77 52 57 68M57 68l33 20M83 68 50 88" fill="none" stroke={C.paper} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="70" cy="28" r="8" fill={C.red} /><circle cx="67" cy="25" r="2.4" fill={C.mist} />
  </>,
  up: <>
    <Ground />
    <circle cx="34" cy="28" r="15" fill={C.sun} />
    {[[24, 20], [46, 32], [68, 44], [90, 60]].map(([x, h]) => <rect key={x} x={x} y={88 - h!} width="17" height={h} rx="3" fill={C.paper} />)}
    <path d="m24 56 24-14 20 4 42-32" fill="none" stroke={C.red} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M98 9h19v19Z" fill={C.red} strokeLinejoin="round" />
  </>,
  down: <>
    <Ground />
    {[[24, 58], [46, 44], [68, 30], [90, 18]].map(([x, h]) => <rect key={x} x={x} y={88 - h!} width="17" height={h} rx="3" fill={C.paper} />)}
    <path d="m22 18 22 12 18-2 38 32" fill="none" stroke={C.red} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M109 67H89l20-20Z" fill={C.red} />
    <g fill="#c4cddd"><circle cx="100" cy="22" r="11" /><circle cx="114" cy="18" r="13" /><rect x="88" y="21" width="42" height="13" rx="6.5" /></g><path d="m102 41-3 7m13-7-3 7m13-7-3 7" stroke={glass} strokeWidth="3.6" strokeLinecap="round" />
  </>,
  rich: <>
    <Floor w={46} />
    <path d="M36 68 26 28l24 16 20-30 20 30 24-16-10 40Z" fill={C.sun} /><rect x="34" y="70" width="72" height="14" rx="5" fill="#e3a92f" />
    {[26, 70, 114].map((x) => <circle key={x} cx={x} cy={x === 70 ? 13 : 27} r="6" fill={C.paper} />)}<circle cx="70" cy="54" r="7" fill={C.red} /><circle cx="50" cy="77" r="3.6" fill="#7fe0dc" /><circle cx="70" cy="77" r="3.6" fill={C.paper} /><circle cx="90" cy="77" r="3.6" fill="#7fe0dc" />
  </>,
  deal: <>
    <Floor w={52} />
    <path d="M48 32Q18 54 18 72q0 17 22 17h42q22 0 22-17 0-18-30-40Z" fill={C.paper} /><path d="M44 14q17 9 34 0l-6 17H50Z" fill={C.paper} /><rect x="44" y="28" width="34" height="7" rx="3.5" fill={C.red} />
    <circle cx="61" cy="63" r="16" fill={C.sun} /><path d="M67 58q-2-4-6-4-6 0-6 4.5t6 4.5 6 4.5-6 4.5q-5 0-7-4M61 50v26" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
    {[84, 76, 68].map((y) => <g key={y}><ellipse cx="116" cy={y} rx="15" ry="6.4" fill={gold} /><ellipse cx="116" cy={y - 4} rx="15" ry="6.4" fill={C.sun} /></g>)}
  </>,
};

const isMore = (p: Picture): p is More => Object.hasOwn(MORE, p);
export const PaperPicture = ({ of }: { of: Picture }) => <svg viewBox="-6 -6 152 106" aria-hidden>{isMore(of) ? MORE[of] : SCENES[of]}</svg>;
