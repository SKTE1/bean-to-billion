import { useEffect, useRef } from "react";
import { INSOLVENCY_WEEKS, partsAhead } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Road } from "./NewPart";
import { SheetBar } from "./SheetBar";
import "../css/guide.css";

const STEPS: [icon: string, tone: Tone, title: string, text: string][] = [
  ["key", "green", "Rent a café", "Green keys on the map are empty shops. The page shows what a café there could earn."],
  ["barista", "rose", "Hire people", "Without baristas your guests walk out again."],
  ["play", "accent", "Play a week", "Tap Next week. Nothing happens before you do, so take your time."],
  ["chart", "blue", "Read your week", "Profit is what is left after beans, wages and rent. The first weeks are often red."],
  ["up", "gold", "Grow", "Save up for the next café. Later you hire people who run things for you."],
];
const SCREEN: [icon: string, title: string, text: string][] = [
  ["person", "Your face", "What you are worth"], ["wallet", "The amount next to it", "Your money, and where it came from"], ["play", "Next week", "Play one week. A number means: something waits for you"],
  ["building", "Your office", "Your desk shows what needs you today"], ["pin", "The city name", "Your cities, and opening a new one"], ["filter", "The sliders", "Find one kind of place on the map"],
];

/** The whole game on one page, for whoever never played it. Opens from the title, the settings and the list next to the map. */
export function HowTo() {
  const game = useApp((s) => s.game), playing = useApp((s) => s.screen === "game"), at = useApp((s) => s.how), set = useApp((s) => s.setHow), road = useRef<HTMLHeadingElement>(null), close = () => set(null);
  useEffect(() => { if (at === "road") road.current?.scrollIntoView({ block: "start" }); }, [at]);
  if (!at) return null;
  return (
    <div className="sheet-backdrop how-back" onClick={close}>
      <div className="sheet how" role="dialog" aria-modal="true" aria-label="How to play" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="How to play" onClose={close} />
        <div className="rosa"><Portrait name="Rosa" role="mentor" size={54} /><p>You start with one café and try to end with a billion. Five things, over and over:</p></div>
        <ol className="card how-steps">{STEPS.map(([icon, tone, title, text], i) => <li key={title}><IconTile name={icon} tone={tone} size={46} /><span><b>{i + 1}. {title}</b><small>{text}</small></span></li>)}</ol>
        <h3>On the screen</h3>
        <div className="how-screen">{SCREEN.map(([icon, title, text]) => <div key={title} className="card"><Icon name={icon} size={24} /><b>{title}</b><small>{text}</small></div>)}</div>
        {playing && game && partsAhead(game).length > 0 && <><h3 ref={road}>What still comes</h3><Road game={game} /></>}
        <h3>Good to know</h3>
        <div className="card how-steps">
          <div><IconTile name="bank" tone="blue" size={42} /><span><b>Nobody borrows for you</b><small>Is your money below zero? Go to the bank or sell something. After {INSOLVENCY_WEEKS} weeks below zero the game is over.</small></span></div>
          <div><IconTile name="safe" tone="teal" size={42} /><span><b>The game saves itself</b><small>On this phone, one game at a time. A new game replaces the old one.</small></span></div>
        </div>
        <div className="sheet-foot"><button className="btn primary" onClick={close}>{playing ? "Back to the city" : "Got it"}</button></div>
      </div>
    </div>
  );
}
