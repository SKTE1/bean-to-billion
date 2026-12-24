/** Drawn parts of every office building: people at desks, the roof and the entrance. Colours come from `.tower` in teams.css. */
const SKIN = ["#f6cda8", "#bd8154", "#ecb98c", "#96603c", "#fbdcc2", "#d9a074"], HAIR = ["#3d2c26", "#94552f", "#2b2523", "#c98b4a", "#59392a", "#8f8b8a"];

/** Somebody at a desk; an empty chair when they left. */
export function Desk({ x, i, tone, away }: { x: number; i: number; tone: string; away: boolean }) {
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

/** Somebody standing. `point` lifts an arm to the right, `coat` is what they wear. */
export function Stander({ x, i, tone, coat, point }: { x: number; i: number; tone: string; coat?: string; point?: boolean }) {
  const cloth = coat ?? `color-mix(in srgb, var(--${tone}) ${[78, 52, 92, 64][i % 4]}%, ${i % 3 ? "#f3dcb8" : "#8a6a58"})`;
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-2.500 73V60M2.500 73V60" stroke="var(--of-chair)" strokeWidth={3.200} strokeLinecap="round" />
      <path d="M-5.500 63V48c0-3.800 2.300-5.500 5.500-5.500s5.500 1.700 5.500 5.500v15z" fill={cloth} />
      {point ? <path d="M4 47l9-6" stroke={cloth} strokeWidth={3} strokeLinecap="round" /> : <path d="M5 47l1.500 11" stroke={cloth} strokeWidth={2.800} strokeLinecap="round" />}
      <circle cy={36.500} r={4.800} fill={SKIN[(i * 5 + 1) % 6]} />
      <path d={i % 2 ? "M-5 38c-1-5.800 1.500-8 5-8s5.200 2 4.700 4.500c-2.800.5-5.700-.1-6.800-1.300-.4 2-1.400 3.400-2.900 4.800z" : "M-5.400 42c-1.300-8 .8-11.800 5.300-11.800s5.500 2.800 4.900 5.200c-3.200.3-5.300-.2-6.500-1.200.2 3.200-.9 6.100-3.700 7.800z"} fill={HAIR[(i * 7 + 2) % 6]} />
    </g>
  );
}

export const TowerRoof = () => <svg className="tower-roof" viewBox="0 0 360 46" aria-hidden><path d="M70 46V22h54v24M236 46V30h70v16" fill="var(--of-side)" /><path d="M78 28h38M78 34h38M78 40h38" stroke="var(--of-line)" strokeWidth={2} /><path d="M180 46V8" stroke="var(--of-line)" strokeWidth={3} /><path d="M181.500 8c10-4 16 5 27 1v13c-11 4-17-5-27-1z" fill="var(--accent)" /><path d="M246 30v-7a6 6 0 0 1 12 0v7M282 30l4-14h8l4 14" fill="var(--of-line)" /><path d="M0 40h360v6H0z" fill="var(--of-line)" /></svg>;

export const TowerLobby = () => <svg className="tower-lobby" viewBox="0 0 360 50" aria-hidden><path d="M8 0h344v44H8z" fill="var(--of-side)" /><path d="M26 10h96v34H26zM238 10h96v34h-96z" fill="var(--of-glass)" /><path d="M58 10v34M90 10v34M270 10v34M302 10v34" stroke="var(--of-side)" strokeWidth={3} /><path d="M146 44V8h68v36z" fill="var(--of-line)" /><path d="M151 44V13h27.500v31zM181.500 44V13H209v31z" fill="var(--of-glass)" /><path d="M136 8q44-15 88 0z" fill="var(--accent)" /><path d="M0 44h360v6H0z" fill="var(--of-ground)" /><path d="M10 44v-8M350 44v-8" stroke="var(--of-wood)" strokeWidth={3} /><circle cx={10} cy={30} r={10} fill="var(--green)" /><circle cx={350} cy={30} r={10} fill="var(--green)" /></svg>;
