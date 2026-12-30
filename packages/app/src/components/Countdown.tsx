import { useEffect, useRef, useState } from "react";
import { CHECK_COST, CITIES, FLIGHT, ISLE_STYLES, MEGA, auctionOpen, cargoOf, challenger, launchRisk, openParts, partDef, projectOf, type GameState, type Launch, type MegaKind } from "@b2b/engine";
import { Head, plural, signed, usdShort } from "../places/parts";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { IsleArt, RailArt, SpaceArt } from "../ui/MegaArt";
import { Confetti } from "./Confetti";
import "../css/moments.css";
import "../css/energy.css";
import "../css/mega.css";

/** What you have seen already in this game. */
const seen = new Set<string>();
const SKY = [["sun", "Clear sky", "ok"], ["wind", "A lot of wind", "mid"], ["cloud", "A storm", "bad"]] as const;
/** How many out of ten come home. */
const chance = (risk: number) => { const n = Math.round((1 - risk) * 20) / 2; return `${n >= 10 ? "More than 9.5" : n} out of 10`; };

/** Weather, screens and chance: what you know before you press. */
function Checks({ l, risk }: { l: Launch; risk: number }) {
  const [icon, word, tone] = SKY[l.sky];
  return <div className="mg-check"><span className={tone}><Icon name={icon} size={22} /><span><small>The sky</small>{word}</span></span><span className={l.light ? "mid" : "ok"}><Icon name={l.light ? "warning" : "check"} size={22} /><span><small>The screens</small>{l.light ? "An orange light" : "All green"}</span></span><span className={risk > 0.25 ? "bad" : risk > 0.13 ? "mid" : "ok"} style={{ gridColumn: "1 / -1" }}><Icon name="target" size={22} /><span><small>It goes well</small>{chance(risk)}</span></span></div>;
}

/** On the page of the spaceport: the next rocket. */
export function LaunchCard() {
  const game = useApp((s) => s.game)!, setCountdown = useApp((s) => s.setCountdown), p = projectOf(game, "space"), sp = p?.space;
  if (!p || !openParts(p).includes("rocket")) return null;
  const l = sp?.launch, c = l && cargoOf(l), last = sp?.last;
  return (
    <div className="card"><Head icon="rocket" tone="blue" end={sp ? <small className="muted">{sp.streak > 1 ? `${sp.streak} in a row went well` : `${sp.n} so far`}</small> : undefined}>{l && l.week <= game.week ? "A rocket stands on the pad" : "The next rocket"}</Head>
      {l && c ? <><p><b>{c.name}</b>: {c.text.replace(/^./, (x) => x.toLowerCase())}. They pay {usdShort(c.pay * 100)}, and a launch costs {usdShort(FLIGHT[c.big ? "big" : "small"].cost * 100)}.</p>
        {l.week <= game.week ? <button className="btn primary block" onClick={() => setCountdown(true)}>To the control room</button> : <p className="small muted">{l.waits ? "You waited. They try again next week." : "It goes next week."}</p>}</>
        : <p className="muted small">{sp ? `A customer is getting ready: ${plural(Math.max(1, sp.next - game.week), "week")}.` : "The first customer calls soon."}</p>}
      {last && <p className={`small ${last.ok ? "muted" : "neg"}`}>Last time: {cargoOf(last).name.toLowerCase()}, {last.ok ? "up, and well" : "lost"}.</p>}</div>
  );
}

/** After so many launches your people know how it goes, and can do it without you. */
const PEOPLE_FROM = 3;
interface Opened { key: string; kind: MegaKind; id: string; late: number; over: number; all: boolean }
const opened = (s: GameState): Opened[] => (s.mega?.projects ?? []).flatMap((p) => p.parts.filter((q) => q.opened === s.week - 1).map((q) => ({ key: `${s.mega!.founded}:${p.kind}:${q.id}`, kind: p.kind, id: q.id, late: q.done - q.said, over: Math.round(((q.paid - q.first) / q.first) * 100), all: openParts(p).length === MEGA[p.kind].parts.length }))).filter((x) => !seen.has(x.key));
/** A rocket on the pad asks you every time, unless your people press the button. */
function onPad(s: GameState): string | null {
  const sp = projectOf(s, "space")?.space, l = sp?.launch;
  if (!sp || !l || sp.auto || l.week > s.week) return null;
  const key = `${s.mega!.founded}:${l.n}:${l.waits}`;
  return seen.has(key) ? null : key;
}

/** An opening day, or a rocket that counts to zero. `ready`: nothing else is on the screen. */
export function Countdown({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), asked = useApp((s) => s.countdown), setAsked = useApp((s) => s.setCountdown), box = useRef<HTMLDivElement>(null), [, again] = useState(0);
  const [flew, setFlew] = useState<{ ok: boolean; pay: number; name: string; big: boolean; people: boolean; first: boolean } | null>(null), [done, setDone] = useState(false);
  const p = projectOf(game, "space"), sp = p?.space, l = sp?.launch, part = opened(game)[0], key = onPad(game), free = !challenger(game) && !auctionOpen(game);
  const day = !flew && !asked && ready && free ? part : undefined, fly = !!flew || (!!l && l.week <= game.week && (asked || (ready && free && !part && !!key))), up = !!day || fly;
  useEffect(() => { if (up) box.current?.focus({ preventScroll: true }); }, [up]);
  useEffect(() => { if (!flew || done) return; const t = setTimeout(() => setDone(true), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 2900); return () => clearTimeout(t); }, [flew, done]);
  useEffect(() => { if (asked && !flew && !(l && l.week <= game.week)) setAsked(false); }, [asked, flew, l, game.week, setAsked]);
  if (!up) return null;
  if (day) {
    const M = MEGA[day.kind], q = projectOf(game, day.kind)!, close = () => { seen.add(day.key); again((n) => n + 1); }, d = partDef(day.kind, day.id), n = openParts(q).length;
    const head = day.all ? { rail: "Lisbon to London", isle: "The island is ready", space: "To the moon and back" }[day.kind] : day.kind === "rail" ? "The first train leaves" : d.name;
    const text = day.kind === "rail" ? `${d.name}, at 320 kilometres an hour. The mayor missed it.` : day.kind === "isle" ? (day.id === "sand" ? "The sea has a hill in it now, and a flag on top." : day.id === "shore" ? "There are streets, and somebody already parked wrong." : day.id === "tower" ? "You see it from the beach of the city, and the lights stay on all night." : ISLE_STYLES[q.style ?? "port"].sold ? "The houses are sold, and the first people argue about the hedge." : "The first people arrive with far too many bags.") : day.id === "rocket" ? "It stands there, and it points up. The first customer called already." : day.id === "big" ? "Tall as a cathedral. The moon is on the price list now." : `${d.name} are ready, and it smells of new concrete.`;
    return (
      <Shell box={box} label={`${d.name} is ready`} onClose={close}>
        <Confetti count={80} />
        <div className="dl-art">{day.kind === "rail" ? <RailArt open={openParts(q)} busy={q.parts.filter((x) => x.opened === undefined).map((x) => x.id)} /> : day.kind === "isle" ? <IsleArt style={q.style} stage={n} /> : <SpaceArt stage={n} big={day.id === "big"} />}</div>
        <span className="mom-tag">{day.kind === "rail" ? M.own : `${M.own}, ${CITIES[q.city].name}`}</span>
        <div className="dl-body in"><h2>{head}</h2><p>{text}</p><p className="small muted">{day.late > 0 ? `${plural(day.late, "week")} later than they said` : day.late < 0 ? `${plural(-day.late, "week")} early` : "On time"}, and {day.over > 1 ? `${day.over}% dearer` : "for the price they said"}. {n} of {M.parts.length} parts are open.</p>
          <button className="btn primary block" onClick={() => { close(); open({ kind: "mega", project: day.kind }); }}>{day.all ? "Have a look" : "What comes next?"}</button></div>
      </Shell>
    );
  }
  const close = () => { if (key) seen.add(key); setAsked(false); setFlew(null); setDone(false); again((n) => n + 1); };
  if (flew) return (
    <Shell box={box} label="The launch" onClose={close} onTap={() => setDone(true)}>
      {done && flew.ok && <Confetti count={flew.first ? 160 : 80} />}
      <div className="dl-art"><SpaceArt stage={4} big={flew.big} people={flew.people} go={flew.ok ? "up" : "lost"} /></div>
      <span className="mom-tag">{done ? flew.name : "3, 2, 1 …"}</span>
      <div className={`dl-body ${done ? "in" : "wait"}`} aria-live="polite">{flew.ok ? <><h2>{flew.first ? "They walk on the moon" : "Up, and well"}</h2><p>{flew.first ? "Half of the world watched. One of them fell over, laughing." : "It turned around, and landed on its own feet."} <b className="pos">{signed(flew.pay)}</b> for you.</p></> : <><h2>It did not get far</h2><p>{flew.people ? "The capsule with the people came down by parachute. Everybody is safe." : "Pieces came down in the sea. Nobody was hurt."} A new rocket costs {usdShort(FLIGHT[flew.big ? "big" : "small"].lost * 100)}, and takes a few weeks.</p></>}
        <button className="btn primary block" onClick={close}>{flew.ok ? "Next one, please" : "Try again"}</button></div>
    </Shell>
  );
  const c = cargoOf(l!), risk = launchRisk(game, sp!, l!), F = FLIGHT[c.big ? "big" : "small"];
  const go = () => { if (!act({ type: "launch", how: "go" })) return; useApp.setState({ toast: null }); const r = projectOf(useApp.getState().game!, "space")?.space?.last; if (r) { if (key) seen.add(key); setDone(false); setFlew({ ok: r.ok, pay: r.pay - F.cost * 100, name: c.name, big: !!c.big, people: !!c.people, first: !!c.first }); } };
  const later = (how: "wait" | "check") => { if (act({ type: "launch", how })) close(); };
  return (
    <Shell box={box} label="The control room" onClose={close}>
      <div className="dl-art"><SpaceArt stage={4} big={!!c.big} people={!!c.people} sky={l!.sky} /></div>
      <span className="mom-tag">{CITIES[p!.city].name}, the control room</span>
      <div className="dl-body in"><h2>{c.name}</h2><p>{c.text}. They pay {usdShort(c.pay * 100)}, a launch costs {usdShort(F.cost * 100)}, and a lost rocket {usdShort(F.lost * 100)}.</p>
        <Checks l={l!} risk={risk} />
        <div className="mg-go"><button className="btn primary block" onClick={go}>Launch</button><div className="two"><button className="btn" onClick={() => later("wait")}>Wait a week</button><button className="btn" onClick={() => later("check")}>{l!.light ? "Find the fault" : "Check it all again"}<small className="muted"> {usdShort(CHECK_COST)}</small></button></div></div>
        {sp!.n >= PEOPLE_FROM && <button className="mg-people" onClick={() => { if (act({ type: "setLaunch", auto: true })) close(); }}><Icon name="team" size={20} /><span><b>Let my people do this from now on</b><small>They wait for good weather. Change it back at the spaceport.</small></span></button>}</div>
    </Shell>
  );
}
function Shell({ box, label, onClose, onTap, children }: { box: React.RefObject<HTMLDivElement | null>; label: string; onClose: () => void; onTap?: () => void; children: React.ReactNode }) {
  return <div ref={box} tabIndex={-1} className="mom mom-mega" role="dialog" aria-modal="true" aria-label={label} onClick={onTap}><button className="mom-x" aria-label="Not now" onClick={(e) => { e.stopPropagation(); onClose(); }}><Icon name="close" size={20} /></button><div className="mom-card hm-card">{children}</div></div>;
}
