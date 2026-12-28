import { useEffect, useRef, useState } from "react";
import {
  CITIES, DUEL, RIVALS_FROM, SPORTS, TOO_DEAR, atStake, STYLES, battleOf, challenger, chest, groupMoney, chestWord, movesFor, netWorth, quoteOf, rivals, theirPart, thingOf, weekToDate,
  type GameState, type Mogul, type RivalMove,
} from "@b2b/engine";
import { useApp } from "../store";
import { ChoiceCard } from "../components/ChoiceCard";
import { Confetti } from "../components/Confetti";
import { Crest } from "../components/Crest";
import { PlaceFrame } from "../components/PlaceFrame";
import { pct } from "../lib/format";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { Bar, Empty, Facts, Head, plural, usdShort } from "./parts";

const first = (name: string) => name.split(" ")[0]!;

/** You and them next to each other: whoever has more stands higher. Tap a face to see more. */
function Podium({ list, on, onPick }: { list: Mogul[]; on?: string; onPick: (id: string) => void }) {
  const game = useApp((s) => s.game)!, mine = Math.max(1, netWorth(game)), all = [...list.map((m) => ({ id: m.id, name: m.name, worth: m.worth, m })), { id: "you", name: game.playerName || "You", worth: mine, m: undefined }].sort((a, b) => b.worth - a.worth), top = all[0]!.worth, low = all.at(-1)!.worth;
  return (
    <div className="rv-hero">
      <svg className="rv-city" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" aria-hidden><path d="M0 120V78h22V60h18v18h14V44h20v34h16V66h22v-40l8-10 8 10v52h20V54h26v24h12V36h24v42h18V62h20v16h16V30h10V18h6v12h10v48h18V58h22v20h20V48h18v30h12V68h20v52z" /></svg>
      <div className="rv-row">
        {all.map((p) => {
          const body = <>{p.m ? <Portrait name={p.name} role="investor" size={56} /> : <You size={56} />}{p.m?.battle && <i className="rv-dot" aria-hidden><Icon name="swords" size={14} /></i>}<span className={`rv-block ${p.m ? p.m.style : "you"}`} style={{ height: `calc(56px + (100% - 112px) * ${((p.worth - low) / Math.max(1, top - low)).toFixed(3)})` }}><b>{p.m ? first(p.name) : "You"}</b><small>{usdShort(p.worth)}</small></span></>;
          return p.m ? <button key={p.id} className={`rv-col ${on === p.id ? "on" : ""}`} aria-pressed={on === p.id} aria-label={`${p.name}, worth ${usdShort(p.worth)}${p.m.battle ? ", waits for your answer" : ""}`} onClick={() => onPick(p.id)}>{body}</button> : <div key={p.id} className="rv-col">{body}</div>;
        })}
      </div>
    </div>
  );
}

/** The score as dots: five wins decide it. */
export function Score({ m }: { m: Mogul }) {
  const dots = (n: number) => Array.from({ length: DUEL }, (_, i) => <i key={i} className={i < n ? "on" : ""} />);
  return (
    <div className="rv-score" role="img" aria-label={`${m.you} for you, ${m.them} for ${m.name}. ${DUEL} decides it.`}>
      <span className="you"><b>You</b><span>{dots(m.you)}</span></span><strong>{m.you}–{m.them}</strong><span className={m.style}><b>{first(m.name)}</b><span>{dots(m.them)}</span></span>
    </div>
  );
}

/** Where the bidding stands between a fair price and far too much. */
export function BidLine({ m }: { m: Mogul }) {
  const b = m.battle!, fair = b.amount!, top = fair * TOO_DEAR, at = (x: number) => `${Math.max(2, Math.min(98, ((x / fair - 0.7) / 0.9) * 100))}%`, now = b.price ?? fair, dear = now > top;
  return (
    <div className="rv-bid" role="img" aria-label={`Their bid ${usdShort(now)}, a normal price is ${usdShort(fair)}, above ${usdShort(top)} is too much`}>
      <div className="rv-line"><em style={{ left: at(top) }} /><u style={{ width: at(now) }} className={dear ? "dear" : ""} /><i style={{ left: at(fair) }} /><i className="top" style={{ left: at(top) }} /><b style={{ left: at(now) }} /></div>
      <div className="rv-marks"><small style={{ left: at(fair) }}>normal<br />{usdShort(fair)}</small><small className="neg" style={{ left: at(top) }}>too much<br />{usdShort(top)}</small></div>
    </div>
  );
}

const TONE: Record<RivalMove, Tone> = { strike: "accent", hunt: "violet", dig: "blue", peace: "green", buyout: "gold" };
/** What you can do to them yourself. */
function Moves({ m, onDone }: { m: Mogul; onDone: (id: string) => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), all = movesFor(game, m), can = all.filter((o) => !o.off), not = all.filter((o) => o.off), money = groupMoney(game);
  return (
    <div className="card st-ask rv-moves"><Head icon="target" tone="accent">Your move</Head>
      {can.map((o) => (
        <button key={o.id} className="st-ask-opt" disabled={o.cost > money} onClick={() => { if (act({ type: "rivalMove", rivalId: m.id, move: o.id })) onDone(m.id); }}>
          <IconTile name={o.icon} tone={TONE[o.id]} size={38} />
          <span className="grow"><b>{o.label}</b><small className="muted">{o.chance !== undefined && <><b className={o.chance >= 0.5 ? "pos" : "warn-text"}>{pct(o.chance)}</b> · </>}{o.sub}</small></span>{o.cost > 0 && <b>{usdShort(o.cost)}</b>}
        </button>
      ))}
      {not.length > 0 && (new Set(not.map((o) => o.off)).size === 1 && not.length > 1 ? <p className="tiny muted"><Icon name="lock" size={13} /> {can.length ? "The rest: " : ""}{can.length ? not[0]!.off!.toLowerCase() : not[0]!.off}.</p> : not.map((o) => <p key={o.id} className="tiny muted"><Icon name="lock" size={13} /> {o.label}: {o.off!.charAt(0).toLowerCase() + o.off!.slice(1)}.</p>))}
      {can.some((o) => o.chance !== undefined) && <p className="tiny muted">If it works, you win one. If not, {first(m.name)} does.</p>}
    </div>
  );
}

const aThing = (x: string) => `${/^[aeiou]/i.test(x) ? "an" : "a"} ${x}`;
const WORD = { club: "club", hotel: "hotel", chain: "chain" } as const;
/** You won the bidding: it is yours, and this is what you paid. Big, so that nobody can miss it. */
export function Won({ m, got, onDone }: { m: Mogul; got: NonNullable<Mogul["last"][number]["got"]>; onDone: () => void }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), card = useRef<HTMLDivElement>(null), club = got.what === "club" ? game.clubs?.[got.id] : undefined, chain = got.what === "chain" ? game.chains?.[got.id] : undefined, city = club?.city ?? chain?.city;
  useEffect(() => { card.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="party" role="dialog" aria-modal="true" aria-label={`${got.name} is yours`}>
      <Confetti count={40} />
      <div ref={card} tabIndex={-1} className="party-card rv-won">
        {club ? <Crest name={club.name} color={club.color} size={92} /> : <IconTile name={OWNED[got.what]} tone="gold" size={80} />}
        <small>You bought {aThing(`${club ? `${SPORTS[club.sport].label.replace(/^[A-Z](?=[a-z]+$)/, (x) => x.toLowerCase())} ` : ""}${WORD[got.what]}`)}</small>
        <h2>{got.name} is yours</h2>
        <p>{m.name} stopped bidding. You pay {usdShort(got.paid)}, costs included, and from today it belongs to {game.companyName.replace(/\.$/, "")}.</p>
        {m.last[0]?.who === "them" && <p className="neg"><b>Far too much, so one for {first(m.name)}: {m.you}–{m.them}.</b></p>}
        <div className="party-facts"><div><Icon name="money" size={20} /><b>{usdShort(got.paid)}</b><small>paid</small></div><div><Icon name="bank" size={20} /><b>{usdShort(groupMoney(game))}</b><small>left</small></div><div><Icon name={city ? "pin" : "trophy"} size={20} /><b>{city ? CITIES[city].name : `${m.you}–${m.them}`}</b><small>{city ? "where it is" : "in the duel"}</small></div></div>
        <button className="btn primary" onClick={() => { onDone(); open(got.what === "club" ? { kind: "club", clubId: got.id } : got.what === "chain" ? { kind: "chain", chainId: got.id } : { kind: "hotels" }); }}>Go and see it</button>
        <button className="btn ghost" onClick={onDone}>Later</button>
      </div>
    </div>
  );
}

const OWNED = { club: "ball", hotel: "bed", chain: "cart" } as const;
function facts(game: GameState, m: Mogul): Parameters<typeof Facts>[0]["rows"] {
  const part = theirPart(game, m);
  return [
    m.truce !== undefined && m.truce > game.week && ["Peace", `${plural(m.truce - game.week, "more week")}`, "pos"],
    m.bet && [`Your bet of ${usdShort(m.bet.stake)}`, `be worth ${usdShort(m.bet.goal)} in ${plural(Math.max(1, m.bet.until - game.week), "week")}`],
    part > 0 && ["Has of your company", pct(part), "neg"],
  ];
}

export function RivalsPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), list = rivals(game), busy = challenger(game);
  const [won, setWon] = useState<NonNullable<Mogul["last"][number]["got"]> | null>(null), [pick, setPick] = useState<string | undefined>(busy?.id), [done, setDone] = useState<{ text: string; who: "you" | "them" | null } | null>(null), [all, setAll] = useState(false);
  const m = list.find((x) => x.id === pick) ?? busy ?? list[0], q = m && battleOf(game, m), beaten = game.moguls?.beaten ?? [], say = m && quoteOf(game, m);
  useEffect(() => { setAll(false); }, [m?.id]);
  /** What came of it: the newest line, once it is over. */
  const result = (id: string) => { const now = useApp.getState().game!, r = rivals(now).find((x) => x.id === id), l = r?.last[0]; setPick(id); setWon(l?.got && l.week === now.week ? l.got : null); setDone(r?.battle && r.battle.kind !== "prize" ? null : l && l.week === now.week ? { text: l.text, who: l.who } : null); };
  if (!m) return (
    <PlaceFrame title="Your rivals" subtitle="People who want what you have" icon="swords">
      <Empty icon="swords" title={beaten.length ? "Nobody dares, for now" : "Nobody looks at you yet"}>{beaten.length ? "It will not take long before somebody new wants your place." : `From about ${usdShort(RIVALS_FROM[0]!)} net worth, rich people start to notice you.`}</Empty>
      <Beaten list={beaten} />
    </PlaceFrame>
  );
  const stake = atStake(game, m);
  return (
    <PlaceFrame title="Your rivals" subtitle={`First to ${DUEL} wins`} icon="swords" hero={<Podium list={list} on={m.id} onPick={(id) => { setPick(id); setDone(null); }} />}>
      <section className="stack rv">
      {won && <Won m={m} got={won} onDone={() => setWon(null)} />}
      {done && <div className={`rv-done ${done.who ?? "none"}`} role="status"><Icon name={done.who === "you" ? "trophy" : done.who === "them" ? "down" : "handshake"} size={24} /><span><b>{done.who === "you" ? "One for you" : done.who === "them" ? `One for ${first(m.name)}` : "Done"}</b><small>{done.text}</small></span></div>}
      <div className="card rv-who">
        <div className="pg-quote"><Portrait name={m.name} role="investor" size={56} /><p>{say}<small>{m.name}, rich from {m.from}</small></p></div>
        <Score m={m} />
        {stake && <p className={`rv-stake ${m.them === DUEL - 1 ? "them" : "you"}`}><Icon name={m.them === DUEL - 1 ? "warning" : "trophy"} size={18} />{stake}</p>}
        {!q && <><Bar label="War chest" value={chest(m)} word={chestWord(m)} color={`var(--rv-${m.style})`} />
          {facts(game, m).some(Boolean) && <Facts rows={facts(game, m)} />}
          {m.owns.length > 0 && <div className="rv-owns">{m.owns.slice(-4).map((o) => { const here = o.what !== "hotel" && thingOf(game, o); return <button key={o.id} disabled={!here} onClick={() => open(o.what === "club" ? { kind: "club", clubId: o.id } : { kind: "chain", chainId: o.id })}><Icon name={OWNED[o.what]} size={16} />{o.name}</button>; })}</div>}
          <p className="rv-style"><b>{STYLES[m.style].label}.</b> {STYLES[m.style].text} {m.you - m.them >= 2 ? "Behind now, and that makes them fight harder." : m.tough ? "Richer and tougher than the last one you beat." : m.line}</p></>}
      </div>
      {q && <ChoiceCard ask={q} until={q.until} extra={(q.kind === "auction" || q.kind === "poach") && <BidLine m={m} />} foot={`No answer in time counts as “${q.options[q.quiet]!.label}”.`} onPick={(i) => { if (act({ type: "answerRival", rivalId: m.id, pick: i })) result(m.id); }} />}
      {!q && <Moves m={m} onDone={result} />}
      {m.last.length > 0 && <div className="card rv-past"><Head icon="clock" tone="muted">What happened</Head>
        {m.last.slice(0, all ? 12 : 3).map((l, i) => <div key={i} className={`rv-was ${l.who ?? "none"}`}><Icon name={l.who === "you" ? "check" : l.who === "them" ? "close" : "handshake"} size={16} /><span>{l.text}</span><small className="muted">{weekToDate(l.week)}</small></div>)}
        {m.last.length > 3 && !all && <button className="mini" onClick={() => setAll(true)}>Show more</button>}</div>}
      <Beaten list={beaten} />
      </section>
    </PlaceFrame>
  );
}

const Beaten = ({ list }: { list: { name: string; week: number; friend?: boolean }[] }) => (!list.length ? null
  : <div className="card rv-beaten"><Head icon="trophy" tone="gold">Beaten by you</Head><div>{list.slice(-6).map((b) => <span key={b.name + b.week}><Portrait name={b.name} role="investor" size={44} /><small>{first(b.name)}{b.friend && <Icon name="handshake" size={13} />}</small></span>)}</div></div>);
