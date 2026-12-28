import { useEffect, useState, type CSSProperties } from "react";
import { AVATAR_PARTS, type Avatar, type GameState } from "@b2b/engine";
import { Icon } from "../ui/Icon";
import { anyAvatar, avatarFor, Portrait, SWATCH } from "../ui/Portrait";
import "../css/avatar.css";

/** In version 0.62 a running game can change it too, because it was no choice before. From the next version on only a game without a chosen face can. */
const ANYTIME = true;
export const canChangeFace = (g: GameState): boolean => ANYTIME || !g.avatar;

const TABS: { id: string; label: string; icon: string; pics?: keyof Avatar; swatch?: "skin" | "tone" | "color" | "back" }[] = [
  { id: "hair", label: "Hair", icon: "scissors", pics: "hair", swatch: "tone" }, { id: "face", label: "Face", icon: "smile", swatch: "skin", pics: "glasses" }, { id: "beard", label: "Beard", icon: "person", pics: "beard" },
  { id: "clothes", label: "Clothes", icon: "suit", pics: "clothes", swatch: "color" }, { id: "back", label: "Behind", icon: "palette", swatch: "back" },
];
const NAMES: Partial<Record<keyof Avatar, string>> = { hair: "Haircut", glasses: "Glasses", beard: "Beard", clothes: "Clothes", skin: "Skin", tone: "Hair colour", color: "Colour", back: "Backdrop" };

/** Put your own face together: tap a part, and you see it at once. */
export function AvatarEditor({ name, from, onDone, onClose, title = "This is you" }: { name: string; from?: Avatar; onDone: (look: Avatar) => void; onClose: () => void; title?: string }) {
  const [look, set] = useState<Avatar>(() => from ?? avatarFor(name)), [tab, open] = useState(0), T = TABS[tab]!, pic = (x: Partial<Avatar>, size: number) => <Portrait name={name} role="player" size={size} look={{ ...look, ...x }} />;
  useEffect(() => { const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, [onClose]);
  return (
    <div className="av" role="dialog" aria-modal="true" aria-label={title}>
      <div className="av-top" style={{ "--b": SWATCH.back[look.back] } as CSSProperties}>
        <button className="mom-x av-x" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button><h2>{title}</h2>{pic({}, 208)}<b>{name}</b>
        <button className="av-dice" onClick={() => set(anyAvatar())}><Icon name="dice" size={22} />Surprise me</button>
      </div>
      <div className="av-tabs" role="tablist">{TABS.map((t, i) => <button key={t.id} role="tab" aria-selected={i === tab} className={i === tab ? "on" : ""} onClick={() => open(i)}><Icon name={t.icon} size={23} />{t.label}</button>)}</div>
      <div className="av-pick" key={T.id}>
        {T.swatch && <div className="av-dots" style={{ "--n": SWATCH[T.swatch].length === 8 ? 8 : 7 } as CSSProperties} role="radiogroup" aria-label={NAMES[T.swatch]}>{SWATCH[T.swatch].map((c, i) => <button key={c} role="radio" aria-checked={look[T.swatch!] === i} aria-label={`${NAMES[T.swatch!]} ${i + 1}`} className={look[T.swatch!] === i ? "on" : ""} style={{ "--c": c } as CSSProperties} onClick={() => set({ ...look, [T.swatch!]: i })} />)}</div>}
        {T.pics && <div className="av-grid" role="radiogroup" aria-label={NAMES[T.pics]}>{Array.from({ length: AVATAR_PARTS[T.pics] }, (_, i) => <button key={i} role="radio" aria-checked={look[T.pics!] === i} aria-label={`${NAMES[T.pics!]} ${i + 1}`} className={look[T.pics!] === i ? "on" : ""} onClick={() => set({ ...look, [T.pics!]: i })}>{pic({ [T.pics!]: i }, 66)}</button>)}</div>}
      </div>
      <footer><button className="btn primary" onClick={() => onDone(look)}>That's me</button></footer>
    </div>
  );
}
