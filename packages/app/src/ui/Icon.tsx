import { ART, EMOJI, type IconArt, type IconName } from "./iconArt";

export type { IconName };
/** Every icon we can draw. */
export const ICONS = Object.keys(ART) as IconName[];
export const isIcon = (n: string): n is IconName => Object.hasOwn(ART, n);

/** Without the invisible extras of an emoji: "coloured" marks and skin tones. */
const plain = (e: string) => e.replace(/[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, "");

/** The icon for a name or an emoji. For a person with a job (woman + microscope) the job counts. */
export function iconFor(name: string): IconName | null {
  if (isIcon(name)) return name;
  const e = plain(name);
  return EMOJI[e] ?? EMOJI[e.split("\u200D").at(-1)!] ?? null;
}

/**
 * One of our icons, in the colour of the text plus one soft warm fill (`--ico-soft`).
 * `name` is a name from iconArt.ts or an emoji of the engine; what we have no drawing for (flags) is printed as it is.
 */
export function Icon({ name, size = 22, className = "" }: { name: IconName | (string & {}); size?: number; className?: string }) {
  const id = iconFor(name);
  if (!id && /^[a-z]/i.test(name)) return <Icon name="more" size={size} className={className} />; // a name we have no drawing for: never print the word
  if (!id) return <span className={`ico ${className}`} style={{ fontSize: size * 0.82, width: size, height: size }} aria-hidden>{name}</span>;
  const a: IconArt = ART[id];
  return (
    <svg className={`ico ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={a.w ?? 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g transform={a.rot ? `rotate(${a.rot} 12 12)` : undefined}>
        {a.s && <path d={a.s} className="ico-soft" stroke="none" />}
        {a.b && <path d={a.b} className="ico-soft" />}
        {a.l && <path d={a.l} />}
        {a.d && <path d={a.d} fill="currentColor" stroke="none" />}
      </g>
    </svg>
  );
}

/** Colours a tile can have; each is a variable in styles.css. */
export type Tone = "accent" | "gold" | "blue" | "teal" | "violet" | "green" | "rose" | "pos" | "neg" | "muted";

/** An icon on a small rounded tile, for the start of a row or a title. */
export function IconTile({ name, size = 40, tone = "accent", className = "" }: { name: IconName | (string & {}); size?: number; tone?: Tone; className?: string }) {
  return <span className={`ico-tile t-${tone} ${className}`} style={{ width: size, height: size }} aria-hidden><Icon name={name} size={Math.round(size * 0.58)} /></span>;
}
