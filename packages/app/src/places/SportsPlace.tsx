import { useMemo, useState, type CSSProperties } from "react";
import {
  CHAIR_STYLES, CITIES, CLUB_BUDGETS, CLUB_TAX, CLUB_TICKETS, MAX_ACADEMY, MAX_STARS, SEAT_WEEKS, ACADEMY_WEEKS, SPORTS, SPORTS_MIN_VALUE, START_NEED, backWeeks, budgetAhead, buildCost, chairChoices, clubAsk, clubForecast, clubTicket, clubWorth, clubYear, clubs, fansGoal, groupMoney, leagueOf, leagueTable, mayReturn, myClubs,
  nextSeats, normalSeats, placeNow, pointsNow, sameLeague, seasonWeek, seatsGain, sportCo, sportsBlocked, sportsValue, starValue, starWage, starsForSale, strength, valuation, weeksToStart, type Cents, type Chair, type CityId, type Club, type ClubBudget, type SportId, type Star, type TicketPrice,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { pct } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Alerts, Bar, Empty, Glance, Head, Item, Picks, Ring, Seg, Setting, StartCompany, SureButton, Tabs, Works, goodBad, plural, signed, usdShort, yearsBack, type Alert } from "./parts";
import { Toggle } from "../components/ShopCards";
import "../css/sports.css";

export const BALL: Record<SportId, string> = { football: "ball", basketball: "hoopball", gridiron: "ovalball", baseball: "baseball", rugby: "ovalball", cricket: "baseball", aussie: "ovalball" };
const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const love = (x: number) => (x >= 0.75 ? ["Everybody's club", "pos"] : x >= 0.58 ? ["Loved", "pos"] : x >= 0.42 ? ["Followed", "warn-text"] : ["Few fans", "neg"]) as [string, string];
const years = (cost: number, week: number) => (week > 0 ? cost / (week * 52) : Infinity);
/** What the club brings in an ordinary week, with its chair paid and the whole year taken together. */
const aWeek = (y: { sales: number; costs: number }, c: Club): Cents => Math.round(((y.sales - y.costs) * 100) / 52) - (c.chair?.salaryWeek ?? 0);
const letters = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase();

/** The badge of a club: a shield in its colour. Clubs you only play against get a grey one. */
export function Crest({ name, color, sport, size = 42 }: { name: string; color?: string; sport?: SportId; size?: number }) {
  return (
    <span className="sp-crest" style={{ width: size, height: size, "--club": color ?? "color-mix(in srgb, var(--text) 42%, var(--surface))" } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 40 44" width={size} height={size}><path d="M20 2c5 3 10.500 4 16 4v14c0 11-6.500 18-16 22C10.500 38 4 31 4 20V6c5.500 0 11-1 16-4z" fill="var(--club)" /><path d="M20 2c5 3 10.500 4 16 4v14c0 11-6.500 18-16 22z" fill="#000" opacity=".12" /><path d="M20 4.800c4.500 2.400 9 3.400 13.600 3.600V20c0 9.600-5.400 15.700-13.600 19.400C11.800 35.700 6.400 29.600 6.400 20V8.400C11 8.200 15.500 7.200 20 4.800z" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.300" /></svg>
      {sport ? <Icon name={BALL[sport]} size={size * 0.46} /> : <b style={{ fontSize: size * 0.26 }}>{letters(name)}</b>}
    </span>
  );
}

type STab = "mine" | "buy";
/** The seat of your clubs. */
export function SportsPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), list = myClubs(game), [tab, setTab] = useState<STab>(list.length ? "mine" : "buy"), e = sportCo(game);
  if (!e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="Sports clubs" subtitle="Take over a club" icon="trophy"><SoldNote kind="sports" />
        <StartCompany icon="trophy" tone="blue" headline="Own the club the whole city shouts for" why={sportsBlocked(game, value)} need={START_NEED.sports} suffix="Sports"
          promises={[["ball", "The sports each city loves", "Football in Europe, basketball and American football in the US, cricket in Dubai"], ["suit", "A chair runs every club", "One who wants trophies, one who builds, or one who saves"], ["flag", "The city gets to know you", "Most of all with your own name on the shirts"]]}
          needs={[{ label: "Worth of your company", have: value, want: SPORTS_MIN_VALUE, show: usdShort }]}
          hint="Clubs cost about $75M to $900M. They earn less each week than hotels, but a club that wins gets worth more." onStart={(name) => act({ type: "foundSports", name })} />
      </PlaceFrame>
    );
  }
  const week = list.reduce((a, c) => a + aWeek(clubYear(game, c), c), 0), go = (c: Club) => open({ kind: "club", clubId: c.id }), titles = list.reduce((a, c) => a + c.titles.length, 0);
  const alone = list.find((c) => !c.chair), loss = list.find((c) => aWeek(clubYear(game, c), c) < 0), old = list.flatMap((c) => c.stars.filter((x) => x.age >= 29).map((x) => ({ c, x })))[0];
  const alerts: (Alert | false)[] = [
    !!alone && { icon: "suit", tone: "blue", title: `${alone.name} has no chair`, sub: "The club slides without one", go: () => go(alone) },
    !!loss && { icon: "trend_down", tone: "neg", title: `${loss.name} costs money`, sub: "The players cost more than comes in", go: () => go(loss) },
    !!old && !old.c.chair && { icon: "star", tone: "gold", title: `${old.x.name} is ${old.x.age}`, sub: "Sell now: worth less every season", go: () => go(old.c) },
  ];
  return (
    <PlaceFrame title={e.name} subtitle={list.length ? plural(list.length, "club") : "No club yet"} icon="trophy">
      <Glance tone="blue" items={[{ label: "Worth", value: usdShort(sportsValue(game)), sub: "in your group" }, { label: "Profit a week", value: usdShort(week), tone: goodBad(week), sub: "over a whole year" }, { label: "Titles", value: titles, sub: titles ? "with you" : "none yet" }]} />
      <Tabs value={tab} onPick={setTab} options={[["mine", "Your clubs", list.length], ["buy", "Take over", clubs(game).filter((c) => c.since === undefined && game.cities.includes(c.city)).length]]} />
      {tab === "mine" && <section className="stack">
        <SaleCard kind="sports" />
        <Alerts list={alerts} />
        {list.length ? <div className="stack">{list.map((c) => <ClubCard key={c.id} c={c} onClick={() => go(c)} />)}</div>
          : <><Empty icon="trophy" title="No club yet">Three clubs in every city. You can have one in each competition.</Empty><button className="btn primary" onClick={() => setTab("buy")}>See the clubs</button></>}
      </section>}
      {tab === "buy" && <ToTakeOver />}
    </PlaceFrame>
  );
}

const Form = ({ c }: { c: Club }) => <span className="sp-form">{(c.season?.last ?? []).slice(-5).map((m) => { const r = m.us > m.them ? "W" : m.us < m.them ? "L" : "D"; return <i key={m.week} className={r}>{r}</i>; })}</span>;

function ClubCard({ c, onClick }: { c: Club; onClick: () => void }) {
  const game = useApp((s) => s.game)!, w = aWeek(clubYear(game, c), c), on = seasonWeek(c, game.week) !== null;
  return (
    <button className="card sp-card" onClick={onClick}>
      <Crest name={c.name} color={c.color} sport={c.sport} size={50} />
      <span className="grow"><b>{c.name}</b><small className="muted">{CITIES[c.city].name} · {on ? `${nth(placeNow(game, c))} of 12` : `ended ${nth(c.place)}`}</small>{c.season && c.season.last.length > 0 ? <Form c={c} /> : <small className="muted">Season starts in {plural(weeksToStart(c, game.week), "week")}</small>}</span>
      <span className="right"><b className={goodBad(w)}>{usdShort(w)}</b><small className="muted">a week</small></span>
    </button>
  );
}

function ToTakeOver() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), city: CityId = useApp((s) => s.viewCity) ?? game.startCity, [where, setWhere] = useState<"all" | "here">("all"), money = groupMoney(game);
  const all = useMemo(() => clubs(game).filter((c) => c.since === undefined && game.cities.includes(c.city)).map((c) => { const f = clubForecast(game, c); return { c, f, back: years(f.total + f.fix, f.later), foe: sameLeague(game, c) }; }).sort((a, b) => Number(!!a.foe) - Number(!!b.foe) || a.back - b.back), [game]);
  const list = all.filter((x) => where === "all" || x.c.city === city), wants = list.filter((x) => x.c.eager !== undefined && !x.foe), rest = list.filter((x) => x.c.eager === undefined && !x.foe), shut = list.filter((x) => x.foe);
  const row = ({ c, f, foe }: (typeof all)[number]) => { const ask = clubAsk(game, c); return (
    <button key={c.id} className="line sp-row" onClick={() => open({ kind: "club", clubId: c.id })}><Crest name={c.name} color={c.color} sport={c.sport} />
      <span className="grow"><b>{c.name}</b><small className="muted">{foe ? `Plays against ${foe.name}` : `${CITIES[c.city].name} · ${SPORTS[c.sport].label}, ${nth(c.place)}`}</small></span>
      <span className="right"><b className={ask > money ? "muted" : ""}>{usdShort(ask)}</b><small className="muted">{usdShort(f.later)} a week</small></span></button>); };
  return (
    <section className="stack">
      {game.cities.length > 1 && <Seg<"all" | "here"> value={where} onPick={setWhere} options={[["all", "All your cities"], ["here", CITIES[city].name]]} />}
      {wants.length > 0 && <><h3>Owners who want to sell</h3><div className="card lines">{wants.map(row)}</div></>}
      {rest.length > 0 && <><h3>Only for a higher price</h3><div className="card lines">{rest.map(row)}</div></>}
      {shut.length > 0 && <><h3>In a competition you are in</h3><div className="card lines">{shut.map(row)}</div><p className="tiny muted">Nobody may own two clubs that play each other.</p></>}
      {!list.length && <Empty icon="trophy" title="No clubs here" />}
      <p className="tiny muted">What they earn a week is after tax, after two seasons with a good chair.</p>
    </section>
  );
}

type CTab = "club" | "team" | "table";
/** One club: to take over, or yours. */
export function ClubPlace({ clubId }: { clubId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = game.clubs?.[clubId], back = () => open({ kind: "sports" }), [tab, setTab] = useState<CTab>("club");
  if (!c) return <PlaceFrame title="Sports clubs" onBack={back}><Empty icon="trophy" title="Not found" /></PlaceFrame>;
  if (c.since === undefined) return <Offer c={c} />;
  const y = clubYear(game, c), w = aWeek(y, c), [word, tone] = love(c.fans), on = seasonWeek(c, game.week) !== null;
  return (
    <PlaceFrame title={c.name} subtitle={`${SPORTS[c.sport].label} in ${CITIES[c.city].name}`} icon={BALL[c.sport]} onBack={back}>
      <Glance tone="blue" items={[{ label: on ? "Now" : "Last season", value: nth(on ? placeNow(game, c) : c.place), sub: leagueOf(c).name }, { label: "Fans", value: pct(c.fans), tone, sub: word }, { label: "Profit a week", value: usdShort(w), tone: goodBad(w), sub: "over a whole year" }]} />
      <Scoreboard c={c} />
      <Tabs value={tab} onPick={setTab} options={[["club", "Club", c.chair ? "a chair" : "just you"], ["team", "Team", plural(c.stars.length, "star")], ["table", "Table", nth(placeNow(game, c))]]} />
      {tab === "club" && <ClubTab c={c} />}
      {tab === "team" && <TeamTab c={c} />}
      {tab === "table" && <TableTab c={c} />}
    </PlaceFrame>
  );
}

/** The last match, big, with the form of the past weeks. */
function Scoreboard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, m = c.season?.last.at(-1), S = SPORTS[c.sport], left = c.season ? S.weeks - c.season.played : 0;
  if (!m) return <div className="card sp-board off"><Crest name={c.name} color={c.color} sport={c.sport} size={48} /><span className="grow"><b>{c.season ? "First match this week" : `Season starts in ${plural(weeksToStart(c, game.week), "week")}`}</b><small className="muted">{c.titles.length ? `${plural(c.titles.length, "title")} with you` : "Time to make the team stronger"}</small></span></div>;
  const me = <span className="sp-side"><Crest name={c.name} color={c.color} sport={c.sport} size={46} /><small>{c.name}</small></span>, foe = <span className="sp-side"><Crest name={m.vs} size={46} /><small>{m.vs}</small></span>, won = m.us > m.them;
  return (
    <div className="card sp-board">
      <div className="sp-match">{m.home ? me : foe}<span className="sp-score"><b>{m.home ? m.us : m.them}<i>–</i>{m.home ? m.them : m.us}</b><small className={won ? "pos" : m.us < m.them ? "neg" : "muted"}>{won ? "Won" : m.us < m.them ? "Lost" : "Drawn"}</small></span>{m.home ? foe : me}</div>
      <div className="sp-under"><Form c={c} /><small className="muted">{left > 0 ? `${plural(left, "match", "matches")} to go` : "Season over"}</small></div>
    </div>
  );
}

const STYLE_ICON = { winner: "trophy", builder: "crane", saver: "coins" } as const;
function ChairCard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [look, setLook] = useState(false), b = c.chair, style = (x: Chair) => <span className="sp-style"><Icon name={STYLE_ICON[x.style]} size={15} />{CHAIR_STYLES[x.style].label}</span>;
  return (
    <div className="card"><Head icon="suit" tone="blue">{b ? "Your chair" : "Choose a chair"}</Head>
      {b && <><div className="pg-person"><Portrait name={b.name} role="suit" size={46} /><span className="grow"><b>{b.name}</b>{style(b)}<small className="muted">{usdShort(b.salaryWeek)} a week</small></span><Ring value={b.skill * 100} size={38} /></div>
        <p className="small muted">{CHAIR_STYLES[b.style].text}</p>
        <Setting icon="wallet" title="May buy and build" sub={c.purse ? "From what the club earned in the past year" : "You decide on every player and building"}><Toggle on={c.purse} onChange={(on) => act({ type: "setClub", clubId: c.id, purse: on })} /></Setting>
        <div className="row"><button className="btn small ghost" onClick={() => setLook(!look)}>{look ? "Never mind" : "Other candidates"}</button><SureButton yes={`Yes, pay ${usdShort(b.salaryWeek * 8)}`} onYes={() => act({ type: "fireChair", clubId: c.id })}>Let go</SureButton></div></>}
      {!b && <p className="small muted">The chair runs the club: the players' budget, tickets, stars and the stadium. Pick one who thinks like you.</p>}
      {(!b || look) && chairChoices(game, c).map((x) => <div key={x.id} className="pg-person"><Portrait name={x.name} role="suit" size={46} /><span className="grow"><b>{x.name}</b>{style(x)}<small className="muted">{CHAIR_STYLES[x.style].text}</small></span><Ring value={x.skill * 100} size={38} />
        <div className="pg-acts"><button className="btn small primary" onClick={() => { setLook(false); act({ type: "hireChair", clubId: c.id, bossId: x.id }); }}>Hire for {usdShort(x.salaryWeek)} a week</button></div></div>)}
    </div>
  );
}

function ClubTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), money = groupMoney(game), y = clubYear(game, c), auto = !!c.chair && !c.myTickets;
  const seats = buildCost(c, "seats"), gain = seatsGain(game, c), school = buildCost(c, "academy"), full = nextSeats(c) > normalSeats(c) * 2.05, goal = fansGoal(game, c), wk = (v: number) => usdShort(Math.round((v * 100) / 52)), top = Math.max(y.tickets, y.tv, y.sponsors, y.players), shirt = clubYear(game, c, { ownShirt: true }).sponsors - clubYear(game, c, { ownShirt: false }).sponsors;
  return (
    <section className="stack">
      <ChairCard c={c} />
      <div className="card"><Head icon="ticket" tone="gold">Tickets</Head>
        <Bar label="Seats taken" value={y.full} word={pct(y.full)} tone={y.full > 0.9 ? "pos" : y.full > 0.7 ? "warn-text" : "neg"} />
        <Picks<TicketPrice> value={c.tickets} onPick={(tickets) => act({ type: "setClub", clubId: c.id, tickets })} options={(Object.keys(CLUB_TICKETS) as TicketPrice[]).map((id) => ({ id, label: `$${Math.round(clubTicket(c) * CLUB_TICKETS[id].x)}`, sub: CLUB_TICKETS[id].label }))} />
        {c.chair && <Setting icon="suit" title={`${c.chair.name.split(" ")[0]} sets the price`} sub={auto ? "Pick one to do it yourself" : "You chose this"}><Toggle on={auto} onChange={(on) => act({ type: "setClub", clubId: c.id, ...(on ? { chairSets: "tickets" as const } : { tickets: c.tickets }) })} /></Setting>}
        <p className="tiny muted">{Math.abs(goal - c.fans) < 0.03 ? "The city loves the club as much as it will with these results." : goal > c.fans ? "More fans every week." : "Fewer fans every week: results, prices and stars decide."}</p></div>
      <div className="card lines">
        <Item icon="stadium" tone="blue" title={c.works?.what === "seats" ? "Building a bigger stadium" : `Stadium: ${c.seats.toLocaleString("en-US")} seats`} sub={c.works?.what === "seats" ? <Works word="Builders at work" weeksLeft={c.works.weeksLeft} /> : full ? "As big as it can be here" : gain > 0 ? `${nextSeats(c).toLocaleString("en-US")} seats for ${usdShort(seats)}, ${SEAT_WEEKS} weeks: +${usdShort(gain)} a week` : "Fill it first: there are empty seats"}>{!c.works && !full && <button className="btn small" disabled={seats > money || gain <= 0} onClick={() => act({ type: "buildClub", clubId: c.id, what: "seats" })}>{seats > money ? "Too little money" : "Build"}</button>}</Item>
        <Item icon="school" tone="green" title={c.works?.what === "academy" ? "Building the academy" : `Academy: level ${c.academy} of ${MAX_ACADEMY}`} sub={c.works?.what === "academy" ? <Works word="Builders at work" weeksLeft={c.works.weeksLeft} /> : c.academy >= MAX_ACADEMY ? "The best in the country" : `A stronger team for good: ${usdShort(school)}, ${ACADEMY_WEEKS} weeks`}>{!c.works && c.academy < MAX_ACADEMY && <button className="btn small" disabled={school > money} onClick={() => act({ type: "buildClub", clubId: c.id, what: "academy" })}>{school > money ? "Too little money" : "Build"}</button>}</Item>
      </div>
      <div className="card"><Setting icon="flag" title="Your own name on the shirts" sub={`${c.ownShirt ? "Costs" : "Would cost"} ${wk(Math.abs(shirt))} a week in sponsors. Everybody in ${CITIES[c.city].name} gets to know you: more bags and bottles sold, and new cafés start fuller.`}><Toggle on={!!c.ownShirt} onChange={(on) => act({ type: "setClub", clubId: c.id, ownShirt: on })} /></Setting></div>
      <div className="card sp-money"><Head icon="money" tone="green">An ordinary week</Head>
        {([["Tickets", y.tickets], ["Television", y.tv], ["Sponsors", y.sponsors], ["Shirts, drinks", y.shirts]] as const).map(([l, v]) => <Bar key={l} label={l} value={v / top} word={`+${wk(v)}`} tone="pos" color="var(--teal)" />)}
        {([["Players", y.players], ["Staff", y.staff + ((c.chair?.salaryWeek ?? 0) * 52) / 100], ["Stadium", y.stadium + y.academy]] as const).map(([l, v]) => <Bar key={l} label={l} value={v / top} word={`−${wk(v)}`} color="var(--caramel)" />)}
        <p className="tiny muted">Tickets only come in during the season, so real weeks go up and down. Prize money comes on top.</p></div>
      <div className="card lines"><Item icon="money" tone="muted" title="Sell this club" sub={`A buyer pays about ${usdShort(clubWorth(game, c))}; you put in ${usdShort(c.paid ?? 0)}`}><SureButton yes="Yes, sell it" onYes={() => { if (act({ type: "sellClub", clubId: c.id })) open({ kind: "sports" }); }}>Sell</SureButton></Item></div>
    </section>
  );
}

const Player = ({ c, x, right, children }: { c: Club; x: Star; right: string; children: React.ReactNode }) => { const game = useApp((s) => s.game)!, hurt = (x.hurt ?? 0) - game.week; return (
  <div className="pg-person"><Portrait name={x.name} role="player" size={46} /><span className="grow"><b>{x.name}</b><small className="muted">{x.age} years · {x.age <= 22 ? "still growing" : x.age <= 28 ? "in the best years" : "getting slower"}</small>{hurt > 0 ? <small className="neg">Hurt, back in {hurt} wk</small> : <small className="muted">{usdShort(starWage(c, x))} a week</small>}{x.age >= 28 && c.stars.includes(x) && <small className="warn-text">Next season worth {usdShort(starValue(c, { age: x.age + 1, plus: Math.max(0, x.plus - 1.3) }))}</small>}</span>
    <span className="right"><b className="pos">+{x.plus.toFixed(1)}</b><small className="muted">{right}</small></span><div className="pg-acts">{children}</div></div>); };
function TeamTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), money = groupMoney(game), st = strength(game, c), auto = !!c.chair && !c.myBudget, back = mayReturn(game, c), full = c.stars.length >= MAX_STARS;
  return (
    <section className="stack">
      <div className="card"><Head icon="team" tone="blue">The team</Head>
        <Bar label="Strength" value={(st - 45) / 40} word={st.toFixed(0)} tone={st > 68 ? "pos" : st > 58 ? "" : "neg"} />
        <p className="tiny muted">A normal team in the {leagueOf(c).name} has 62. Champions have about 74.</p>
        <h4 className="sp-ask">How much for players?</h4>
        <Picks<ClubBudget> cols={2} value={c.budget} onPick={(budget) => act({ type: "setClub", clubId: c.id, budget })} options={(Object.keys(CLUB_BUDGETS) as ClubBudget[]).map((id) => { const x = budgetAhead(game, c, id); return { id, label: CLUB_BUDGETS[id].label, sub: <><span className="sp-ahead"><Icon name="team" size={14} />{x.strength}<Icon name="trophy" size={14} />{nth(x.place)}</span><span className={`sp-gain ${goodBad(x.week)}`}>{signed(x.week)} a week</span></> }; })} />
        <p className="tiny muted">Where the team stands after a year or two: strength, usual place and profit.</p>
        {c.chair && <Setting icon="suit" title={`${c.chair.name.split(" ")[0]} sets the budget`} sub={auto ? "Pick one to do it yourself" : "You chose this"}><Toggle on={auto} onChange={(on) => act({ type: "setClub", clubId: c.id, ...(on ? { chairSets: "budget" as const } : { budget: c.budget }) })} /></Setting>}</div>
      <div className="card"><Head icon="star" tone="gold" end={<small className="muted">{c.stars.length} of {MAX_STARS}</small>}>Your stars</Head>
        {c.stars.map((x) => <Player key={x.id} c={c} x={x} right="strength"><SureButton yes={`Yes, sell: −${x.plus.toFixed(1)} strength`} onYes={() => act({ type: "sellStar", clubId: c.id, starId: x.id })}>Sell for {usdShort(starValue(c, x))}</SureButton></Player>)}
        {!c.stars.length && <p className="small muted">No stars yet. They make the team stronger at once, and fans buy their shirts.</p>}</div>
      {back.length > 0 && <div className="card"><Head icon="refresh" tone="green">Would come back</Head>
        {back.map((g) => { const { star: x, price } = g; return <Player key={x.id} c={c} x={x} right={`${backWeeks(game, c, g)} wk left`}><button className="btn small" disabled={full || price > money} onClick={() => act({ type: "returnStar", clubId: c.id, starId: x.id })}>{full ? "No room" : price > money ? `${usdShort(price)}: too little money` : `Bring back for ${usdShort(price)}`}</button></Player>; })}
        <p className="tiny muted">For what you got. {c.chair ? "A star you sign yourself is never sold by the chair." : ""}</p></div>}
      <div className="card"><Head icon="tag" tone="violet">Would like to come</Head>
        {starsForSale(game, c).map((x) => <Player key={x.id} c={c} x={x} right="strength"><button className="btn small" disabled={full || x.price > money} onClick={() => act({ type: "buyStar", clubId: c.id, starId: x.id })}>{full ? "No room" : x.price > money ? `${usdShort(x.price)}: too little money` : `Sign for ${usdShort(x.price)}`}</button></Player>)}
        <p className="tiny muted">Others come by every two months. Talents grow until 23; from 29 a player is worth less every season.</p></div>
    </section>
  );
}

function TableTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, rows = leagueTable(game, c), x = c.season;
  return (
    <section className="stack">
      <div className="card"><Head icon="trophy" tone="gold">{leagueOf(c).name}</Head>
        {x ? <table className="sp-table"><thead><tr><th /><th>Club</th><th>Played</th><th>Points</th></tr></thead><tbody>{rows.map((r, i) => <tr key={r.name} className={r.you ? "you" : ""}><td>{i + 1}</td><td>{r.name}</td><td>{r.played}</td><td><b>{r.points}</b></td></tr>)}</tbody></table> : <Empty icon={BALL[c.sport]} title={`Starts in ${plural(weeksToStart(c, game.week), "week")}`}>Last season {c.name} ended {nth(c.place)}.</Empty>}
        {x && <p className="tiny muted">{pointsNow(x)} points: {x.won} won{SPORTS[c.sport].draw ? `, ${x.drawn} drawn` : ""}, {x.lost} lost. The top five get prize money.</p>}</div>
      {c.titles.length > 0 && <div className="card lines">{[...c.titles].reverse().map((t) => <Item key={t.week} icon="trophy" tone="gold" title={t.name} sub={`Champions in week ${t.week + 1}`} />)}</div>}
    </section>
  );
}

function Offer({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = sportCo(game), f = useMemo(() => clubForecast(game, c), [game, c]), ask = clubAsk(game, c), short = f.total - groupMoney(game), foe = sameLeague(game, c), away = !game.cities.includes(c.city), back = () => open({ kind: "sports" }), [word, tone] = love(c.fans), y = clubYear(game, c), L = leagueOf(c);
  return (
    <PlaceFrame title={c.name} subtitle={`${SPORTS[c.sport].label} in ${CITIES[c.city].name}`} icon={BALL[c.sport]} onBack={back}
      footer={!e ? <button className="btn ghost" onClick={back}>Start a sports company first</button> : foe ? <button className="btn ghost" onClick={() => open({ kind: "club", clubId: foe.id })}>Plays against {foe.name}<span className="btn-sub">Nobody may own two clubs in one competition</span></button>
        : away ? <button className="btn ghost" onClick={() => open({ kind: "agency" })}>Open a café in {CITIES[c.city].name} first</button> : short > 0 ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>
        : <button className="btn primary" onClick={() => act({ type: "buyClub", clubId: c.id })}>Take over for {usdShort(f.total)}<span className="btn-sub">With {Math.round(CLUB_TAX * 100)}% costs, paid by {e.name}</span></button>}>
      <Glance tone="blue" items={[{ label: "Price", value: usdShort(ask), sub: c.eager !== undefined ? <span className="pos">wants to sell</span> : "not looking to sell" }, { label: "Last season", value: nth(c.place), sub: L.name }, { label: "Fans", value: pct(c.fans), tone, sub: word }]} />
      <section className="stack">
        <div className="card"><Head icon="chart" tone="green">What it brings</Head>
          <div className="facts">
            <div className="fact"><small>Today</small><b className={goodBad(f.today)}>{usdShort(f.today)}</b><small>a week</small></div>
            <div className="fact"><small>In good hands</small><b className={goodBad(f.later)}>{usdShort(f.later)}</b><small>a week</small></div>
            <div className="fact"><small>Then worth</small><b className={goodBad(f.worthLater - ask)}>{usdShort(f.worthLater)}</b><small>to a buyer</small></div>
          </div>
          <p className="tiny muted">{yearsBack(years(f.total + f.fix, f.later)).replace(/^b/, "B").replace(/^n/, "N")} from the weekly profit alone. In good hands: a good chair, an academy ({usdShort(f.fix)}) and two seasons of patience. Results are never certain.</p></div>
        <div className="card"><Head icon="team" tone="blue">The club</Head>
          <Bar label="Strength" value={(strength(game, c) - 45) / 40} word={strength(game, c).toFixed(0)} tone={c.level > 66 ? "pos" : c.level > 58 ? "" : "neg"} /><Bar label="Fans" value={c.fans} word={pct(c.fans)} tone={tone} /><Bar label="Seats taken" value={y.full} word={pct(y.full)} tone={y.full > 0.9 ? "pos" : y.full > 0.7 ? "warn-text" : "neg"} />
          <p className="tiny muted">{c.seats.toLocaleString("en-US")} seats at ${Math.round(clubTicket(c))}. A normal team in the {L.name} has a strength of 62.</p></div>
      </section>
    </PlaceFrame>
  );
}
