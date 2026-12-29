import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { WeekReport } from "@b2b/engine";
import { useApp } from "../store";
import { LONG, STEPS, alarm, guideStep, type Step } from "../lib/guide";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import "../css/guide.css";
import "../css/moments.css";

const useSeen = () => { const seen = useApp((s) => s.seen), seed = useApp((s) => s.game?.seed); return (id: string) => seen.includes(`${id}${seed ?? ""}`); };

/** The step a beginner is at, or null when there is no guide (any more). */
export function useStep(): Step | null {
  const game = useApp((s) => s.game), pending = useApp((s) => s.pending), list = useApp((s) => s.seen), on = useApp((s) => s.mentorOn), seen = useSeen();
  return useMemo(() => (game && on ? guideStep(game, pending, seen) : null), [game, pending, list, on]);
}

/** Rosa says something short, on any page. */
export const Rosa = ({ children }: { children: ReactNode }) => <div className="rosa"><Portrait name="Rosa" role="mentor" size={42} /><p>{children}</p></div>;

/** What was on the map last: a long step goes to the corner after its first week, unless you open it again. */
let last = { key: "", week: 0, open: null as boolean | null };

/** Rosa walks along on the map: one thing to do at a time, until there are two cafés. */
export function Coach() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), see = useApp((s) => s.see), step = useStep(), seen = useSeen(), [, again] = useState(0);
  const hello = !!game.parts && game.week === 0 && !Object.keys(game.shops).length && !seen("hello");
  if (hello) return <Welcome />;
  if (!step) return null;
  // Something goes wrong: that comes first.
  const tip = step.id === "rent" || step.id === "hire" ? null : alarm(game), warn = tip && !seen(tip.id) ? tip : null;
  const key = `${game.seed}${warn?.id ?? step.id}`;
  if (last.key !== key) last = { key, week: game.week, open: null };
  const big = last.open ?? (!!warn || !LONG.includes(step.id) || last.week === game.week), show = (on: boolean) => { last.open = on; again((n) => n + 1); };
  if (!big) return (
    <button className="coach-chip" onClick={() => show(true)} aria-label={`Rosa: ${step.title}`}>
      <Portrait name="Rosa" role="mentor" size={44} /><span><b>{step.title}</b>{step.meter && <i><u style={{ width: `${Math.max(4, Math.min(100, step.meter.share * 100))}%` }} /></i>}</span>
    </button>
  );
  const end = step.id === "end", away = () => (warn ? see(warn.id) : end ? see("guide") : show(false));
  return (
    <section className={`coach ${warn ? "alarm" : ""}`} key={key} aria-label="Rosa, your mentor">
      <Portrait name="Rosa" role="mentor" size={56} />
      <div>
        <small>{warn ? "Rosa" : <>{Array.from({ length: STEPS }, (_, i) => <i key={i} className={i + 1 < step.no || end ? "done" : i + 1 === step.no ? "on" : ""} />)}<span className="sr">Step {step.no} of {STEPS}</span></>}</small>
        <b>{(warn ?? step).title}</b>
        <p>{(warn ?? step).text}</p>
        {!warn && step.meter && <div className="coach-meter"><i><u style={{ width: `${Math.max(3, Math.min(100, step.meter.share * 100))}%` }} /></i><span><em>{step.meter.left}</em><em>{step.meter.right}</em></span></div>}
        {warn ? <button className="btn primary small" onClick={() => { see(warn.id); open(warn.place); }}>{warn.label}</button>
          : end ? <button className="btn primary small" onClick={() => see("guide")}>Let me play</button>
          : step.go ? <button className="btn primary small" onClick={() => open(step.go!.place)}>{step.go.label}</button> : null}
      </div>
      <button className="coach-x" onClick={away} aria-label="Put away"><Icon name="close" size={16} /></button>
    </section>
  );
}

/** The very first thing somebody sees: what kind of game this is, in three lines. */
function Welcome() {
  const game = useApp((s) => s.game)!, see = useApp((s) => s.see), mentor = useApp((s) => s.setMentor), go = (on: boolean) => { mentor(on); see("hello"); };
  return (
    <div className="mom mom-hello" role="dialog" aria-modal="true" aria-label="Welcome">
      <div className="mom-card">
        <span className="hello-face"><Portrait name="Rosa" role="mentor" size={104} /></span>
        <h2>Hello {game.playerName}, I am Rosa</h2>
        <p>I ran cafés for thirty years. Now it is your turn.</p>
        <div className="hello-three">
          <div><Icon name="cup" size={30} /><span><b>Start with one café</b><small>You have $60,000 of savings</small></span></div>
          <div><Icon name="calendar" size={30} /><span><b>Play week by week</b><small>Take all the time you want in between</small></span></div>
          <div><Icon name="up" size={30} /><span><b>Grow into something big</b><small>New things appear when you are ready</small></span></div>
        </div>
        <button className="btn primary" onClick={() => go(true)}>Show me how</button>
        <button className="btn ghost" onClick={() => go(false)}>I know how it works</button>
      </div>
    </div>
  );
}

/** Under the result of the first weeks: how to read it. */
export function FirstWeeks({ report }: { report: WeekReport }) {
  const game = useApp((s) => s.game)!, step = useStep(), shops = Object.values(game.shops), s = shops[0];
  if (!step || shops.length > 1 || !s) return null;
  const weeks = s.history.length;
  const say = !weeks ? (s.weeksUntilOpen > 0 ? "The builders are at work, and you pay rent already. That is normal: a red week, and no guests yet." : "Almost there. Next week the doors open, and the people you hired start.")
    : weeks === 1 ? <>Your first guests! <b>Profit</b> is what is left of the sales after beans, wages and rent.</>
    : weeks === 2 ? (report.netProfit < 0 ? "Still red? Give it time. Every week more people know your café." : "Every week more people know your café, so this should still grow.")
    : weeks === 4 ? <>Curious where the money goes? Tap <b>All the numbers</b>.</> : null;
  return say && <Rosa>{say}</Rosa>;
}

/** Going into your café for the first time counts as having looked. */
export function useLooked(shopOpen: boolean): boolean {
  const see = useApp((s) => s.see), seen = useSeen(), step = useStep(), [first] = useState(() => shopOpen && step?.id === "look" && !seen("look"));
  useEffect(() => { if (first) see("look"); }, [first]);
  return first;
}
