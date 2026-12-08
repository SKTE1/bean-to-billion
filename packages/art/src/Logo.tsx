import { palette as p } from "./palette";

/** Bean-to-Billion mark: a coffee cup whose steam forms a rising chart line. */
export function LogoMark({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" role="img" aria-label="Bean to Billion">
      <rect x="0" y="0" width="96" height="96" rx="22" fill={p.roast} />
      <ellipse cx="48" cy="78" rx="30" ry="6" fill={p.espresso} opacity="0.5" />
      <path d="M22 44 h44 v14 a20 20 0 0 1 -20 20 h-4 a20 20 0 0 1 -20 -20 z" fill={p.foam} />
      <path d="M66 48 h4 a8 8 0 0 1 0 16 h-5" fill="none" stroke={p.foam} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="44" cy="44" rx="22" ry="5" fill={p.mocha} />
      <polyline points="28,34 38,26 46,30 58,14" fill="none" stroke={p.butter} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points="58,8 66,16 56,18" fill={p.butter} />
    </svg>
  );
}
