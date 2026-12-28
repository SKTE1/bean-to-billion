import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { bellChoices, callAnswers, CALLS, groupMoney, type Show } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../places/parts";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Confetti } from "./Confetti";
import "../css/moments.css";

type Of<K extends Show["kind"]> = Extract<Show, { kind: K }>;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The moment you put away without an answer: others decide next week, and it does not come back before that. */
let away = "";
const keyOf = (x: Show) => `${x.kind}${x.week}`;

/** Something worth the whole screen: a call, a verdict, the bell, a big sale, somebody you pass, or a cover. */
export function Moment() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), x = game.shows!.open!, [, again] = useState(0), box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  // Put away for now: it waits on the map until the week is over.
  if (away === keyOf(x) && !x.done) return <button className="mom-chip" onClick={() => { away = ""; again((n) => n + 1); }}><Icon name={WAITS[x.kind]?.[0] ?? "bell"} size={22} />{WAITS[x.kind]?.[1]}</button>;
  const close = () => { if (!x.done) away = keyOf(x); act({ type: "closeShow" }); again((n) => n + 1); }, answer = (pick: number) => act({ type: "answerShow", pick });
  return (
    <div ref={box} tabIndex={-1} key={keyOf(x)} className={`mom mom-${x.kind}`} role="dialog" aria-modal="true" aria-label={LABEL[x.kind]}>
      {!x.done && ASKS.includes(x.kind) && <button className="mom-x" aria-label="Not now" onClick={close}><Icon name="close" size={20} /></button>}
      {x.kind === "call" ? <Phone x={x} answer={answer} close={close} /> : x.kind === "verdict" ? <Court x={x} answer={answer} close={close} /> : x.kind === "bell" ? <Bell x={x} answer={answer} close={close} /> : x.kind === "exit" ? <Sale x={x} close={close} /> : x.kind === "passed" ? <Passed x={x} close={close} /> : <Cover x={x} close={close} />}
    </div>
  );
}
/** These wait for a choice. The others have one button. */
const ASKS: Show["kind"][] = ["call", "verdict", "bell"];
const WAITS: Partial<Record<Show["kind"], [string, string]>> = { call: ["call", "Call back"], verdict: ["gavel", "The judge waits"], bell: ["bell", "The bell waits"] };
const LABEL: Record<Show["kind"], string> = { call: "The phone rings", verdict: "The verdict", bell: "The first day on the exchange", exit: "A startup is sold", passed: "You passed somebody on the rich list", cover: "You are on the cover" };

/** A number that runs up to where it ends. */
function useCount(to: number, ms = 1500, go = true): number {
  const [v, set] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (!go || calm()) { if (go) set(to); return; }
    let raf = 0; const from = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - from) / ms); set(to * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, go]);
  return v;
}
const Money = ({ to, ms, sign }: { to: number; ms?: number; sign?: boolean }) => { const v = useCount(Math.abs(to), ms); return <>{sign ? (to < 0 ? "−" : "+") : ""}{usdShort(Math.round(v))}</>; };

/** What came of it. */
function End({ done, close, children, after = 0 }: { done: NonNullable<Show["done"]>; close: () => void; children?: ReactNode; after?: number }) {
  const [show, set] = useState(after === 0 || calm());
  useEffect(() => { if (show) return; const t = setTimeout(() => set(true), after); return () => clearTimeout(t); }, [show, after]);
  if (!show) return <div className="mom-hush"><Icon name="gavel" size={96} /><p>The judge comes back…</p></div>;
  return (
    <div className={`mom-end ${done.good === false ? "bad" : done.good ? "good" : ""}`}>
      {done.good && (done.sum ?? 1) >= 0 && <Confetti count={34} over={1.1} />}
      <i><Icon name={done.good === false ? "thumb_down" : done.good ? "check" : "handshake"} size={40} /></i>
      <h2>{done.head}</h2>
      {!!done.sum && <strong className={done.sum > 0 ? "pos" : "neg"}><Money to={done.sum} sign /></strong>}
      <p>{done.text}</p>{children}
      <button className="btn primary" onClick={close}>Back to work</button>
    </div>
  );
}

function Phone({ x, answer, close }: { x: Of<"call">; answer: (i: number) => void; close: () => void }) {
  const game = useApp((s) => s.game)!, c = x.call, d = CALLS[c.def], [up, pick] = useState(!!x.done), money = groupMoney(game);
  if (!up) return (
    <div className="mom-ring">
      <span className="mom-face"><Portrait name={c.who} role={c.role} size={148} /></span>
      <h2>{c.who}</h2><p>{c.job} is calling…</p>
      <button className="mom-pick" onClick={() => pick(true)} aria-label="Pick up"><Icon name="call" size={34} /></button><small>Pick up</small>
    </div>
  );
  return (
    <div className="mom-card">
      <div className="mom-who"><Portrait name={c.who} role={c.role} size={54} /><span><b>{c.who}</b><small>{c.job}</small></span><em style={{ "--t": `var(--${d?.tone ?? "accent"})` } as CSSProperties}><Icon name={d?.icon ?? "call"} size={26} /></em></div>
      {x.done ? <End done={x.done} close={close} /> : <>
        <div className="mom-say"><h2>{c.title}</h2><p>{c.text}</p></div>
        <div className="mom-opts">{callAnswers(game, c).map((a, i) => (
          <button key={a.label} disabled={(a.cost ?? 0) > money} onClick={() => answer(i)}><span><b>{a.label}</b><small>{a.sub}</small></span>{!!a.cost && <strong>{usdShort(a.cost)}</strong>}</button>))}</div>
      </>}
    </div>
  );
}

/** Scales that lean to the side that is ahead. */
const Scales = ({ odds }: { odds: number }) => {
  const a = (0.5 - odds) * 34;
  return (
    <svg className="mom-scales" viewBox="0 0 200 132" role="img" aria-label={`${Math.round(odds * 100)}% to win`}>
      <path d="M100 26v88M70 118h60" stroke="var(--caramel)" strokeWidth="7" strokeLinecap="round" /><circle cx="100" cy="22" r="8" fill="var(--butter)" />
      <g style={{ "--a": `${a}deg` } as CSSProperties} className="mom-beam"><path d="M34 34h132" stroke="var(--caramel)" strokeWidth="6" strokeLinecap="round" />
        {[34, 166].map((cx, i) => <g key={cx} className="mom-pan" style={{ transformOrigin: `${cx}px 34px` }}><path d={`M${cx} 34 ${cx - 24} 74M${cx} 34 ${cx + 24} 74`} stroke="var(--muted)" strokeWidth="2" /><path d={`M${cx - 28} 74h56a28 17 0 0 1-56 0z`} fill={i ? "var(--rose)" : "var(--green)"} /></g>)}</g>
    </svg>
  );
};
function Court({ x, answer, close }: { x: Of<"verdict">; answer: (i: number) => void; close: () => void }) {
  const v = x.v, you = v.side === "you", odds = Math.round(v.odds * 100), net = (c: number) => Math.round(c * (1 - v.part));
  // The judge takes a moment; a deal does not.
  if (x.done) return <div className="mom-card mom-court"><End done={x.done} close={close} after={x.done.pick === 1 ? 1700 : 0} /></div>;
  return (
    <div className="mom-card mom-court">
      <Scales odds={v.odds} />
      <small className="mom-tag">Last chance before the verdict</small>
      <h2>{v.title}</h2>
      <p>{you ? <>You against {v.vs}, for {usdShort(v.sum)}.</> : <>{v.vs} wants {usdShort(v.sum)} from you.</>}</p>
      <div className="mom-two">
        <button onClick={() => answer(0)}><Icon name="handshake" size={34} /><b>Settle now</b><strong className={you ? "pos" : "neg"}>{you ? "+" : "−"}{usdShort(net(v.deal))}</strong><small>For sure, and it is over</small></button>
        <button onClick={() => answer(1)}><Icon name="gavel" size={34} /><b>Hear the judge</b><strong>{odds}% to win</strong><small>{you ? <>Win about <span className="pos">+{usdShort(net(v.sum))}</span><br />Lose <span className="neg">−{usdShort(v.risk)}</span></> : <>Win and pay nothing<br />Lose about <span className="neg">−{usdShort(v.risk)}</span></>}</small></button>
      </div>
      {v.part > 0 && <small className="muted">After the {Math.round(v.part * 100)}% for your lawyers</small>}
    </div>
  );
}

/** The price of the first day, drawn while it happens. */
function Day({ path, on, up }: { path: number[]; on: boolean; up: boolean }) {
  const lo = Math.min(...path, 1) - 0.01, hi = Math.max(...path, 1) + 0.01, X = (i: number) => 8 + (i / (path.length - 1)) * 284, Y = (v: number) => 104 - ((v - lo) / (hi - lo)) * 92, pts = path.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  return (
    <svg className={`mom-day ${on ? "on" : ""}`} viewBox="0 0 300 116" role="img" aria-label="The price on the first day" style={{ "--c": up ? "var(--pos)" : "var(--neg)" } as CSSProperties}>
      <line x1="8" x2="292" y1={Y(1)} y2={Y(1)} /><text x="8" y={Y(1) + (path[2]! < 1 ? -6 : 14)}>Start</text><polyline points={pts} pathLength={1} /><circle cx={X(path.length - 1)} cy={Y(path.at(-1)!)} r="5.5" />
    </svg>
  );
}
function Bell({ x, answer, close }: { x: Of<"bell">; answer: (i: number) => void; close: () => void }) {
  const game = useApp((s) => s.game)!, b = x.b, own = b.raised !== undefined, [rung, ring] = useState(!!x.done), [over, end] = useState(!!x.done || calm()), up = b.to >= b.from, move = Math.round((b.to / b.from - 1) * 100), DAY = 3200;
  useEffect(() => { if (!rung || over) return; const t = setTimeout(() => end(true), DAY); return () => clearTimeout(t); }, [rung, over]);
  const list = bellChoices(game, b), plan = [1, 0.5, 0].indexOf(b.plan);
  return (
    <div className="mom-card mom-bellcard">
      <button className={`mom-bellbtn ${rung ? "rung" : ""}`} onClick={() => ring(true)} disabled={rung} aria-label="Ring the bell"><Icon name="bell" size={rung ? 54 : 118} /></button>
      <h2>{own ? `${b.name} is on the exchange` : `${b.name} goes to the exchange`}</h2>
      {!rung ? <><p>{own ? "Everybody looks at you." : `You own ${(b.part * 100).toFixed(0)}% of it, so this one is for you.`}</p><button className="btn primary" onClick={() => ring(true)}>Ring the bell</button></> : <>
        {!x.done && <Day path={b.path} on up={up} />}
        <div className={`mom-price ${over ? "on" : ""}`}><b className={up ? "pos" : "neg"}>{move > 0 ? "+" : ""}{move}%</b><span>{own ? <>{usdShort(b.from)} → {usdShort(b.to)} a share</> : <>Worth {usdShort(b.to)} at the end of the day</>}</span></div>
        {over && (x.done ? <End done={x.done} close={close} /> : own ? <><p>{usdShort(b.raised!)} comes in for the company. You keep {(b.part * 100).toFixed(0)}%.</p><button className="btn primary" onClick={close}>Back to work</button></>
          : <div className="mom-opts">{list.map((c, i) => <button key={c.sell} onClick={() => answer(i)}><span><b>{c.sell === 1 ? "Sell everything" : c.sell ? "Sell half" : "Keep everything"}</b><small>{c.sell < 1 && c.worth ? <>You keep {(c.part * 100).toFixed(1)}%, now worth {usdShort(c.worth)}</> : "After tax"}{i === plan && <em>{b.by ? `${b.by.split(" ")[0]} would do this` : "Your plan"}</em>}</small></span><strong className={c.cash > 0 ? "pos" : "muted"}>{c.cash > 0 ? `+${usdShort(c.cash)}` : "$0"}</strong></button>)}</div>)}
      </>}
    </div>
  );
}

function Sale({ x, close }: { x: Of<"exit">; close: () => void }) {
  const e = x.x, small = Math.max(5, Math.min(100, (e.cost / e.got) * 100));
  return (
    <div className="mom-card mom-sale"><Confetti count={64} over={2.4} />
      <span className="mom-sign">SOLD</span>
      <h2>{e.name}</h2><p>A buyer pays {usdShort(e.value)} for all of it. Your {(e.part * 100).toFixed(0)}% brings</p>
      <strong className="mom-huge"><Money to={e.got} ms={2200} /></strong>
      <div className="mom-bars"><div><i style={{ height: `${small}%` }} /><b>{usdShort(e.cost)}</b><small>you put in</small></div><div className="won"><i style={{ height: "100%" }} /><b>{usdShort(e.got)}</b><small>you get</small></div><em>{e.mult >= 10 ? Math.round(e.mult) : e.mult.toFixed(1)}×<small>your money</small></em></div>
      <button className="btn primary" onClick={close}>Back to work</button>
    </div>
  );
}

function Passed({ x, close }: { x: Of<"passed">; close: () => void }) {
  const game = useApp((s) => s.game)!, p = x.p, first = p.who.split(" ")[0];
  return (
    <div className="mom-card mom-pass">{p.rank <= 10 && <Confetti count={30} wait={1.4} over={1.2} />}
      <small className="mom-tag">The rich list</small>
      <h2>You passed {p.who}</h2>
      <div className="mom-ladder">
        <div className="you"><em>{p.rank}</em><Portrait name={game.playerName || "You"} role="player" size={58} /><span><b>{game.playerName || "You"}</b><small>{usdShort(p.worth)}</small></span></div>
        <div className="them"><em>{p.rank + 1}</em><Portrait name={p.who} role="investor" size={58} /><span><b>{p.who}</b><small>{usdShort(p.theirs)}, from {p.from}</small></span></div>
      </div>
      <blockquote>{p.line}<small>{first}{p.rival ? ", your rival" : ""}</small></blockquote>
      {p.next ? <p className="small muted">Next: {p.next.name}, {usdShort(p.next.gap)} above you</p> : <p className="small muted">Nobody is above you now.</p>}
      <button className="btn primary" onClick={close}>Go on</button>
    </div>
  );
}

function Cover({ x, close }: { x: Of<"cover">; close: () => void }) {
  const game = useApp((s) => s.game)!, c = x.c;
  return (
    <div className="mom-mag">
      <article>
        <header><small>No. {c.issue}</small><h1>The Ladder</h1><small>$6</small></header>
        <Portrait name={game.playerName || "You"} role="player" size={250} className="mom-big" />
        <ul>{c.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        <div><h2>{c.head}</h2><p>{c.sub}</p></div>
      </article>
      <p>You are on the cover. More people know your name now.</p>
      <button className="btn primary" onClick={close}>Hang it on the wall</button>
    </div>
  );
}
