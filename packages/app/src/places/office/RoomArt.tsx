import type { ReactNode } from "react";
import { Desk, Stander } from "../../components/OfficeParts";
import type { Department } from "../../store";

const TONE: Partial<Record<Department, string>> = { today: "gold", csuite: "violet", hr: "green", growth: "teal", rnd: "blue", market: "rose", chain: "accent", supply: "gold", marketing: "rose", finance: "blue", owners: "gold", floors: "teal", trophies: "butter", franchise: "accent" };
const WHITE = "#f4f1ea";

const Window = ({ x, w = 30 }: { x: number; w?: number }) => <g><rect x={x} y={12} width={w} height={24} rx={2.500} fill="var(--of-sky)" /><path d={`M${x} ${36}v-7q${w / 4}-7 ${w / 2}-1t${w / 2}-2v10z`} fill="var(--of-sky2)" /><path d={`M${x + w / 2} 12v24`} stroke="var(--of-frame)" strokeWidth={1.600} /><rect x={x} y={12} width={w} height={24} rx={2.500} fill="none" stroke="var(--of-frame)" strokeWidth={2} /></g>;
const Lamp = ({ x }: { x: number }) => <g><path d={`M${x} 0v5`} stroke="var(--of-chair)" strokeWidth={1.200} /><path d={`M${x - 7} 9q7-8 14 0z`} fill="var(--gold)" /><path className="of-light" d={`M${x - 7} 9h14l22 65h-58z`} /></g>;
const Plant = ({ x }: { x: number }) => <g transform={`translate(${x} 0)`}><path d="M0 64c-9-2-10-9-9-13 6 1 9 6 9 13zM0 64c0-10 4-15 10-16 2 7-2 15-10 16zM0 62c-3-7-2-12 1-17 4 5 3 12-1 17z" fill="var(--green)" /><path d="M-6 63H6l-1.500 11h-9z" fill="var(--caramel)" /></g>;
const Table = ({ x, w }: { x: number; w: number }) => <path d={`M${x} 59h${w}M${x + 5} 60v14M${x + w - 5} 60v14`} stroke="var(--of-wood)" strokeWidth={3} strokeLinecap="round" />;
/** Somebody behind a table: only what you see above it. */
const Sitter = ({ x, i, tone, coat }: { x: number; i: number; tone: string; coat?: string }) => <g><clipPath id={`sit${x}${i}`}><rect x={x - 14} y={20} width={28} height={37.500} /></clipPath><g clipPath={`url(#sit${x}${i})`}><Stander x={x} i={i} tone={tone} coat={coat} /></g></g>;

/** What makes each room its own; drawn around x = 0, about 104 wide. `n` = how many people work there. */
function Inside({ id, n }: { id: Department; n: number }): ReactNode {
  const tone = TONE[id] ?? "teal", c = `var(--${tone})`;
  switch (id) {
    case "today": return <>
      {[-96, 62, 104].map((x) => <Window key={x} x={x} w={34} />)}<Lamp x={0} />
      <rect x={-46} y={12} width={30} height={22} rx={2} fill="var(--of-paper)" /><path d="M-42 29l7-7 5 4 9-9" fill="none" stroke="var(--pos)" strokeWidth={2.200} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-13 74V46q0-9 13-9t13 9v28z" fill="var(--of-chair)" opacity={.6} /><Sitter x={0} i={3} tone="accent" />
      <path d="M-42 58h84v4h-84z" fill="var(--of-wood)" /><path d="M-38 62h22v12h-22zM16 62h22v12H16z" fill="var(--of-wood)" /><path d="M-32 67h10M22 67h10" stroke="var(--of-wall)" strokeWidth={1.600} strokeLinecap="round" />
      {Array.from({ length: Math.min(7, n) }, (_, i) => <rect key={i} x={-37 + (i % 2)} y={55.500 - i * 2.600} width={16} height={2} rx={.6} fill={i % 2 ? "var(--butter)" : "var(--of-paper)"} stroke="var(--of-line)" strokeWidth={.5} />)}
      <path d="M20 51h7v7h-7z" fill={WHITE} /><path d="M27 53c4 0 4 4 0 4" fill="none" stroke={WHITE} strokeWidth={1.500} /><path d="M22 48c-1.500-3 1.500-3 0-6M25.500 48c-1.500-3 1.500-3 0-6" fill="none" stroke="var(--of-frame)" strokeWidth={1.200} strokeLinecap="round" />
      <Plant x={-62} /><Plant x={146} />
      <path d="M62 74V50h34v24z" fill="var(--of-wood)" /><path d="M62 62h34" stroke="var(--of-wall)" strokeWidth={1.500} /><path d="M66 61V53M70 61v-7M74 61v-9M79 61v-6M84 61v-8M67 73v-8M72 73v-7M88 73v-8" stroke={c} strokeWidth={3} />
    </>;
    case "trophies": return <>
      <path d="M-150 16h118v54h-118z" fill="var(--of-wood)" /><path d="M-146 20h110v21h-110zM-146 45h110v21h-110z" fill="color-mix(in srgb, var(--of-wood) 45%, #2a1712)" />
      {Array.from({ length: Math.min(9, n) }, (_, i) => { const x = -134 + (i % 5) * 21.500, y = i < 5 ? 41 : 66; return <g key={i} transform={`translate(${x} ${y})`} fill={i % 4 === 2 ? "#d9dee6" : "#f3c452"}><path d="M-5-16H5v5c0 5-2 7-5 7s-5-2-5-7zM-1.500-5h3v3h-3zM-4.500-2.500h9V0h-9z" /></g>; })}
      <Lamp x={0} />{[-14, 12, 38].map((x, i) => <g key={x}><path d={`M${x} 14h20v26H${x}z`} fill="var(--gold)" /><path d={`M${x + 2.500} 16.500h15v21h-15z`} fill={["var(--rose)", "var(--of-paper)", "var(--teal)"][i]} /><circle cx={x + 10} cy={25} r={3.600} fill={WHITE} opacity={.85} /></g>)}
      <Stander x={-2} i={3} tone="accent" /><Plant x={78} />
      <path d="M96 54h44v20H96z" fill="var(--of-wood)" /><path d="M92 50h52v5H92z" fill="var(--caramel)" /><path d="M108 28h20v7c0 8-4 11-10 11s-10-3-10-11zM115 46h6v4h-6z" fill="#f3c452" /><path d="M108 30h-5c0 6 2 9 6 10M128 30h5c0 6-2 9-6 10" fill="none" stroke="#c98a26" strokeWidth={2.200} />
    </>;
    case "csuite": return <><Lamp x={0} /><rect x={-20} y={13} width={40} height={16} rx={2} fill="var(--of-paper)" /><path d="M-15 24l8-5 8 3 12-6" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" />
      {[-36, -18, 0, 18, 36].map((x, i) => i < n ? <Sitter key={x} x={x} i={i + 2} tone={["blue", "green", "rose", "violet", "gold"][i]!} /> : <path key={x} d={`M${x - 5} 57V47q0-3 5-3t5 3v10z`} fill="var(--of-ghost)" opacity={.7} />)}<Table x={-46} w={92} /></>;
    case "hr": return <><Window x={-46} /><rect x={-6} y={12} width={48} height={26} rx={3} fill="var(--of-wood)" />{[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={-2 + (k % 3) * 14} y={15.500 + Math.floor(k / 3) * 11} width={11} height={8} rx={1} fill={k % 2 ? "var(--butter)" : "var(--of-paper)"} />)}
      <path d="M8 74V61q0-3 3-3h26q3 0 3 3v13M5 66h38v8H5z" fill={c} /><Desk x={-32} i={1} tone={tone} away={n < 1} /><Stander x={-2} i={4} tone="violet" /></>;
    case "growth": return <><rect x={-22} y={10} width={64} height={34} rx={3} fill="var(--of-paper)" /><path d="M-18 30q8-10 16-4t14-6 26 4v14q-14 4-28 1t-28 1z" fill="color-mix(in srgb, var(--green) 45%, var(--of-paper))" /><path d="M-10 32L4 24l12 8 16-10" fill="none" stroke={c} strokeWidth={1.600} strokeDasharray="3 3" />
      {[[-10, 32], [4, 24], [32, 22]].map(([x, y]) => <path key={x} d={`M${x} ${y}c-5-5-4-10 0-10s5 5 0 10z`} fill="var(--accent)" />)}<Stander x={-34} i={n ? 6 : 1} tone={tone} point /><Plant x={42} /></>;
    case "rnd": return <><path d="M-46 24h42M-46 38h42" stroke="var(--of-wood)" strokeWidth={2.500} />{[-42, -33, -24, -14].map((x, i) => <rect key={x} x={x} y={14 + (i % 2) * 2} width={6} height={10 - (i % 2) * 2} rx={1.500} fill={["var(--butter)", c, "var(--rose)", "var(--green)"][i]} />)}{[-40, -28, -12].map((x) => <circle key={x} cx={x} cy={33.500} r={3.500} fill="var(--of-paper)" />)}
      <Window x={8} w={34} /><Sitter x={-8} i={5} tone={tone} coat={WHITE} /><Table x={-44} w={88} />
      <path d="M12 57l6-10v-7h6v7l6 10z" fill="color-mix(in srgb, var(--blue) 30%, var(--of-paper))" /><path d="M14.500 53h13l2.500 4H12z" fill={c} /><circle cx={20} cy={36} r={1.800} fill={c} /><circle cx={23.500} cy={31} r={1.300} fill={c} /><path d="M-36 57V46h7v11z" fill="var(--rose)" opacity={.8} /></>;
    case "market": return <><Window x={-8} w={52} /><path d="M2 36V25h10v11M15 36V20h11v16M29 36v-9h9v9" fill="var(--of-side)" /><path d="M14 20h13l-2-4H16z" fill="var(--rose)" /><path d="M1 25h12l-2-4H3z" fill="var(--blue)" />
      <path d="M-8 74l6-20 6 20M-2 54v18" fill="none" stroke="var(--of-wood)" strokeWidth={2.200} strokeLinecap="round" /><path d="M-15 55l22-12 3 6-22 11z" fill={c} /><path d="M6 42l5-2 4 7-5 3z" fill="var(--gold)" /><Stander x={-28} i={2} tone={tone} point /></>;
    case "chain": return <><rect x={-44} y={9} width={40} height={30} rx={3} fill="var(--of-screen)" />{[0, 1, 2].map((k) => <path key={k} d={`M-39 ${17 + k * 7}l2 2 3-4M-30 ${17 + k * 7}h19`} fill="none" stroke="var(--of-wall)" strokeWidth={1.700} strokeLinecap="round" />)}
      <path d="M6 10h40v7q-3.300 5-6.700 0-3.300 5-6.600 0-3.300 5-6.700 0-3.300 5-6.700 0-3.300 5-6.600 0-3.400 5-6.700 0z" fill={c} /><Sitter x={24} i={3} tone={tone} /><path d="M4 56h44v18H4z" fill="var(--of-wood)" /><path d="M2 54h48v4H2z" fill="var(--caramel)" /><path d="M8 46h9v8H8zM10 43h5v3h-5z" fill="var(--of-chair)" /><path d="M37 49h5v5h-5z" fill={WHITE} /><Stander x={-20} i={0} tone="teal" /></>;
    case "supply": return <><Window x={-46} w={34} /><path d="M10 74V60h26v14z" fill="var(--of-chair)" /><path d="M8 36h30v20q-15 9-30 0z" fill="var(--accent)" /><ellipse cx={23} cy={36} rx={15} ry={4.500} fill="var(--gold)" /><path d="M31 33V6h6v28z" fill="var(--of-line)" /><circle cx={23} cy={49} r={5} fill="var(--of-paper)" /><path d="M23 49l3-2.500" stroke="var(--of-chair)" strokeWidth={1.300} />
      {[[-40, 60], [-24, 60], [-32, 47]].map(([x, y]) => <g key={`${x}${y}`}><path d={`M${x! - 7} ${y! + 14}q-2-9 2-13h10q4 4 2 13z`} fill="var(--caramel)" /><path d={`M${x} ${y! + 5}c3 0 3 6 0 6s-3-6 0-6z`} fill="var(--of-wood)" /></g>)}<Stander x={-4} i={1} tone="green" /></>;
    case "marketing": return <><rect x={-44} y={10} width={24} height={30} rx={2} fill={c} /><circle cx={-32} cy={21} r={6} fill="var(--butter)" /><path d="M-39 34h14" stroke="var(--of-paper)" strokeWidth={2.500} strokeLinecap="round" /><rect x={-14} y={14} width={22} height={17} rx={2} fill="var(--gold)" opacity={.75} /><path d="M-10 27l5-7 4 4 3-3 3 6z" fill="var(--of-paper)" />
      <path d="M20 74l7-46 7 46M22 60h10" fill="none" stroke="var(--of-wood)" strokeWidth={2.200} strokeLinecap="round" /><rect x={14} y={28} width={28} height={24} rx={2} fill="var(--of-paper)" /><path d="M20 42v-5l12-6v17l-12-6zM22 43l2 5" fill="var(--accent)" stroke="var(--accent)" strokeWidth={1.500} strokeLinejoin="round" /><Desk x={-30} i={2} tone={tone} away={n < 1} /><Stander x={4} i={1} tone="teal" point /></>;
    case "finance": return <><rect x={-42} y={11} width={54} height={29} rx={3} fill="var(--of-paper)" /><path d="M-35 35V28M-27 35V24M-19 35V27M-11 35V20M-3 35V23M5 35V16" stroke={c} strokeWidth={4.600} /><Desk x={-26} i={0} tone={tone} away={n < 1} /><Desk x={6} i={3} tone={tone} away={n < 2} /><rect x={28} y={36} width={18} height={38} rx={2} fill="var(--of-wood)" /><path d="M28 48.500h18M28 61h18M34 42h6M34 55h6M34 67h6" stroke="var(--of-wall)" strokeWidth={1.600} /></>;
    case "owners": return <><rect x={-46} y={40} width={32} height={34} rx={4} fill="var(--of-line)" /><circle cx={-30} cy={57} r={9} fill="var(--of-side)" /><path d="M-30 50v14M-37 57h14" stroke="var(--of-line)" strokeWidth={2.400} /><circle cx={-30} cy={22} r={9} fill="none" stroke={c} strokeWidth={5} /><path d="M-30 13a9 9 0 0 1 9 9" fill="none" stroke="var(--violet)" strokeWidth={5} /><Window x={-6} w={50} /><Stander x={6} i={0} tone="accent" point /><g transform="translate(64 0) scale(-1 1)"><Stander x={32} i={5} tone="blue" point /></g></>;
    case "franchise": return <><rect x={-45} y={10} width={48} height={30} rx={3} fill="var(--of-screen)" /><path d="M-39 19h7l3 4-4 3-1 6-3-7zM-23 17h9l7 3-3 5-5-1-3 9-4-8zM-9 30h6l1 4h-6z" fill="color-mix(in srgb, var(--green) 62%, var(--of-screen))" />{[[-35, 24], [-18, 22], [-6, 32]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2} fill="var(--gold)" />)}
      <path d="M12 12h34v7q-2.800 4.500-5.700 0-2.800 4.500-5.600 0-2.900 4.500-5.700 0-2.900 4.500-5.700 0-2.800 4.500-5.600 0-2.900 4.500-5.700 0z" fill={c} /><path d="M15 23h28v51H15z" fill="var(--of-side)" /><rect x={19} y={28} width={20} height={19} rx={2} fill="var(--butter)" opacity={.75} /><Stander x={-24} i={2} tone="violet" point /><Stander x={1} i={n > 1 ? 5 : 3} tone={tone} /></>;
    case "floors": return <>{[-128, -86, 58, 100].map((x) => <Window key={x} x={x} w={34} />)}<Lamp x={-70} /><Lamp x={0} /><Lamp x={70} />{Array.from({ length: Math.min(9, n) }, (_, i) => <Desk key={i} x={(i - (Math.min(9, n) - 1) / 2) * 32 - 4} i={i} tone={["blue", "rose", "green"][i % 3]!} away={false} />)}<Plant x={-152} /><Plant x={152} /></>;
    default: return null;
  }
}

/** Not in use yet: bare walls, a ladder and a pot of paint. */
const Bare = ({ x }: { x: number }) => <g transform={`translate(${x} 0)`}><path d="M-24 74l7-34 7 34M-21.500 62h9M-20 53h6" fill="none" stroke="var(--of-ghost)" strokeWidth={2.400} strokeLinejoin="round" strokeLinecap="round" /><path d="M8 74V63h13v11zM8 63q6.500-9 13 0" fill="none" stroke="var(--of-ghost)" strokeWidth={2.200} /><path d="M11 63h7v5h-7z" fill="var(--butter)" opacity={.7} /></g>;

/** A floor of the head office: its rooms side by side, 340 wide together. */
export function RoomArt({ rooms, width = 340 }: { rooms: { id: Department; locked: boolean; n: number }[]; width?: number }) {
  const w = width / rooms.length;
  return (
    <svg className="office-floor" viewBox={`0 0 ${width} 78`} aria-hidden>
      {rooms.map((r, i) => <g key={r.id} transform={`translate(${i * w} 0)`}><rect width={w + .5} height={78} fill={r.locked ? "var(--of-empty)" : `color-mix(in srgb, var(--${TONE[r.id] ?? "teal"}) 15%, var(--of-wall))`} /><g transform={`translate(${w / 2} 0)`}>{r.locked ? <Bare x={0} /> : <Inside id={r.id} n={r.n} />}</g></g>)}
      <rect y={74} width={width} height={4} fill="var(--of-ground)" />
      {rooms.slice(1).map((r, i) => <path key={r.id} d={`M${(i + 1) * w} 0v78`} stroke="var(--of-side)" strokeWidth={5} />)}
    </svg>
  );
}
