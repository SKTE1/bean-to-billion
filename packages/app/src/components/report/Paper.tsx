import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { CITIES, type CityId, type GameState, type OwnShares, type Story, type WeekReport } from "@b2b/engine";
import { usd } from "../../lib/format";
import { useApp } from "../../store";
import { Art } from "../../ui/Art";
import { Icon } from "../../ui/Icon";
import { PriceChart } from "../../ui/PriceChart";
import { brief, change, signedShort, tone, useGoTo } from "./parts";
import { PAPER_HUE, PaperPicture } from "./pictures";
import { edition, subject } from "./stories";

/** So many lines of a part are on the page, and so many of your shares; the rest is one tap away. */
const SHOWN = 4, CELLS = 6;

/** Printed quotation marks. */
const print = (t: string) => t.replace(/"([^"]*)"/g, "“$1”").replace(/(\p{L})'/gu, "$1’");
const moved = (x?: number): x is number => x !== undefined && Math.abs(x) >= 0.002;
const Move = ({ x }: { x: number }) => <span className={`tdr-move ${x < 0 ? "neg" : "pos"}`}><Icon name={x < 0 ? "down" : "up"} size={10} />{change(x).slice(1)}</span>;

interface Tap { open: string | null; tap: (id: string) => void; game: GameState }

/** How the week went for all shares, at a glance. */
function Weather({ s }: { s: Story }) {
  const x = s.move ?? 0, sky = x > 0.004 ? "sun" : x < -0.004 ? "rain" : "cloud";
  return (
    <div className="tdr-sky">
      <Icon name={sky} size={30} />
      <span><small>All shares</small><b className={x < 0 ? "neg" : "pos"}>{change(x)}</b></span>
      {[{ word: "Best", ...s.sides!.best }, { word: "Worst", ...s.sides!.worst }].map((r) => <span key={r.word}><small>{r.word}: {r.label}</small><b className={r.change < 0 ? "neg" : "pos"}>{change(r.change)}</b></span>)}
    </div>
  );
}

/** What a tap shows: the rest of the story, the price, and the way to the company. */
function Rest({ game, s, id, text }: { game: GameState; s?: Story; /** The company, when there is no story. */ id?: string; text?: ReactNode }) {
  const go = useGoTo(), setSheet = useApp((a) => a.setSheet), close = useApp((a) => a.closeWeekReport), c = game.exchange?.companies[id ?? s?.listedId ?? ""], st = s?.startupId ? game.startups?.[s.startupId] : undefined;
  // A story about shares comes with their price: of the company, or of all shares together.
  const values = c ? c.history.slice(-26) : s?.market ? game.exchange?.index.slice(-26) : undefined, chart = values && values.length >= 4 ? values : null;
  const to = s?.tag === "Rich list" ? { text: "See the rich list", go: () => { close(); setSheet({ kind: "rich" }); } } : st ? { text: `Go to ${st.name}`, go: () => go({ kind: "startup", startupId: st.id }) } : s?.company === "The world" ? { text: "Look at the world", go: () => go({ kind: "world" }) } : c ? { text: `Go to ${c.name}`, go: () => go({ kind: "listed", listedId: c.id }) } : null;
  return (
    <div className="tdr-more">
      {text}
      {s?.chip && <p className="tdr-chip">{s.chip.label}<b>{brief(s.chip.amount)}</b></p>}
      {chart && <figure><PriceChart values={chart} height={64} /><figcaption><span>{chart.length} weeks ago{c && <> <b>{usd(chart[0]!)}</b></>}</span><span>{c ? <>A share now <b>{usd(chart.at(-1)!)}</b></> : "All shares, now"}</span></figcaption></figure>}
      {to && <button className="btn small" onClick={to.go}>{to.text}<Icon name="next" size={16} /></button>}
    </div>
  );
}
/** Is there anything behind a tap? */
const hasMore = (game: GameState, s: Story, lead?: boolean) => !!s.chip || !!s.startupId || s.market || s.tag === "Rich list" || !!(s.listedId && game.exchange?.companies[s.listedId]) || (!lead && !!s.body);

/** The front page: a big picture with the story of the week, or a smaller one next to another. */
function Front({ s, lead, open, tap, game }: Tap & { s: Story; lead?: boolean }) {
  const { picture, label } = subject(game, s), more = hasMore(game, s, lead), Box = more ? "button" : "div", on = open === s.headline;
  return (
    <Box className={lead ? "tdr-lead" : "tdr-half"} style={{ "--c": PAPER_HUE[picture] } as CSSProperties} {...(more ? { onClick: () => tap(s.headline), "aria-expanded": on } : {})}>
      <span className="tdr-pic"><PaperPicture of={picture} /><em>{s.badge === "vote" ? "Your vote" : s.badge === "hold" && !lead ? "Yours" : label}</em>{lead && moved(s.move) && <Move x={s.move} />}</span>
      <b>{print(s.headline)}</b>
      {!lead && moved(s.move) && <Move x={s.move} />}
      {lead && s.body && <span className="tdr-body">{print(s.body)}</span>}
    </Box>
  );
}

/** One story in a line: a small picture when it is worth one, what happened, and what it did. */
function Line({ s, plain, open, tap, game }: Tap & { s: Story; plain?: boolean }) {
  const { picture, label } = subject(game, s), more = hasMore(game, s), Box = more ? "button" : "div", on = open === s.headline;
  return (
    <div className="tdr-line" style={{ "--c": PAPER_HUE[picture] } as CSSProperties}>
      <Box className="tdr-head" {...(more ? { onClick: () => tap(s.headline), "aria-expanded": on } : {})}>
        {!plain && <span className="tdr-pic"><PaperPicture of={picture} /></span>}
        <span className="tdr-text"><b>{print(s.headline)}</b>{!plain && <small>{label}</small>}</span>
        {moved(s.move) ? <Move x={s.move} /> : s.chip ? <span className="tdr-sum">{brief(s.chip.amount)}</span> : null}
      </Box>
      {on && <Rest game={game} s={moved(s.move) ? s : { ...s, chip: undefined }} text={s.body && <p className="tdr-body">{print(s.body)}</p>} />}
    </div>
  );
}

function Part({ title, end, children }: { title: string; end?: ReactNode; children: ReactNode }) {
  return <section><h4><span>{title}</span>{end}</h4>{children}</section>;
}
const Fold = ({ all, onClick, children }: { all: boolean; onClick: () => void; children: ReactNode }) => <button className="wr-fold" aria-expanded={all} onClick={onClick}><span>{children}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>;

function Lines({ title, list, plain, children, ...x }: Tap & { title: string; list: Story[]; plain?: boolean; children?: ReactNode }) {
  const [all, setAll] = useState(false), few = all || list.length <= SHOWN + 1 ? list : list.slice(0, SHOWN);
  if (!list.length && !children) return null;
  return (
    <Part title={title}>
      {few.map((s) => <Line key={s.headline} {...x} s={s} plain={plain} />)}
      {list.length > SHOWN + 1 && <Fold all={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${list.length - SHOWN} more stories`}</Fold>}
      {children}
    </Part>
  );
}

const Spark = ({ v }: { v: number[] }) => {
  const lo = Math.min(...v), k = 18 / (Math.max(...v) - lo || 1);
  const at = (x: number, i: number) => [((i / (v.length - 1)) * 38 + 2).toFixed(1), (20 - (x - lo) * k).toFixed(1)] as const, [cx, cy] = at(v.at(-1)!, v.length - 1);
  return <svg viewBox="0 0 44 22" aria-hidden><polyline points={v.map((x, i) => at(x, i).join()).join(" ")} /><circle cx={cx} cy={cy} r="2.6" /></svg>;
};
/** All your shares on a board, what moved your money most first. A tap tells why. */
function Shares({ own, news, you, open, tap, game }: Tap & { own: OwnShares[]; news: Story[]; you?: { price: number; change: number } }) {
  const go = useGoTo(), [all, setAll] = useState(false), sorted = useMemo(() => [...own].sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain)), [own]);
  const list = all || sorted.length <= CELLS + 2 ? sorted : sorted.slice(0, CELLS), gain = own.reduce((a, x) => a + x.gain, 0), paid = own.reduce((a, x) => a + x.dividend, 0), rows = Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(2 * i, 2 * i + 2));
  return (
    <Part title="Your shares" end={own.length > 0 && <b className={`tdr-total ${tone(gain)}`}>{signedShort(gain)}</b>}>
      {own.length > 0 && <p className="tdr-worth">Worth {brief(own.reduce((a, x) => a + x.value, 0))}{paid > 0 && <>, and <b className="pos">{brief(paid)}</b> of dividend</>}</p>}
      {you && <button className="tdr-you" onClick={() => go({ kind: "office", dept: "owners" })}><span>Your own company, {usd(you.price)} a share</span><Move x={you.change} /></button>}
      <div className="tdr-board">
        {rows.map((r) => { const x = r.find((k) => open === `own:${k.id}`), mine = x ? news.filter((s) => s.listedId === x.id) : []; return (
          <Fragment key={r[0]!.id}>
            {r.map((k) => { const h = game.exchange?.companies[k.id]?.history.slice(-13) ?? [], on = open === `own:${k.id}`; return (
              <button key={k.id} className="tdr-cell" aria-expanded={on} onClick={() => tap(`own:${k.id}`)}>
                <span>{k.name}</span>
                <b className={tone(k.gain)}>{signedShort(k.gain)}</b>
                {h.length > 2 && <Spark v={h} />}
                <Move x={k.change} />
              </button>); })}
            {x && <div className="tdr-why"><Rest game={game} id={x.id} text={mine.length ? mine.map((s) => <p key={s.headline} className="tdr-body"><b>{print(s.headline)}.</b> {print(s.body ?? "")}</p>) : <p className="tdr-body">{print(x.why)}.</p>} /></div>}
          </Fragment>); })}
      </div>
      {sorted.length > CELLS + 2 && <Fold all={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `All ${own.length} companies you own shares of`}</Fold>}
    </Part>
  );
}

/** How the votes in your boards went, in one line; a tap shows them all. */
function Votes({ list, ...x }: Tap & { list: Story[] }) {
  const [all, setAll] = useState(false), up = list.filter((s) => (s.move ?? 0) > 0.002).length;
  if (list.length < 4) return <>{list.map((s) => <Line key={s.headline} {...x} s={s} plain />)}</>;
  return (
    <div className="tdr-votes">
      <Fold all={all} onClick={() => setAll(!all)}>{list.length} votes in your boards<small>{up === list.length ? "All of them raised the value" : `${up} raised the value, ${list.length - up} did not`}</small></Fold>
      {all && list.map((s) => <Line key={s.headline} {...x} s={s} plain />)}
    </div>
  );
}

/** The Daily Roast: a front page, then your own money, then what else moved the exchange. */
export function Paper({ game, report }: { game: GameState; report: WeekReport }) {
  const e = useMemo(() => edition(report), [report]), m = report.digest?.market, [open, setOpen] = useState<string | null>(null), x: Tap = { game, open, tap: (id) => setOpen(open === id ? null : id) };
  const city: CityId = game.cities[report.week % game.cities.length] ?? game.startCity, two = e.pair.find((s) => s.headline === open);
  return (
    <article className="tdr">
      <header>
        <h3>The Daily Roast</h3>
        <p><span>Week {(report.week % 52) + 1}</span><span>{CITIES[city].name} edition</span><span>One espresso</span></p>
      </header>
      {e.market && <Weather s={e.market} />}
      {e.lead ? <><Front {...x} s={e.lead} lead />{open === e.lead.headline && <Rest game={game} s={e.lead} />}</> : (
        <div className="tdr-lead"><span className="tdr-pic"><Art name={`city-${city}`} alt={CITIES[city].name} /></span><b>A quiet week in {CITIES[city].name}</b><span className="tdr-body">No votes, no sales, no shocks on the market.</span></div>
      )}
      {e.pair.length > 0 && <div className="tdr-pair">{e.pair.map((s) => <Front key={s.headline} {...x} s={s} />)}{two && <div className="tdr-why"><Rest game={game} s={two} text={two.body && <p className="tdr-body">{print(two.body)}</p>} /></div>}</div>}
      {m && (m.own.length > 0 || m.you) && <Shares {...x} own={m.own} news={e.shares} you={m.you} />}
      <Lines {...x} title="Your companies" list={e.startups}>{e.votes.length > 0 && <Votes {...x} list={e.votes} />}</Lines>
      <Lines {...x} title="On the exchange" list={e.exchange} />
      <Lines {...x} title="And also" list={e.more} plain />
    </article>
  );
}
