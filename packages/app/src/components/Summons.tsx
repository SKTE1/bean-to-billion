import { useEffect, useRef, useState } from "react";
import { BLOCS, VOTES, appealOdds, forecast, groupMoney, hearingNow, probeMoment, reignText, theirName, votesOf, type GameState, type Verdict } from "@b2b/engine";
import { RULING } from "../places/PoliticsPlace";
import { plural, usdShort } from "../places/parts";
import { useApp } from "../store";
import { Hall, HallKey, HearingArt } from "../ui/HallArt";
import { Icon } from "../ui/Icon";
import { Confetti } from "./Confetti";
import "../css/moments.css";
import "../css/energy.css";
import "../css/politics.css";

/** What you put away: it waits on the page of the governments. */
const seen = new Set<string>();
const REACT = { 1: ["Writes something down, and nods.", "Leans back, and nearly smiles.", "“Finally somebody who says it.”"], 0: ["Looks at the clock.", "Says nothing, and turns a page.", "“Hm.”"], [-1]: ["Takes off the glasses, very slowly.", "Shows it to the neighbour, and both shake their heads.", "Writes something down, and underlines it twice."] } as const;

/** The big moments with a parliament: the letter, the hearing, the vote. `ready`: nothing else is on the screen. */
export function Summons({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, asked = useApp((s) => s.summons), setAsked = useApp((s) => s.setSummons), box = useRef<HTMLDivElement>(null), [, again] = useState(0), [stay, setStay] = useState(false);
  const P = game.politics, p = P?.probe, v = P?.verdict, h = hearingNow(game), open = !!h && h.asks.some((q) => q.pick === undefined), q = probeMoment(game);
  const what = v ? "vote" : h && (open || stay) ? "hearing" : q?.kind === "letter" ? "letter" : null, key = what === "vote" ? `v${v!.id}` : what ? `${what}${p!.id}` : "", up = !!what && (asked || (ready && !seen.has(key)));
  useEffect(() => { if (up) box.current?.focus({ preventScroll: true }); }, [up, what]);
  useEffect(() => { if (asked && !what) setAsked(false); }, [asked, what, setAsked]);
  if (!up || !P) return null;
  const close = () => { seen.add(key); setStay(false); setAsked(false); again((n) => n + 1); }, bloc = (v ?? p)!.bloc;
  return (
    <div ref={box} tabIndex={-1} className="mom mom-hall" role="dialog" aria-modal="true" aria-label={what === "vote" ? "The vote" : what === "hearing" ? "The hearing" : "A letter"}>
      <button className="mom-x" aria-label="Not now" onClick={close}><Icon name="close" size={20} /></button>
      <div className="mom-card hm-card">{what === "vote" ? <Vote v={v!} close={close} /> : what === "hearing" ? <Hearing stay={setStay} close={close} /> : <Letter close={close} />}<span className="mom-tag">{BLOCS[bloc].label}</span></div>
    </div>
  );
}
/** Your answer shows on the card itself: no sign over it. */
const quiet = (ok: boolean) => { if (ok) useApp.setState({ toast: null }); return ok; };
const COLOR = { europe: "#3b62a8", america: "#a8433b", asia: "#2f7d6b" } as const;

function Letter({ close }: { close: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), q = probeMoment(game)!, p = game.politics!.probe!, x = votesOf(game.politics!.blocs[p.bloc]), money = groupMoney(game);
  return <>
    <div className="dl-art"><Hall room {...x} accent={COLOR[p.bloc]} /></div>
    <div className="dl-body in"><HallKey {...x} /><h2>{q.title}</h2><p>{q.text}</p>
      <div className="mom-opts">{q.options.map((o, i) => <button key={o.label} disabled={(o.cost ?? 0) > money} onClick={() => { if (quiet(act({ type: "answerProbe", pick: i }))) close(); }}><span><b>{o.label}</b><small>{o.sub}</small></span>{!!o.cost && <strong>{usdShort(o.cost)}</strong>}</button>)}</div></div>
  </>;
}

/** Three questions. Look at who asks: what one of them loves, the next can't stand. */
function Hearing({ stay, close }: { stay: (x: boolean) => void; close: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), h = hearingNow(game)!, p = game.politics!.probe!, done = h.asks.filter((q) => q.pick !== undefined).length, [read, setRead] = useState(done), said = read < done ? h.asks[read]! : null, q = said ?? h.asks[read], x = votesOf(game.politics!.blocs[p.bloc]), f = forecast(game, p);
  if (!q) return <>
    <div className="dl-art"><Hall room forYou={x.forYou + Math.round(x.open * p.mood)} against={f.against} accent={COLOR[p.bloc]} /></div>
    <div className="dl-body in"><h2>{p.mood > 0.6 ? "They walk out smiling" : p.mood > 0.4 ? "Nobody says much on the stairs" : "It is very quiet in the lift"}</h2><p>{Math.round(x.open * p.mood)} of the {x.open} doubters are on your side now. If they voted today: <b>{f.against} against you</b>. {RULING[f.ruling]}.</p><button className="btn primary block" onClick={close}>Back to work</button></div>
  </>;
  const m = h.members[q.by]!, mood = q.mood ?? 0;
  return <>
    <div className="dl-art"><HearingArt h={h} now={q.by} /></div>
    <div className="dl-body in" key={`${read}${said ? "s" : ""}`} aria-live="polite"><small className="muted">Question {read + 1} of {h.asks.length}. {m.note}.</small>
      {said ? <><h2 className={mood > 0 ? "pos" : mood < 0 ? "neg" : ""}>{mood > 0 ? "That went well" : mood < 0 ? "That was the wrong one" : "It could be worse"}</h2><p>{said.answers[said.pick!]!.text}</p><p>{m.name}: {REACT[mood][(read + said.text.length) % 3]}</p><button className="btn primary block" onClick={() => setRead(read + 1)}>{read + 1 < h.asks.length ? "Next question" : "Stand up"}</button></>
        : <><p className="hear-q">“{q.text}”</p><div className="mom-opts">{q.answers.map((a, i) => <button key={a.text} onClick={() => { stay(true); quiet(act({ type: "hearingSay", pick: i })); }}><span><b>{a.text}</b></span></button>)}</div></>}
    </div>
  </>;
}

/** The doubters stand up one after the other. Then you hear what it costs. */
function Vote({ v, close }: { v: Verdict; close: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), n = v.came + v.left, [over, setOver] = useState(false), total = v.against + v.left, money = groupMoney(game), good = v.ruling === "free", where = BLOCS[v.bloc].label;
  useEffect(() => { const t = setTimeout(() => setOver(true), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900 + n * 90); return () => clearTimeout(t); }, [n]);
  const pay = (how: "now" | "weeks" | "appeal") => { if (!quiet(act({ type: "settleFine", how }))) return; close(); if (v.ruling === "split") open({ kind: "politics", bloc: v.bloc }); };
  return <>
    {over && good && <Confetti count={110} />}
    <div className="dl-art" onClick={() => setOver(true)}><Hall room forYou={v.forYou} against={v.against} vote={{ came: v.came, left: v.left }} accent={COLOR[v.bloc]} /></div>
    <div className={`dl-body ${over ? "in" : "wait"}`} aria-live="polite">
      <div className="gv-now"><b className={good ? "pos" : "neg"}>{total}</b><small>of {VOTES} against you{good ? ". Not enough" : ""}</small></div>
      <h2>{good ? "Free to go" : v.ruling === "fine" ? `A fine of ${usdShort(v.fine)}` : v.ruling === "tax" ? "A tax for giants" : "Too big, they say"}</h2>
      <p>{text(game, v, where)}</p>
      {good ? <button className="btn primary block" onClick={() => { quiet(act({ type: "settleFine", how: "now" })); close(); }}>Very well</button> : <div className="mom-opts">
        <button disabled={money < v.fine * 0.9} onClick={() => pay("now")}><span><b>Pay it today</b><small>10% off, and it is behind you</small></span><strong>{usdShort(Math.round(v.fine * 0.9))}</strong></button>
        <button onClick={() => pay("weeks")}><span><b>Pay in 52 weeks</b><small>{usdShort(Math.ceil(v.fine / 52))} a week</small></span><strong>{usdShort(v.fine)}</strong></button>
        <button disabled={money < v.fine * 0.03} onClick={() => pay("appeal")}><span><b>Go to a judge</b><small>{Math.round(appealOdds(game) * 100)}% that more than half goes off. 15% that it gets dearer</small></span><strong>{usdShort(Math.round(v.fine * 0.03))}</strong></button></div>}
    </div>
  </>;
}
function text(s: GameState, v: Verdict, where: string): string {
  const who = theirName(s, v.sector), rule = s.politics!.rules.find((r) => r.bloc === v.bloc && r.sector === v.sector && r.why === "tax");
  return v.ruling === "free" ? `The boxes go back to ${who}. One of them is missing, and so are the biscuits. ${where} leaves you alone for about three years.` : v.ruling === "fine" ? `${reignText(s, v.sector)}, and they think that was not only luck.` : v.ruling === "tax" ? `${who} pays ${Math.round((rule?.part ?? 0.16) * 100)}% of its sales there for two years, and a fine of ${usdShort(v.fine)}.` : `A part of ${who} has to go within ${plural(Math.max(1, (s.politics!.order?.until ?? s.week + 26) - s.week), "week")}. You choose which. And there is a fine of ${usdShort(v.fine)}.`;
}
