import { useState } from "react";
import {
  CITIES, FARES, ISLE_STYLES, MEGA, MEGA_BUILDERS, MEGA_KINDS, MEGA_MIN_VALUE, PLACE, bidsFor, billOf, groupMoney, inWork, isleWeek, megaAskWhere, megaBill, megaBlocked, megaBosses, megaCo, megaDream, megaGuests, megaMoment, megaWorth, onSale, openParts, partDef, partPlan, partsLeft, projectOf, railPairs, railWeek, valuation, weeklySurplus, weeksLeft,
  type Builder, type CityId, type Fare, type GameState, type IsleStyle, type MegaKind, type MegaPart, type MegaProject,
} from "@b2b/engine";
import { OwnLine } from "./OwnParts";
import { useApp } from "../store";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { ChoiceCard } from "../components/ChoiceCard";
import { LaunchCard } from "../components/Countdown";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { Icon, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { MegaArt, RailArt } from "../ui/MegaArt";
import { BossCard } from "./StoresPlace";
import { Facts, Glance, Head, NeedsCard, Picks, Setting, SureButton, goodBad, plural, signed, usdShort } from "./parts";
import "../css/mega.css";

const TONE: Record<MegaKind, Tone> = { rail: "violet", isle: "teal", space: "blue" };
const years = (weeks: number) => (weeks < 48 ? plural(weeks, "week") : `${(weeks / 52).toFixed(weeks % 52 < 4 || weeks % 52 > 48 ? 0 : 1)} years`);
const dollars = (x: number) => Math.round(x * 100);
/** What the open parts bring together when one more is ready, a week. */
function more(kind: MegaKind, open: readonly string[], id: string, city: CityId, style: IsleStyle): number | null {
  if (kind === "space") return null;
  const f = (l: readonly string[]) => (kind === "rail" ? railWeek(l) : isleWeek(l, style, city)), d = f([...open, id]) - f(open); return d > 0 ? dollars(d) : null;
}

/** A railway, an island, a spaceport: what no company builds in a normal life. */
export function MegaPlace({ project }: { project?: MegaKind }) { return project ? <Project key={project} kind={project} /> : <Plans />; }

function Plans() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), m = game.mega, e = megaCo(game), worth = valuation(game).equity, why = megaBlocked(game, worth), bill = megaBill(game), left = weeklySurplus(game), money = groupMoney(game), q = megaMoment(game), last = m?.history.at(-1);
  const started = MEGA_KINDS.filter((k) => projectOf(game, k)), kinds = [...started, ...MEGA_KINDS.filter((k) => !started.includes(k))];
  return (
    <PlaceFrame title={e?.name ?? "Something very big"} subtitle={e ? started.map((k) => MEGA[k].own).join(", ") || "Nothing on the drawing board" : "It will still stand in a hundred years"} icon="crane" hero={<MegaArt kind={kinds[0]!} p={projectOf(game, kinds[0]!)} />}>
      <section className="stack"><SoldNote kind="mega" />
      {m && started.length > 0 && <Glance tone="violet" items={[{ label: "Builders ask", value: bill ? usdShort(bill) : "Nothing", sub: bill ? "a week" : "no work now" }, { label: "It brings", value: last ? signed(last.profit) : "–", tone: goodBad(last?.profit ?? 0), sub: "a week" }, { label: "Your group", value: signed(left), tone: goodBad(left), sub: "after all works" }]} />}
      {q && <ChoiceCard ask={q} until={q.until} who={m?.boss?.name ?? "the foreman"} onPick={(pick) => act({ type: "answerMega", pick })} />}
      {bill > 0 && left < 0 && <p className="card highlight small"><b>Your cash lasts {plural(Math.max(0, Math.floor(money / -left)), "week")} at this speed.</b> After that the builders wait until there is money again. Nothing is borrowed for you.</p>}
      {why && <NeedsCard needs={[{ label: "Worth of your company", have: worth, want: MEGA_MIN_VALUE * 100, show: usdShort }]}>Ministers and banks only listen to somebody very large.</NeedsCard>}
      {kinds.map((k) => <Plan key={k} kind={k} onClick={() => open({ kind: "mega", project: k })} />)}
      {!m && <p className="small muted">You pay a tenth on the first day, and the rest week by week while they build. Every part opens and earns by itself, so you can stop after one.</p>}
      {m && <BossCard boss={m.boss} role="Leads the works" does={["Bad surprises get smaller", "Rockets come home more often", "Answers when something comes up and you don't"]} choices={megaBosses(game)} onHire={(bossId) => act({ type: "hireMegaBoss", bossId })} onFire={() => act({ type: "fireMegaBoss" })} />}
      {m && (onSale(game, "mega") || bidsFor(game, "mega").length > 0 || started.some((k) => openParts(projectOf(game, k)).length > 0)) && <SaleCard kind="mega" />}</section>
    </PlaceFrame>
  );
}

function Plan({ kind, onClick }: { kind: MegaKind; onClick: () => void }) {
  const game = useApp((s) => s.game)!, M = MEGA[kind], p = projectOf(game, kind), n = openParts(p).length, busy = inWork(p), bill = busy.reduce((x, q) => x + (q.paused ? 0 : billOf(q)), 0), d = megaDream(game, kind, p?.city ?? M.places.reduce((a, b) => ((PLACE[a]?.cost ?? 1) <= (PLACE[b]?.cost ?? 1) ? a : b)), p?.style);
  return (
    <button className="mg-plan" onClick={onClick}>
      <span className="pic"><MegaArt kind={kind} p={p} />{p && <span className="mg-tag">{n ? `${n} of ${M.parts.length} open` : "Being built"}{busy.length ? `, ${busy.length} in work` : ""}</span>}</span>
      <span className="txt"><b className="t">{p ? `${M.own}${kind === "rail" ? "" : `, ${CITIES[p.city].name}`}` : M.name}</b>
        {!p && <span className="small muted">{M.text}.</span>}
        {p ? <span className="mg-nums"><span>{usdShort(p.paid)}<small>in it so far</small></span><span>{bill ? usdShort(bill) : "–"}<small>builders a week</small></span><span className={goodBad(p.last?.profit ?? 0)}>{p.last ? signed(p.last.profit) : "–"}<small>it brings a week</small></span></span>
          : <span className="mg-nums"><span>{usdShort(d.cost)}<small>{kind === "rail" ? "the whole line" : "from, all parts"}</small></span><span>{years(d.weeks)}<small>at the fastest</small></span><span className="pos">{signed(d.week)}<small>a week, all ready</small></span></span>}
      </span>
    </button>
  );
}

// ───────────────────────── One of them ─────────────────────────

function Project({ kind }: { kind: MegaKind }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), M = MEGA[kind], p = projectOf(game, kind), [city, setCity] = useState<CityId>(M.places[0]!), [style, setStyle] = useState<IsleStyle>("beach"), where = p?.city ?? city, look = p?.style ?? style;
  const why = megaBlocked(game, valuation(game).equity), ready = openParts(p), busy = inWork(p), bill = busy.reduce((x, q) => x + (q.paused ? 0 : billOf(q)), 0), q = megaMoment(game), mine = q && megaAskWhere(game) === kind;
  const hero = kind === "rail" ? <RailArt open={ready} busy={busy.map((x) => x.id)} /> : p ? undefined : <MegaArt kind={kind} />;
  return (
    <PlaceFrame title={p ? M.own : M.name} subtitle={p ? (kind === "rail" ? "Lisbon, Madrid, Paris, Brussels, London" : `${CITIES[p.city].name}${p.style ? `, ${ISLE_STYLES[p.style].label.toLowerCase()}` : ""}`) : M.headline} icon={M.icon} hero={hero} onBack={() => open({ kind: "mega" })}>
      <section className="stack">{p ? <Glance tone={TONE[kind]} items={[{ label: "Open", value: `${ready.length} of ${M.parts.length}`, sub: "parts" }, { label: "Builders ask", value: bill ? usdShort(bill) : "–", sub: bill ? "a week" : "no work now" }, { label: "It brings", value: p.last ? signed(p.last.profit) : "–", tone: goodBad(p.last?.profit ?? 0), sub: "a week" }]} /> : <p>{M.text}.</p>}
      {mine && <ChoiceCard ask={q} until={q.until} who={game.mega?.boss?.name ?? "the foreman"} onPick={(pick) => act({ type: "answerMega", pick })} />}
      {kind === "space" && p && <LaunchCard />}
      {!p && kind !== "rail" && <Where kind={kind} city={city} onPick={setCity} />}
      {!p && kind === "isle" && <div className="card"><Head icon="island" tone="teal">What is it for?</Head><Picks<IsleStyle> value={style} onPick={setStyle} options={(Object.keys(ISLE_STYLES) as IsleStyle[]).map((id) => ({ id, label: ISLE_STYLES[id].label, icon: ISLE_STYLES[id].icon, tone: "teal", sub: `${signed(megaDream(game, "isle", city, id).week)} a week` }))} /><p className="small muted">{ISLE_STYLES[style].text}. You can't change this later.</p></div>}
      <Parts kind={kind} p={p} city={where} style={look} why={why} />
      {kind === "rail" && p && ready.length > 0 && <Fares p={p} />}
      {p && ready.length > 0 && p.history.length > 7 && <div className="card"><Head icon="chart" tone={TONE[kind]}>What it brings a week</Head><LineChart height={120} series={[{ name: "Profit", color: "var(--violet)", points: p.history.slice(-104).map((h, i, l) => [i - l.length + 1, h.profit / 100] as const) }]} format={(v) => usdShort(v * 100)} label={(x) => (x === 0 ? "now" : `${-x} weeks ago`)} /></div>}
      {p && <Money p={p} />}</section>
    </PlaceFrame>
  );
}

function Where({ kind, city, onPick }: { kind: MegaKind; city: CityId; onPick: (c: CityId) => void }) {
  const game = useApp((s) => s.game)!, L = MEGA[kind].places;
  return <div className="card"><Head icon="flag" tone={TONE[kind]}>Where?</Head><Picks<CityId> cols={3} value={city} onPick={onPick} options={L.map((id) => ({ id, label: `${CITIES[id].flag} ${CITIES[id].name}`, sub: usdShort(megaDream(game, kind, id).cost) }))} /><p className="small muted">{PLACE[city]!.text}.{kind === "space" && PLACE[city]!.sky ? ` The wind stops ${Math.round(PLACE[city]!.sky! * 10) <= 1 ? "one launch day in ten" : `${Math.round(PLACE[city]!.sky! * 10)} launch days in ten`}.` : ""}</p></div>;
}

/** All parts, one after the other: what is open, what they build, and what you can start. */
function Parts({ kind, p, city, style, why }: { kind: MegaKind; p?: MegaProject; city: CityId; style: IsleStyle; why: string | null }) {
  const game = useApp((s) => s.game)!, M = MEGA[kind], left = partsLeft(p, kind), free = left.filter((x) => !x.wait), [pick, setPick] = useState<string | null>(null), ready = openParts(p), on = pick ?? (!inWork(p).length || (kind !== "rail" && free.length === 1) ? free[0]?.def.id : null);
  return (
    <div className="card"><Head icon="crane" tone={TONE[kind]} end={<small className="muted">{ready.length ? `${ready.length} of ${M.parts.length} open` : p ? "" : "start with one"}</small>}>{kind === "rail" ? "The line, piece by piece" : "One after the other"}</Head>
      <div className="mg-parts">{M.parts.map((d) => {
        const q = p?.parts.find((x) => x.id === d.id), wait = left.find((x) => x.def.id === d.id)?.wait;
        if (q) return <Running key={d.id} kind={kind} q={q} />;
        const gain = more(kind, ready, d.id, city, style), cost = partPlan(game, kind, d.id, "solid", city).cost;
        return <div key={d.id}>
          <button className={`mg-part ${wait ? "" : "next"}`} disabled={!!wait} aria-expanded={on === d.id} onClick={() => setPick(on === d.id ? "" : d.id)}><span className="mg-dot"><Icon name={wait ? "lock" : "plus"} size={17} /></span><span><b>{d.name}</b><small className="muted sub">{wait ? `After: ${wait.toLowerCase()}` : `${d.text}`}</small></span><span className="right">{usdShort(cost)}{gain ? <small className="pos">{signed(gain)} a week</small> : <small>{plural(d.weeks, "week")}</small>}</span></button>
          {on === d.id && !wait && <Begin kind={kind} id={d.id} p={p} city={city} style={style} why={why} onDone={() => setPick(null)} gain={gain} />}
        </div>;
      })}</div>
    </div>
  );
}

function Running({ kind, q }: { kind: MegaKind; q: MegaPart }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [show, setShow] = useState(false), d = partDef(kind, q.id), done = q.opened !== undefined, stop = q.paused || q.dry, extra = q.cost - q.first, late = q.weeks - q.said;
  return (
    <div>
      <button className={`mg-part ${done ? "open" : "busy"}`} aria-expanded={show} onClick={() => setShow(!show)}><span className="mg-dot"><Icon name={done ? "check" : stop ? "warning" : "hammer"} size={18} /></span>
        <span><b>{d.name}</b><small className={`sub ${q.dry ? "neg" : "muted"}`}>{done ? `Open for ${years(Math.max(1, game.week - q.opened!))}` : q.paused ? "You stopped the work" : q.dry ? "No money: the builders went home" : `Ready in ${plural(weeksLeft(q), "week")}${q.told ? "" : ", they say"}`}</small>{!done && <span className="mg-bar"><i style={{ width: `${Math.round((q.done / q.weeks) * 100)}%` }} /></span>}</span>
        <span className="right">{done ? usdShort(q.paid) : q.paused ? "–" : usdShort(billOf(q))}<small>{done ? "it cost" : "a week"}</small></span></button>
      {show && <div className="mg-more"><Facts rows={[["Who builds it", MEGA_BUILDERS[q.builder].label], ["Price on the first day", usdShort(q.first)], [done ? "What it became" : "What they say now", <>{usdShort(done ? q.paid : q.cost)}{Math.abs(extra) > q.first * 0.005 && <> ({extra > 0 ? "+" : "−"}{Math.abs(Math.round((extra / q.first) * 100))}%)</>}</>, extra > q.first * 0.02 ? "neg" : ""], !done && ["Paid so far", usdShort(q.paid)], late > 0 && ["Later than they said", plural(late, "week"), "neg"]]} />
        {!done && !q.told && <p className="small muted">Halfway they count again. Then you know what it really costs.</p>}
        {!done && <button className="btn small ghost" onClick={() => act({ type: "pausePart", kind, part: q.id, pause: !q.paused })}>{q.paused ? "Go on with the work" : "Stop the work for now"}</button>}</div>}
    </div>
  );
}

function Begin({ kind, id, p, city, style, why, gain, onDone }: { kind: MegaKind; id: string; p?: MegaProject; city: CityId; style: IsleStyle; why: string | null; gain: number | null; onDone: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [who, setWho] = useState<Builder>("solid"), plan = partPlan(game, kind, id, who, city), money = groupMoney(game), left = weeklySurplus(game), after = left - plan.perWeek, far = after < 0 ? Math.floor((money - plan.start) / -after) : Infinity;
  return (
    <div className="mg-more">
      <Picks<Builder> value={who} onPick={setWho} options={(Object.keys(MEGA_BUILDERS) as Builder[]).map((b) => ({ id: b, label: MEGA_BUILDERS[b].label, sub: usdShort(partPlan(game, kind, id, b, city).cost) }))} />
      <p className="small muted">{MEGA_BUILDERS[who].text}.</p>
      <Facts rows={[["On the first day", usdShort(plan.start)], ["Then, every week", usdShort(plan.perWeek)], ["Ready in", plural(plan.weeks, "week")], ["On a bad day", `${usdShort(plan.worst)}, ${plural(plan.late, "week")} late`, plan.worst > plan.cost * 1.2 ? "neg" : ""], gain !== null && ["When it runs", `${signed(gain)} a week`, "pos"]]} />
      <OwnLine deal={plan.own} />
      {far < plan.weeks && <p className="small neg">Your group {left > 0 ? `earns ${usdShort(left)} a week` : "earns nothing extra now"}: with your cash you can pay {far > 0 ? `${plural(far, "week")} of this` : "less than a week of this"}. After that the builders wait for money.</p>}
      <button className="btn primary block" disabled={!!why || money < plan.start} onClick={() => { if (act({ type: "buildPart", kind, part: id, builder: who, ...(p ? {} : { city, style }) })) onDone(); }}>Start, and pay {usdShort(plan.start)}</button>
      {why ? <p className="small neg">{why}</p> : money < plan.start ? <p className="small neg">You have {usdShort(money)}.</p> : null}
    </div>
  );
}

function Fares({ p }: { p: MegaProject }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), fare = p.fare ?? "normal", lock = p.grant && p.grant > game.week ? p.grant - game.week : 0, pairs = railPairs(openParts(p)).sort((a, b) => b.week - a.week), sum = pairs.reduce((x, q) => x + q.week, 0);
  return (
    <div className="card"><Head icon="tag" tone="violet">What does a ticket cost?</Head>
      <Picks<Fare> value={fare} onPick={(f) => act({ type: "setFare", fare: f })} options={(Object.keys(FARES) as Fare[]).map((id) => ({ id, label: FARES[id].label, sub: `${signed(dollars(sum * FARES[id].week * (1 - (p.less ?? 0))))} a week`, off: !!lock && id !== "low" }))} />
      <p className="small muted">{lock ? `The countries paid for cheap tickets: ${plural(lock, "more week")}.` : `${FARES[fare].text}.`} Guests in your places along the line: <b className="pos">+{(FARES[fare].guests * (openParts(p).length > 2 ? 1.3 : 1) * 100).toFixed(1)}%</b>.</p>
      <h4>Who takes it</h4>
      <div className="mg-pairs">{pairs.slice(0, 6).map((q) => <span key={q.a + q.b}><small>{CITIES[q.a].name} – {CITIES[q.b].name}</small><i style={{ width: `${Math.max(6, (q.week / pairs[0]!.week) * 100)}%` }} /></span>)}</div>
      {pairs.length > 1 && <p className="small muted">The longer the line, the more cities people can go to without changing.</p>}</div>
  );
}

function Money({ p }: { p: MegaProject }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), worth = megaWorth(game, p), on = openParts(p).length > 0, guests = p.kind === "rail" ? 0 : (megaGuests(game, p.city) - 1) * 100;
  return (
    <div className="card"><Head icon="receipt" tone="muted">In numbers</Head>
      <Facts rows={[["Money in it", usdShort(p.paid)], on && ["It brought so far", signed(p.total), goodBad(p.total)], ["A buyer would pay", usdShort(worth), worth >= p.paid ? "pos" : ""], guests > 0 && [`More guests in ${CITIES[p.city].name}`, `+${guests.toFixed(1)}%`, "pos"], p.space && ["Rockets", `${p.space.good} up, ${p.space.lost} lost`]]} />
      {p.space && <Setting icon="team" title="Let your people press the button" sub={p.space.auto ? "They wait for good weather. You read about it afterwards" : "You decide at every launch. Say nothing, and they decide"}><Toggle on={!!p.space.auto} onChange={(auto) => act({ type: "setLaunch", auto })} /></Setting>}
      <div className="row"><SureButton yes={`Yes, sell for ${usdShort(worth)}`} onYes={() => act({ type: "sellMega", kind: p.kind })}>Sell {MEGA[p.kind].own.toLowerCase()}</SureButton></div></div>
  );
}
export type { GameState };
