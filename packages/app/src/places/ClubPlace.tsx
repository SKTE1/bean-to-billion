import { useState } from "react";
import {
  ACADEMY_WEEKS, CHAIR_STYLES, CITIES, CLUB_BUDGETS, CLUB_TICKETS, CONTINENT, CUP_ROUNDS, CUP_WEEKS, EURO_ROUNDS, EURO_WEEKS, FEWER_HURT, GROUND_WEEKS, LINES, MAX_ACADEMY, MAX_GROUND, MAX_SQUAD, SEAT_WEEKS, SHAPES, SPORTS, STAR, addsNow, backWeeks, budgetAhead, buildCost, chairChoices, chairRuns, clubTicket, clubWorth, clubYear, downFrom, euroFor, fansGoal, firstTeam,
  groupMoney, groupTable, isHurt, leagueOf, leagueTable, matchesLeft, mayReturn, nextCup, nextSeats, normalSeats, placeNow, playedOf, playersForSale, pointsOf, rating, seasonWeek, seatsGain, sellPrice, settling, signBlocked, teamRating, topOf, upFrom, wageRoom, weeksToStart,
  type Chair, type Club, type ClubBudget, type ClubWorks, type CupRun, type Match, type Player, type Row, type Shape, type Target, type TicketPrice,
} from "@b2b/engine";
import { useApp } from "../store";
import { Crest, Shirt } from "../components/Crest";
import { PlaceFrame } from "../components/PlaceFrame";
import { Toggle } from "../components/ShopCards";
import { pct } from "../lib/format";
import { Icon, type IconName } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { BALL, Form, Offer, aWeek, love, nth, placeOf } from "./SportsPlace";
import { Bar, Empty, Glance, Head, Item, Picks, Ring, Seg, Setting, SureButton, Tabs, Works, goodBad, plural, signed, usdShort } from "./parts";

type CTab = "club" | "team" | "table" | "ground";
/** One club: to take over, or yours. */
export function ClubPlace({ clubId, ground }: { clubId: string; ground?: boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = game.clubs?.[clubId], back = () => open({ kind: "sports" }), [tab, setTab] = useState<CTab>(ground ? "ground" : "team");
  if (!c) return <PlaceFrame title="Sports clubs" onBack={back}><Empty icon="trophy" title="Not found" /></PlaceFrame>;
  if (c.since === undefined) return <Offer c={c} />;
  const y = clubYear(game, c), w = aWeek(y, c), [word, tone] = love(c.fans);
  return (
    <PlaceFrame title={c.name} subtitle={`${SPORTS[c.sport].label} in ${CITIES[c.city].name}`} icon={BALL[c.sport]} onBack={back}>
      <Glance tone="blue" items={[{ label: seasonWeek(c, game.week) !== null ? "Now" : "Last season", value: nth(placeNow(game, c)), sub: leagueOf(c).name }, { label: "Fans", value: pct(c.fans), tone, sub: word }, { label: "Profit a week", value: usdShort(w), tone: goodBad(w), sub: "over a whole year" }]} />
      <Scoreboard c={c} />
      <Tabs value={tab} onPick={setTab} options={[["team", "Team", `rated ${teamRating(game, c)}`], ["table", "Matches", nth(placeNow(game, c))], ["ground", "Stadium", c.works ? "building" : c.seats.toLocaleString("en-US")], ["club", "Club", c.chair ? "a chair" : "just you"]]} />
      {tab === "club" && <ClubTab c={c} />}
      {tab === "ground" && <GroundTab c={c} />}
      {tab === "team" && <TeamTab c={c} toChair={() => setTab("club")} />}
      {tab === "table" && <TableTab c={c} />}
    </PlaceFrame>
  );
}

const compName = (c: Club, m: Match) => (m.comp === "cup" ? topOf(c).cup : m.comp === "euro" ? CONTINENT[topOf(c).region!][(c.season?.euro?.tier ?? 1) - 1] : null);
const inWeeks = (n: number) => (n <= 0 ? "this week" : `in ${plural(n, "week")}`);
/** The last match, big, with the form of the past weeks. */
function Scoreboard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, m = c.season?.last.at(-1), left = matchesLeft(c), cup = nextCup(game, c)[0];
  if (!m) return <div className="card sp-board off"><Crest name={c.name} color={c.color} size={48} /><span className="grow"><b>{c.season ? "First match this week" : `Season starts in ${plural(weeksToStart(c, game.week), "week")}`}</b><small className="muted">{c.titles.length ? `${plural(c.titles.length, "trophy", "trophies")} with you` : "Time to make the team stronger"}</small></span></div>;
  const me = <span className="sp-side"><Crest name={c.name} color={c.color} size={46} /><small>{c.name}</small></span>, foe = <span className="sp-side"><Crest name={m.vs} size={46} /><small>{m.vs}</small></span>, won = m.us > m.them || m.pens === true, lost = m.us < m.them || m.pens === false, comp = compName(c, m);
  return (
    <div className="card sp-board">
      {comp && <span className="sp-comp"><Icon name="trophy" size={13} />{comp}</span>}
      <div className="sp-match">{m.home ? me : foe}<span className="sp-score"><b>{m.home ? m.us : m.them}<i>–</i>{m.home ? m.them : m.us}</b><small className={won ? "pos" : lost ? "neg" : "muted"}>{won ? "Won" : lost ? "Lost" : "Drawn"}{m.pens !== undefined && " on penalties"}</small></span>{m.home ? foe : me}</div>
      <div className="sp-under"><Form c={c} /><small className="muted">{cup ? `${cup.cup} ${inWeeks(cup.weeks)}` : left > 0 ? `${plural(left, "match", "matches")} to go` : "Season over"}</small></div>
    </div>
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
  if (!b) return <div className="card lines"><Item icon="suit" tone="blue" title="You run the team" sub="Nobody comes or goes without you. A chair can do it for you."><button className="mini" onClick={toChair}>Choose</button></Item></div>;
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
  const game = useApp((s) => s.game)!, w = wageRoom(game, c), over = w.now > w.cap, scale = w.most * 1.04;
  return (
    <div className="card"><Head icon="wallet" tone={over ? "gold" : "green"} end={<small className={over ? "neg" : "muted"}>{pct(w.now / w.cap)} of the limit</small>}>Wages</Head>
      <div className="sp-cap" role="img" aria-label={`${usdShort(w.now)} of ${usdShort(w.cap)}`}><u className={over ? "over" : ""} style={{ width: `${Math.min(100, (w.now / scale) * 100)}%` }} /><i style={{ left: `${(w.cap / scale) * 100}%` }} /></div>
      <div className="sp-cap-text"><span><b>{usdShort(w.now)}</b> <small className="muted">a week</small></span><small className="muted">limit {usdShort(w.cap)}</small></div>
      <p className="tiny muted">{over ? w.free > 0 ? <span className="warn-text">Above the limit. The league gives you {plural(w.free, "week")} to bring it down, then the same amount comes on top as a fine. </span> : <span className="neg">Above the limit: the league asks {usdShort(w.fine)} a week as a fine. </span> : null}The limit grows with what the club takes in: a better place, more fans, a fuller stadium.</p>
    </div>
  );
}

// ───────────────────────── The matches ─────────────────────────

type Comp = "league" | "cup" | "euro";
function TableTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, x = c.season, top = topOf(c), [picked, setComp] = useState<Comp>("league"), tier = x?.euro?.tier ?? c.euro, options: [Comp, string][] = [["league", "Competition"], ...(top.cup ? [["cup", top.cup] as [Comp, string]] : []), ...(tier && top.region ? [["euro", CONTINENT[top.region][tier - 1]!] as [Comp, string]] : [])], comp = options.some(([id]) => id === picked) ? picked : "league";
  return (
    <section className="stack">
      {options.length > 1 && <Seg<Comp> value={comp} onPick={setComp} options={options} />}
      {comp === "league" && <LeagueCard c={c} />}
      {comp === "cup" && (x?.cup ? <CupCard c={c} name={top.cup!} run={x.cup} rounds={CUP_ROUNDS} at={CUP_WEEKS} /> : <Empty icon="trophy" title={top.cup!}>{x ? "You came too late for this year's cup." : `Starts in ${plural(weeksToStart(c, game.week) + CUP_WEEKS[0]!, "week")}.`} Every team of the country may play, from every division.</Empty>)}
      {comp === "euro" && (x?.euro ? <>
        <div className="card"><Head icon="world" tone="blue">Your group</Head><Rows rows={groupTable(x.euro)} zone={(i) => (i < 2 ? "euro1" : "")} /><p className="tiny muted">The best two go on.</p></div>
        <CupCard c={c} name={CONTINENT[top.region!][x.euro.tier - 1]!} run={x.euro} rounds={EURO_ROUNDS} at={EURO_WEEKS} group /></>
        : <Empty icon="world" title={CONTINENT[top.region!][(tier ?? 1) - 1]!}>You play in it next season.</Empty>)}
      {c.titles.length > 0 && <div className="card lines">{[...c.titles].reverse().map((t) => <Item key={`${t.week}${t.name}`} icon="trophy" tone="gold" title={t.name} sub={`Won in week ${t.week + 1}`} />)}</div>}
    </section>
  );
}

const Rows = ({ rows, zone }: { rows: Row[]; zone: (i: number) => string }) => (
  <table className="sp-table"><thead><tr><th /><th>Club</th><th>Played</th><th>+/−</th><th>Points</th></tr></thead>
    <tbody>{rows.map((r, i) => <tr key={r.name} className={`${r.you ? "you" : ""} ${zone(i)}`}><td>{i + 1}</td><td><span><Crest name={r.name} size={20} />{r.name}</span></td><td>{playedOf(r)}</td><td>{r.for - r.against > 0 ? "+" : ""}{r.for - r.against}</td><td><b>{pointsOf(r)}</b></td></tr>)}</tbody></table>
);
function LeagueCard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, rows = leagueTable(game, c), L = leagueOf(c), up = upFrom(c), down = downFrom(c), n = rows.length, cont = L.region ? CONTINENT[L.region] : null;
  const zone = (i: number) => (i < up ? "up" : i >= n - down ? "down" : euroFor(c, i + 1) === 1 ? "euro1" : euroFor(c, i + 1) === 2 ? "euro2" : "");
  return (
    <div className="card"><Head icon="trophy" tone="gold">{L.name}</Head>
      {c.season ? <Rows rows={rows} zone={zone} /> : <Empty icon={BALL[c.sport]} title={`Starts in ${plural(weeksToStart(c, game.week), "week")}`}>{placeOf(c)}</Empty>}
      <div className="sp-legend">{up > 0 && <span className="up">Up to a higher division</span>}{cont && L.spots && <><span className="euro1">{cont[0]}</span><span className="euro2">{cont[1]}</span></>}{down > 0 && <span className="down">Down a division</span>}{!up && !down && !cont && <span className="none">Nobody goes up or down here</span>}</div>
    </div>
  );
}

/** The way through a cup: every round, who it was against, and what comes next. */
function CupCard({ c, name, run, rounds, at, group }: { c: Club; name: string; run: CupRun; rounds: readonly string[]; at: readonly number[]; group?: boolean }) {
  const game = useApp((s) => s.game)!, w = seasonWeek(c, game.week) ?? 0, games = group ? run.games.slice(6) : run.games, waiting = group && run.games.length < 6;
  return (
    <div className="card"><Head icon="trophy" tone="gold" end={run.won ? <span className="badge gold">Winner</span> : run.out ? <span className="badge quiet">Out</span> : <span className="badge good">Still in</span>}>{name}</Head>
      <ol className="sp-path">{rounds.map((r, i) => { const m = games[i], through = m && (m.pens ?? m.us > m.them); return (
        <li key={r} className={m ? (through ? "won" : "lost") : !run.out && !run.won && !waiting && i === run.round ? "next" : ""}><i>{m ? <Icon name={through ? "check" : "close"} size={13} /> : i + 1}</i>
          <span className="grow"><b>{r}</b><small className="muted">{m ? <span className="sp-vs"><Crest name={m.vs} size={16} />{m.vs}{m.home ? " at home" : i === rounds.length - 1 ? "" : " away"}</span> : run.out ? "" : `${inWeeks(at[i]! - w).replace(/^./, (x) => x.toUpperCase())}`}</small></span>
          {m && <b className="sp-res">{m.us}–{m.them}{m.pens !== undefined && <small className="muted"> pens</small>}</b>}</li>); })}</ol>
      {!group && <p className="tiny muted">One match a round, and who loses is out. The winner plays abroad next year.</p>}
    </div>
  );
}

// ───────────────────────── The club ─────────────────────────

const STYLE_ICON = { winner: "trophy", builder: "crane", saver: "coins" } as const;
function ChairCard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [look, setLook] = useState(false), b = c.chair, style = (x: Chair) => <span className="sp-style"><Icon name={STYLE_ICON[x.style]} size={15} />{CHAIR_STYLES[x.style].label}</span>;
  return (
    <div className="card"><Head icon="suit" tone="blue">{b ? "Your chair" : "Choose a chair"}</Head>
      {b && <><div className="pg-person"><Portrait name={b.name} role="suit" size={46} /><span className="grow"><b>{b.name}</b>{style(b)}<small className="muted">{usdShort(b.salaryWeek)} a week</small></span><Ring value={b.skill * 100} size={38} /></div>
        <p className="small muted">{CHAIR_STYLES[b.style].text}</p></>}
      {!b && <p className="small muted">The chair runs the club: players, tickets and the stadium. Pick one who thinks like you.</p>}
      {b && <><Setting icon="team" title="Runs the team" sub={c.runs ? "Buys and sells the players" : "You pick every player"}><Toggle on={!!c.runs} onChange={(runs) => act({ type: "setClub", clubId: c.id, runs })} /></Setting>
        <Setting icon="crane" title="May build" sub={c.purse ? "Stadium and academy, from what the club earned" : "You decide on every building"}><Toggle on={c.purse} onChange={(on) => act({ type: "setClub", clubId: c.id, purse: on })} /></Setting></>}
      {b && <div className="row"><button className="btn small ghost" onClick={() => setLook(!look)}>{look ? "Never mind" : "Other candidates"}</button><SureButton yes={`Yes, pay ${usdShort(b.salaryWeek * 8)}`} onYes={() => act({ type: "fireChair", clubId: c.id })}>Let go</SureButton></div>}
      {(!b || look) && chairChoices(game, c).map((x) => <div key={x.id} className="pg-person"><Portrait name={x.name} role="suit" size={46} /><span className="grow"><b>{x.name}</b>{style(x)}<small className="muted">{CHAIR_STYLES[x.style].text}</small></span><Ring value={x.skill * 100} size={38} />
        <div className="pg-acts"><button className="btn small primary" onClick={() => { setLook(false); act({ type: "hireChair", clubId: c.id, bossId: x.id }); }}>Hire for {usdShort(x.salaryWeek)} a week</button></div></div>)}
    </div>
  );
}

/** The buildings of the club: what they are now, and what the next step does. */
function GroundTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), money = groupMoney(game), y = clubYear(game, c), auto = !!c.chair && !c.myTickets, goal = fansGoal(game, c), gain = seatsGain(game, c), full = nextSeats(c) > normalSeats(c) * 2.05, g = c.ground ?? 0;
  const part = (what: ClubWorks, icon: IconName, title: string, busy: string, done: string | null, next: string, weeks: number, idle = false) => {
    const cost = buildCost(c, what), wip = c.works?.what === what;
    return <Item icon={icon} tone={what === "seats" ? "blue" : what === "academy" ? "green" : "gold"} title={wip ? busy : title} sub={wip ? <Works word="Builders at work" weeksLeft={c.works!.weeksLeft} /> : done ?? <>{next}{!idle && <><br />{usdShort(cost)}, {weeks} weeks</>}</>}>
      {!c.works && !done && !idle && <button className="btn small" disabled={cost > money} onClick={() => act({ type: "buildClub", clubId: c.id, what })}>{cost > money ? "Too little money" : "Build"}</button>}</Item>;
  };
  return (
    <section className="stack">
      <div className="card lines">
        {part("seats", "stadium", `${c.seats.toLocaleString("en-US")} seats`, "Building a bigger stadium", full ? "As big as it can be here" : null, gain > 0 ? `To ${nextSeats(c).toLocaleString("en-US")} seats: +${usdShort(gain)} a week` : "Fill it first: there are empty seats", SEAT_WEEKS, gain <= 0)}
        {part("ground", "target", `Training ground: level ${g} of ${MAX_GROUND}`, "Building the training ground", g >= MAX_GROUND ? "Players learn as fast as they can here" : null, `Players get better sooner, stay good longer, ${pct(FEWER_HURT)} fewer injuries`, GROUND_WEEKS)}
        {part("academy", "school", `Academy: level ${c.academy} of ${MAX_ACADEMY}`, "Building the academy", c.academy >= MAX_ACADEMY ? "The best in the country" : null, "More and better talents every year", ACADEMY_WEEKS)}
      </div>
      <div className="card"><Head icon="ticket" tone="gold">Tickets</Head>
        <Bar label="Seats taken" value={y.full} word={pct(y.full)} tone={y.full > 0.9 ? "pos" : y.full > 0.7 ? "warn-text" : "neg"} />
        <Picks<TicketPrice> value={c.tickets} onPick={(tickets) => act({ type: "setClub", clubId: c.id, tickets })} options={(Object.keys(CLUB_TICKETS) as TicketPrice[]).map((id) => ({ id, label: `$${Math.round(clubTicket(c) * CLUB_TICKETS[id].x)}`, sub: CLUB_TICKETS[id].label }))} />
        {c.chair && <Setting icon="suit" title={`${c.chair.name.split(" ")[0]} sets the price`} sub={auto ? "Pick one to do it yourself" : "You chose this"}><Toggle on={auto} onChange={(on) => act({ type: "setClub", clubId: c.id, ...(on ? { chairSets: "tickets" as const } : { tickets: c.tickets }) })} /></Setting>}
        <p className="tiny muted">{Math.abs(goal - c.fans) < 0.03 ? "The city loves the club as much as it will with these results." : goal > c.fans ? "More fans every week." : "Fewer fans every week: results, prices and stars decide."}</p></div>
      <p className="tiny muted">{c.works ? "One job at a time." : c.chair && c.purse ? `${c.chair.name.split(" ")[0]} builds by themselves too, from what the club earned.` : "The builders do one job at a time."}</p>
    </section>
  );
}

function ClubTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), y = clubYear(game, c), wk = (v: number) => usdShort(Math.round((v * 100) / 52)), top = Math.max(y.tickets, y.tv, y.sponsors, y.players), shirt = clubYear(game, c, { ownShirt: true }).sponsors - clubYear(game, c, { ownShirt: false }).sponsors;
  return (
    <section className="stack">
      <ChairCard c={c} />
      <div className="card"><Setting icon="flag" title="Your own name on the shirts" sub={`${c.ownShirt ? "Costs" : "Would cost"} ${wk(Math.abs(shirt))} a week in sponsors. Everybody in ${CITIES[c.city].name} gets to know you: more bags and bottles sold, and new cafés start fuller.`}><Toggle on={!!c.ownShirt} onChange={(on) => act({ type: "setClub", clubId: c.id, ownShirt: on })} /></Setting></div>
      <div className="card sp-money"><Head icon="money" tone="green">An ordinary week</Head>
        {([["Tickets", y.tickets], ["Television", y.tv], ["Sponsors", y.sponsors], ["Shirts, drinks", y.shirts]] as const).map(([l, v]) => <Bar key={l} label={l} value={v / top} word={`+${wk(v)}`} tone="pos" color="var(--teal)" />)}
        {([["Players", y.players], ["Fine", y.fine], ["Staff", y.staff + ((c.chair?.salaryWeek ?? 0) * 52) / 100], ["Stadium", y.stadium + y.academy]] as const).filter(([l, v]) => l !== "Fine" || v > 0).map(([l, v]) => <Bar key={l} label={l} value={v / top} word={`−${wk(v)}`} color="var(--caramel)" />)}
        <p className="tiny muted">Tickets only come in during the season, so real weeks go up and down. Prize money of the competition and the cups comes on top.</p></div>
      <div className="card lines"><Item icon="money" tone="muted" title="Sell this club" sub={`A buyer pays about ${usdShort(clubWorth(game, c))}, players included; you put in ${usdShort(c.paid ?? 0)}`}><SureButton yes="Yes, sell it" onYes={() => { if (act({ type: "sellClub", clubId: c.id })) open({ kind: "sports" }); }}>Sell</SureButton></Item></div>
    </section>
  );
}
