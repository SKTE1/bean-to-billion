import { useId, type ReactNode } from "react";
import { KITS, type Kit, type Pattern } from "@b2b/engine";

/** The colours of a team: a badge and a shirt, both drawn from its kit. No real badge is copied. */

const GREY: Kit = { a: "#8b8b8b", b: "#dcdcdc", pattern: "plain" };
export const kitOf = (name: string, color?: string): Kit => KITS[name] ?? (color ? { a: color, b: "#ffffff", pattern: "plain" } : GREY);
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 165; };

/** The pattern on a square of 40 by 44, to be cut out. */
function Fill({ a, b, pattern }: Kit) {
  const over: Record<Pattern, ReactNode> = {
    plain: null,
    stripes: [4, 16, 28].map((x) => <rect key={x} x={x + 1} width="6.200" height="44" fill={b} />),
    hoops: [5, 17, 29, 41].map((y) => <rect key={y} y={y} width="40" height="6" fill={b} />),
    halves: <rect x="20" width="20" height="44" fill={b} />,
    sash: <path d="M-2 4L8-4 44 34v12h-4z" fill={b} />,
    squares: [0, 1, 2, 3].flatMap((y) => [0, 1].map((x) => <rect key={`${x}${y}`} x={x * 20 + (y % 2) * 10} y={y * 11} width="10" height="11" fill={b} />)),
    band: <rect x="13.500" width="13" height="44" fill={b} />,
    chest: <rect y="13" width="40" height="10" fill={b} />,
  };
  return <><rect width="40" height="44" fill={a} />{over[pattern]}</>;
}

const SHIELD = "M20 2c5 3 10.500 4 16 4v14c0 11-6.500 18-16 22C10.500 38 4 31 4 20V6c5.500 0 11-1 16-4z";
/** The badge of a club: a shield in its own colours. */
export function Crest({ name, color, size = 42 }: { name: string; color?: string; size?: number }) {
  const id = useId(), kit = kitOf(name, color), edge = light(kit.a) && (light(kit.b) || kit.pattern === "plain") ? "#3a3a3a" : light(kit.a) ? kit.b : "#ffffff";
  return (
    <svg className="sp-crest" viewBox="0 0 40 44" width={size} height={size} aria-hidden>
      <clipPath id={id}><path d={SHIELD} /></clipPath>
      <g clipPath={`url(#${id})`}><Fill {...kit} />{kit.pattern === "plain" && <path d="M4 6c5.500 0 11-1 16-4 5 3 10.500 4 16 4v7H4z" fill={kit.b} />}<path d="M20 0h20v44H20z" fill="#000" opacity=".1" /></g>
      <path d={SHIELD} fill="none" stroke="rgb(0 0 0 / .28)" strokeWidth="1.200" /><path d="M20 4.800c4.500 2.400 9 3.400 13.600 3.600V20c0 9.600-5.400 15.700-13.600 19.400C11.800 35.700 6.400 29.600 6.400 20V8.400C11 8.200 15.500 7.200 20 4.800z" fill="none" stroke={edge} strokeOpacity=".7" strokeWidth="1.100" />
    </svg>
  );
}

const SHIRT = "M13 4l-9 5-3.500 11 6.500 2.500 2-3V41h22V19.500l2 3 6.500-2.500L36 9l-9-5c-1.500 3-4 4.200-7 4.200S14.500 7 13 4z";
/** A shirt of the club. */
export function Shirt({ name, color, size = 40, faded }: { name: string; color?: string; size?: number; faded?: boolean }) {
  const id = useId(), kit = kitOf(name, color);
  return (
    <svg className={`sp-shirt ${faded ? "faded" : ""}`} viewBox="0 0 40 44" width={size} height={size * 1.1} aria-hidden>
      <clipPath id={id}><path d={SHIRT} /></clipPath>
      <g clipPath={`url(#${id})`}><Fill {...kit} /><path d="M0 0h9v44H0zM31 0h9v44h-9z" fill={kit.pattern === "plain" ? kit.a : kit.b} opacity={kit.pattern === "plain" ? 0 : 0.9} /><path d="M24 0h16v44H27z" fill="#000" opacity=".09" /></g>
      <path d={SHIRT} fill="none" stroke="rgb(0 0 0 / .32)" strokeWidth="1.200" strokeLinejoin="round" />
    </svg>
  );
}
