import { useState } from "react";
import {
  CITIES, EXTEND_YEARS, LEAVE_SHARE, MONUMENTS, PART_YEARS, RESTORE_WEEKS, TICKETS, brandBonus, concessionOf, concessionValue, fameWord, firstPayment, groupMoney, leftText, longerTerm, monthOf, monumentBlocked,
  monumentCafePrice, monumentForecast, monumentLoan, monumentPrice, monumentSeason, monumentVisitors, neighboursOf, partsOffer, propertyCo, pullOf, restorePrice, ticketPrice,
  type Cents, type Concession, type GameState, type LandmarkId, type MonumentDef, type Neighbour, type TicketLevel,
} from "@b2b/engine";
import { PlaceFrame } from "../components/PlaceFrame";
import { Sparkline } from "../components/Sparkline";
import { usd0, usdShort as compact, weekly } from "../lib/format";
import { useApp, type Place } from "../store";
import { Icon, IconTile, type Tone } from "../ui/Icon";

/** Round millions without the empty decimal. */
const usdShort = (c: Cents) => compact(c).replace(/\.0(?=[KMB])/, "");
const count = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}K` : n >= 1e3 ? `${(n / 1000).toFixed(1)}K` : `${n}`);
const plus = (x: number) => `+${Math.round(x * 100)}%`;
const signed = (c: Cents) => `${c >= 0 ? "+" : "−"}${usdShort(Math.abs(c))}`;
const LEVELS = Object.keys(TICKETS) as TicketLevel[];

export function MonumentPlace({ id }: { id: LandmarkId }) {
  const game = useApp((s) => s.game)!;
  const m = MONUMENTS[id], o = concessionOf(game, id);
  return (
    <PlaceFrame title={m.name} subtitle={`${CITIES[m.city].name} · ${m.built}`} icon="monument" footer={o ? undefined : <BuyFoot id={id} />}>
      <div className="stack">
        <p className="mon-about">{m.about}</p>
        {o && <Yours game={game} m={m} o={o} />}
        <Visitors game={game} m={m} />
        <Around game={game} m={m} />
        {!o && <Offer game={game} m={m} />}
        {o && <Papers game={game} m={m} o={o} />}
      </div>
    </PlaceFrame>
  );
}

// ───────────────────────── Visitors ─────────────────────────

const MONTHS = "JFMAMJJASOND";
const SEASON = { high: "High season", low: "Quiet season", middle: "Normal season" };

function Visitors({ game, m }: { game: GameState; m: MonumentDef }) {
  const now = monumentVisitors(game, m.id), month = monthOf(game.week), first = game.week - (game.week % 52);
  // One bar a month: the average week in it.
  const bars = [...MONTHS].map((_, i) => { const w = Array.from({ length: 52 }, (_, k) => first + k).filter((k) => monthOf(k) === i); return w.reduce((a, k) => a + monumentVisitors(game, m.id, k), 0) / Math.max(1, w.length); });
  const top = Math.max(...bars), o = concessionOf(game, m.id);
  return (
    <div className="card">
      <div className="row between"><strong>Visitors</strong><span className="badge gold"><Icon name="star" size={13} />{fameWord(m)}</span></div>
      <div className="mon-now"><b>{count(now)}</b><span>this week<small>{SEASON[monumentSeason(m.city, game.week)]}{o?.works ? ", fewer because of the works" : ""}</small></span></div>
      <div className="mon-year" role="img" aria-label="Visitors through the year">
        {bars.map((b, i) => <span key={i} className={i === month ? "now" : ""}><i style={{ height: `${Math.round((b / top) * 100)}%` }} />{MONTHS[i]}</span>)}
      </div>
    </div>
  );
}

// ───────────────────────── The streets around it ─────────────────────────

const LOOK: Record<Neighbour["kind"], { icon: string; tone: Tone }> = {
  shop: { icon: "cup", tone: "accent" }, restaurant: { icon: "restaurant", tone: "rose" }, hotel: { icon: "hotel", tone: "blue" }, building: { icon: "building", tone: "violet" },
  listing: { icon: "key", tone: "teal" }, plot: { icon: "land", tone: "green" }, forSale: { icon: "tag", tone: "gold" }, rival: { icon: "swords", tone: "muted" },
};
const placeOf = (n: Neighbour): Place | null => {
  switch (n.kind) {
    case "shop": return { kind: "shop", shopId: n.id };
    case "restaurant": return { kind: "restaurant", restaurantId: n.id };
    case "hotel": return { kind: "hotel", hotelId: n.id };
    case "building": return { kind: "building", buildingId: n.id };
    case "listing": return { kind: "lease", listingId: n.id };
    case "plot": return { kind: "plot", plotId: n.id };
    case "forSale": return { kind: "buildingListing", listingId: n.id };
    case "rival": return null;
  }
};
const noteOf = (n: Neighbour) => (n.kind === "listing" ? `${usd0(n.rent!)} a week, ${n.m2} m²` : n.kind === "plot" ? `Land, ${usdShort(n.rent!)}` : n.kind === "forSale" ? `For sale, ${usdShort(n.rent!)}` : n.guests ? `about ${n.guests} extra guests a day` : "");

function Near({ n }: { n: Neighbour }) {
  const open = useApp((s) => s.open), place = placeOf(n), look = LOOK[n.kind], note = noteOf(n);
  const body = <><IconTile name={look.icon} tone={look.tone} size={38} /><span className="grow"><b>{n.name.split(" · ").at(-1)}</b><small className="muted">{n.metres} m {n.way}{note && <><br />{note}</>}</small></span><span className="right"><b className="mon-pull">{plus(n.pct)}</b></span></>;
  return place ? <button className="plain line" onClick={() => open(place)}>{body}<Icon name="next" size={16} className="chev" /></button> : <div className="line">{body}</div>;
}

function Group({ title, list, empty }: { title: string; list: Neighbour[]; empty?: string }) {
  const [all, setAll] = useState(false);
  if (!list.length && !empty) return null;
  return (
    <div className="mon-group">
      <h4>{title}</h4>
      {list.length ? (all ? list : list.slice(0, 3)).map((n) => <Near key={n.id} n={n} />) : <p className="small muted">{empty}</p>}
      {list.length > 3 && !all && <button className="link" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </div>
  );
}

function Around({ game, m }: { game: GameState; m: MonumentDef }) {
  const all = neighboursOf(game, m.id), of = (...k: Neighbour["kind"][]) => all.filter((n) => k.includes(n.kind)), rivals = of("rival");
  const chains = [...new Set(rivals.map((r) => r.name))];
  return (
    <div className="card">
      <strong>The streets around it</strong>
      <div className="mon-ring">
        <div><b>{plus(pullOf(m))}</b><small>people at its foot</small></div>
        <div><b>270 m</b><small>is how far you feel it</small></div>
        <div><b>{plus(pullOf(m) * 0.6)}</b><small>rent on new offers there</small></div>
      </div>
      <Group title="Yours" list={of("shop", "restaurant", "hotel", "building")} />
      <Group title="Free close by" list={of("listing", "plot", "forSale")} empty="Nothing on offer right now. New places come up every few weeks." />
      {rivals.length > 0 && <div className="mon-group"><h4>Rivals</h4><div className="line"><IconTile name="swords" tone="muted" size={38} /><span className="grow"><b>{rivals.length} chain café{rivals.length === 1 ? "" : "s"}</b><small className="muted">{chains.join(", ")}, nearest {rivals[0]!.metres} m {rivals[0]!.way}</small></span></div></div>}
    </div>
  );
}

// ───────────────────────── The concession ─────────────────────────

const Row = ({ label, value, tone = "" }: { label: string; value: string; tone?: string }) => <div className="row between small"><span className="muted">{label}</span><span className={tone}>{value}</span></div>;

/** Where the money of an average week comes from and goes to. */
function WeekSums({ game, m }: { game: GameState; m: MonumentDef }) {
  const f = monumentForecast(game, m.id);
  return (
    <div className="mon-sums">
      <Row label={`Tickets, $${ticketPrice(m, concessionOf(game, m.id)?.ticket ?? "normal")} each`} value={usdShort(weekly(f.tickets))} />
      <Row label="Museum shop and events" value={usdShort(weekly(f.shop + f.events))} />
      {f.cafe > 0 && <Row label="Your café" value={usdShort(weekly(f.cafe))} />}
      <Row label="The city's part of the tickets" value={`−${usdShort(weekly(f.city))}`} />
      <Row label="Staff" value={`−${usdShort(weekly(f.staff))}`} />
      <Row label="Upkeep and goods" value={`−${usdShort(weekly(f.upkeep + f.goods))}`} />
      <div className="row between total"><b>Result a week</b><b className={f.result >= 0 ? "pos" : "neg"}>{usdShort(weekly(f.result))}</b></div>
      <p className="tiny muted">In the economy of today. The price is written off over the years, {usdShort(weekly(f.writeOff))} a week, and only what is left after that is taxed.</p>
    </div>
  );
}

function Offer({ game, m }: { game: GameState; m: MonumentDef }) {
  const f = monumentForecast(game, m.id), more = (p: Parameters<typeof monumentForecast>[2]) => monumentForecast(game, m.id, p).result - f.result;
  return (
    <>
      <div className="card">
        <div className="row between"><strong>Run it yourself</strong><span className="badge quiet">{m.years} years</span></div>
        <p className="small muted">The city stays the owner. You sell the tickets, pay the people who work there, and keep what is left. In the last {EXTEND_YEARS} years you can take more years.</p>
        <div className="facts mon-facts">
          <div className="fact"><small>Price</small><b>{usdShort(monumentPrice(m.id))}</b></div>
          <div className="fact"><small>Result a week</small><b className="pos">{usdShort(weekly(f.result))}</b></div>
          <div className="fact"><small>Of the price</small><b>{(f.yieldPct * 100).toFixed(1)}%</b></div>
        </div>
        <WeekSums game={game} m={m} />
      </div>
      <div className="card lines">
        <div className="line"><IconTile name="ticket" tone="gold" size={38} /><span className="grow"><b>You set the ticket price</b><small className="muted">Friendly brings a crowd, high brings money</small></span></div>
        <div className="line"><IconTile name="cup" size={38} /><span className="grow"><b>Your café on the ground floor</b><small className="muted">{usdShort(monumentCafePrice(m.id))} to open, {signed(weekly(more({ ticket: "normal", cafe: true })))} a week</small></span></div>
        <div className="line"><IconTile name="hammer" tone="violet" size={38} /><span className="grow"><b>A restoration</b><small className="muted">{usdShort(restorePrice(m.id))}, then 15% more visitors and {signed(weekly(more({ ticket: "normal", restored: true })))} a week</small></span></div>
        <div className="line"><IconTile name="heart" tone="rose" size={38} /><span className="grow"><b>Your name on a famous place</b><small className="muted">{(brandBonus(m) * 100).toFixed(0)}% more guests for all your cafés in {CITIES[m.city].name}</small></span></div>
      </div>
    </>
  );
}

function BuyFoot({ id }: { id: LandmarkId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), cities = useApp((s) => s.setCitySheet);
  const why = monumentBlocked(game, id), m = MONUMENTS[id], e = propertyCo(game);
  if (why) {
    const go = !game.cities.includes(m.city) ? () => { open(null); cities(true); } : !e ? () => open({ kind: "property" }) : null;
    const far = /worth/.test(why);
    return <div className="mon-why"><Icon name="lock" size={20} /><span>{why}</span>{!far && go && <button className="mini dark" onClick={go}>{e || !game.cities.includes(m.city) ? "Cities" : "Found one"}</button>}</div>;
  }
  return <PayFor id={id} price={monumentPrice(id)} label="Take it over" once={`You run it for ${m.years} years`} buy={(p) => act({ type: "buyMonument", id, parts: p })} />;
}

/** At once or in parts, and the button. */
function PayFor({ id, price, label, once, buy }: { id: LandmarkId; price: Cents; label: string; once: string; buy: (parts: boolean) => void }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [parts, setParts] = useState(false);
  const now = firstPayment(id, parts, price), offer = partsOffer(game, id, price), can = Math.max(0, groupMoney(game)), short = now - can;
  return (
    <div className="stack tight">
      <div className="seg small">
        <button className={parts ? "" : "on"} onClick={() => setParts(false)}>All at once<small>{usdShort(price)}</small></button>
        <button className={parts ? "on" : ""} onClick={() => setParts(true)}>In parts<small>{usdShort(firstPayment(id, true, price))} now</small></button>
      </div>
      {short > 0
        ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(short)} short<span className="btn-sub">You have {usdShort(can)} of the {usdShort(now)} it takes now</span></button>
        : <button className="btn primary" onClick={() => buy(parts)}>{label} · {usdShort(now)}<span className="btn-sub">{parts ? `Then ${usdShort(offer.perWeek)} a week for ${PART_YEARS} years, at ${(offer.rate * 100).toFixed(1)}%` : once}</span></button>}
    </div>
  );
}

// ───────────────────────── Yours ─────────────────────────

function Yours({ game, m, o }: { game: GameState; m: MonumentDef; o: Concession }) {
  const act = useApp((s) => s.act);
  const last = o.history.at(-1), f = monumentForecast(game, m.id), past = o.history.slice(-52), mean = past.length ? Math.round(past.reduce((a, x) => a + x.result, 0) / past.length) : 0;
  const plan = { ticket: o.ticket, cafe: o.cafe, restored: o.restored }, more = (p: Partial<typeof plan>) => monumentForecast(game, m.id, { ...plan, ...p }).result - f.result;
  const t = longerTerm(game, m.id)!, can = groupMoney(game), cafe = monumentCafePrice(m.id), fix = restorePrice(m.id);
  return (
    <>
      <div className="card mon-mine">
        <div className="row between"><strong>Run by you</strong><span className="badge gold"><Icon name="crown" size={13} />{leftText(t.left)}</span></div>
        <p className="small muted">The city stays the owner, you run it. {t.opensIn > 0 ? <>In the last {EXTEND_YEARS} years it offers you a longer term. Without one it goes back at the end.</> : "At the end it goes back, unless you take more years."}</p>
        {last ? <div className="mon-now"><b className={last.result >= 0 ? "pos" : "neg"}>{signed(last.result)}</b><span>last week<small>{count(last.visitors)} visitors left {usdShort(last.revenue)}</small></span></div>
          : <p className="small muted">The keys are yours. The first result comes after this week.</p>}
        {o.history.length > 2 && <Sparkline values={o.history.slice(-52).map((x) => x.result)} />}
        <div className="facts mon-facts">
          <div className="fact"><small>So far, a week</small><b>{usdShort(mean)}</b></div>
          <div className="fact"><small>Average week</small><b>{usdShort(weekly(f.result))}</b></div>
          <div className="fact"><small>Value on the books</small><b>{usdShort(concessionValue(o))}</b></div>
        </div>
      </div>
      {t.opensIn === 0 && <Longer game={game} m={m} />}
      <div className="card">
        <div className="row between"><strong>Ticket price</strong><span className="small muted">result a week</span></div>
        <div className="seg">
          {LEVELS.map((t) => <button key={t} className={o.ticket === t ? "on" : ""} aria-pressed={o.ticket === t} onClick={() => { if (o.ticket !== t) act({ type: "setMonument", id: m.id, ticket: t }); }}>{TICKETS[t].label} ${ticketPrice(m, t)}<small>{usdShort(weekly(monumentForecast(game, m.id, { ...plan, ticket: t }).result))}</small></button>)}
        </div>
        <p className="tiny muted">{TICKETS[o.ticket].text}</p>
      </div>
      <div className="card lines">
        <div className="line"><IconTile name="cup" size={38} /><span className="grow"><b>Your café on the ground floor</b><small className="muted">{o.cafe ? `Open, sells ${usdShort(weekly(f.cafe))} a week` : `${signed(weekly(more({ cafe: true })))} a week`}</small></span>
          {o.cafe ? <span className="badge good"><Icon name="check" size={13} />Open</span> : <button className="mini dark" disabled={can < cafe} onClick={() => act({ type: "monumentCafe", id: m.id })}>Open · {usdShort(cafe)}</button>}</div>
        <div className="line"><IconTile name="hammer" tone="violet" size={38} /><span className="grow"><b>Restoration</b><small className="muted">{o.restored ? "Done: 15% more people come to see it" : o.works ? `${o.works} weeks to go, 30% fewer visitors` : `${RESTORE_WEEKS} weeks with fewer visitors, then ${signed(weekly(more({ restored: true })))} a week`}</small></span>
          {o.restored ? <span className="badge good"><Icon name="check" size={13} />Like new</span> : o.works ? <span className="badge">Works</span> : <button className="mini dark" disabled={can < fix} onClick={() => act({ type: "restoreMonument", id: m.id })}>Start · {usdShort(fix)}</button>}</div>
        <div className="line"><IconTile name="heart" tone="rose" size={38} /><span className="grow"><b>Good name in {CITIES[m.city].name}</b><small className="muted">{(brandBonus(m) * 100).toFixed(0)}% more guests for all your cafés here</small></span></div>
      </div>
    </>
  );
}

/** The last years: the city offers a new term. */
function Longer({ game, m }: { game: GameState; m: MonumentDef }) {
  const act = useApp((s) => s.act), t = longerTerm(game, m.id)!;
  return (
    <div className="card">
      <div className="row between"><strong>Take {t.years} more years</strong>{t.off > 0 && <span className="badge good">{Math.round(t.off * 100)}% off</span>}</div>
      <p className="small muted">{t.off > 0 ? "The earlier you say yes, the lower the price. " : ""}Your café and the restoration stay.</p>
      <div className="facts mon-facts">
        <div className="fact"><small>Price</small><b>{usdShort(t.price)}</b></div>
        <div className="fact"><small>Result a week</small><b className="pos">{usdShort(weekly(monumentForecast(game, m.id).result))}</b></div>
        <div className="fact"><small>You then have</small><b>{Math.floor(t.left / 52) + t.years} years</b></div>
      </div>
      <PayFor id={m.id} price={t.price} label="Say yes" once={`Without this it goes back in ${t.left >= 104 ? `${Math.floor(t.left / 52)} years` : `${t.left} weeks`}`} buy={(parts) => act({ type: "extendMonument", id: m.id, parts })} />
    </div>
  );
}

function Papers({ game, m, o }: { game: GameState; m: MonumentDef; o: Concession }) {
  const act = useApp((s) => s.act), loan = monumentLoan(game, m.id), [sure, setSure] = useState(false);
  return (
    <>
      <div className="card"><strong>An average week in money</strong><WeekSums game={game} m={m} /></div>
      <div className="card">
        <strong>The concession</strong>
        <Row label="Paid so far, with works" value={usdShort(o.cost - (loan?.balance ?? 0))} />
        <Row label="Written off" value={usdShort(o.writtenOff)} />
        {loan && <><Row label={`Still to pay, at ${(loan.annualRate * 100).toFixed(1)}%`} value={usdShort(loan.balance)} /><Row label="Each week" value={usd0(loan.weeklyPayment)} />
          <button className="btn small" disabled={groupMoney(game) < loan.balance} onClick={() => act({ type: "payMonument", id: m.id })}>Pay off the rest · {usdShort(loan.balance)}</button></>}
        {sure
          ? <><p className="small">The city pays {usdShort(Math.round(concessionValue(o) * LEAVE_SHARE))} for the years that are left, {Math.round(LEAVE_SHARE * 100)}% of the value on the books. Your café there closes.</p>
            <div className="row"><button className="btn small grow" onClick={() => setSure(false)}>Keep it</button><button className="btn small danger grow" onClick={() => act({ type: "leaveMonument", id: m.id })}>Give it back</button></div></>
          : <button className="link" onClick={() => setSure(true)}>Give it back to the city</button>}
      </div>
    </>
  );
}
