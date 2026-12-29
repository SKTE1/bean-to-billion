import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { CITIES, decided, finalsOf, LAUNCHES, minutesOf, nightPlans, seriesNow, type FinalShow, type NightPlan, type RibbonShow, type SportId, type Tick, type YearPage } from "@b2b/engine";
import { BuildingDrawing } from "../places/drawing";
import { usdShort } from "../places/parts";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { useApp } from "../store";
import { FactoryArt } from "../ui/FactoryArt";
import { Crest, kitOf } from "./Crest";
import { calm, End, Money, useCount, type Of } from "./momentParts";
import { WORTH } from "./worth";

const look = (id: string) => (WORTH as Record<string, { icon: string; label: string } | undefined>)[id];
type Ask<K extends "final" | "launch" | "ribbon" | "year"> = { x: Of<K>; answer: (i: number) => void; close: () => void };

// ───────────────────────── The final ─────────────────────────

const WORDS: Record<"field" | "basketball" | "gridiron" | "cricket" | "baseball", Record<Exclude<NightPlan, "kid">, [string, string, string]>> = {
  field: { keep: ["refresh", "Go on like this", "Nothing changes"], attack: ["fire", "Everybody forward", "More chances, on both sides"], guard: ["shield", "Shut the door", "Fewer chances, on both sides"] },
  basketball: { keep: ["refresh", "Go on like this", "Nothing changes"], attack: ["fire", "Shoot from everywhere", "Wild: a lot can happen"], guard: ["shield", "Slow it down", "Calm: less can happen"] },
  gridiron: { keep: ["refresh", "Go on like this", "Nothing changes"], attack: ["fire", "Throw it long", "Wild: a lot can happen"], guard: ["shield", "Keep the ball", "Calm: less can happen"] },
  baseball: { keep: ["refresh", "Go on like this", "Nothing changes"], attack: ["fire", "Swing at everything", "Wild: a lot can happen"], guard: ["shield", "Play it safe", "Calm: less can happen"] },
  cricket: { keep: ["refresh", "Stick to the plan", "Nothing changes"], attack: ["fire", "Go for the wickets", "Wild: a lot can happen"], guard: ["shield", "Guard the edges", "Calm: less can happen"] },
};
const wordsOf = (s: SportId) => WORDS[s === "football" || s === "rugby" || s === "aussie" ? "field" : s];
const SEEN = (x: FinalShow): Record<FinalShow["note"], string> => ({
  tired: `${x.vs} looks tired. They can hardly run.`, counter: `Careful: ${x.vs} is very fast when we lose the ball.`, strong: `${x.vs} has fresh legs ready. They will come at us.`,
  wall: `${x.vs} sits back and waits. Hard to get through.`, nervous: `Nobody says a word over there. ${x.vs} is nervous.`,
});
/** Runs through a list of scores in so many milliseconds. */
function usePlay(ticks: readonly Tick[], from: number, to: number, ms: number, on: boolean, start: { us: number; them: number }): { at: number; us: number; them: number; who?: string; over: boolean } {
  const [at, set] = useState(() => (calm() ? to : from));
  useEffect(() => {
    if (!on) return;
    if (calm()) { set(to); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); set(from + (to - from) * k); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, from, to, ms]);
  const now = [...ticks].reverse().find((t) => t.at <= at + 0.001);
  return { at: Math.floor(at), us: now?.us ?? start.us, them: now?.them ?? start.them, ...(now?.who && at - now.at < 14 ? { who: now.who } : {}), over: on && at >= to };
}
/** The ground at night: lights, people, the lines of the sport, and the ball where the last chance was. */
function Ground({ sport, ball, a, b }: { sport: SportId; ball: number; a: string; b: string }) {
  const court = sport === "basketball", round = sport === "cricket" || sport === "aussie" || sport === "baseball";
  const people = useMemo(() => Array.from({ length: 150 }, (_, i) => { const row = i % 5, x = 4 + Math.floor(i / 5) * 12.1 + (row % 2) * 6, z = (i * 7919 + row * 104729) % 11; return { x, y: 13 + row * 9.6, c: z < 3 ? "#fbe6c4" : z < 4 ? "#8f9bc4" : x < 180 ? a : b, o: 0.5 + (z % 5) / 10 }; }), [a, b]);
  return (
    <svg className="fn-ground" viewBox="0 0 360 172" aria-hidden>
      <path d="M0 0h360v62H0z" fill="#1c2440" />{people.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3.6" fill={p.c} opacity={p.o} />)}<path d="M0 58h360v6H0z" fill="#3a4468" />
      <path d="M26 64h308l26 108H0z" fill={court ? "#d9995c" : "#4f9a58"} />{!court && [0, 2, 4].map((i) => <path key={i} d={`M${26 + i * 51.3} 64h51.3L${(i + 1) * 60} 172h-60z`} fill="#fff" opacity=".07" />)}
      <g fill="none" stroke="#fdf6ea" strokeWidth="2" opacity=".8">{round ? <ellipse cx="180" cy="116" rx="142" ry="42" /> : <><path d="M34 70h292l21 94H13zM180 70v94" /><ellipse cx="180" cy="115" rx="34" ry="15" /></>}
        {court ? <path d="M30 98q42 16 -6 40M330 98q-42 16 6 40" /> : sport === "football" ? <path d="M27.500 98h34l-5 38H19M332.500 98h-34l5 38h37.500" /> : sport === "gridiron" ? <path d="M84 70l-10 94M132 70l-5 94M228 70l5 94M276 70l10 94" /> : sport === "cricket" ? <path d="M172 104h16l2 26h-20z" /> : null}</g>
      <g className="fn-ball" style={{ transform: `translate(${ball}px, ${112 + ((ball * 7) % 22) - 11}px)` }}><ellipse cy="7" rx="7" ry="2.500" fill="#000" opacity=".25" /><circle r="6" fill={court ? "#c9541f" : sport === "football" ? "#fffdf6" : "#8d4a25"} stroke="#2a2030" strokeWidth="1.200" /></g>
      {[30, 330].map((x) => <g key={x}><path d={`M${x} 64V12`} stroke="#5a668e" strokeWidth="4" /><path d={`M${x - 15} 4h30v13h-30z`} fill="#fff6d8" /><path d={`M${x - 15} 17L${x < 180 ? -40 : 210} 172h190L${x + 15} 17z`} fill="#fff6d8" opacity=".07" /></g>)}
    </svg>
  );
}
/** Five kicks each, one after the other. */
function Kicks({ x, won, onDone }: { x: FinalShow; won: boolean; onDone: () => void }) {
  const best = [1, 1, 0, 1, 1], less = [1, 0, 1, 1, 0], [n, set] = useState(calm() ? 10 : 0);
  useEffect(() => { if (n >= 10) { const t = setTimeout(onDone, calm() ? 0 : 900); return () => clearTimeout(t); } const t = setTimeout(() => set(n + 1), n > 6 ? 620 : 430); return () => clearTimeout(t); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fn-kicks"><b>Penalties</b>
      {[{ name: x.name, color: x.color, list: won ? best : less, off: 0 }, { name: x.vs, color: undefined, list: won ? less : best, off: 1 }].map((t) => <div key={t.off}><Crest name={t.name} color={t.color} size={26} />{t.list.map((k, i) => <i key={i} className={n > i * 2 + t.off ? (k ? "in" : "no") : ""}>{n > i * 2 + t.off && <Icon name={k ? "check" : "close"} size={15} />}</i>)}<em>{t.list.filter((k, i) => k && n > i * 2 + t.off).length}</em></div>)}
    </div>
  );
}
/** The other finals of tonight. You may go to all of them, one after the other. */
function Others({ x, head }: { x: Of<"final">; head: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), list = useMemo(() => finalsOf(game).filter((n) => x.done || n.c.id !== x.f.club), [game, x]);
  if (!list.length) return null;
  return <div className="fn-more"><h3>{head}</h3>{list.map(({ c, x: n }) => <button key={c.id} onClick={() => act({ type: "goFinal", clubId: c.id })}><Crest name={c.name} color={c.color} size={34} /><span><b>{c.name}</b><small>{n.cup}{n.series ? `, match ${n.series.no}` : ""}</small></span><Icon name="next" size={18} /></button>)}</div>;
}
/** What is at stake in this match of a series. */
const stake = ({ no, won, need }: NonNullable<FinalShow["series"]>): string => (no === 2 * need - 1 ? "The last match. Who wins takes the cup" : won[0] === need - 1 ? "One win from the cup" : "Lose tonight, and it is over");
export function FinalNight({ x, answer, close }: Ask<"final">) {
  const f = x.f, act = useApp((s) => s.act), game = useApp((s) => s.game)!, over = decided(f), S = f.series, tally = S && (x.done ? seriesNow(f) : S.won), base = f.sport === "baseball", M = minutesOf(f.sport), cricket = f.sport === "cricket", [part, go] = useState<"before" | "first" | "half" | "second" | "kicks" | "end">(x.done ? "end" : "before");
  const last = f.rest?.at(-1)?.at ?? 2 * M, one = usePlay(f.first, 0, M, 3000, part === "first", { us: 0, them: 0 }), two = usePlay(f.rest ?? [], M, last, 5200, part === "second", f);
  const now = part === "before" ? { at: 0, us: 0, them: 0 } : part === "first" ? one : part === "half" ? { at: M, us: f.us, them: f.them } : part === "second" ? two : { at: last, us: f.end?.us ?? f.us, them: f.end?.them ?? f.them };
  useEffect(() => { if (part === "first" && one.over) { const t = setTimeout(() => go("half"), calm() ? 0 : 700); return () => clearTimeout(t); } }, [part, one.over]);
  useEffect(() => { if (part === "second" && two.over) { const t = setTimeout(() => go(f.end?.pens !== undefined ? "kicks" : "end"), calm() ? 0 : 900); return () => clearTimeout(t); } }, [part, two.over, f.end?.pens]);
  // The ball is near the goal of who scored last, and wanders in between.
  const near = (now.at + now.us * 31 + now.them * 17) % 9, ball = part === "before" || part === "half" ? 180 : 120 + ((now.at * 47) % 120) + (near < 2 ? (now.us > now.them ? 60 : -60) : 0);
  // What is left tonight: the next match of this series, or another club of yours.
  const left = useMemo(() => (x.done ? finalsOf(game) : []), [game, x.done]), next = left.find((n) => n.c.id === f.club), more = left.length > 0;
  const W = wordsOf(f.sport), kit = kitOf(f.name, f.color), kit2 = kitOf(f.vs), pick = (i: number) => { answer(i); go("second"); }, busy = part === "first" || part === "second";
  return (
    <div className="fn">
      <div className="fn-board">
        <small>{f.cup}{S ? ` · Match ${S.no}` : f.comp !== "playoffs" && " · Final"}</small>
        <div><span><Crest name={f.name} color={f.color} size={50} /><b>{f.name}</b></span><strong key={`${now.us}-${now.them}`}>{now.us}<i>:</i>{now.them}</strong><span><Crest name={f.vs} size={50} /><b>{f.vs}</b></span></div>
        <em className={busy ? "live" : ""}>{part === "before" ? "Tonight" : part === "half" ? (cricket ? "Innings break" : base ? "Halfway" : "Half time") : part === "kicks" ? "Penalties" : part === "end" ? (f.end?.extra ? (base ? "After extra innings" : "After extra time") : f.end?.pens !== undefined ? `Penalties ${f.end.pens ? "4–3" : "3–4"}` : "The end") : cricket ? `Over ${now.at}` : base ? (now.at > 2 * M ? "Extra innings" : `Inning ${Math.min(9, Math.floor(now.at / 6) + 1)}`) : now.at > 2 * M ? "Extra time" : `${now.at}'`}</em>
        {tally && <div className="fn-tally" role="img" aria-label={`Matches won: you ${part === "end" ? tally[0] : S.won[0]}, they ${part === "end" ? tally[1] : S.won[1]}`}>{([0, 1] as const).map((k) => <span key={k}>{Array.from({ length: S.need }, (_, i) => <i key={i} className={i < (part === "end" ? tally[k] : S.won[k]) ? "on" : ""} />)}</span>)}</div>}
        <Ground sport={f.sport} ball={Math.max(20, Math.min(340, ball))} a={kit.a} b={kit2.a} />
        {part !== "end" && busy && <p className="fn-who">{"who" in now && now.who ? <><Icon name={f.sport === "football" ? "ball" : "star"} size={17} />{now.who}</> : " "}</p>}
      </div>
      {part === "before" && <div className="mom-card fn-card"><h2>{S ? stake(S) : "One match for the cup"}</h2><p>The stadium is full, and they kept a seat for you. {base ? "Halfway" : "At half time"} they look at you.</p><button className="btn primary" onClick={() => go("first")}>{f.sport === "football" ? "Kick off" : "Start the match"}</button><Others x={x} head="Also tonight" /></div>}
      {busy && <button className="fn-skip" onClick={() => go(part === "first" ? "half" : f.end?.pens !== undefined ? "kicks" : "end")}>Skip</button>}
      {part === "half" && !x.done && (
        <div className="mom-card fn-card">
          {cricket && <h2>They need {f.us + 1} to win</h2>}
          <div className="fn-note"><Icon name="whistle" size={24} /><p>{SEEN(f)[f.note]}</p></div>
          <div className="fn-odds" role="img" aria-label={`${Math.round(f.odds * 100)}% to win`}><i style={{ width: `${Math.max(3, Math.min(97, f.odds * 100))}%` }} /><b>{Math.round(f.odds * 100)}%</b><small>to win if nothing changes</small></div>
          <div className="mom-opts">{nightPlans(f).map((p, i) => { const [icon, b, small] = p === "kid" ? ["star", `Bring on ${f.kid!.name}`, `${f.kid!.age}, ${f.kid!.job}. Could be anything`] : W[p]; return <button key={p} onClick={() => pick(i)}><Icon name={icon!} size={26} /><span><b>{b}</b><small>{small}</small></span></button>; })}</div>
        </div>
      )}
      {part === "kicks" && <div className="mom-card fn-card"><Kicks x={f} won={!!f.end?.pens} onDone={() => go("end")} /></div>}
      {part === "end" && x.done && <div className="mom-card fn-card"><End done={x.done} close={close} icon={x.done.good ? "trophy" : over ? "ball" : "whistle"} quiet={!!next || more}>{x.done.good && <p className="small muted">The cup is lifted next week.</p>}{next && <button className="btn primary" onClick={() => act({ type: "goFinal", clubId: f.club })}>To match {next.x.series!.no}</button>}<Others x={next ? { ...x, done: undefined } : x} head="Also tonight" /></End></div>}
    </div>
  );
}

// ───────────────────────── The launch ─────────────────────────

/** Ten dots: how often it goes well. */
const Dots = ({ x }: { x: number }) => { const n = Math.round(x * 10); return <span className="ln-dots" role="img" aria-label={`Works ${n} times out of 10`}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</span>; };
export function Launch({ x, answer, close }: Ask<"launch">) {
  const l = x.l, up = l.was !== undefined ? l.score - l.was : 0, pct = (v: number) => `${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}%`;
  const ways = [["film", "Show a nice film", "Nothing can go wrong"], ["laptop", "Do a live demo", "It has to work, now"], ["mic", "Let the audience ask", "Any question, no safety net"]] as const, chance = [1, l.demo, l.ask];
  return (
    <div className="ln">
      <div className={`ln-stage ${x.done && x.done.good === false ? "dark" : ""}`}>
        <div className="ln-screen"><small>{l.lab}</small><b>{l.name}</b><strong><Score to={l.score} /></strong><em>{l.rank === 1 ? "The best in the world" : `Number ${l.rank} of ${l.of}`}</em></div>
        <You size={92} className="ln-you" /><svg viewBox="0 0 360 60" aria-hidden className="ln-hall">{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${i * 23 - 12} 62v-${12 + ((i * 5) % 9)}a12 12 0 0 1 24 0v30z`} />)}</svg>
      </div>
      <div className="mom-card ln-card">
        {x.done ? <End done={x.done} close={close} after={x.done.pick ? 1700 : 0} hush={x.done.pick === 1 ? ["laptop", "It is thinking…"] : ["mic", "Somebody stands up…"]} icon={x.done.good === false ? "thumb_down" : x.done.good ? "heart" : "check"} /> : <>
          <h2>How do you show it?</h2>
          {up > 0 && <p className="small muted">{up.toFixed(1)} points better than your last one{l.next && l.rank > 1 ? `, ${(l.next.score - l.score).toFixed(1)} behind ${l.next.name}` : ""}</p>}
          <div className="mom-opts">{ways.map(([icon, b, small], i) => <button key={b} onClick={() => answer(i)}><Icon name={icon} size={27} /><span><b>{b}</b>{i ? <Dots x={chance[i]!} /> : <small>{small}</small>}</span><strong className="ln-gain"><span className="pos">{pct(LAUNCHES[i]!.good[0])}</span>{i > 0 && <span className="neg">{pct(LAUNCHES[i]!.bad[0])}</span>}</strong></button>)}</div>
          <small className="muted">More or fewer customers for a few weeks</small></>}
      </div>
    </div>
  );
}
const Score = ({ to }: { to: number }) => <>{useCount(to, 1700).toFixed(1)}</>;

// ───────────────────────── The ribbon ─────────────────────────

/** A stadium in the colour of the club, or a hall full of chips, in the same street as the other buildings. */
function Site({ r }: { r: RibbonShow }) {
  const L = r.look, fac = useApp((s) => (r.what === "factory" ? s.game?.industry?.factories.find((f) => f.id === r.id) : undefined));
  if (L && L.kind && r.what !== "stadium") return <BuildingDrawing kind={L.kind} floors={L.floors} level={L.level} extras={(L.extras ?? []) as never} stars={L.stars} />;
  return (
    <figure className="draw lv3"><svg viewBox="0 0 360 210" aria-hidden>
      <circle cx="306" cy="42" r="17" className="d-sun" /><path d="M24 60c0-9 13-11 17-4 6-5 17-1 16 6 7 1 7 10 0 10H27c-9 0-10-10-3-12z" className="d-cloud" /><path d="M0 178V132h26v-18h30v26h22v-34h34v44h136v-30h28v14h26v-34h30v22h28v56z" className="d-far" /><path d="M0 178h360v32H0z" className="d-ground" /><path d="M0 193h360v17H0z" className="d-road" />
      {fac ? <FactoryArt product={fac.product} size={(fac.level || 1) as 1 | 2 | 3} at={{ x: 66, y: 13, width: 228, height: 167 }} /> : r.what === "stadium" ? <g><path d="M52 178V108q128-36 256 0v70z" className="d-wall" /><path d="M46 112q134-46 268 0l-7 16q-127-40-254 0z" fill={L?.color ?? "var(--accent)"} />{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${66 + i * 22} 178v-${34 + 6 * Math.sin((i / 10) * Math.PI)}a7 7 0 0 1 14 0v${34 + 6 * Math.sin((i / 10) * Math.PI)}z`} className="d-win" />)}{[78, 282].map((x) => <g key={x}><path d={`M${x} 104V52`} stroke="var(--d-trim)" strokeWidth="4" /><path d={`M${x - 13} 44h26v13h-26z`} className="d-gold" /></g>)}</g>
        : <g><path d="M44 178V92h272v86z" className="d-wall" /><path d="M38 84h284v11H38z" className="d-trim" />{Array.from({ length: 8 }, (_, i) => <g key={i}><path d={`M${58 + i * 31} 108h23v48h-23z`} className="d-win" />{[0, 1, 2, 3].map((k) => <circle key={k} cx={64 + i * 31} cy={115 + k * 11} r="1.900" fill={(i + k) % 3 ? "#5fbf7a" : "#f0b24d"} />)}</g>)}{[90, 180, 270].map((x) => <path key={x} d={`M${x - 18} 84V68h36v16z`} className="d-wall2" />)}<path d="M166 178v-18h28v18z" className="d-door" /></g>}
    </svg></figure>
  );
}
export function Ribbon({ x, answer, close }: Ask<"ribbon">) {
  const r = x.r, [cut, snip] = useState(false);
  const people: [ReactNode, string, string, string?][] = [
    [<You key="y" size={56} />, "You do it", `${CITIES[r.city].name} learns your name`], [<Portrait key="k" name="Mila Adair" size={56} />, "A child from the street", "The neighbours will come"], [<Portrait key="s" name="Rafael Star" role="executive" size={56} />, "A star", "The whole city, if the star comes", usdShort(r.star)],
  ];
  return (
    <div className="mom-card rb"><small className="mom-tag">{r.record ? `Your biggest ${{ hotel: "hotel", building: "building", stadium: "stadium", hall: "AI campus", factory: "factory" }[r.what]} ever` : "It opens today"}</small>
      <h2>{r.name}</h2><p>{r.line}, {CITIES[r.city].name}</p>
      <div className={`rb-site ${cut ? "cut" : ""}`}><Site r={r} />
        <button className="rb-band" disabled={!x.done || cut} onClick={() => snip(true)} aria-label="Cut the ribbon"><i /><i /><b><svg viewBox="0 0 60 44" aria-hidden><path d="M30 20C18 2 2 4 5 16s16 10 25 4c9 6 22 8 25-4S42 2 30 20z" /><path d="M28 22 16 42l9-2 5-14 5 14 9 2-12-20z" /><circle cx="30" cy="20" r="5.500" /></svg></b>{x.done && !cut && <em><Icon name="scissors" size={34} /></em>}</button>
      </div>
      {!x.done ? <><h3>Who cuts the ribbon?</h3><div className="mom-opts">{people.map(([face, b, small, cost], i) => <button key={b} onClick={() => answer(i)}>{face}<span><b>{b}</b><small>{small}</small></span>{cost && <strong>{cost}</strong>}</button>)}</div></>
        : cut ? <End done={x.done} close={close} icon={x.done.good === false ? "clock" : "scissors"} /> : <button className="btn primary rb-go" onClick={() => snip(true)}>Cut the ribbon</button>}
    </div>
  );
}

// ───────────────────────── Your year ─────────────────────────

const TOLD: Record<string, string> = { rival: "swords", monument: "monument", model: "ai", worth: "medal", cover: "paper", verdict: "gavel", exit: "handshake", ribbon: "scissors", bell: "bell", moment: "star" };
const WISH: Record<string, string> = { worth: "diamond", profit: "money", cup: "trophy", debt: "bank", rich: "crown", model: "ai", monument: "monument", rival: "swords", cafes: "cup" };
/** The line of what you are worth through the year. */
function Path({ y }: { y: YearPage }) {
  const p = y.path, lo = Math.min(...p) * 0.98, hi = Math.max(...p, lo + 1), X = (i: number) => 6 + (i / Math.max(1, p.length - 1)) * 288, Y = (v: number) => 92 - ((v - lo) / (hi - lo)) * 80, pts = p.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  return <svg className="yr-path" viewBox="0 0 300 104" role="img" aria-label="Your net worth through the year"><polygon points={`6,100 ${pts} 294,100`} /><polyline points={pts} pathLength={1} /><circle cx={X(p.length - 1)} cy={Y(p.at(-1)!)} r="5.500" /></svg>;
}
export function NewYear({ x, answer, close }: Ask<"year">) {
  const y = x.y, [n, go] = useState(x.done ? 9 : 0), up = y.before ? y.profit / y.before - 1 : null, grew = y.was ? y.worth / y.was - 1 : null, all = y.parts.reduce((a, p) => a + p.value, 0), many = y.cups.length;
  const pages: { id: string; body: ReactNode }[] = [
    { id: "head", body: <><small>Your year</small><strong className="yr-big">{y.year}</strong><h2>{y.head}</h2><p>{y.sub}</p></> },
    { id: "money", body: <><small>In a normal week you earned</small><strong className={`yr-sum ${y.profit < 0 ? "bad" : ""}`}><Money to={y.profit} ms={1300} sign={y.profit < 0} /></strong>{up !== null && y.before! > 0 && <p>{up >= 0 ? `${Math.round(up * 100)}% more` : `${Math.round(-up * 100)}% less`} than the year before</p>}<Path y={y} /><p>You are worth <b>{usdShort(y.worth)}</b>{grew !== null && <>, {grew >= 0 ? "up" : "down"} {Math.abs(grew * 100).toFixed(0)}%</>}</p></> },
    ...(y.parts.length > 1 ? [{ id: "parts", body: <><small>What it is made of</small><h2>{look(y.parts[0]!.id)?.label ?? "Your company"} is your biggest</h2><ul className="yr-parts">{y.parts.slice(0, 7).map((p, i) => { const was = y.then?.find((t) => t.id === p.id)?.value, d = was ? p.value / was - 1 : null; return <li key={p.id} style={{ "--d": `${0.15 + i * 0.08}s` } as CSSProperties}><Icon name={look(p.id)?.icon ?? "box"} size={24} /><span><b>{look(p.id)?.label ?? p.id}</b><i style={{ width: `${Math.max(3, (p.value / y.parts[0]!.value) * 100)}%` }} /></span><em>{Math.round((p.value / all) * 100)}%{d !== null && <small className={d >= 0 ? "up" : "dn"}>{d >= 0 ? "+" : "−"}{Math.abs(d * 100).toFixed(0)}%</small>}</em></li>; })}</ul></> }] : []),
    ...(many || y.told.length ? [{ id: "told", body: <><small>What people remember</small>{many > 0 && <><h2>{many === 1 ? "One cup" : `${many} cups`}</h2><div className="yr-cups">{y.cups.slice(0, 8).map((c, i) => <span key={i}><Icon name="trophy" size={44} /><Crest name={c.club} color={c.color} size={26} /><small>{c.cup}</small></span>)}</div></>}<ul className="yr-told">{y.told.slice(0, many ? 3 : 4).map((t) => <li key={t.kind + t.head}><Icon name={TOLD[t.kind] ?? "star"} size={26} /><span><b>{t.head}</b><small>{t.sub}</small></span></li>)}</ul></> }] : []),
  ];
  const wish = n >= pages.length, next = () => go((v) => Math.min(pages.length, v + 1));
  return (
    <div className={`yr ${wish ? "" : `p-${pages[n]!.id}`}`} onClick={wish ? undefined : next}>
      <Sky />
      {!x.done && <div className="yr-steps" aria-hidden>{[...pages, 0].map((_, i) => <i key={i} className={i <= n ? "on" : ""} />)}</div>}
      {!wish ? <div className="yr-page" key={n}>{pages[n]!.body}<button className="btn yr-next" onClick={(e) => { e.stopPropagation(); next(); }}>{n === pages.length - 1 ? `On to ${y.year + 1}` : "Next"}</button></div>
        : <div className="mom-card yr-wish">{x.done ? <End done={x.done} close={close} icon="party" button={`Start ${y.year + 1}`}><p className="yr-chosen"><Icon name={WISH[y.goals[x.done.pick]?.kind ?? "worth"]!} size={24} />{y.goals[x.done.pick]?.label}</p></End> : <>
          {y.kept && <div className={`yr-kept ${y.kept.done ? "ok" : ""}`}><Icon name={y.kept.done ? "check" : "close"} size={24} /><span><small>You wanted</small><b>{y.kept.label}</b><small>{y.kept.done ? "And you did it. People talk about it everywhere." : "Not this time."}</small></span></div>}
          <small className="mom-tag">Happy New Year!</small><h2>What do you want from {y.year + 1}?</h2>
          <div className="mom-opts">{y.goals.map((g, i) => <button key={g.label} onClick={() => answer(i)}><Icon name={WISH[g.kind] ?? "star"} size={28} /><span><b>{g.label}</b><small>{g.sub}</small></span></button>)}</div>
          <small className="muted">Keep your word, and people in every city hear about it</small></>}</div>}
    </div>
  );
}
/** Fireworks over the roofs. */
const Sky = () => (
  <svg className="yr-sky" viewBox="0 0 402 874" preserveAspectRatio="xMidYMax slice" aria-hidden>
    {[[76, 168, "#f0b24d", 0], [262, 140, "#e88aa0", 0.9], [176, 236, "#7fc6bd", 1.7], [344, 236, "#f7d98a", 2.5], [40, 292, "#e2674c", 3.2]].map(([x, y, c, d]) => <g key={String(x)} className="yr-fire" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${d}s` }} stroke={c as string} strokeWidth="4" strokeLinecap="round">{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = i % 2 ? 44 : 62; return <path key={i} d={`M${(x as number) + Math.cos(a) * 18} ${(y as number) + Math.sin(a) * 18}L${(x as number) + Math.cos(a) * r} ${(y as number) + Math.sin(a) * r}`} />; })}</g>)}
    <path d="M0 874V740h36v-46h44v62h30v-96h50v70h34v-40h42v58h28v-104h20l10-26 10 26h16v88h38v-34h44v176z" fill="#141a33" />{Array.from({ length: 34 }, (_, i) => <path key={i} d={`M${8 + ((i * 53) % 384)} ${772 + ((i * 29) % 88)}h7v9h-7z`} fill="#f7d98a" opacity={i % 3 ? 0.75 : 0.25} />)}
  </svg>
);
