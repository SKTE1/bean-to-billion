import type { Department } from "@b2b/engine";
import { useId } from "react";

const SKIN = ["#f6cda8", "#bd8154", "#ecb98c", "#96603c", "#fbdcc2", "#d9a074"], HAIR = ["#3d2c26", "#94552f", "#2b2523", "#c98b4a", "#59392a", "#8f8b8a"];
const TONE: Record<Department, string> = { finance: "blue", marketing: "rose", hr: "green" };

/** Somebody at a desk; an empty chair when they left. */
function Desk({ x, i, tone, away }: { x: number; i: number; tone: string; away: boolean }) {
  const cloth = `color-mix(in srgb, var(--${tone}) ${[78, 52, 92, 64][i % 4]}%, ${i % 3 ? "#f3dcb8" : "#8a6a58"})`;
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-5.5 53v13M-5.5 60h8" stroke="var(--of-chair)" strokeWidth={2.4} strokeLinecap="round" fill="none" />
      {!away && <>
        <path d="M-5 64V55.500c0-3.600 2-5.300 4.600-5.300s4.600 1.700 4.600 5.300V64z" fill={cloth} />
        <circle cx={-.2} cy={44.800} r={4.500} fill={SKIN[(i * 5 + 1) % 6]} />
        <path d={i % 2 ? "M-5 46.500c-1-5.500 1.500-7.600 4.800-7.600s5 1.900 4.500 4.300c-2.700.5-5.500-.1-6.500-1.200-.4 1.900-1.400 3.200-2.800 4.500z" : "M-5.200 50c-1.200-7.500.8-11 5-11s5.200 2.600 4.600 4.900c-3 .3-5-.2-6.100-1.100.2 3-.9 5.700-3.500 7.200z"} fill={HAIR[(i * 7 + 2) % 6]} />
        <path d="M1.500 55.500l6 1.600" stroke={cloth} strokeWidth={2.600} strokeLinecap="round" />
      </>}
      <rect x={3} y={58.500} width={14} height={2.400} rx={1} fill="var(--of-wood)" /><path d="M15 61v13M5 61v13" stroke="var(--of-wood)" strokeWidth={1.600} />
      <rect x={9.500} y={48.500} width={2.400} height={8.500} rx={1} fill="var(--of-screen)" /><path d="M8 58.500h6" stroke="var(--of-screen)" strokeWidth={1.500} />
    </g>
  );
}

/** What hangs on the wall and stands around tells the departments apart. */
function Things({ dept, tone }: { dept: Department; tone: string }) {
  const c = `var(--${tone})`;
  if (dept === "finance") return <><rect x={76} y={15} width={46} height={26} rx={3} fill="var(--of-paper)" /><path d="M81 36V29M88 36V25M95 36V28M102 36V21M109 36V24M116 36V18" stroke={c} strokeWidth={4} /><rect x={318} y={44} width={16} height={30} rx={2} fill="var(--of-wood)" /><path d="M318 54h16M318 64h16M324 49h4M324 59h4M324 69h4" stroke="var(--of-wall)" strokeWidth={1.500} /></>;
  if (dept === "marketing") return <><rect x={76} y={14} width={20} height={27} rx={2} fill={c} /><circle cx={86} cy={24} r={5.500} fill="var(--butter)" /><path d="M80 35h12" stroke="var(--of-paper)" strokeWidth={2} /><rect x={101} y={17} width={22} height={18} rx={2} fill="var(--gold)" opacity={.75} /><path d="M105 31l5-7 4 4 3-3 3 6z" fill="var(--of-paper)" /><path d="M326 74V52M326 52l-7-7M326 52l8-6M326 60l-7-4M326 60l7-4" stroke="var(--green)" strokeWidth={2.600} strokeLinecap="round" /><path d="M321 66h10l-1.500 8h-7z" fill="var(--caramel)" /></>;
  return <><rect x={76} y={15} width={46} height={26} rx={3} fill="var(--of-wood)" />{[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={80 + (k % 3) * 13.500} y={18 + Math.floor(k / 3) * 11} width={11} height={8} rx={1} fill={k % 2 ? "var(--butter)" : "var(--of-paper)"} />)}<path d="M310 74V61q0-3 3-3h20q3 0 3 3v13M308 66h30v8h-30z" fill={c} /><path d="M308 66h30" stroke="var(--of-wall)" strokeWidth={1} /></>;
}

/** A floor of the office in cross-section, with everybody who works there; `team` missing means it is for rent. */
export function OfficeFloor({ dept, team }: { dept: Department; team?: { size: number; away: number } }) {
  const id = useId(), tone = TONE[dept], n = team?.size ?? 0, gap = Math.min(42, 164 / Math.max(1, n - 1)), start = 214 - (gap * (n - 1)) / 2;
  return (
    <svg className={`office-floor ${team ? "" : "vacant"}`} viewBox="0 0 340 78" aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--of-sky)" /><stop offset="1" stopColor="var(--of-sky2)" /></linearGradient></defs>
      <rect width={340} height={78} fill={team ? `color-mix(in srgb, var(--${tone}) 15%, var(--of-wall))` : "var(--of-empty)"} />
      {[132, 182, 232, 282].map((x) => <g key={x}><rect x={x} y={12} width={42} height={24} rx={2.500} fill={`url(#${id})`} /><path d={`M${x + 21} 12v24`} stroke="var(--of-frame)" strokeWidth={1.600} /><rect x={x} y={12} width={42} height={24} rx={2.500} fill="none" stroke="var(--of-frame)" strokeWidth={2} /></g>)}
      <rect y={74} width={340} height={4} fill="var(--of-ground)" />
      {team ? <>
        {[153, 253].map((x) => <g key={x}><path d={`M${x} 0v5`} stroke="var(--of-chair)" strokeWidth={1.200} /><path d={`M${x - 7} 9q7-8 14 0z`} fill="var(--gold)" /><path className="of-light" d={`M${x - 7} 9h14l22 65h-58z`} /></g>)}
        <Things dept={dept} tone={tone} />
        {Array.from({ length: n }, (_, i) => <Desk key={i} x={start + i * gap} i={i} tone={tone} away={i >= n - (team.away ?? 0)} />)}
      </> : <path d="M270 74V54h22v20M276 54v-6h10v6M306 74l6-28 6 28M309 62h6" fill="none" stroke="var(--of-ghost)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
    </svg>
  );
}
