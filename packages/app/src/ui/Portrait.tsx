import { AVATAR_PARTS, MEN, type Avatar } from "@b2b/engine";

/**
 * Faces of the people in the game, drawn in code: always the same for the same name.
 * On a 64 × 64 field; the head stands around (32, 28).
 */

/** First names that may come with a beard or a moustache. Everybody else never gets one. */
const OLD = new Set(("Ahmed Anders Aurelio Bastian Ben Bram Bruno Cyrus Daniel Dario Diego Dmitri Emeric Emil Emre Farid Felix Gabriel Gideon Goran Gus Hamza Henrik Hiro Hugo Ivo Jonah Jonas Joost Julien Kaito Kenji Kenta Kofi Kwame " +
  "Leif Liam Lorcan Luca Lukas Malik Marco Marek Mateo Matteo Nikhil Nikolai Noah Olaf Oliver Olu Omar Oskar Owen Pascal Pieter Quentin Rafael Ravi Samuel Soren Sven Tariq Theo Tobias Tom Tomasz Tomás Umar Viktor Wes").split(" "));
/** People from before the long lists of names keep the face they had. */
const SMOOTH = new Set("Jun Hiroshi Min-jun Declan Lars Nikos Emeka Sami Baptiste Dirk Gustav Ibrahim Karim Marcus Simon Tiago Ruben Iker Callum Haruto Sota Lachlan Cooper Andre Paulo Eli".split(" "));
const BEARD = { has: (first: string) => OLD.has(first) || (MEN.has(first) && !SMOOTH.has(first)) };

/** [skin, shade of it, how dark the hair may be: number of colours from the start of HAIR] */
const SKIN = [["#fbdcc2", "#efbd9b", 10], ["#f6cda8", "#e5ab80", 9], ["#ecb98c", "#d6976a", 6], ["#d9a074", "#bd8055", 5], ["#bd8154", "#9f653d", 4], ["#96603c", "#7a4a2b", 3], ["#6f452b", "#57331e", 3]] as const;
const HAIR = ["#2b2523", "#3d2c26", "#59392a", "#7a4b30", "#94552f", "#b26a35", "#c98b4a", "#dbb067", "#e8cb8d", "#c5673a"] as const;
const GREY = ["#8f8b8a", "#c9c5c1"] as const;
const CLOTH = ["#5b86b3", "#3f928a", "#cb6d4d", "#8172bd", "#5c9a6c", "#c8688a", "#d6a043", "#5a6684"] as const;
const DOTS = (list: string) => list.split(" ").map((c) => { const [x, y, r] = c.split(",").map(Number) as [number, number, number]; return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`; }).join("");

/** Hair behind the head, hair over the forehead, and an optional light streak. All of them suit everybody. */
interface Hair { back?: string; front: string; shine?: string }
const HAIRS: Record<string, Hair> = {
  crop: { front: "M19.7 26c-1.5-9.5 3.8-15.5 12.3-15.5S45.8 16.5 44.3 26c-.7-3.8-2-6.2-3.9-7.3-4.9 1-11.9 1-16.8 0-1.9 1.1-3.2 3.5-3.9 7.3z", shine: "M25.5 14.6c2.6-1.7 6-2.2 9.2-1.7" },
  part: { front: "M19.6 27c-2-10.5 3.8-17 12.8-17 8.4 0 13.4 6 11.9 16.5-.7-3.2-1.8-5.3-3.3-6.5-6.3.2-11.4-1.3-15-4.7-1.7 3.5-4.8 5.6-6.4 11.7z", shine: "M29.5 13.2c3-.9 6.4-.4 8.9 1.5" },
  quiff: { front: "M19.8 26.5c-1.8-6.3-.2-10.5 2.8-12.7 1-4.5 7-7.3 13.2-5.7 5.9 1.5 10 7 8.5 18.2-.8-4-2.1-6.3-4.1-7.5-5 .5-10.2-.3-13.9-2.3-3 2.1-5 5-6.5 10z", shine: "M27 12.6c2.6-1.7 6.3-2 9.5-.6" },
  curls: { front: DOTS("22,18.5,4.6 26.3,13.8,5 32,12,5.3 37.7,13.8,5 42,18.5,4.6 20.6,23.5,3 43.4,23.5,3"), shine: "M28 11.4c1.4-1 3-1.3 4.6-1.2" },
  afro: { back: DOTS("32,21,17.5 19.5,25,7 44.5,25,7"), front: "M20.2 26c.6-6 4.2-9 11.8-9s11.2 3 11.8 9c2.6-10-3-15.5-11.8-15.5S17.6 16 20.2 26z", shine: "M24 9.8c2.4-1.9 5.3-2.8 8.3-2.8" },
  bob: { back: "M17.4 39.5C14.3 22 18.5 9 32 9s17.7 13 14.6 30.5c-2.6 1.6-6 1.7-8.6.5H26c-2.6 1.2-6 1.1-8.6-.5z", front: "M19.8 27c-1.3-10 4-15.8 12.2-15.8S45.5 17 44.2 27c-1.5-4.3-3.3-6.6-5.7-7.7-3.7 1.5-8.7 1.8-12.7.8-2.7 1.1-4.7 3.3-6 6.9z", shine: "M23.5 14.8c2.4-2.3 5.6-3.3 9-3.2" },
  long: { back: "M17 53C14.8 33 14 8.8 32 8.8S49.2 33 47 53c-3.7 1.7-7.4 1.5-9.5.4h-11C24.4 54.5 20.7 54.7 17 53z", front: "M19.5 28.5C17.6 17 23 10.3 32 10.3S46.4 17 44.5 28.5C42.6 21.5 38.3 16.7 32.8 14c-5.6 3-11.2 6.5-13.3 14.5z", shine: "M22.8 16.5c1.4-2.3 3.4-3.8 5.8-4.5" },
  waves: { back: "M18.5 51.5c-4.3-1.6-3.7-5.7-2.6-8.7-2.7-3-2.3-7.2-.4-9.7C13.7 20 19 8.8 32 8.8S50.3 20 48.5 33.1c1.9 2.5 2.3 6.7-.4 9.7 1.1 3 1.7 7.1-2.6 8.7-3 1.2-6 .5-8-.9h-11c-2 1.4-5 2.1-8 .9z", front: "M19.5 28C17.8 17 22.8 10.3 32 10.3S46.2 17 44.5 28c-1-5.2-3.2-8.2-6.2-10-5 .5-9.3-.8-12.1-3-1.8 3.5-5.4 6.5-6.7 13z", shine: "M30.5 12.5c3.2-.4 6.3.5 8.7 2.5" },
  bun: { back: DOTS("32,7.3,5.7"), front: "M19.9 26.5C18.7 16.5 23.7 11 32 11s13.3 5.5 12.1 15.5C42.7 20 39 16.6 32 16.6S21.3 20 19.9 26.5z", shine: "M29 5.2c1-1 2.4-1.5 4-1.4" },
  tail: { back: "M41.5 20.5c7 .5 10.3 6.5 9 14.5-.9 5.5-4.5 9-7.3 7.5 1.9-4.5 1.8-9-.7-13z", front: "M19.8 27c-1.6-10.5 3.7-16 12.4-16S45.7 16.5 44.2 26.5c-1.8-6-5.4-8.6-10.2-9.3-5.5 1.3-11.7 3.3-14.2 9.8z", shine: "M27 13.9c2.2-1.2 5-1.6 7.5-1.3" },
  locs: { back: "M18.3 20h4v24.5a2 2 0 0 1-4 0zM41.7 20h4v24.5a2 2 0 0 1-4 0zM15 23h3.7v17.5a1.9 1.9 0 0 1-3.7 0zM45.3 23H49v17.5a1.9 1.9 0 0 1-3.7 0zM22 24h20v20a2 2 0 0 1-4 0h-12a2 2 0 0 1-4 0z", front: "M18.5 27C16 16.5 21.7 9.5 32 9.5S48 16.5 45.5 27c-1.3-4-2.7-6.3-4.3-7.6l-2.1 1.5-2.4-2.2-2.4 2.2L32 18.7l-2.3 2.2-2.4-2.2-2.4 2.2-2.1-1.5c-1.6 1.3-3 3.6-4.3 7.6z", shine: "M25 13.5c2-1.4 4.3-2 6.8-2" },
  pixie: { front: "M19.2 29.5C16.5 17 22 9.8 32.2 9.8c10 0 15 6.7 12.6 19.2-.6-3.5-1.6-5.9-3-7.4-2.9.7-6-.1-8.3-1.7-3 1.8-7 2.2-10.3 1.2-1.7 1.9-3 4.5-4 8.4z", shine: "M24.6 14.7c2.4-2 5.3-2.8 8.4-2.6" },
  mop: { back: "M18 36c-3-4-3-9-1.2-13C17.5 13.5 23 9 32 9s14.5 4.5 15.2 14c1.8 4 1.8 9-1.2 13-1.5.7-2.7.6-3.5 0h-21c-.8.6-2 .7-3.5 0z", front: "M19.7 28c-2-9.5 1.5-14.5 4.8-16 4-2.5 11.5-2.5 15.2.2 3.7 1.8 6.6 6.8 4.6 15.8-1-3.7-2.3-6-4.3-7.3-2 1-4.5.9-6.5-.4-2.4 1.8-5.9 2-8.3.7-2.5 1-4.3 3.3-5.5 7z", shine: "M25.5 13.3c2.3-1.3 5-1.8 7.7-1.5" },
  buzz: { front: "M20.3 25c-.5-8.5 4.2-13.2 11.7-13.2S44.2 16.5 43.7 25c-1.9-5.2-5.6-7.5-11.7-7.5S22.2 19.8 20.3 25z" },
  bald: { front: "M19.9 30c-1.6-2.3-1.8-5.5-.4-8.3 1.2 2.4 1.3 5.4.4 8.3zM44.1 30c1.6-2.3 1.8-5.5.4-8.3-1.2 2.4-1.3 5.4-.4 8.3z" },
};
const SHORT = ["crop", "part", "quiff", "curls", "crop", "part", "mop", "afro", "locs", "buzz", "bald", "quiff"], ANY = ["pixie", "bob", "long", "waves", "bun", "tail", "locs", "curls", "afro", "part", "mop", "long", "bob"];

type Outfit = "shirt" | "chef" | "apron" | "suit" | "robe" | "coat" | "blazer" | "roll" | "hoodie" | "jacket" | "shawl";
/** Clothes and colour of the backdrop by job; unknown jobs get everyday clothes. */
const ROLES: Record<string, [Outfit, string]> = {
  manager: ["shirt", "gold"], staff: ["apron", "caramel"], barista: ["apron", "caramel"], chef: ["chef", "rose"], banker: ["suit", "blue"], lawyer: ["robe", "violet"], counsel: ["robe", "violet"], gc: ["robe", "violet"], rep: ["blazer", "violet"],
  scientist: ["coat", "teal"], researcher: ["coat", "teal"], executive: ["blazer", "gold"], cfo: ["blazer", "blue"], coo: ["blazer", "teal"], cmo: ["blazer", "rose"], chro: ["blazer", "green"], cto: ["blazer", "violet"], director: ["blazer", "gold"],
  growth: ["blazer", "green"], investor: ["roll", "green"], founder: ["hoodie", "violet"], player: ["jacket", "accent"], mentor: ["shawl", "butter"],
};
const BODY = "M5 65c.6-10 8.5-15 19.5-17 1.8 3.3 4.5 5 7.5 5s5.7-1.7 7.5-5c11 2 18.9 7 19.5 17z";

/** `own`: somebody chose the colour, so it goes on what everybody sees. */
function Clothes({ kind, main, skin, own }: { kind: Outfit; main: string; skin: string; own?: boolean }) {
  const white = "#fdf6ea", dark = "#333a52", v = "M24.5 48 32 60l7.5-12-3-1.5h-9z";
  const line = (d: string, c: string, w = 1.2) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  switch (kind) {
    case "chef": return <><path d={BODY} fill={white} /><path d="M32 53v12M25 58h.01M25 62h.01M39 58h.01M39 62h.01" stroke="#c9bda9" strokeWidth={2} strokeLinecap="round" /><path d="M23.5 47.5c5 4 12 4 17 0l1 3.5c-6 4-13 4-19 0zM30 52.5h4l2 5.5-4-1.8-4 1.8z" fill="#cb5a41" /></>;
    case "apron": return <><path d={BODY} fill={main} />{line("M22.5 49 24 57M41.5 49 40 57", "#5a3a28", 2.2)}<path d="M21 56.5c7 1.5 15 1.5 22 0V65H21z" fill="#5a3a28" /><path d="M29 61.2a3.2 2.2-30 0 1 6 0" fill="none" stroke="#f2c98a" strokeWidth={1.3} /></>;
    case "suit": return <><path d={BODY} fill={own ? `color-mix(in srgb, ${main} 58%, ${dark})` : dark} /><path d={v} fill={white} /><path d="M30.2 52h3.6l1 9-2.8 4-2.8-4z" fill={main} />{line("M24.5 48 28 60l4 5M39.5 48 36 60l-4 5", "#1f2438")}</>;
    case "robe": return <><path d={BODY} fill="#2f3040" /><path d="M23.8 47.5c5 4.5 11.4 4.5 16.4 0l1.3 3.7c-6 4-13 4-19 0z" fill={white} /><path d="M29 53h2.6l-.8 9h-3.3zM35 53h-2.6l.8 9h3.3z" fill={white} /></>;
    case "coat": return <><path d={BODY} fill={white} /><path d="M25 48.3 32 58l7-9.7-2.5-1.8h-9z" fill={main} />{line("M24.8 48.2 27.5 58l4.5 7M39.2 48.2 36.5 58 32 65M43 58.5v4M45.5 58.5v4", "#c9bda9", 1.4)}</>;
    case "blazer": return <><path d={BODY} fill={main} /><path d={v} fill={white} />{line("M24.5 48l2.8 9.5L32 62M39.5 48l-2.8 9.5L32 62", "rgba(30,20,20,.35)", 1.5)}</>;
    case "roll": return <><path d={BODY} fill={own ? main : "#b98a58"} /><path d="M25.5 43.5h13V50c1 3-2 15-6.5 15s-7.5-12-6.5-15z" fill={dark} />{line("M24.3 48.5 28 65M39.7 48.5 36 65", "rgba(30,20,20,.3)", 1.5)}</>;
    case "hoodie": return <><path d={BODY} fill={main} /><path d="M20.5 49.5c3-3.5 5-4 7-3.5 1 3 2.5 4.5 4.5 4.5s3.5-1.5 4.5-4.5c2-.5 4 0 7 3.5-2 5-7 7.5-11.5 7.5s-9.5-2.5-11.5-7.5z" fill="rgba(30,20,20,.22)" />{line("M28.5 55.5v5M35.5 55.5v5", white, 1.4)}</>;
    case "jacket": return <><path d={BODY} fill={own ? main : "#a8432f"} /><path d="M24.5 48c1 7 3 12 7.5 17 4.5-5 6.5-10 7.5-17l-3-1.5h-9z" fill="#fbe6c4" /><path d="M42.5 57.5a2.6 1.9-50 1 0 3.3-4 2.6 1.9-50 1 0-3.3 4z" fill="#f2c14e" /></>;
    case "shawl": return <><path d={BODY} fill={own ? main : "#3f8a80"} /><path d="M14 53c6-4.5 11-5.5 13-5.5 1.5 3 3 4.5 5 4.5s3.5-1.5 5-4.5c2 0 7 1 13 5.5-3 5.5-10 9.5-18 9.5S17 58.5 14 53z" fill="#d9694c" />{line("M20 55.5c3.5 2.5 7.5 3.8 12 3.8s8.5-1.3 12-3.8", "#f4c37d", 1.4)}</>;
    default: return <><path d={BODY} fill={main} /><path d="M24.3 47.5 32 55l7.7-7.5 1.3 5-5.5 4L32 55l-3.5 1.5-5.5-4z" fill={white} /><path d="M27 47h10l-5 6.5z" fill={skin} /></>;
  }
}

/** Everything about a face that can be drawn. */
interface Face { skin: string; shade: string; hair: string; brow: string; style: Hair; buzz: boolean; kind: Outfit; tone: string; main: string; /** 0 a full beard, 1 with a moustache, 2 only the chin, 3 only the moustache, more: nothing. */ beard: number; /** 0 round, 1 square, more: none. */ glasses: number; mouth: number; own?: boolean }

/** What you can choose for yourself: the pictures and colours behind the numbers of an `Avatar`. */
const STYLES = Object.keys(HAIRS), WEAR: Outfit[] = ["jacket", "blazer", "suit", "shirt", "roll", "hoodie", "shawl", "apron"], BACKS = ["accent", "gold", "blue", "teal", "violet", "green", "rose", "butter"], TONES = [...HAIR, ...GREY, "#7a55b5", "#2f8f8a"], BEARDS = [9, 0, 1, 2, 3], GLASSES = [9, 0, 1];
export const SWATCH = { skin: SKIN.map((s) => s[0]), tone: TONES, color: CLOTH as readonly string[], back: BACKS.map((b) => `var(--${b})`) };
const chosen = (a: Avatar): Face => { const [skin, shade] = SKIN[a.skin] ?? SKIN[0], hair = TONES[a.tone] ?? HAIR[0], id = STYLES[a.hair] ?? "crop"; return { skin, shade, hair, brow: a.tone === 10 || a.tone === 11 ? "#8b8078" : hair, style: HAIRS[id]!, buzz: id === "buzz", kind: WEAR[a.clothes] ?? "jacket", tone: BACKS[a.back] ?? "accent", main: CLOTH[a.color] ?? CLOTH[0], beard: BEARDS[a.beard] ?? 9, glasses: GLASSES[a.glasses] ?? 9, mouth: 1, own: true }; };

const hashOf = (name: string) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0; /** A number below n; every question gets an answer of its own. */ return (n: number, q: number) => (Math.imul(h ^ Math.imul(q + 1, 2654435761), 2246822519) >>> 9) % n; };
/** The face that goes with a name, always the same one. */
function faceOf(name: string, role: string): Face {
  const pick = hashOf(name), mentor = role === "mentor", beardy = BEARD.has(name.split(/\s+/)[0]!), old = mentor || role !== "player" && pick(100, 1) < (/^(director|banker|lawyer|investor|executive)$/.test(role) ? 32 : 9);
  const [skin, shade, tones] = SKIN[mentor ? 4 : pick(SKIN.length, 2)]!, hair = old ? GREY[mentor ? 1 : pick(2, 3)]! : HAIR[pick(tones, 3)]!, id = mentor ? "bun" : (beardy ? SHORT : ANY)[pick((beardy ? SHORT : ANY).length, 4)]!;
  const [kind, tone] = ROLES[role] ?? ["shirt", ["blue", "teal", "violet", "green", "rose", "gold"][pick(6, 5)]!];
  return { skin, shade, hair, brow: old ? "#8b8078" : hair, style: HAIRS[id]!, buzz: id === "buzz", kind, tone, main: mentor ? CLOTH[1] : CLOTH[pick(CLOTH.length, 9)]!, beard: beardy ? pick(10, 6) : 9, glasses: mentor ? 9 : pick(11, 7), mouth: pick(4, 8) };
}
/** The face you had until now, as a first choice to change. */
export function avatarFor(name: string): Avatar {
  const pick = hashOf(name), beardy = BEARD.has(name.split(/\s+/)[0]!), skin = pick(SKIN.length, 2), beard = beardy ? pick(10, 6) : 9, glasses = pick(11, 7), list = beardy ? SHORT : ANY;
  return { skin, hair: STYLES.indexOf(list[pick(list.length, 4)]!), tone: pick(SKIN[skin]![2], 3), beard: Math.max(0, BEARDS.indexOf(beard)), glasses: Math.max(0, GLASSES.indexOf(glasses)), clothes: 0, color: 2, back: 0 };
}
export const anyAvatar = (): Avatar => Object.fromEntries((Object.entries(AVATAR_PARTS) as [keyof Avatar, number][]).map(([k, n]) => [k, k === "beard" || k === "glasses" ? (Math.random() < 0.55 ? 0 : Math.floor(Math.random() * n)) : k === "tone" ? Math.floor(Math.random() * (Math.random() < 0.9 ? 10 : n)) : Math.floor(Math.random() * n)])) as unknown as Avatar;

/** The face of a person in the game. `role` is the job ("manager", "cfo", "chef", "banker"…) and sets clothes and backdrop. `look`: a face somebody chose. */
export function Portrait({ name, size = 44, role = "", className = "", look }: { name: string; size?: number; role?: string; className?: string; look?: Avatar }) {
  const { skin, shade, hair, brow, style, buzz, kind, tone, main, beard, glasses, mouth, own } = look ? chosen(look) : faceOf(name, role), hat = kind === "chef";
  const face = "M20.3 25.5C20.3 17.3 25 12.5 32 12.5s11.7 4.8 11.7 13c0 9.5-5 16.5-11.7 16.5S20.3 35 20.3 25.5z";
  return (
    <span className={`portrait ${className}`} data-role={role || undefined} style={{ width: size, height: size, background: `color-mix(in srgb, var(--${tone}) var(--face-mix, 34%), var(--surface))` }} aria-hidden>
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <g transform={hat ? "translate(1.9 5.5) scale(.94)" : "translate(0 1.5)"}>
          {style.back && <path d={style.back} fill={hair} />}
          <path d="M26.5 36h11v11.5c0 3-2.3 5.5-5.5 5.5s-5.5-2.5-5.5-5.5z" fill={skin} />
          <path d="M26.5 39v3.8c3.3 2.3 7.7 2.3 11 0V39z" fill={shade} />
          <Clothes kind={kind} main={main} skin={skin} own={own} />
          <path d={DOTS("20.3,28.6,2.9 43.7,28.6,2.9")} fill={shade} />
          <path d={face} fill={skin} />
          <path d={DOTS("25,33.2,2.5 39,33.2,2.5")} fill="#e2604a" opacity={0.2} />
          {beard < 2 && <path d="M20.6 28.5c.2 8.8 4.9 14.5 11.4 14.5s11.2-5.7 11.4-14.5c-1.1 3.7-2.7 5.6-5 5.9-1.9-1.5-4-1.9-6.4-1.9s-4.5.4-6.4 1.9c-2.3-.3-3.9-2.2-5-5.9z" fill={hair} />}
          {beard === 2 && <path d="M28.3 39.2c0-1.2 7.4-1.2 7.4 0 0 2.8-1.5 4.6-3.7 4.6s-3.7-1.8-3.7-4.6z" fill={hair} />}
          <path d="M27 37c3 2.7 7 2.7 10 0" fill="none" stroke={beard < 2 ? "#fbe3d3" : "#9b3f35"} strokeWidth={1.5} strokeLinecap="round" />
          {mouth === 0 && beard > 2 && <path d="M27.3 36.3h9.4c-.4 2.9-2.2 4.4-4.7 4.4s-4.3-1.5-4.7-4.4z" fill="#fffaf3" stroke="#9b3f35" strokeWidth={1.1} strokeLinejoin="round" />}
          {(beard === 1 || beard === 3 || beard === 2) && <path d="M26.3 35.3c1.3-2.2 4-2.7 5.7-1.5 1.7-1.2 4.4-.7 5.7 1.5-2 .8-4.1.8-5.7 0-1.6.8-3.7.8-5.7 0z" fill={hair} />}
          <path d="M31.2 31.7c.5.7 1.3.7 1.9.1" fill="none" stroke={shade} strokeWidth={1.5} strokeLinecap="round" />
          <path d={DOTS("26.9,28,1.75 37.1,28,1.75")} fill="#2b211d" />
          <path d={DOTS("27.5,27.4,.55 37.7,27.4,.55")} fill="#fffaf3" />
          <path d="M24.3 24.5c1.5-1.2 3.5-1.3 5.1-.5M34.6 24c1.6-.8 3.6-.7 5.1.5" fill="none" stroke={brow} strokeWidth={1.5} strokeLinecap="round" />
          <path d={style.front} fill={hair} opacity={buzz ? 0.72 : 1} />
          {style.shine && <path d={style.shine} fill="none" stroke="#fff" opacity={0.22} strokeWidth={1.7} strokeLinecap="round" />}
          {glasses < 2 && <><path d={glasses ? "M22.4 25.3h8.2v4.4a3 3 0 0 1-3 3h-2.2a3 3 0 0 1-3-3zM33.4 25.3h8.2v4.4a3 3 0 0 1-3 3h-2.2a3 3 0 0 1-3-3z" : DOTS("26.7,28.3,4.3 37.3,28.3,4.3")} fill="rgba(255,255,255,.22)" stroke="#3a2c27" strokeWidth={1.3} /><path d="M30.8 27.7c.8-.5 1.6-.5 2.4 0" fill="none" stroke="#3a2c27" strokeWidth={1.3} /></>}
          {hat && <><path d="M21.5 16.5v-5C16 11 14.8 4 20 2.4 21.7-1.5 28-3 31-.5c3.5-2.5 10-1.3 11.7 2.9C48.5 3.8 47.7 11 42.5 11.5v5c-6 2-15 2-21 0z" fill="#fffaf0" /><path d="M21.5 12.5c6 2 15 2 21 0v4c-6 2-15 2-21 0z" fill="#ece0cc" /></>}
        </g>
      </svg>
    </span>
  );
}
