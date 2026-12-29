import { CITIES, type CityId } from "@b2b/engine";
import { PlaneArt } from "./PlaneArt";
import "../css/air.css";

/** The skyline behind the runway: the same houses every time for the same city. */
function skyline(city: CityId): string {
  let h = [...city].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), x = -4, d = "M-4 178";
  const next = () => (h = (h * 48271 + 11) % 2147483647) / 2147483647, high = { new_york: 58, dubai: 54, los_angeles: 40, sydney: 40, osaka: 38, london: 34 }[city as string] ?? 22;
  while (x < 404) { const w = 9 + next() * 17, top = 178 - 10 - next() ** 1.7 * high; d += `V${top.toFixed(0)}h${w.toFixed(0)}`; x += Math.round(w); }
  return `${d}V178z`;
}

/** An airport on a clear day (or at night): the hall, the tower and what you built, with planes in front in your colours once it is yours. */
export function AirportArt({ city, level, shops, color, second, livery, own, works }: { city: CityId; level: number; shops: boolean; color: string; second: string; livery: string; own: boolean; works: boolean }) {
  // The big hall in the middle, and a wing for every terminal you added.
  const wings = ([[292, 56], [60, 48], [348, 56]] as const).slice(0, Math.min(3, level)), next = ([[292, 56], [60, 48], [348, 56]] as const)[level], tall = level >= 4 ? 14 : 0;
  const wing = (x: number, w: number) => <g key={x}><rect x={x} y="140" width={w} height="34" className="ap-glass" />{Array.from({ length: Math.floor(w / 11) }, (_, i) => <path key={i} d={`M${x + 11 * (i + 1)} 140v34`} className="ap-rib" />)}<path d={`M${x - 3} 141q${w / 2 + 3}-15 ${w + 6} 0v5H${x - 3}z`} fill={color} /></g>;
  return (
    <div className="air-port">
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`${CITIES[city].name} Airport`}>
        <defs><linearGradient id="ap-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="ap-sky1" /><stop offset=".72" className="ap-sky2" /></linearGradient></defs>
        <rect width="400" height="250" fill="url(#ap-sky)" /><circle cx="292" cy="76" r="14" className="ap-sun" />
        <g className="ap-cloud"><path d="M52 98q4-13 17-11 6-10 17-4 11-3 13 8 9 1 9 8H49q-6-1 3-1zM228 74q3-9 13-8 5-7 13-3 9-2 10 7 7 1 6 6h-41q-5-1-1-2z" /></g>
        <path d={skyline(city)} className="ap-far" />
        <rect y="172" width="400" height="80" className="ap-field" /><rect y="172" width="400" height="17" className="ap-apron" />
        {/* The tower */}
        <g transform="translate(47 0)"><path d="M30 174l3-66h12l3 66z" className="ap-stem" /><path d="M35 118h8M34.5 134h9M34 150h10" className="ap-rib" /><path d="M23 92h32l-4 17H27z" className="ap-glass dark" /><path d="M20 87h38l-3 6H23z" fill={color} /><path d="M39 87V72" className="ap-pole" /><circle cx="39" cy="71" r="2.3" className="ap-light" /></g>
        {wings.map(([x, w]) => wing(x, w))}
        {works && next && <g><path d={`M${next[0]} 174v-26h${next[1]}v26M${next[0]} 160h${next[1]}M${next[0] + 18} 174v-26M${next[0] + 36} 174v-26`} className="ap-steel" /><path d={`M${next[0] + 28} 174v-70M${next[0] + 6} 106h${next[1] - 4}M${next[0] + 28} 98l18 8M${next[0] + 44} 106v16`} className="ap-crane" /></g>}
        {/* The hall */}
        <g>
          {tall > 0 && <rect x="136" y="108" width="128" height="18" className="ap-glass" />}
          <rect x="108" y="124" width="184" height="50" className="ap-glass" />{Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${120 + i * 11.5} 122v52`} className="ap-rib" />)}<path d="M108 150h184" className="ap-rib" />
          <path d={`M100 126q100-${40 + tall} 200 0v7q-100-${36 + tall}-200 0z`} fill={color} /><path d={`M100 133q100-${36 + tall} 200 0`} fill="none" stroke={second} strokeWidth="2.5" />
          <rect x="146" y="116" width="108" height="17" rx="5" fill="#fffaf0" /><text x="200" y="128.5" textAnchor="middle" className="ap-name" fill={own ? color : "#4a5264"}>{CITIES[city].name.toUpperCase()}</text>
          {shops && Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${122 + i * 27} 158h20l3 7h-26z`} fill={i % 2 ? second : color} stroke="#fffaf0" strokeWidth=".8" />)}
        </g>
        <rect y="189" width="400" height="62" className="ap-grass" /><rect y="203" width="400" height="22" className="ap-road" /><path d="M4 214h400" className="ap-dash" />
        <PlaneArt type="merlin" livery={livery} at={{ x: 92, y: 155, w: 92 }} /><PlaneArt type="heron" livery={livery} at={{ x: 214, y: 152, w: 104 }} />
        <g className="ap-fly"><PlaneArt type="merlin" livery={livery} at={{ x: 0, y: 0, w: 62 }} /></g>
      </svg>
    </div>
  );
}
