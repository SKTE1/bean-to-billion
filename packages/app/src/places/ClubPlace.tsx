import { FIND_WEEKS, weekToDate } from "@b2b/engine";
import { useState } from "react";
import {
  ACADEMY_WEEKS, CHAIR_STYLES, CITIES, CLUB_BUDGETS, CLUB_TICKETS, FEWER_HURT, GROUND_WEEKS, LINES, MAX_ACADEMY, MAX_GROUND, MAX_SQUAD, SEAT_WEEKS, SHAPES, SPORTS, STAR, addsNow, backWeeks, biggest, budgetAhead, buildCost, chairChoices, chairRuns, clubBooks, clubResult, clubTicket, clubWorth, clubYear, fansGoal, firstTeam, groupMoney, isHurt, leagueOf, mayReturn, nextSeats, playersForSale, rating, reachOf, seasonWeek, seat, seatsPlan, sellPrice, settling, sideOf, signBlocked, teamRating, wageRoom, yourTie,
  type Chair, type Club, type ClubBudget, type ClubWorks, type Player, type Shape, type Target, type TicketPrice,
} from "@b2b/engine";
import { useApp } from "../store";
import { Crest, Shirt } from "../components/Crest";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { pct } from "../lib/format";
import { Icon, type IconName } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { MatchesTab, Scoreboard } from "./ClubMatches";
import { BALL, GroupHelps, Offer, love, nth } from "./SportsPlace";
import { Bar, Empty, Glance, Head, Item, Picks, Ring, Seg, Setting, SureButton, Tabs, Works, goodBad, plural, signed, usdShort } from "./parts";

type CTab = "club" | "team" | "table" | "ground";
/** One club: to take over, or yours. */
export function ClubPlace({ clubId, ground }: { clubId: string; ground?: boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = game.clubs?.[clubId], back = () => open({ kind: "sports" }), [tab, setTab] = useState<CTab>(ground ? "ground" : "team");
  if (!c) return <PlaceFrame title="Sports clubs" onBack={back}><Empty icon="trophy" title="Not found" /></PlaceFrame>;
  if (c.since === undefined) return <Offer c={c} />;
  const w = clubResult(game, c), real = clubBooks(game, [c]).real, [word, tone] = love(c.fans), on = seasonWeek(c, game.week) !== null, at = seat(c, c.season), reach = c.season?.playOffs ? reachOf(c.league, c.season, c.name) : !c.season && c.past?.reach, tie = c.season?.playOffs && yourTie(leagueOf(c), c.season.playOffs, c.name), me = tie ? (sideOf(tie.tie, c.name) as 0 | 1) : 0;
  return (
    <PlaceFrame title={c.name} subtitle={`${SPORTS[c.sport].label} in ${CITIES[c.city].name}`} icon={BALL[c.sport]} onBack={back}>
      <Glance tone="blue" items={[tie && tie.in && tie.best > 1 ? { label: "Play-offs", value: `${tie.tie.won[me]}–${tie.tie.won[1 - me]}`, sub: tie.name } : { label: on ? "Now" : "Last season", value: nth(on ? at.place : c.past?.place ?? at.place), sub: reach || at.name }, { label: "Fans", value: pct(c.fans), tone, sub: word }, { label: "Profit a week", value: usdShort(w), tone: goodBad(w), sub: real ? "past year" : "over a year" }]} />
      <Scoreboard c={c} />
      <Tabs value={tab} onPick={setTab} options={[["team", "Team", `rated ${teamRating(game, c)}`], ["table", "Matches", c.season?.playOffs ? "play-offs" : nth(at.place)], ["ground", "Stadium", c.works ? "building" : c.seats.toLocaleString("en-US")], ["club", "Club", c.chair ? "Director" : "just you"]]} />
      {tab === "club" && <ClubTab c={c} />}
      {tab === "ground" && <GroundTab c={c} />}
      {tab === "team" && <TeamTab c={c} toChair={() => setTab("club")} />}
      {tab === "table" && <MatchesTab c={c} />}
    </PlaceFrame>
  );
}

// ───────────────────────── The team ─────────────────────────

const last = (name: string) => name.split(" ").slice(1).join(" ") || name;
/** The team on the field, attack on top. Tap a line to change it. */
function Field({ c, line, onLine }: { c: Club; line: number; onLine: (i: number) => void }) {
  const game = useApp((s) => s.game)!, team = firstTeam(game, c), L = LINES[c.sport];
  return (
    <div className={`sp-field ${SPORTS[c.sport].indoor ? "hall" : ""} ${c.sport}`}>
      <svg className="sp-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><path d="M3 3h94v94H3zM3 50h94M30 3v13h40V3M30 97V84h40v13" /><ellipse cx="50" cy="50" rx="15" ry="11" /></svg>
      {team.map((row, i) => ({ row, i })).reverse().map(({ row, i }) => (
        <button key={i} className={`sp-line ${line === i ? "on" : ""}`} aria-pressed={line === i} aria-label={L[i]!.label} onClick={() => onLine(i)}>
          {row.map((p, k) => <span key={p?.id ?? k} className="sp-man"><span className="sp-kit"><Shirt name={c.name} color={c.color} size={34} faded={!p} /><b className={p && p.lvl >= STAR ? "star" : ""}>{p ? rating(c, p.lvl) : "–"}</b></span><small>{p ? last(p.name) : "nobody"}</small></span>)}
        </button>
      ))}
    </div>
  );
}

const ageWord = (p: Player, c: Club) => (p.pot > p.lvl + 1.5 && p.age < 28 ? `can reach ${rating(c, p.pot)}` : p.age >= 30 ? "getting slower" : "in the best years");
/** One player: tap for what you can do. */
function Man({ c, p, open, onOpen, first, kept, note, extra, children }: { c: Club; p: Player; open: boolean; onOpen: () => void; first?: boolean; /** The chair never sells this one. */ kept?: boolean; note?: React.ReactNode; extra?: React.ReactNode; children?: React.ReactNode }) {
  const game = useApp((s) => s.game)!, wait = settling(game, p), hurt = isHurt(game, p);
  return (
    <div className={`sp-man-row ${open ? "open" : ""}`}>
      <button className="line" aria-expanded={open} onClick={onOpen}>
        <span className={`sp-rate ${p.lvl >= STAR ? "star" : ""} ${first ? "in" : ""}`}>{rating(c, p.lvl)}</span>
        <span className="grow"><b>{p.name}{kept && <Icon name="lock" size={12} className="muted" />}</b><small className="muted">{p.age} years, {ageWord(p, c)}</small>{hurt ? <small className="neg">Hurt, back in {plural(p.hurt! - game.week, "week")}</small> : wait > 0 && first !== undefined ? <small className="warn-text">Settling in: {plural(wait, "week")}</small> : null}{extra}</span>
        <span className="right"><b>{note}</b><small className="muted">{usdShort(p.wage)} a week</small></span>
      </button>
      {open && <div className="pg-acts">{children}</div>}
    </div>
  );
}

function TeamTab({ c, toChair }: { c: Club; toChair: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), money = groupMoney(game), L = LINES[c.sport], [line, setLine] = useState(L.length - 1), [who, setWho] = useState<string | null>(null);
  const team = firstTeam(game, c), mine = [...(c.squad ?? [])].filter((p) => p.line === line).sort((a, b) => b.lvl - a.lvl), back = mayReturn(game, c), sale = playersForSale(game, c), come = sale.filter((p) => p.line === line).sort((a, b) => Number(!!a.no) - Number(!!b.no) || b.lvl - a.lvl), pick = (id: string) => setWho(who === id ? null : id), changeLine = (i: number) => { setLine(i); setWho(null); }, boss = chairRuns(c) ? c.chair!.name.split(" ")[0]! : null;
  const deal = (p: Target) => { const why = signBlocked(game, c, p); return why ? <p className="small muted">{why}.</p> : p.price > money ? <p className="small muted">You need {usdShort(p.price - money)} more.</p> : <><button className="btn small primary" onClick={() => { setWho(null); act({ type: "signPlayer", clubId: c.id, playerId: p.id }); }}>Sign for {usdShort(p.price)}</button><small className="muted">The team knows a new player after 12 weeks.</small></>; };
  return (
    <section className="stack">
      <div className="card sp-team"><div className="sp-head"><span><small className="muted">Team rating</small><b>{teamRating(game, c)}</b></span><span><small className="muted">Normal here</small><b className="muted">{leagueOf(c).norm}</b></span><span className="right"><small className="muted">Players</small><b>{c.squad?.length ?? 0}<small className="muted"> of {MAX_SQUAD[c.sport]}</small></b></span></div>
        <Field c={c} line={line} onLine={changeLine} />
        {c.sport === "football" && <Seg<Shape> value={c.shape ?? "4-4-2"} onPick={(shape) => act({ type: "setClub", clubId: c.id, shape })} options={(Object.keys(SHAPES) as Shape[]).map((x) => [x, x])} />}
        {c.sport === "football" && <p className="tiny muted">{SHAPES[c.shape ?? "4-4-2"].text}: {{ "4-3-3": "more goals, for you and against you", "4-4-2": "nothing special, nothing weak", "3-5-2": "a few more goals on both sides", "5-3-2": "few goals, hard to beat for better teams" }[c.shape ?? "4-4-2"]}.{boss && c.myShape ? <> <button className="link" onClick={() => act({ type: "setClub", clubId: c.id, chairSets: "shape" })}>Let {boss} choose</button></> : ""}</p>}
      </div>
      <RunsCard c={c} toChair={toChair} />
      <WageCard c={c} />
      <div className="card"><Seg<number> value={line} onPick={changeLine} options={L.map((l, i) => [i, l.short])} />
        <h4 className="sp-sub">Your {L[line]!.label.toLowerCase()}</h4>
        <div className="sp-men">{mine.map((p) => <Man key={p.id} c={c} p={p} kept={!!boss && p.keep} first={team[line]!.includes(p)} open={who === p.id} onOpen={() => pick(p.id)} note={usdShort(sellPrice(c, p))}>
          <SureButton yes={`Yes, sell for ${usdShort(sellPrice(c, p))}`} onYes={() => { setWho(null); act({ type: "sellPlayer", clubId: c.id, playerId: p.id }); }}>Sell</SureButton>{boss && <button className="btn small ghost" aria-pressed={!!p.keep} onClick={() => act({ type: "setClub", clubId: c.id, keep: { id: p.id, on: !p.keep } })}>{p.keep ? "May be sold" : "Always keep"}</button>}<small className="muted">{boss && p.keep ? `${boss} never sells this one.` : p.paid ? `Cost ${usdShort(p.paid)}.` : p.own ? "From your own academy." : "Was here before you."}</small></Man>)}
          {!mine.length && <p className="small muted">Nobody here: boys of the second team fill in.</p>}</div>
        <h4 className="sp-sub">Would like to come</h4>
        <div className="sp-men">{come.map((p) => { const up = p.no ? 0 : addsNow(c, p); return <Man key={p.id} c={c} p={p} open={who === p.id} onOpen={() => pick(p.id)} note={p.no ? <span className="muted">no</span> : usdShort(p.price)} extra={p.no ? <small className="muted">{p.no}</small> : up > 0.05 ? <small className="pos">Team +{up.toFixed(1)}</small> : <small className="muted">For the bench</small>}>{deal(p)}</Man>; })}
          {!come.length && <p className="small muted">Nobody this month.</p>}</div>
        <p className="tiny muted">Other players every month. The better the club, the better who wants to come.</p>
      </div>
      {back.length > 0 && <div className="card"><Head icon="refresh" tone="green">Would come back</Head>
        <div className="sp-men">{back.map((g) => <Man key={g.player.id} c={c} p={g.player} open={who === g.player.id} onOpen={() => pick(g.player.id)} note={usdShort(g.price)} extra={<small className="muted">{plural(backWeeks(game, g), "week")} left</small>}><button className="btn small" disabled={g.price > money} onClick={() => act({ type: "returnPlayer", clubId: c.id, playerId: g.player.id })}>{g.price > money ? "Too little money" : `Bring back for ${usdShort(g.price)}`}</button></Man>)}</div></div>}
    </section>
  );
}

type Aim = ClubBudget | "auto";
/** Who picks the players: you, or the chair. A chair who does it gets one thing to aim for from you. */
function RunsCard({ c, toChair }: { c: Club; toChair: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), b = c.chair, first = b?.name.split(" ")[0], on = chairRuns(c), aim: Aim = c.myBudget ? c.budget : "auto", x = budgetAhead(game, c, c.budget), L = LINES[c.sport];
  if (!b) return <div className="card lines"><Item icon="suit" tone="blue" title="You run the team" sub="Nobody comes or goes without you. A Club Director can do it for you."><button className="mini" onClick={toChair}>Choose</button></Item></div>;
  return (
    <div className="card"><div className="line"><Portrait name={b.name} role="suit" size={44} /><span className="grow"><b>{on ? `${first} runs the team` : `Let ${first} run the team`}</b><small className="muted">{on ? "Buys and sells by position, wages and quality" : "Now you do: nobody comes or goes without you"}</small></span><Toggle on={on} onChange={(runs) => act({ type: "setClub", clubId: c.id, runs })} /></div>
      {on && <>
        <h4 className="sp-sub">What to aim for</h4>
        <Seg<Aim> value={aim} onPick={(v) => act({ type: "setClub", clubId: c.id, ...(v === "auto" ? { chairSets: "budget" as const } : { budget: v }) })} options={[["auto", "Auto"], ...(Object.keys(CLUB_BUDGETS) as ClubBudget[]).map((id): [Aim, string] => [id, CLUB_BUDGETS[id].label])]} />
        <div className="sp-aim"><span><Icon name="team" size={16} /><b>{x.strength}</b><small>rating</small></span><span><Icon name="trophy" size={16} /><b>{nth(x.place)}</b><small>usual place</small></span><span><Icon name="coins" size={16} /><b className={goodBad(x.week)}>{signed(x.week)}</b><small>a week</small></span></div>
        <p className="tiny muted">{aim === "auto" ? `${first} picked ${CLUB_BUDGETS[c.budget].label.toLowerCase()}. ` : ""}This is where it ends up after a few years.</p>
        {c.moves && c.moves.length > 0 && <><h4 className="sp-sub">What {first} did last</h4><div className="sp-moves">{c.moves.slice(0, 4).map((m) => <div key={`${m.week}${m.name}${m.came}`}><Icon name={m.came ? "plus" : "minus"} size={14} className={m.came ? "pos" : "neg"} /><span className="grow"><b>{m.name}</b><small className="muted">{L[m.line]!.one}, {rating(c, m.lvl)}</small></span><small className="muted">{m.came ? "for" : "sold for"} {usdShort(m.price)}</small></div>)}</div></>}
      </>}
    </div>
  );
}

/** What the league allows in wages. */
function WageCard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, w = wageRoom(game, c), over = w.now > w.cap, scale = w.most * 1.04, first = chairRuns(c) ? c.chair!.name.split(" ")[0] : null, kept = c.squad!.filter((p) => p.keep).length;
  return (
    <div className="card"><Head icon="wallet" tone={over ? "gold" : "green"} end={<small className={over ? "neg" : "muted"}>{pct(w.now / w.cap)} of the limit</small>}>Wages</Head>
      <div className="sp-cap" role="img" aria-label={`${usdShort(w.now)} of ${usdShort(w.cap)}`}><u className={over ? "over" : ""} style={{ width: `${Math.min(100, (w.now / scale) * 100)}%` }} /><i style={{ left: `${(w.cap / scale) * 100}%` }} /></div>
      <div className="sp-cap-text"><span><b>{usdShort(w.now)}</b> <small className="muted">a week</small></span><small className="muted">limit {usdShort(w.cap)}</small></div>
      <p className="tiny muted">{over ? w.free > 0 ? <span className="warn-text">Above the limit. The league gives you {plural(w.free, "week")} to bring it down, then the same amount comes on top as a fine. </span> : <span className="neg">Above the limit: the league asks {usdShort(w.fine)} a week as a fine. </span> : null}{over && first ? c.budget === "top" ? "You chose All in, and that goes above the limit on purpose. " : `${first} brings it down: up to three players a month go, or make place for a cheaper one${kept ? `. Not the ${kept === 1 ? "one" : kept} you want to keep` : ""}. ` : ""}The limit grows with what the club takes in: a better place, more fans, a fuller stadium.</p>
    </div>
  );
}

// ───────────────────────── The club ─────────────────────────

const STYLE_ICON = { winner: "trophy", builder: "crane", saver: "coins" } as const;
function ChairCard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [look, setLook] = useState(false), b = c.chair, style = (x: Chair) => <span className="sp-style"><Icon name={STYLE_ICON[x.style]} size={15} />{CHAIR_STYLES[x.style].label}</span>;
  return (
    <div className="card"><Head icon="suit" tone="blue">{b ? "Your Club Director" : "Choose a Club Director"}</Head>
      {b && <><div className="pg-person"><Portrait name={b.name} role="suit" size={46} /><span className="grow"><b>{b.name}</b>{style(b)}<small className="muted">{usdShort(b.salaryWeek)} a week</small></span><Ring value={b.skill * 100} size={38} /></div>
        <p className="small muted">{CHAIR_STYLES[b.style].text}</p></>}
      {!b && <p className="small muted">The Club Director runs the club: players, tickets and the stadium. Pick one who thinks like you.</p>}
      {b && <><Setting icon="team" title="Runs the team" sub={c.runs ? "Buys and sells the players" : "You pick every player"}><Toggle on={!!c.runs} onChange={(runs) => act({ type: "setClub", clubId: c.id, runs })} /></Setting>
        <Setting icon="crane" title="May build" sub={c.purse ? (game.sportGroup?.helps ? "Stadium, training and academy, with money of the group" : "Stadium, training and academy, from what the club earned") : "You decide on every building"}><Toggle on={c.purse} onChange={(on) => act({ type: "setClub", clubId: c.id, purse: on })} /></Setting></>}
      {b && <div className="row"><button className="btn small ghost" onClick={() => setLook(!look)}>{look ? "Never mind" : "Other candidates"}</button><SureButton yes={`Yes, pay ${usdShort(b.salaryWeek * 8)}`} onYes={() => act({ type: "fireChair", clubId: c.id })}>Let go</SureButton></div>}
      {(!b || look) && chairChoices(game, c).map((x) => <div key={x.id} className="pg-person"><Portrait name={x.name} role="suit" size={46} /><span className="grow"><b>{x.name}</b>{style(x)}<small className="muted">{CHAIR_STYLES[x.style].text}</small><small className="muted">{usdShort(x.salaryWeek * FIND_WEEKS)} to find one · {usdShort(x.salaryWeek)} a week</small></span><Ring value={x.skill * 100} size={38} />
        <div className="pg-acts"><button className="btn small primary" onClick={() => { setLook(false); act({ type: "hireChair", clubId: c.id, bossId: x.id }); }}>Hire</button></div></div>)}
    </div>
  );
}

/** The buildings of the club: what they are now, and what the next step does. */
function GroundTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), money = groupMoney(game), y = clubYear(game, c), auto = !!c.chair && !c.myTickets, goal = fansGoal(game, c), plan = seatsPlan(game, c), gain = plan.gain, full = biggest(c), g = c.ground ?? 0, boss = c.chair && c.purse ? c.chair.name.split(" ")[0] : null, helps = !!game.sportGroup?.helps;
  const part = (what: ClubWorks, icon: IconName, title: string, busy: string, done: string | null, next: string, weeks: number, idle = false) => {
    const cost = buildCost(c, what), wip = c.works?.what === what;
    return <Item icon={icon} tone={what === "seats" ? "blue" : what === "academy" ? "green" : "gold"} title={wip ? busy : title} sub={wip ? <Works word="Builders at work" weeksLeft={c.works!.weeksLeft} /> : done ?? <>{next}{!idle && <><br />{usdShort(cost)}, {weeks} weeks</>}</>}>
      {!c.works && !done && !idle && <button className="btn small" disabled={cost > money} onClick={() => act({ type: "buildClub", clubId: c.id, what })}>{cost > money ? "Too little money" : "Build"}</button>}</Item>;
  };
  return (
    <section className="stack">
      <div className="card lines">
        {part("seats", "stadium", `${c.seats.toLocaleString("en-US")} seats`, "Building a bigger stadium", full ? "As big as it can be here" : null, gain > 0 ? `To ${nextSeats(c).toLocaleString("en-US")} seats: +${usdShort(gain)} a week, and the club is worth ${usdShort(plan.worth)} more` : y.full < 0.97 ? "Fill it first: there are empty seats" : "Full at this price. A bigger one would not earn more", SEAT_WEEKS, gain <= 0)}
        {part("ground", "target", `Training ground: level ${g} of ${MAX_GROUND}`, "Building the training ground", g >= MAX_GROUND ? "Players learn as fast as they can here" : null, `Players get better sooner, stay good longer, ${pct(FEWER_HURT)} fewer injuries`, GROUND_WEEKS)}
        {part("academy", "school", `Academy: level ${c.academy} of ${MAX_ACADEMY}`, "Building the academy", c.academy >= MAX_ACADEMY ? "The best in the country" : null, "More and better talents every year", ACADEMY_WEEKS)}
      </div>
      <div className="card"><Head icon="ticket" tone="gold">Tickets</Head>
        <Bar label="Seats taken" value={y.full} word={pct(y.full)} tone={y.full > 0.9 ? "pos" : y.full > 0.7 ? "warn-text" : "neg"} />
        <Picks<TicketPrice> value={c.tickets} onPick={(tickets) => act({ type: "setClub", clubId: c.id, tickets })} options={(Object.keys(CLUB_TICKETS) as TicketPrice[]).map((id) => ({ id, label: `$${Math.round(clubTicket(c) * CLUB_TICKETS[id].x)}`, sub: CLUB_TICKETS[id].label }))} />
        {c.chair && <Setting icon="suit" title={`${c.chair.name.split(" ")[0]} sets the price`} sub={auto ? "Pick one to do it yourself" : "You chose this"}><Toggle on={auto} onChange={(on) => act({ type: "setClub", clubId: c.id, ...(on ? { chairSets: "tickets" as const } : { tickets: c.tickets }) })} /></Setting>}
        <p className="tiny muted">{Math.abs(goal - c.fans) < 0.03 ? "The city loves the club as much as it will with these results." : goal > c.fans ? "More fans every week." : "Fewer fans every week: results, prices and stars decide."}</p></div>
      <p className="tiny muted">{c.works ? "One job at a time." : boss ? <>{boss} builds without asking, {helps ? "with money of the group" : "but only from what the club earned"}. A bigger stadium comes when it is full and pays off.</> : "The builders do one job at a time."}</p>
      {boss && <GroupHelps />}
    </section>
  );
}

function ClubTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), y = clubYear(game, c), wk = (v: number) => usdShort(Math.round((v * 100) / 52)), top = Math.max(y.tickets, y.tv, y.sponsors, y.prizes, y.players + y.bonus), boss = ((c.chair?.salaryWeek ?? 0) * 52) / 100, left = y.sales + y.prizes - y.costs - boss, past = clubBooks(game, [c]), shirt = clubYear(game, c, { ownShirt: true }).sponsors - clubYear(game, c, { ownShirt: false }).sponsors;
  return (
    <section className="stack">
      <ChairCard c={c} />
      <div className="card"><Setting icon="flag" title="Your own name on the shirts" sub={`${c.ownShirt ? "Costs" : "Would cost"} ${wk(Math.abs(shirt))} a week in sponsors. Everybody in ${CITIES[c.city].name} gets to know you: more bags and bottles sold, and new cafés start fuller.`}><Toggle on={!!c.ownShirt} onChange={(on) => act({ type: "setClub", clubId: c.id, ownShirt: on })} /></Setting></div>
      <div className="card sp-money"><Head icon="money" tone="green">An ordinary week</Head>
        {([["Tickets", y.tickets], ["Television", y.tv], ["Sponsors", y.sponsors], ["Shirts, drinks", y.shirts], ["Prize money", y.prizes]] as const).filter(([, v]) => v > 0).map(([l, v]) => <Bar key={l} label={l} value={v / top} word={`+${wk(v)}`} tone="pos" color="var(--teal)" />)}
        {([["Players", y.players + y.bonus], ["Fine", y.fine], ["Staff", y.staff + boss], ["Stadium", y.stadium + y.academy]] as const).filter(([l, v]) => l !== "Fine" || v > 0).map(([l, v]) => <Bar key={l} label={l} value={v / top} word={`−${wk(v)}`} color="var(--caramel)" />)}
        <div className="sp-left"><b>Left</b><b className={goodBad(left)}>{signed(Math.round((left * 100) / 52))}</b></div>
        <p className="tiny muted">Tickets come in during the season and prize money at the end of it, so real weeks go up and down.{past.real ? ` The past year brought ${signed(Math.round(past.left / 52))} a week.` : ""}</p></div>
      <div className="card lines"><Item icon={c.from ? "gavel" : "handshake"} tone="blue" title={`Yours since ${weekToDate(c.since!)}`} sub={c.from ? `Won from ${c.from}` : "You took it over"} /><Item icon="money" tone="muted" title="Sell this club" sub={`A buyer pays about ${usdShort(clubWorth(game, c))}, players included; you put in ${usdShort(c.paid ?? 0)}`}><SureButton yes="Yes, sell it" onYes={() => { if (act({ type: "sellClub", clubId: c.id })) open({ kind: "sports" }); }}>Sell</SureButton></Item></div>
    </section>
  );
}
