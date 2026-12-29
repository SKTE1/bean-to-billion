import { useState } from "react";
import {
  BLOCS, BLOC_IDS, CITIES, LABEL, LOBBY, POLITICS_FROM, RULINGS, VOTES, favoursFor, forecast, friendly, govMood, hearingNow, lead, lobbyCost, pieces, pressure, probeMoment, ruleWeek, seatsAhead, stateMoment, theirName, topReigns, valuation, votesOf, weekToDate,
  type BlocId, type FavourOption, type LobbySize, type PastProbe, type Ruling,
} from "@b2b/engine";
import { useApp } from "../store";
import { ChoiceCard } from "../components/ChoiceCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Icon } from "../ui/Icon";
import { Hall, HallKey } from "../ui/HallArt";
import { Facts, Glance, Head, Item, NeedsCard, Picks, SureButton, plural, usdShort } from "./parts";
import "../css/politics.css";

const MOOD = { calm: ["sun", "Quiet"], clouds: ["cloud", "They talk about you"], storm: ["warning", "Close to an investigation"], probe: ["gavel", "Investigation"] } as const;
export const RULING: Record<Ruling, string> = { free: "Nothing", fine: "A fine", tax: "A fine and a tax for giants", split: "A fine, and a part must go" };
const PAST: Record<PastProbe["ruling"], string> = { free: "Nothing found", fine: "A fine", tax: "A fine and a tax", split: "A part had to go", deal: "You made a deal", stopped: "Stopped" };
const COLOR: Record<BlocId, string> = { europe: "#3b62a8", america: "#a8433b", asia: "#2f7d6b" };
/** The parliament that worries most. */
const hottest = (s: NonNullable<ReturnType<typeof useApp.getState>["game"]>): BlocId => (s.politics?.probe?.bloc ?? [...BLOC_IDS].sort((a, b) => (s.politics ? lead(s.politics.blocs[b]) - lead(s.politics.blocs[a]) : 0))[0]!);

/** Three parliaments, and how they look at you. */
export function PoliticsPlace({ bloc }: { bloc?: BlocId }) { const known = useApp((s) => !!s.game!.politics); return bloc && known ? <OneBloc key={bloc} b={bloc} /> : <AllBlocs />; }

/** What waits for an answer: a letter, a question, a chair at a hearing, a fine, or a part that has to go. */
function Waiting({ b }: { b?: BlocId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), call = useApp((s) => s.setSummons), P = game.politics, q = probeMoment(game), a = stateMoment(game), h = hearingNow(game), here = (x?: BlocId) => !b || b === x, gc = game.executives?.gc?.name;
  if (!P) return null;
  const p = P.probe, v = P.verdict, o = P.order;
  return (
    <>
      {v && here(v.bloc) && <div className="card highlight"><Head icon="gavel" tone="rose">{BLOCS[v.bloc].label} has voted</Head><p>{v.against + v.left} of {VOTES} against you. {RULING[v.ruling]}{v.fine ? <>: <b>{usdShort(v.fine)}</b></> : ""}.</p><button className="btn primary block" onClick={() => call(true)}>{v.fine ? "Choose how you pay" : "See the vote"}</button></div>}
      {h && p && here(p.bloc) && h.asks.some((x) => x.pick === undefined) && <div className="card highlight"><Head icon="law" tone="gold" end={<small className="muted">{p.step!.until - game.week <= 1 ? "this week" : plural(p.step!.until - game.week, "week")}</small>}>They wait for you</Head><p>Three members of the parliament want to ask you something. If your chair stays empty, they take a photo of it.</p><button className="btn primary block" onClick={() => call(true)}>To the hearing</button></div>}
      {q && here(p!.bloc) && <ChoiceCard ask={q} until={q.until} who={gc ?? "the calendar"} foot={gc ? undefined : "Without an answer it goes on without you."} onPick={(pick) => act({ type: "answerProbe", pick })} />}
      {o && here(o.bloc) && <div className="card st-ask highlight"><Head icon="scissors" tone="rose" end={<small className="muted">{plural(Math.max(1, o.until - game.week), "week")}</small>}>One of these has to go</Head><p>{BLOCS[o.bloc].label} finds {theirName(game, o.sector)} too big. You choose what you let go of. If you wait too long, they choose.</p>
        {pieces(game).map((x, i) => <SureButton key={x.label} className="st-ask-opt" yes={<span className="grow"><b>Let it go?</b><small className="muted">This can't be undone</small></span>} onYes={() => act({ type: "letGo", pick: i })}><Icon name={x.icon} size={22} /><span className="grow"><b>{x.label}</b><small className="muted">{x.sub}</small></span><b className={x.price ? "pos" : "muted"}>{x.price ? `+${usdShort(x.price)}` : "nothing"}</b></SureButton>)}</div>}
      {a && here(a.bloc) && <ChoiceCard ask={a} until={a.until} extra={!b && <small className="muted">{BLOCS[a.bloc].label} asks</small>} foot="Say nothing, and they remember that." onPick={(pick) => act({ type: "answerState", pick })} />}
    </>
  );
}

function AllBlocs() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), P = game.politics, worth = valuation(game).equity, top = hottest(game), T = P && votesOf(P.blocs[top]), week = P ? BLOC_IDS.reduce((a, b) => a + lobbyCost(game, P.blocs[b].lobby), 0) : 0, extra = P ? P.rules.reduce((a, r) => a + ruleWeek(game, r.sector, r.bloc, r.part), 0) + P.fines.reduce((a, f) => a + (f.appeal === undefined ? Math.min(f.left, f.perWeek) : 0), 0) : 0;
  return (
    <PlaceFrame title="Governments" subtitle={P ? "They look at everybody who gets very big" : "Nobody in a capital knows your name"} icon="monument" hero={<Hall room forYou={T?.forYou ?? 3} against={T?.against ?? 0} accent={COLOR[top]} />}>
      <section className="stack">
        {!P && <NeedsCard title="From when on" needs={[{ label: "Worth of your company", have: worth, want: POLITICS_FROM, show: usdShort }]}>Enjoy it. Whoever gets this big hears from three parliaments: about taxes, about power, and about a bridge that needs money.</NeedsCard>}
        {P && <Glance tone="blue" items={[{ label: "Your people there", value: week ? usdShort(week) : "None", sub: week ? "a week" : "nobody speaks for you" }, { label: "Taxes and fines", value: extra ? usdShort(extra) : "None", tone: extra ? "neg" : "", sub: extra ? "extra, a week" : "nothing extra" }, { label: "Biggest there", value: topReigns(game, top)[0] ? theirShort(topReigns(game, top)[0]!.kind) : "–", sub: "what they look at" }]} />}
        <Waiting />
        {P && BLOC_IDS.map((b) => <BlocCard key={b} b={b} onClick={() => open({ kind: "politics", bloc: b })} />)}
        {P && <p className="small muted">Each has {VOTES} seats. Many more seats against you than for you, and an investigation can start. It ends with a vote: more than half against you costs money, and far more than half costs you a part of a company.</p>}
      </section>
    </PlaceFrame>
  );
}
const theirShort = (k: keyof typeof LABEL) => ({ ai: "AI lab", stores: "Stores", sports: "Clubs", air: "Airline", energy: "Energy", mega: "Big works", industry: "Factories", property: "Property", hotels: "Hotels", dining: "Restaurants" })[k];

function Mood({ b }: { b: BlocId }) { const game = useApp((s) => s.game)!, w = govMood(game, b); return <span className={`gv-word ${w}`}><Icon name={MOOD[w][0]} size={15} />{MOOD[w][1]}</span>; }
function BlocCard({ b, onClick }: { b: BlocId; onClick: () => void }) {
  const game = useApp((s) => s.game)!, x = votesOf(game.politics!.blocs[b]), P = game.politics!;
  return (
    <button className="gv-bloc" onClick={onClick}><Hall forYou={x.forYou} against={x.against} />
      <span><b className="t">{BLOCS[b].label}</b><Mood b={b} /><small>{P.probe?.bloc === b ? `They vote in ${plural(Math.max(1, P.probe.vote - game.week), "week")}` : `${x.against} against you, ${x.forYou} for you`}</small></span></button>
  );
}

// ───────────────────────── One of them ─────────────────────────

function OneBloc({ b }: { b: BlocId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), P = game.politics!, B = P.blocs[b], x = votesOf(B), info = BLOCS[b], bad = pressure(game, b), good = friendly(game, b), soon = seatsAhead(game, b), most = Math.max(8, ...bad.map((r) => r.seats), ...good.map((r) => r.seats)), p = P.probe?.bloc === b ? P.probe : undefined, f = p && forecast(game, p), favours = favoursFor(game, b);
  const past = [...P.past].filter((q) => q.bloc === b).reverse(), rules = P.rules.filter((r) => r.bloc === b), fines = P.fines.filter((q) => q.bloc === b), deal = P.deal?.bloc === b ? P.deal : undefined, contract = P.contract?.bloc === b ? P.contract : undefined, running = rules.length + fines.length + (deal ? 1 : 0) + (contract ? 1 : 0) > 0;
  const why = (list: typeof bad, side: "you" | "them") => <div className={`gv-why ${side}`}>{list.map((r) => <span key={r.id}>{r.label}<b>{Math.round(r.seats)}</b><i style={{ width: `${Math.max(3, (r.seats / most) * 100)}%` }} /></span>)}{!list.length && <span className="muted">Nothing</span>}</div>;
  return (
    <PlaceFrame title={info.label} subtitle={info.cities.map((c) => CITIES[c].name).join(", ")} icon="monument" hero={<Hall room forYou={x.forYou} against={x.against} accent={COLOR[b]} />} onBack={() => open({ kind: "politics" })}>
      <section className="stack">
        <div className="card"><HallKey forYou={x.forYou} against={x.against} />
          <div className="gv-ahead"><Icon name={soon.against - soon.forYou > x.against - x.forYou + 1 ? "trend_down" : "chart"} size={18} /><span className="grow">Goes to <b>{Math.round(soon.forYou)}</b> for you and <b>{Math.round(soon.against)}</b> against, if nothing changes.</span></div></div>
        <Waiting b={b} />
        {p && f && <div className="card"><Head icon="gavel" tone="rose" end={<small className="muted">vote in {plural(Math.max(1, p.vote - game.week), "week")}</small>}>They look into {theirName(game, p.sector)}</Head>
          <div className="gv-way">{([["mail", "Letter", "letter"], ["search", "Something comes up", "witness"], ["law", "Hearing", "hearing"], ["vote", "Vote", "vote"]] as const).map(([icon, word, id]) => <span key={id} className={id !== "vote" && p.done.includes(id) ? "done" : p.step?.kind === id ? "now" : ""}><i><Icon name={id !== "vote" && p.done.includes(id) ? "check" : icon} size={18} /></i>{word}</span>)}</div>
          <Facts rows={[["Doubters on your side now", `${Math.round(x.open * p.mood)} of ${x.open}`], ["If they voted today", `${f.against} against`, f.against > 30 ? "neg" : "pos"], ["And that means", RULING[f.ruling], f.ruling === "free" ? "pos" : "neg"]]} />
          <p className="tiny muted">{[...RULINGS].reverse().slice(1).map((r) => `From ${r.from}: ${RULING[r.ruling].toLowerCase()}`).join(". ")}.</p></div>}
        <div className="card"><Head icon="eye" tone="rose" end={<small className="muted">seats</small>}>What they don't like</Head>{why(bad, "them")}</div>
        <div className="card"><Head icon="heart" tone="blue" end={<small className="muted">seats</small>}>What helps you</Head>{why(good, "you")}<p className="tiny muted">A friend also talks to the others: two of them for you is about one less against you.</p></div>
        <div className="card"><Head icon="team" tone="blue">Your people there</Head>
          <Picks<LobbySize> value={B.lobby} cols={2} onPick={(size) => act({ type: "setLobby", bloc: b, size })} options={([0, 1, 2, 3] as LobbySize[]).map((id) => ({ id, label: LOBBY[id].label, sub: <>{LOBBY[id].seats ? `${LOBBY[id].seats} seats` : "No seats"}<br />{id ? `${usdShort(lobbyCost(game, id))} a week` : "Free"}</> }))} /><p className="small muted">{LOBBY[B.lobby].text}.</p></div>
        <div className="card"><Head icon="handshake" tone="green" end={<span className="gv-price"><i />{Math.floor(B.good)} to spend</span>}>Ask something back</Head>{favours.map((x) => <Fav key={x.id} x={x} onYes={() => act({ type: "askFavour", bloc: b, favour: x.id })} />)}</div>
        {running && <div className="card lines"><Head icon="receipt" tone="gold">What runs now</Head>
          {rules.map((r) => <Item key={r.sector + r.until} icon="percent" tone="rose" title={r.why === "tax" ? "Tax for giants" : "Your deal with them"} sub={`${Math.round(r.part * 100)}% of the sales of ${theirName(game, r.sector)} here, until ${weekToDate(r.until)}`} right={<b className="neg">−{usdShort(ruleWeek(game, r.sector, b, r.part))}</b>} />)}
          {fines.map((q) => <Item key={q.id} icon="receipt" tone="rose" title={q.appeal !== undefined ? "A judge looks at your fine" : "Your fine"} sub={q.appeal !== undefined ? `Answer in ${plural(Math.max(1, q.appeal - game.week), "week")}` : `${usdShort(q.left)} left`} right={<b className={q.appeal !== undefined ? "" : "neg"}>{q.appeal !== undefined ? usdShort(q.total) : `−${usdShort(Math.min(q.left, q.perWeek))}`}</b>} />)}
          {deal && <Item icon="receipt" tone="green" title="Your tax deal" sub={game.week < deal.from ? `Starts ${weekToDate(deal.from)}` : `A fifth less, until ${weekToDate(deal.until)}`} />}
          {contract && <Item icon="ai" tone="green" title="Your AI for the state" sub={`Until ${weekToDate(contract.until)}`} right={<b className="pos">+{usdShort(contract.perWeek)}</b>} />}</div>}
        {past.length > 0 && <div className="card lines"><Head icon="clock" tone="muted">Before</Head>{past.slice(0, 5).map((q) => <Item key={q.week} icon="gavel" tone="muted" title={PAST[q.ruling]} sub={`${LABEL[q.sector].replace(/^./, (c) => c.toUpperCase())}, ${weekToDate(q.week)}`} right={q.sum ? <b>{usdShort(q.sum)}</b> : undefined} />)}</div>}
      </section>
    </PlaceFrame>
  );
}

/** Something you can ask from friends: what it does, the seats it costs, and how likely it is that people hear of it. */
function Fav({ x, onYes }: { x: FavourOption; onYes: () => void }) {
  const [sure, setSure] = useState(false), n = Math.round(1 / x.leak);
  return (
    <div className="gv-fav"><Icon name={x.icon} size={24} /><span className={x.off ? "off" : ""}><b>{x.label}</b><small>{x.off ?? x.sub}</small>{!x.off && <small className="warn-text">1 in {n} that a paper finds out</small>}</span>
      {x.off ? <span className="gv-price muted"><i />{x.seats}</span> : <button className={`btn small ${sure ? "primary" : ""}`} onBlur={() => setSure(false)} onClick={() => { if (sure) { setSure(false); onYes(); } else setSure(true); }}>{sure ? "Sure?" : <span className="gv-price"><i />{x.seats}</span>}</button>}</div>
  );
}
