import { useEffect, useRef, useState } from "react";
import { CROWN_ROUNDS, FRONTS, crownLeft, crownStakes, crownVoteNow, foeWorth, netWorth, voteChance, winVote, type CrownRow, type CrownState, type FrontId } from "@b2b/engine";
import { pct } from "../lib/format";
import { usdShort } from "../places/parts";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { Confetti } from "./Confetti";
import "../css/moments.css";
import "../css/crown.css";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const first = (name: string) => name.split(" ")[0]!;
/** What you put away: it waits as a button on the map. */
let away = "";
/** Show it again, whatever was put away. */
export const crownBack = () => { away = ""; };
const keyOf = (C: CrownState, vote: boolean) => `${C.from}:${C.phase}:${C.round}:${C.fresh ? "f" : ""}${vote ? "v" : ""}`;

/** The two of you, with the crown in the middle: it leans to whoever is ahead. */
export function CrownFaces({ C, lean = 0, size = 84 }: { C: CrownState; /** −1 (theirs) to 1 (yours). */ lean?: number; size?: number }) {
  return (
    <div className="cr-faces">
      <span><You size={size} /><b>You</b></span>
      <i style={{ translate: `${-lean * 26}px 0`, rotate: `${-lean * 14}deg` }}><Icon name="crown" size={46} /></i>
      <span><Portrait name={C.foe!.name} role="investor" size={size} /><b>{C.foe!.name}</b></span>
    </div>
  );
}
/** Where a front stands: seven places between the two of you. Yours is on the left, like your face. */
export function Tug({ at, from }: { at: number; from?: number }) {
  return <span className="cr-tug" role="img" aria-label={at === 0 ? "Level" : `${Math.abs(at)} of 3 ${at > 0 ? "yours" : "theirs"}`}>{[3, 2, 1, 0, -1, -2, -3].map((n) => <u key={n} className={n === 0 ? "mid" : at > 0 && n > 0 && n <= at ? "you" : at < 0 && n < 0 && n >= at ? "them" : ""} />)}<i className={at > 0 ? "you" : at < 0 ? "them" : ""} style={{ left: `${((3 - at) / 6) * 100}%`, ["--from" as string]: `${((3 - (from ?? at)) / 6) * 100}%` }} /></span>;
}
export const Dots = ({ n, them }: { n: number; them?: boolean }) => <span className={`cr-dots ${them ? "them" : ""}`} aria-label={`${n} teams`}>{n === 0 ? <em>none</em> : Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;

/** How a round went, front by front. */
function Round({ C, onDone }: { C: CrownState; onDone: () => void }) {
  const l = C.log.at(-1)!, [n, set] = useState(calm() ? 99 : 0), game = useApp((s) => s.game)!, all = n >= l.rows.length, net = l.rows.reduce((a, r) => a + r.to - r.from, 0);
  useEffect(() => { if (all) return; const t = setTimeout(() => set(n + 1), n === 0 ? 700 : 850); return () => clearTimeout(t); }, [n, all]);
  const word = (r: CrownRow) => (r.to > r.from ? "Your way" : r.to < r.from ? "Their way" : r.you === r.them ? "Nobody moves" : "Can't go further");
  return (
    <div className="mom-card cr-card">
      <CrownFaces C={C} size={64} lean={all ? Math.sign(net) * Math.min(1, Math.abs(net) / 3) : 0} />
      <h2>{all ? (net > 0 ? `Round ${l.round + 1} is yours` : net < 0 ? `Round ${l.round + 1} is theirs` : `Nobody wins round ${l.round + 1}`) : `Round ${l.round + 1}`}</h2>
      <div className="cr-rows">{l.rows.map((r, i) => <div key={r.id} className={i < n ? "in" : ""}><span className="cr-name"><Icon name={FRONTS[r.id].icon} size={20} /><b>{FRONTS[r.id].label}</b>{l.hot === r.id && <em>×2</em>}</span><Dots n={r.you} /><Dots n={r.them} them />{i < n ? <Tug at={r.to} from={r.from} /> : <Tug at={r.from} />}<small className={r.to > r.from ? "pos" : r.to < r.from ? "neg" : "muted"}>{word(r)}</small></div>)}</div>
      <p className={all ? "" : "cr-hush"}>{C.phase === "vote" ? `That was the last round. The shareholders vote in ${Math.max(1, crownLeft(game))} weeks.` : `${CROWN_ROUNDS - C.round} rounds to go. ${first(C.foe!.name)} has placed the teams for the next one already.`}</p>
      <button className="btn primary" onClick={onDone}>{!all ? "Skip" : C.phase === "vote" ? "See where you stand" : `Plan round ${C.round + 1}`}</button>
    </div>
  );
}

/** The evening of the vote: you speak to one group, then they are counted one by one. */
function Vote({ C, onDone }: { C: CrownState; onDone: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [speech, pick] = useState<FrontId>(() => [...C.fronts].sort((a, b) => Math.abs(a.at) - Math.abs(b.at) || a.at - b.at)[0]!.id), stakes = crownStakes(game), before = useRef(C);
  const V = C.votes, [n, set] = useState(0), all = !!V && n >= V.length, yes = (V ?? []).slice(0, n).filter((v) => v.you).length, no = Math.min(n, V?.length ?? 0) - yes;
  useEffect(() => { if (!V || all) return; const t = setTimeout(() => set(n + 1), calm() ? 0 : n === 0 ? 900 : 1350); return () => clearTimeout(t); }, [V, n, all]);
  if (!V) return (
    <div className="mom-card cr-card">
      <CrownFaces C={C} size={64} lean={(winVote(C, speech) - 0.5) * 2} />
      <h2>The shareholders vote</h2>
      <p>Where you lead, you have their votes. You can speak to one group yourself: that helps most where it is level.</p>
      <div className="cr-picks">{C.fronts.map((f) => { const p = voteChance(f, speech); return <button key={f.id} className={speech === f.id ? "on" : ""} aria-pressed={speech === f.id} onClick={() => pick(f.id)}><Icon name={FRONTS[f.id].icon} size={22} /><b>{FRONTS[f.id].label}</b><span className="cr-chance"><i style={{ width: `${p * 100}%` }} /></span><strong>{pct(p)}</strong></button>; })}</div>
      <p className="cr-stakes"><span className="pos">Win: {stakes.part ? `${(stakes.part * 100).toFixed(1)}% of ${C.foe!.company}, ` : ""}{usdShort(stakes.worth)}</span><span className="neg">Lose: {usdShort(stakes.fee)}</span></p>
      <button className="btn primary" onClick={() => { before.current = C; act({ type: "crownVote", speech }); }}>Speak, and let them vote<small>{pct(winVote(C, speech))} for you</small></button>
    </div>
  );
  const won = C.phase === "won";
  return (
    <div className={`mom-card cr-card ${all ? (won ? "won" : "lost") : ""}`}>
      {all && won && <Confetti count={70} />}
      <CrownFaces C={C} size={all ? 76 : 64} lean={all ? (won ? 1.6 : -1.6) : (yes - no) / V.length} />
      {C.recount !== undefined && !all && <h2>The votes are counted again</h2>}
      <div className="cr-score"><b className="you">{yes}</b><i>–</i><b className="them">{no}</b></div>
      <div className="cr-votes">{V.map((v, i) => <div key={v.id} className={i < n ? (v.you ? "you" : "them") : ""}><Icon name={FRONTS[v.id].icon} size={24} /><b>{FRONTS[v.id].label}</b><small>{i < n ? (v.you ? "For you" : `For ${first(C.foe!.name)}`) : pct(v.p)}</small></div>)}</div>
      {all ? <>
        <h2>{won ? "You are number one" : `${first(C.foe!.name)} stays number one`}</h2>
        <p>{won ? `${C.foe!.name} steps back and shakes your hand. ${C.prize?.shares ? `${((C.prize.part ?? 0) * 100).toFixed(1)}% of ${C.foe!.company} is yours, worth ${usdShort(C.prize.cash ?? 0)}.` : `You get ${usdShort(C.prize?.cash ?? 0)}.`}` : `It costs you ${usdShort(C.prize?.fee ?? 0)}. In a year you can challenge them again. It comes on your desk by itself.`}</p>
        {won && C.recount !== undefined && <p>The first count was wrong: where you led, those votes were yours. You get {usdShort(C.recount)} back.</p>}
        <p className="muted">{won ? "It is in your trophy room. The game goes on as long as you like." : "Nothing is over: your companies are still yours."}</p>
        <button className="btn primary" onClick={onDone}>{won ? "Enjoy it" : "Back to work"}</button></> : <button className="btn" onClick={() => set(V.length)}>Count them all</button>}
    </div>
  );
}

/** They call you. */
function Asked({ C, onClose }: { C: CrownState; onClose: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), theirs = foeWorth(game), mine = netWorth(game), above = theirs > mine;
  return (
    <div className="mom-card cr-card">
      <CrownFaces C={C} lean={above ? -0.6 : 0.6} />
      <div className="cr-worths"><b>{usdShort(mine)}</b><small>worth</small><b>{usdShort(theirs)}</b></div>
      <blockquote>{C.again ? "You again? Last time they chose me. Have you learned something?" : above ? "I hear you want my place. People like you come and go. Shall we find out?" : "Enjoy the view. I was up there before you, and I want it back."}<small>{C.foe!.name}, {C.foe!.company}</small></blockquote>
      <p>Five rounds in {CROWN_ROUNDS * 5} weeks: you both send teams to your customers. Lead in most places after that, and the shareholders choose you.</p>
      <button className="btn primary" onClick={() => { if (act({ type: "crownAnswer", yes: true })) { onClose(); open({ kind: "crown" }); } }}>Let's find out</button>
      <button className="btn ghost" onClick={() => { act({ type: "crownAnswer", yes: false }); onClose(); }}>Not now, ask me in half a year</button>
      <small className="muted">Whoever wins, your game goes on.</small>
    </div>
  );
}

/** The big moments of the last chapter. Planning a round happens on its own page. */
export function Crown({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), C = game.crown, [, again] = useState(0), box = useRef<HTMLDivElement>(null), [voting, setVoting] = useState(false);
  const vote = !!C && (crownVoteNow(game) || voting), up = !!C?.foe && (C.phase === "asked" || (!!C.fresh && C.log.length > 0) || vote), key = C ? keyOf(C, vote) : "", shown = ready && up && (voting || away !== key);
  useEffect(() => { if (shown) box.current?.focus({ preventScroll: true }); }, [shown]);
  useEffect(() => { if (C && crownVoteNow(game)) setVoting(true); else if (!C?.votes) setVoting(false); }, [C, game]);
  if (!C || !ready || !up) return null;
  const put = (k: string) => { away = k; again((n) => n + 1); };
  if (!shown) return <button className="mom-chip" onClick={() => put("")}><Icon name="crown" size={22} />{C.phase === "asked" ? `${first(C.foe!.name)} waits` : "The vote"}</button>;
  const seen = () => { act({ type: "crownSeen" }); setVoting(false); };
  const ended = C.phase === "won" || C.phase === "lost";
  return (
    <div ref={box} tabIndex={-1} className="mom mom-crown" role="dialog" aria-modal="true" aria-label="Who is number one?">
      {(C.phase === "asked" || (vote && !C.votes)) && <button className="mom-x" aria-label="Not now" onClick={() => { setVoting(false); put(keyOf(C, crownVoteNow(game))); }}><Icon name="close" size={20} /></button>}
      {C.phase === "asked" ? <Asked C={C} onClose={() => put(key)} /> : vote || ended ? <Vote C={C} onDone={seen} /> : <Round C={C} onDone={() => { seen(); open({ kind: "crown" }); }} />}
    </div>
  );
}
