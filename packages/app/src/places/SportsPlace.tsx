import { BadTimes } from "./BadTimes";
import { useMemo, useState } from "react";
import {
  CITIES, CLUB_BUDGETS, CLUB_TAX, CONTINENT, contestedBy, rivals, LEAGUES, SPORTS, SPORTS_MIN_VALUE, START_NEED, chairRuns, clubAsk, clubBooks, clubForecast, clubResult, clubTicket, clubYear, clubs, clubsAhead, euroFor, groupHelp, groupMoney, landOf, leagueOf, myClubs, reachOf, sameLeague, seasonWeek, seat, sportCo, sportsBlocked, sportsValue, strength, teamRating, teamsIn, topOf, upFrom, valuation, wageRoom, wantsSeats, weeksToStart,
  type CityId, type Club, type ClubBudget, type GameState, type SportId,
} from "@b2b/engine";
import { useApp } from "../store";
import { Crest } from "../components/Crest";
import { PlaceFrame } from "../components/PlaceFrame";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { Toggle } from "../components/ShopCards";
import { rulesOf } from "./ClubMatches";
import { pct } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Alerts, Bar, Empty, Glance, Head, Item, Picks, Seg, Setting, StartCompany, Tabs, goodBad, plural, signed, usdShort, yearsBack, type Alert } from "./parts";
import "../css/sports.css";

export const BALL: Record<SportId, string> = { football: "ball", basketball: "hoopball", gridiron: "ovalball", baseball: "baseball", rugby: "ovalball", cricket: "baseball", aussie: "ovalball" };
export const nth = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
export const love = (x: number) => (x >= 0.75 ? ["Everybody's club", "pos"] : x >= 0.58 ? ["Loved", "pos"] : x >= 0.42 ? ["Followed", "warn-text"] : ["Few fans", "neg"]) as [string, string];
const years = (cost: number, week: number) => (week > 0 ? cost / (week * 52) : Infinity);
const DIVISION = ["", "", "2nd division", "3rd division"];
/** What the last season was good for. */
export const placeOf = (c: Club) => `Last season ended ${nth(c.place)}${c.euro && topOf(c).region ? `: good for the ${CONTINENT[topOf(c).region!][c.euro - 1]}` : ""}.`;

type STab = "mine" | "buy";
type At = { city: CityId; sport: SportId };
/** The seat of your clubs. */
export function SportsPlace({ at }: { at?: At }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), list = myClubs(game), [tab, setTab] = useState<STab>(list.length && !at ? "mine" : "buy"), e = sportCo(game);
  if (!e) {
    const value = valuation(game).equity;
    return (
      <PlaceFrame title="Sports clubs" subtitle="Take over a club" icon="trophy"><SoldNote kind="sports" />
        <StartCompany icon="trophy" tone="blue" headline="Own the club the whole city shouts for" why={sportsBlocked(game, value)} need={START_NEED.sports} suffix="Sports"
          promises={[["ball", "A real squad", "Buy and sell players in every line, within what the league allows in wages"], ["trophy", "Competition, cup and abroad", "Start small in the third division, or go straight for the cup of the champions"], ["flag", "The city gets to know you", "Most of all with your own name on the shirts"]]}
          needs={[{ label: "Worth of your company", have: value, want: SPORTS_MIN_VALUE, show: usdShort }]}
          hint="Clubs cost from about $5M in a third division to $1B at the top. They earn less each week than hotels, but a club that wins gets worth more." onStart={(name) => act({ type: "foundSports", name })} />
      </PlaceFrame>
    );
  }
  const books = clubBooks(game, list), week = Math.round(books.left / 52), go = (c: Club) => open({ kind: "club", clubId: c.id }), titles = list.reduce((a, c) => a + c.titles.length, 0);
  const wait = game.sportGroup?.helps ? 0 : list.filter((c) => wantsSeats(game, c)).length, alone = list.find((c) => !c.chair), over = list.find((c) => { const w = wageRoom(game, c); return w.fine > w.cap * 0.02; }), worst = [...list].sort((a, b) => clubResult(game, a) - clubResult(game, b))[0], loss = worst && clubResult(game, worst) < 0 ? worst : undefined;
  const alerts: (Alert | false)[] = [
    !!alone && { icon: "suit", tone: "blue", title: `${alone.name} has no Club Director`, sub: "You buy the players yourself", go: () => go(alone) },
    !!over && { icon: "wallet", tone: "neg", title: `${over.name} pays a fine`, sub: "Wages are above what the league allows", go: () => go(over) },
    !!loss && loss !== over && { icon: "trend_down", tone: "neg", title: `${loss.name} costs ${usdShort(-clubResult(game, loss))} a week`, sub: whyLoss(game, loss), go: () => go(loss) },
  ];
  return (
    <PlaceFrame title={e.name} subtitle={list.length ? plural(list.length, "club") : "No club yet"} icon="trophy">
      <Glance tone="blue" items={[{ label: "Worth", value: usdShort(sportsValue(game)), sub: "in your group" }, { label: "Profit a week", value: usdShort(week), tone: goodBad(week), sub: books.real ? "past year" : "over a year" }, { label: "Trophies", value: titles, sub: titles ? "with you" : "none yet" }]} />
      <BadTimes parts={[["sports", "Tickets"]]} />
      <Tabs value={tab} onPick={setTab} options={[["mine", "Your clubs", list.length], ["buy", "Take over", clubs(game).filter((c) => c.since === undefined && game.cities.includes(c.city)).length]]} />
      {tab === "mine" && <section className="stack">
        <SaleCard kind="sports" />
        <Alerts list={alerts} />
        {wait > 0 && <GroupHelps wait={wait} />}
        {list.length > 0 && <MoneyCard list={list} />}
        {list.filter(chairRuns).length > 1 && <AimCard list={list.filter(chairRuns)} />}
        {list.length ? <div className="stack">{list.map((c) => <ClubCard key={c.id} c={c} onClick={() => go(c)} />)}{!wait && list.some((c) => c.chair && c.purse) && <GroupHelps />}</div>
          : <><Empty icon="trophy" title="No club yet">Big ones and small ones in every city. You can have one in each country and sport.</Empty><button className="btn primary" onClick={() => setTab("buy")}>See the clubs</button></>}
      </section>}
      {tab === "buy" && <ToTakeOver at={at} />}
    </PlaceFrame>
  );
}

/** The biggest reason why a club costs money. */
function whyLoss(game: GameState, c: Club): string {
  const k = clubBooks(game, [c]), missed = c.ownShirt ? Math.round(((clubYear(game, c, { ownShirt: false }).sponsors - clubYear(game, c).sponsors) * 100) / 52) : 0;
  return missed > -k.left / 52 / 3 ? `Your name on the shirts costs it ${usdShort(missed)} a week in sponsors` : `Players take ${pct(k.players / k.income)} of what comes in`;
}

/** Out of every hundred dollars that come in: who gets them, and what is left. */
function MoneyCard({ list }: { list: Club[] }) {
  const game = useApp((s) => s.game)!, b = clubBooks(game, list), of = Math.max(b.income, b.income - b.left);
  const parts = ([["Players", b.players, "var(--sp-players)"], ["Staff", b.staff, "var(--sp-staff)"], ["Stadiums", b.stadium, "var(--sp-stadium)"], ["Left", Math.max(0, b.left), "var(--sp-left)"]] as const).map(([name, x, color]) => ({ name, x, color, part: x / of }));
  return (
    <div className="card"><Head icon="money" tone="green" end={<small className="muted">{usdShort(b.income / 52)} a week</small>}>Where $100 goes</Head>
      <div className="sharebar of-tall" role="img" aria-label={parts.map((x) => `${x.name} ${pct(x.part)}`).join(", ")}>{parts.filter((x) => x.x > 0).map((x) => <i key={x.name} style={{ width: `${x.part * 100}%`, background: x.color }} />)}</div>
      <div className="sp-hundred">{parts.map((x) => <span key={x.name}><b className={x.name === "Left" ? goodBad(b.left) : ""}>{x.name === "Left" && b.left < 0 ? `−$${Math.round((-b.left / of) * 100)}` : `$${Math.round(x.part * 100)}`}</b><small><i style={{ background: x.color }} />{x.name}</small></span>)}</div>
      <p className="tiny muted">{b.real ? "The past year of all your clubs" : "What to expect over a year"}, with {usdShort(b.prizes)} of prize money. Tickets come in the season and prizes at the end of it, so in many weeks a club makes a loss.</p>
    </div>
  );
}

type Aim = ClubBudget | "chairs";
const AIMS: [Aim, string, string][] = [["chairs", "Auto", "suit"], ["low", CLUB_BUDGETS.low.label, "coins"], ["fair", CLUB_BUDGETS.fair.label, "handshake"], ["big", CLUB_BUDGETS.big.label, "trophy"]];
/** One aim for all clubs with a chair who runs the team: more profit, or more trophies. */
function AimCard({ list }: { list: Club[] }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), first = list[0]!, same = list.every((c) => !!c.myBudget === !!first.myBudget && (!c.myBudget || c.budget === first.budget)), value: Aim | null = same ? (first.myBudget ? first.budget : "chairs") : null;
  const now = useMemo(() => clubsAhead(game, "now"), [game]), then = useMemo(() => AIMS.map(([id]) => clubsAhead(game, id)), [game]);
  return (
    <div className="card"><Head icon="target" tone="gold" end={<small className="muted">{plural(list.length, "club")}</small>}>What to go for</Head>
      <Picks<Aim> value={value} onPick={(budget) => act({ type: "setSports", budget })} options={AIMS.map(([id, label, icon], i) => { const d = then[i]!.week - now.week, is = value === id || Math.abs(d) < 100_000_00; return {
        id, label, icon, tone: id === "low" ? "green" : id === "big" ? "gold" : id === "fair" ? "teal" : "blue", sub: <span className="sp-aims"><i className={is ? "muted" : goodBad(d)}>{is ? "as now" : signed(d)}</i><i><Icon name="trophy" size={13} />{then[i]!.first}</i></span> }; })} />
      <p className="tiny muted">Profit a week against now, and how many clubs usually end first. The Club Directors change their teams little by little: it takes about two years.{value === null ? " Now it is not the same at every club." : ""}</p>
    </div>
  );
}

/** One switch for all clubs: may the chairs build with money of the group? */
export function GroupHelps({ wait = 0 }: { /** Full stadiums that wait for money. */ wait?: number }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), on = !!game.sportGroup?.helps;
  return <div className="card lines"><Setting icon="crane" title="The group helps to build" sub={on ? `At all your clubs, up to ${usdShort(groupHelp(game))} a building now` : `${wait ? `${plural(wait, "full stadium")} could be bigger, but a club only` : "Now a club only"} builds from its own profit. With this on, the Club Directors of all your clubs use money of the group`}><Toggle on={on} onChange={(helps) => act({ type: "setSports", helps })} /></Setting></div>;
}

export const Form = ({ c }: { c: Club }) => <span className="sp-form">{((c.season ?? c.past)?.last ?? []).slice(-5).map((m, i) => { const r = m.us > m.them || m.pens ? "W" : m.us < m.them || m.pens === false ? "L" : "D"; return <i key={i} className={r}>{r}</i>; })}</span>;

function ClubCard({ c, onClick }: { c: Club; onClick: () => void }) {
  const game = useApp((s) => s.game)!, w = clubResult(game, c), on = seasonWeek(c, game.week) !== null, at = seat(c, c.season), reach = c.season?.playOffs ? reachOf(c.league, c.season, c.name) : null;
  return (
    <button className="card sp-card" onClick={onClick}>
      <Crest name={c.name} color={c.color} size={50} />
      <span className="grow"><b>{c.name}</b><small className="muted">{reach ?? (on ? `${nth(at.place)} of ${at.of}, ${at.name}` : `${c.past?.reach ?? `Ended ${nth(c.place)}`}, ${LEAGUES[c.past?.league ?? c.league]!.name}`)}</small>{c.season && c.season.last.length > 0 ? <Form c={c} /> : <small className="muted">Season starts in {plural(weeksToStart(c, game.week), "week")}</small>}<small className="muted">{chairRuns(c) ? `${c.chair!.name.split(" ")[0]} runs the team` : "You run the team"}</small></span>
      <span className="right"><b className={goodBad(w)}>{usdShort(w)}</b><small className="muted">a week</small></span>
    </button>
  );
}

function ToTakeOver({ at }: { at?: At }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), city: CityId = useApp((s) => s.viewCity) ?? game.startCity, [where, setWhere] = useState<"all" | "here" | "sport">(at ? "sport" : "all"), money = groupMoney(game);
  const all = useMemo(() => clubs(game).filter((c) => c.since === undefined && game.cities.includes(c.city)).map((c) => { const f = clubForecast(game, c); return { c, f, back: years(f.total + f.fix, f.later), foe: sameLeague(game, c), low: (leagueOf(c).div ?? 1) > 1 }; }).sort((a, b) => a.back - b.back), [game]);
  const list = all.filter((x) => where === "all" || (where === "sport" ? x.c.city === at!.city && x.c.sport === at!.sport : x.c.city === (at?.city ?? city))), free = list.filter((x) => !x.foe), wants = free.filter((x) => x.c.eager !== undefined && !x.low), rest = free.filter((x) => x.c.eager === undefined && !x.low), low = free.filter((x) => x.low).sort((a, b) => clubAsk(game, a.c) - clubAsk(game, b.c)), shut = list.filter((x) => x.foe);
  const row = ({ c, f, foe }: (typeof all)[number]) => { const ask = clubAsk(game, c); return (
    <button key={c.id} className="line sp-row" onClick={() => open({ kind: "club", clubId: c.id })}><Crest name={c.name} color={c.color} />
      <span className="grow"><b>{c.name}</b><small className="muted">{foe ? `Can meet ${foe.name}` : `${CITIES[c.city].name} · ${SPORTS[c.sport].label}, ${DIVISION[leagueOf(c).div ?? 1] || nth(c.place)}`}</small></span>
      <span className="right"><b className={ask > money ? "muted" : ""}>{usdShort(ask)}</b><small className="muted">{usdShort(f.later)} a week</small></span></button>); };
  return (
    <section className="stack">
      {(at || game.cities.length > 1) && <Seg<"all" | "here" | "sport"> value={where} onPick={setWhere} options={[...(at ? [["sport", `${SPORTS[at.sport].label} here`] as ["sport", string]] : []), ["here", CITIES[at?.city ?? city].name], ["all", "All your cities"]]} />}
      {wants.length > 0 && <><h3>Owners who want to sell</h3><div className="card lines">{wants.map(row)}</div></>}
      {low.length > 0 && <><h3>Small clubs that can go up</h3><div className="card lines">{low.map(row)}</div><p className="tiny muted">Cheap, and in a lower division. End at the top and you play one division higher next season, with much more money.</p></>}
      {rest.length > 0 && <><h3>Only for a higher price</h3><div className="card lines">{rest.map(row)}</div></>}
      {shut.length > 0 && <><h3>In a country where you have a club</h3><div className="card lines">{shut.map(row)}</div><p className="tiny muted">Nobody may own two clubs that can play each other.</p></>}
      {!list.length && <Empty icon="trophy" title="No clubs here" />}
      <p className="tiny muted">What they earn a week is after tax, after two seasons with a good Club Director.</p>
    </section>
  );
}

/** Where this competition can bring you. */
function WayUp({ c }: { c: Club }) {
  const L = leagueOf(c), up = upFrom(c), land = landOf(c.league), above = L.div === 3 ? LEAGUES[`${land}:2`] : L.div === 2 ? LEAGUES[land] : undefined, cont = topOf(c).region ? CONTINENT[topOf(c).region!] : null;
  if (L.playOffs) return (
    <div className="card lines">
      <Item icon="trophy" tone="gold" title={L.halves ? `${teamsIn(c)} teams in two tables` : `${teamsIn(c)} teams`} sub={L.halves ? `${c.name} plays in the ${seat(c, { rows: [{ name: c.name, won: 0, drawn: 0, lost: 0, for: 0, against: 0 }] }).name}` : `${L.games} matches before the play-offs`} />
      <Item icon="target" tone="green" title="The play-offs decide" sub={rulesOf(L.id)} />
    </div>
  );
  if (!L.div) return null;
  return (
    <div className="card lines">
      {above && <Item icon="up" tone="green" title={`The first ${up} go up`} sub={`To the ${above.name}, where a club takes in ${Math.round(above.money / L.money)} times as much`} />}
      {L.spots && cont && <Item icon="world" tone="blue" title={cont[0]} sub={L.spots[0] === 1 ? "Only for the champions here" : `For the first ${L.spots[0]}`} />}
      {L.spots && cont && <Item icon="world" tone="accent" title={cont[1]} sub={`For ${Array.from({ length: L.spots[1] }, (_, i) => nth(L.spots![0] + 1 + i)).join(" and ")}, and for who wins the ${L.cup}`} />}
      {(L.down ?? 0) > 0 && <Item icon="down" tone="neg" title={`The last ${L.down} go down`} sub="To a lower division, with much less money" />}
    </div>
  );
}

/** A club that is not yours. */
export function Offer({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = sportCo(game), f = useMemo(() => clubForecast(game, c), [game, c]), ask = clubAsk(game, c), bidder = contestedBy(game, c.id), short = f.total - groupMoney(game), foe = sameLeague(game, c), away = !game.cities.includes(c.city), back = () => open({ kind: "sports" }), [word, tone] = love(c.fans), y = clubYear(game, c), L = leagueOf(c), st = strength(game, c), to = euroFor(c, c.place);
  return (
    <PlaceFrame title={c.name} subtitle={`${SPORTS[c.sport].label} in ${CITIES[c.city].name}`} icon={BALL[c.sport]} onBack={back}
      footer={!e ? <button className="btn ghost" onClick={back}>Start a sports company first</button> : foe ? <button className="btn ghost" onClick={() => open({ kind: "club", clubId: foe.id })}>Can meet {foe.name}<span className="btn-sub">Nobody may own two clubs that can play each other</span></button>
        : away ? <button className="btn ghost" onClick={() => open({ kind: "agency" })}>Open a café in {CITIES[c.city].name} first</button> : bidder ? <button className="btn primary" onClick={() => open({ kind: "rivals" })}>Bid against {bidder.name}</button> : short > 0 ? <button className="btn ghost" onClick={() => open({ kind: "bank" })}>You are {usdShort(short)} short<span className="btn-sub">Borrow at the bank first</span></button>
        : <button className="btn primary" onClick={() => act({ type: "buyClub", clubId: c.id })}>Take over for {usdShort(f.total)}<span className="btn-sub">With {Math.round(CLUB_TAX * 100)}% costs, paid by {e.name}</span></button>}>
      <Glance tone="blue" items={[{ label: "Price", value: usdShort(ask), sub: c.mogul ? <span className="neg">belongs to {rivals(game).find((m) => m.id === c.mogul)?.name ?? "a rival"}</span> : c.eager !== undefined ? <span className="pos">wants to sell</span> : "not looking to sell" }, { label: "Last season", value: nth(c.place), sub: L.name }, { label: "Fans", value: pct(c.fans), tone, sub: word }]} />
      <section className="stack">
        <div className="card sp-board off"><Crest name={c.name} color={c.color} size={58} /><span className="grow"><b>{L.name}</b><small className="muted">{to && L.region ? `Plays in the ${CONTINENT[L.region][to - 1]}` : `${teamsIn(c)} teams`}</small></span></div>
        <div className="card"><Head icon="chart" tone="green">What it brings</Head>
          <div className="facts">
            <div className="fact"><small>Today</small><b className={goodBad(f.today)}>{usdShort(f.today)}</b><small>a week</small></div>
            <div className="fact"><small>In good hands</small><b className={goodBad(f.later)}>{usdShort(f.later)}</b><small>a week</small></div>
            <div className="fact"><small>Then worth</small><b className={goodBad(f.worthLater - ask)}>{usdShort(f.worthLater)}</b><small>to a buyer</small></div>
          </div>
          <p className="tiny muted">{yearsBack(years(f.total + f.fix, f.later)).replace(/^b/, "B").replace(/^n/, "N")} from the weekly profit alone. In good hands: a good Club Director, an academy ({usdShort(f.fix)}) and two seasons of patience{(L.div ?? 1) > 1 ? ", still in the same division" : ""}. Results are never certain.</p></div>
        <WayUp c={c} />
        <div className="card"><Head icon="team" tone="blue">The club</Head>
          <Bar label="Team" value={(st - 45) / 40} word={teamRating(game, c)} tone={st > 66 ? "pos" : st > 58 ? "" : "neg"} /><Bar label="Fans" value={c.fans} word={pct(c.fans)} tone={tone} /><Bar label="Seats taken" value={y.full} word={pct(y.full)} tone={y.full > 0.9 ? "pos" : y.full > 0.7 ? "warn-text" : "neg"} />
          <p className="tiny muted">{c.seats.toLocaleString("en-US")} seats at ${Math.round(clubTicket(c))}. A normal team in the {L.name} is rated {L.norm}. You get the whole squad.</p></div>
      </section>
    </PlaceFrame>
  );
}
