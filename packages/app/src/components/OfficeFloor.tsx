import type { Department } from "@b2b/engine";
import { useId } from "react";
import { Desk } from "./OfficeParts";

const TONE: Record<Department, string> = { finance: "blue", marketing: "rose", hr: "green" };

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
