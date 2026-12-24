import { Icon, IconTile, iconFor, type Tone } from "./Icon";

const PICTURE = /(?:\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*)(?:\u200D\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*)*/gu;

/** Splits "🎉 You open!" into the leading emoji and the rest, for rows that show the picture themselves. */
export function splitLead(text: string): { lead: string | null; rest: string } {
  const m = new RegExp(`^\\s*(${PICTURE.source})\\s*`, "u").exec(text);
  return m && iconFor(m[1]!) ? { lead: m[1]!, rest: text.slice(m[0].length) } : { lead: null, rest: text };
}

/** Text with our icons in place of the emoji in it. */
const inline = (text: string, size: number) => {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(PICTURE)) {
    if (!iconFor(m[0])) continue;
    out.push(text.slice(at, m.index), <Icon key={m.index} name={m[0]} size={size} />);
    at = m.index + m[0].length;
  }
  return [...out, text.slice(at)];
};

/**
 * A text of the engine in our own look. `lead` says what happens to an emoji at the start:
 * "icon" keeps it in the line, "tile" puts it on a small tile beside the text, "none" leaves it out.
 */
export function Rich({ text, lead = "icon", size = 17, tone, fallback }: { text: string; lead?: "icon" | "tile" | "none"; size?: number; tone?: Tone; /** Icon of the tile when the text has none. */ fallback?: string }) {
  if (lead === "icon") return <>{inline(text, size)}</>;
  const { lead: first, rest } = splitLead(text), name = first ?? fallback;
  if (lead === "none" || !name) return <>{inline(rest, size)}</>;
  return <span className="rich"><IconTile name={name} size={Math.round(size * 1.8)} tone={tone} /><span>{inline(rest, size)}</span></span>;
}
