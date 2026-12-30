import { weekToDate } from "@b2b/engine";
import { useState } from "react";
import {
  BONUS, CONTINENT, CUP_ROUNDS, CUP_WEEKS, EURO_ROUNDS, EURO_WEEKS, LEAGUES, SPORTS, asItStands, downFrom, euroFor, groupTable, leagueOf, leagueWeeks, matchesLeft, nextCup, playedOf, pointsOf, seasonWeek, seat, sideOf, tables, toWin, topOf, upFrom, weeksToStart, winnerOf, wonLately, yourTie,
  type Club, type CupRun, type Match, type Past, type Row, type Season, type Tie,
} from "@b2b/engine";
import { useApp } from "../store";
import { Crest } from "../components/Crest";
import { pct } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Form, nth, placeOf, BALL } from "./SportsPlace";
import { Empty, Head, Item, Seg, plural, usdShort } from "./parts";

/** The matches of a club: the last one, the tables, the cups, the play-offs, and the season before. */

const inWeeks = (n: number) => (n <= 0 ? "this week" : `in ${plural(n, "week")}`);
const won = (m: Match) => m.pens ?? m.us > m.them;
/** The season to look at: this one, or in the summer the one that just ended. */
const shown = (c: Club): { x?: Season; league: string; past?: Past } => (c.season ? { x: c.season, league: c.league } : c.past ? { x: c.past, league: c.past.league, past: c.past } : { league: c.league });
const cupName = (league: string, x: Season | undefined, m: Match) => { const top = topOf({ league }); return m.comp === "cup" ? top.cup : m.comp === "euro" ? CONTINENT[top.region!][(x?.euro?.tier ?? 1) - 1] : m.comp === "playoffs" ? m.round : null; };
/** How a series stands, for this club. */
export const seriesText = (t: Tie, best: number, you: string): string => {
  const me = sideOf(t, you) as 0 | 1, us = t.won[me], them = t.won[1 - me]!, over = winnerOf(t, best);
  return over ? `${over === you ? "Won" : "Lost"} ${us}–${them}` : us === them ? (us ? `Level at ${us}–${them}` : "Starts this week") : `${us > them ? "Ahead" : "Behind"} ${us}–${them}`;
};

/** The last match, big, with the form of the past weeks. After the last one of the season it stays until the next season begins. */
export function Scoreboard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, { x, league, past } = shown(c), m = x?.last.at(-1), left = matchesLeft(c), cup = nextCup(game, c)[0], start = `Season starts in ${plural(weeksToStart(c, game.week), "week")}`;
  if (!m) return <div className="card sp-board off"><Crest name={c.name} color={c.color} size={48} /><span className="grow"><b>{c.season ? "First match this week" : start}</b><small className="muted">{c.titles.length ? `${plural(c.titles.length, "trophy", "trophies")} with you` : "Time to make the team stronger"}</small></span></div>;
  const me = <span className="sp-side"><Crest name={c.name} color={c.color} size={46} /><small>{c.name}</small></span>, foe = <span className="sp-side"><Crest name={m.vs} size={46} /><small>{m.vs}</small></span>, W = won(m), L = m.us < m.them || m.pens === false, comp = cupName(league, x, m), L0 = LEAGUES[league]!;
  const y = m.comp === "playoffs" && x?.playOffs ? yourTie(L0, x.playOffs, c.name) : null, toGo = c.season && L0.playOffs ? leagueWeeks(c) - (seasonWeek(c, game.week) ?? 0) : 0;
  return (
    <div className="card sp-board">
      {comp && <span className="sp-comp"><Icon name="trophy" size={13} />{comp}</span>}
      <div className="sp-match">{m.home ? me : foe}<span className="sp-score"><b>{m.home ? m.us : m.them}<i>–</i>{m.home ? m.them : m.us}</b><small className={W ? "pos" : L ? "neg" : "muted"}>{W ? "Won" : L ? "Lost" : "Drawn"}{m.pens !== undefined && " on penalties"}</small></span>{m.home ? foe : me}</div>
      <div className="sp-under"><Form c={c} /><small className="muted">{past ? start : y && y.best > 1 ? `${seriesText(y.tie, y.best, c.name)} in matches` : cup && cup.cup !== "play-offs" ? `${cup.cup} ${inWeeks(cup.weeks)}` : cup ? `${cup.round} ${inWeeks(cup.weeks)}` : toGo > 0 ? `Play-offs in ${plural(toGo, "week")}` : left > 0 ? `${plural(left, "match", "matches")} to go` : L0.playOffs && x && !x.playOffs ? "The play-offs start this week" : "Season over"}</small></div>
    </div>
  );
}

type Comp = "league" | "cup" | "euro" | "playoffs";
export function MatchesTab({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, [back, setBack] = useState(false), now = shown(c), old = back && c.past ? c.past : now.past, x = old ?? now.x, league = old?.league ?? now.league, L = LEAGUES[league]!, top = topOf({ league }), tier = x?.euro?.tier ?? (old ? undefined : c.euro);
  const options: [Comp, string][] = [["league", "Competition"], ...(L.playOffs ? [["playoffs", "Play-offs"] as [Comp, string]] : []), ...(top.cup ? [["cup", top.cup] as [Comp, string]] : []), ...(tier && top.region ? [["euro", CONTINENT[top.region][tier - 1]!] as [Comp, string]] : [])];
  const [picked, setComp] = useState<Comp>(x?.playOffs && L.playOffs ? "playoffs" : "league"), comp = options.some(([id]) => id === picked) ? picked : "league";
  return (
    <section className="stack">
      {old && <Ended c={c} x={old} live={!!c.season} onBack={() => setBack(false)} />}
      {options.length > 1 && <Seg<Comp> value={comp} onPick={setComp} options={options} />}
      {comp === "league" && <LeagueCard c={c} x={x} league={league} />}
      {comp === "playoffs" && <PlayOffCard key={old ? "old" : "now"} c={c} x={x} league={league} />}
      {comp === "cup" && (x?.cup ? <CupCard c={c} name={top.cup!} run={x.cup} rounds={CUP_ROUNDS} at={CUP_WEEKS} /> : <Empty icon="trophy" title={top.cup!}>{x ? "You came too late for this year's cup." : `Starts in ${plural(weeksToStart(c, game.week) + CUP_WEEKS[0]!, "week")}.`} Every team of the country may play, from every division.</Empty>)}
      {comp === "euro" && (x?.euro ? <>
        <CupCard c={c} name={CONTINENT[top.region!][x.euro.tier - 1]!} run={x.euro} rounds={EURO_ROUNDS} at={EURO_WEEKS} group />
        <div className="card"><Head icon="world" tone="blue">Your group</Head><Rows rows={groupTable(x.euro)} zone={(i) => (i < 2 ? "euro1" : "")} /><p className="tiny muted">The best two go on.</p></div></>
        : <Empty icon="world" title={CONTINENT[top.region!][(tier ?? 1) - 1]!}>You play in it next season.</Empty>)}
      {c.season && c.past && !back && <button className="btn small ghost" onClick={() => { setBack(true); document.querySelector(".place-scroll")?.scrollTo({ top: 0, behavior: "smooth" }); }}>Look back at last season</button>}
      <PrizeCard c={c} />
      <Trophies c={c} />
    </section>
  );
}

/** What there is to win, and what came in over the past year. */
function PrizeCard({ c }: { c: Club }) {
  const game = useApp((s) => s.game)!, w = toWin(c), top = topOf(c), got = wonLately(game, c), tier = c.season?.euro?.tier ?? c.euro;
  const L = leagueOf(c), names = L.playOffs ? ["Champion", "Final lost", "Semi-final"] : ["1st", "2nd", "3rd"];
  const cups = [...(w.euro && tier ? [["euro", CONTINENT[top.region!][tier - 1]!, `${usdShort(w.euro.start)} for taking part, up to ${usdShort(w.euro.most)}`] as const] : []), ...(w.cup ? [["cup", top.cup!, `Up to ${usdShort(w.cup)}: it is about the honour`] as const] : [])];
  return (
    <div className="card"><Head icon="coins" tone="gold" end={got > 0 ? <small className="pos">{usdShort(got)} in the past year</small> : undefined}>Prize money</Head>
      <div className="sp-podium">{w.league.map((v, i) => <span key={i} className={`p${i + 1}`}><small>{names[i]}</small><b>{usdShort(v)}</b></span>)}</div>
      <p className="tiny muted">{L.playOffs ? `Full stadiums in the play-offs of the ${L.name}.` : `Every place of the ${L.name} pays${w.last >= 100_000_00 ? `: the last one gets ${usdShort(w.last)}` : ", the lower the less"}.`}</p>
      {cups.length > 0 && <div className="lines">{cups.map(([what, name, text]) => { const x = wonLately(game, c, what); return <Item key={what} icon={what === "cup" ? "trophy" : "world"} tone={what === "cup" ? "gold" : "blue"} title={name} sub={text}>{x > 0 && <b className="pos">{usdShort(x)}</b>}</Item>; })}</div>}
      <p className="tiny muted">It goes to your sports company, and the players get {pct(BONUS)} of it as a bonus.</p>
    </div>
  );
}

/** Every trophy once, with how often it was won. */
function Trophies({ c }: { c: Club }) {
  const by = new Map<string, number[]>();
  for (const t of c.titles) by.set(t.name, [...(by.get(t.name) ?? []), t.week]);
  if (!by.size) return null;
  return (
    <div className="card"><Head icon="trophy" tone="gold" end={<small className="muted">{c.titles.length} with you</small>}>Trophies</Head>
      <div className="sp-won">{[...by].sort((a, b) => b[1].length - a[1].length).map(([name, weeks]) => <div key={name}><span className="sp-cups"><Icon name="trophy" size={20} /><b>{weeks.length}</b></span><span className="grow"><b>{name}</b><small className="muted">{weeks.length > 1 ? "Last won" : "Won"} in {weekToDate(weeks.at(-1)!)}</small></span></div>)}</div></div>
  );
}

/** How the season ended, every cup in one line. */
function Ended({ c, x, live, onBack }: { c: Club; x: Past; live: boolean; onBack: () => void }) {
  const L = LEAGUES[x.league]!, top = topOf({ league: x.league }), at = seat(c, x, x.league);
  const run = (name: string, r: CupRun, rounds: readonly string[], games: readonly Match[]) => { const m = games.at(-1), out = rounds[games.length - 1]; return { name, good: !!r.won, vs: m?.vs, text: r.won ? "Won the final" : !m ? "Out in the group" : games.length === rounds.length ? "Lost the final" : `Out in the ${out!.toLowerCase()}`, score: m ? `${m.us}–${m.them}${m.pens !== undefined ? " pens" : ""}` : "" }; };
  const y = x.playOffs && yourTie(L, x.playOffs, c.name), us = y ? (sideOf(y.tie, c.name) as 0 | 1) : 0;
  const list = [
    { name: L.name, good: x.place === 1, text: x.reach ?? (x.place === 1 ? "Champions" : `Ended ${nth(x.place)}`), vs: y ? (us ? y.tie.a : y.tie.b) : undefined, score: y ? (y.best > 1 ? `${y.tie.won[us]}–${y.tie.won[1 - us]}` : y.tie.games?.at(-1) ? `${y.tie.games.at(-1)![us]}–${y.tie.games.at(-1)![1 - us]}` : "") : "" },
    ...(x.cup ? [run(top.cup!, x.cup, CUP_ROUNDS, x.cup.games)] : []),
    ...(x.euro ? [run(CONTINENT[top.region!][x.euro.tier - 1]!, x.euro, EURO_ROUNDS, x.euro.games.slice(6))] : []),
  ];
  return (
    <div className="card sp-ended"><Head icon="flag" tone="blue" end={live ? <button className="mini" onClick={onBack}>This season</button> : <small className="muted">{weekToDate(x.week)}</small>}>How last season ended</Head>
      {list.map((r) => <div key={r.name} className={r.good ? "good" : ""}><span className="sp-cup"><Icon name={r.good ? "trophy" : "minus"} size={18} /></span><span className="grow"><small className="muted">{r.name}</small><b>{r.text}</b>{r.vs && <small className="sp-vs"><Crest name={r.vs} size={16} />{r.vs}</small>}</span>{r.score && <b className={`sp-res ${r.good ? "pos" : ""}`}>{r.score}</b>}</div>)}
      {x.reach && <p className="tiny muted">{nth(at.place)} in the table{L.halves ? ` of the ${at.name}` : ""}. {x.champion === c.name ? "The whole city was out on the street." : `Champions: ${x.champion}.`}</p>}
      {!x.reach && x.place > 1 && <p className="tiny muted">Champions: {x.champion}.</p>}
    </div>
  );
}

const share = (r: Row) => { const n = r.won + r.lost; return n ? (r.won / n).toFixed(3).replace(/^0/, "") : "–"; };
const Rows = ({ rows, zone, wins }: { rows: Row[]; zone: (i: number) => string; /** A sport without draws: won and lost say it all. */ wins?: boolean }) => (
  <table className="sp-table"><thead><tr><th /><th>Club</th>{wins ? <><th>Won</th><th>Lost</th><th>Share</th></> : <><th>Played</th><th>+/−</th><th>Points</th></>}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={r.name} className={`${r.you ? "you" : ""} ${zone(i)}`}><td>{i + 1}</td><td><span><Crest name={r.name} size={20} />{r.name}</span></td>{wins ? <><td>{r.won}</td><td>{r.lost}</td><td><b>{share(r)}</b></td></> : <><td>{playedOf(r)}</td><td>{r.for - r.against > 0 ? "+" : ""}{r.for - r.against}</td><td><b>{pointsOf(r)}</b></td></>}</tr>)}</tbody></table>
);
function LeagueCard({ c, x, league }: { c: Club; x?: Season; league: string }) {
  const game = useApp((s) => s.game)!, L = LEAGUES[league]!, at = { league }, up = upFrom(at), down = downFrom(at), cont = L.region ? CONTINENT[L.region] : null, P = L.playOffs, T = x ? tables(league, x) : [], mine = Math.max(0, T.findIndex((t) => t.rows.some((r) => r.name === c.name))), [half, setHalf] = useState<number | null>(null), t = T[half ?? mine], n = t?.rows.length ?? 0;
  const zone = (i: number) => (P ? (i < P.direct ? "up" : P.playIn && i < P.direct + 4 ? "euro1" : "") : i < up ? "up" : i >= n - down ? "down" : euroFor(at, i + 1) === 1 ? "euro1" : euroFor(at, i + 1) === 2 ? "euro2" : "");
  return (
    <div className="card"><Head icon="trophy" tone="gold">{L.name}</Head>
      {T.length > 1 && <Seg<number> value={half ?? mine} onPick={setHalf} options={T.map((y, i) => [i, y.name])} />}
      {t ? <Rows rows={t.rows} zone={zone} wins={!SPORTS[c.sport].draw} /> : <Empty icon={BALL[c.sport]} title={`Starts in ${plural(weeksToStart(c, game.week), "week")}`}>{placeOf(c)}</Empty>}
      <div className="sp-legend">{P ? <><span className="up">To the play-offs</span>{P.playIn && <span className="euro1">Four teams play for the last two places</span>}</> : <>{up > 0 && <span className="up">Up to a higher division</span>}{cont && L.spots && <><span className="euro1">{cont[0]}</span><span className="euro2">{cont[1]}</span></>}{down > 0 && <span className="down">Down a division</span>}{!up && !down && !cont && <span className="none">Nobody goes up or down here</span>}</>}</div>
    </div>
  );
}

// ───────────────────────── The play-offs ─────────────────────────

/** Three letters for every team: BOS, or NYS for a city of two words, and never the same twice. */
function codesOf(names: string[]): Map<string, string> {
  const used = new Set<string>(), out = new Map<string, string>();
  for (const name of [...names].sort()) {
    const w = name.replace(/\./g, "").split(/[\s-]+/), last = w.at(-1)!, a = w[0]!;
    const tries = [w.length > 2 ? w.slice(0, 3).map((x) => x[0]).join("") : a.slice(0, 3), (w.length > 2 ? w[0]![0]! + w[1]![0]! : a.slice(0, 2)) + last[0], a[0] + last.slice(0, 2), a.slice(0, 1) + last[0] + last.at(-1)].map((x) => x.toUpperCase());
    const pick = tries.find((x) => !used.has(x)) ?? tries[0]!; used.add(pick); out.set(name, pick);
  }
  return out;
}
function TieBox({ t, best, you, on, onPick, codes }: { t?: Tie; best: number; you: string; on: boolean; onPick: () => void; codes: Map<string, string> }) {
  if (!t) return <span className="po-tie none" aria-hidden><i /><i /></span>;
  const over = winnerOf(t, best), row = (k: 0 | 1) => { const name = k ? t.b : t.a, pts = best === 1 && t.games?.length ? t.games.at(-1)![k] : t.won[k]; return <span className={`${over ? (over === name ? "w" : "l") : ""} ${name === you ? "you" : ""}`}><Crest name={name} size={17} /><b>{codes.get(name)}</b><em>{over || t.won[0] + t.won[1] ? pts : t.seeds[k]}</em></span>; };
  return <button className={`po-tie ${on ? "on" : ""} ${sideOf(t, you) >= 0 ? "mine" : ""} ${over || t.won[0] + t.won[1] ? "" : "seeds"}`} aria-label={`${t.a} against ${t.b}`} aria-pressed={on} onClick={onPick}>{row(0)}{row(1)}</button>;
}

/** All the play-offs in one picture: every half works its way to the final in the middle. */
function PlayOffCard({ c, x, league }: { c: Club; x?: Season; league: string }) {
  const game = useApp((s) => s.game)!, L = LEAGUES[league]!, P = L.playOffs!, po = x?.playOffs, guess = !po?.rounds.length, mine = po ? yourTie(L, po, c.name) : null, [pick, setPick] = useState<[number, number] | null>(null);
  if (!x) return <Empty icon="trophy" title="Play-offs">{rulesOf(league)}</Empty>;
  const first = guess ? asItStands(league, x) : po!.rounds[0]!, rounds = P.rounds.map((_, r) => (r === 0 ? first : po?.rounds[r])), halves = L.halves ? 2 : 1, own = L.halves && seat(c, x, league).name === L.halves[1] ? 1 : 0, last = P.rounds.length - 1;
  const latest = po?.rounds.length ? po.rounds.length - 1 : 0, mineAt = first.findIndex((t) => sideOf(t, c.name) >= 0);
  const cur: [number, number] | null = pick ?? (mine && mine.round >= 0 ? [mine.round, rounds[mine.round]!.indexOf(mine.tie)] : guess ? (mineAt >= 0 ? [0, mineAt] : null) : [latest, 0]), tie = cur ? rounds[cur[0]]?.[cur[1]] : undefined;
  const toGo = leagueWeeks({ league, sport: c.sport }) - (seasonWeek(c, game.week) ?? 0), old = x !== c.season;
  const codes = codesOf(x.rows.map((r) => r.name));
  /** One half of the picture; the second stands on its head. */
  const half = (h: number, flip: boolean) => {
    const rows = P.rounds.slice(0, halves === 2 ? last : last + 1).map((R, r) => { const n = first.length / halves / 2 ** r, off = h * n; return (
      <div key={r} className="po-round">
        {r > 0 && <div className="po-lines" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>}
        <div className="po-row" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>{Array.from({ length: n }, (_, i) => <TieBox key={i} t={rounds[r]?.[off + i]} best={R.best} you={c.name} codes={codes} on={!!cur && cur[0] === r && cur[1] === off + i} onPick={() => setPick([r, off + i])} />)}</div>
      </div>); });
    return <div className={`po-half ${flip ? "flip" : ""}`}>{L.halves && <h4>{L.halves[h]}</h4>}{rows}</div>;
  };
  const champion = rounds[last]?.[0] && winnerOf(rounds[last]![0]!, P.rounds[last]!.best);
  return (
    <div className="card po"><Head icon="trophy" tone="gold" end={<small className="muted">{champion ? "" : guess && po ? "The play-in is played" : guess ? (toGo > 0 && !old ? inWeeks(toGo) : "start this week") : P.rounds[latest]!.name}</small>}>Play-offs</Head>
      {guess && <p className="small muted">If the competition ended today, this would be the first round.</p>}
      {mine && mine.round < 0 && <TieView t={mine.tie} best={1} name={mine.name} you={c.name} />}
      {tie && cur && !(mine && mine.round < 0 && !pick) && <TieView t={tie} best={P.rounds[cur[0]]!.best} name={P.rounds[cur[0]]!.name} you={c.name} guess={guess} />}
      <div className="po-tree">
        {half(own, false)}
        {halves === 2 && <div className="po-final"><i className="po-stem" aria-hidden /><TieBox t={rounds[last]?.[0]} best={P.rounds[last]!.best} you={c.name} codes={codes} on={!!cur && cur[0] === last} onPick={() => setPick([last, 0])} /><i className="po-stem" aria-hidden /><span className="po-cup"><Icon name="trophy" size={22} /><b>{P.rounds[last]!.name}</b></span></div>}
        {halves === 2 && half(1 - own, true)}
        {champion && <p className="po-champion"><Crest name={champion} size={26} /><span><small>Champions</small><b>{champion}</b></span></p>}
      </div>
      <p className="tiny muted">{rulesOf(league)}</p>
    </div>
  );
}
/** One tie, with the full names and, when it is yours, every match. */
function TieView({ t, best, name, you, guess }: { t: Tie; best: number; name: string; you: string; guess?: boolean }) {
  const side = sideOf(t, you), me: 0 | 1 = side === 1 ? 1 : 0, over = winnerOf(t, best), single = best === 1 && t.games?.at(-1), a = single ? single[0] : t.won[0], b = single ? single[1] : t.won[1];
  return (
    <div className="po-now"><small>{name}{best > 1 && `, best of ${best}`}</small>
      <div className="sp-match"><span className="sp-side"><Crest name={t.a} size={38} /><small>{t.a}</small></span><span className="sp-score"><b>{guess ? <span className="muted">vs</span> : <>{a}<i>–</i>{b}</>}</b>{side >= 0 && !guess && <small className={over ? (over === you ? "pos" : "neg") : "muted"}>{over ? (over === you ? "Through" : "Out") : seriesText(t, best, you)}</small>}</span><span className="sp-side"><Crest name={t.b} size={38} /><small>{t.b}</small></span></div>
      {best > 1 && t.games && side >= 0 && <div className="po-games">{t.games.map((g, i) => { const w = g[me] > g[1 - me]!; return <span key={i} className={w ? "W" : "L"}>{g[me]}–{g[1 - me]}</span>; })}</div>}
    </div>
  );
}
/** How it works, in two lines. */
export function rulesOf(league: string): string {
  const L = LEAGUES[league]!, P = L.playOffs!, best = P.rounds.at(-1)!.best, who = L.halves ? `of the ${L.halves[0].split(" ")[0]} and of the ${L.halves[1].split(" ")[0]}` : "of the table";
  return `The best ${P.direct} ${who} go through${P.playIn ? `, and the four behind them play for two more places` : ""}. ${best > 1 ? `In the final, who first wins ${(best + 1) / 2} matches is the champion` : "One match a round: who loses is out"}${L.halves ? ", so East meets West only at the very end" : ""}.`;
}

/** The way through a cup: every round, who it was against, and what comes next. */
function CupCard({ c, name, run, rounds, at, group }: { c: Club; name: string; run: CupRun; rounds: readonly string[]; at: readonly number[]; group?: boolean }) {
  const game = useApp((s) => s.game)!, w = seasonWeek(c, game.week) ?? 0, games = group ? run.games.slice(6) : run.games, waiting = group && run.games.length < 6;
  return (
    <div className="card"><Head icon="trophy" tone="gold" end={run.won ? <span className="badge gold">Winner</span> : run.out ? <span className="badge quiet">Out</span> : <span className="badge good">Still in</span>}>{name}</Head>
      <ol className="sp-path">{rounds.map((r, i) => { const m = games[i], through = m && won(m); return (
        <li key={r} className={m ? (through ? "won" : "lost") : !run.out && !run.won && !waiting && i === run.round ? "next" : ""}><i>{m ? <Icon name={through ? "check" : "close"} size={13} /> : i + 1}</i>
          <span className="grow"><b>{r}</b><small className="muted">{m ? <span className="sp-vs"><Crest name={m.vs} size={16} />{m.vs}{m.home ? " at home" : i === rounds.length - 1 ? "" : " away"}</span> : run.out ? "" : `${inWeeks(at[i]! - w).replace(/^./, (x) => x.toUpperCase())}`}</small></span>
          {m && <b className="sp-res">{m.us}–{m.them}{m.pens !== undefined && <small className="muted"> pens</small>}</b>}</li>); })}</ol>
      {!group && <p className="tiny muted">One match a round, and who loses is out. The winner plays abroad next year.</p>}
    </div>
  );
}
