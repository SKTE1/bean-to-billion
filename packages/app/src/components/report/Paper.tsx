import { useMemo, useState, type CSSProperties } from "react";
import { CITIES, type CityId, type GameState, type Story, type WeekReport } from "@b2b/engine";
import { usd } from "../../lib/format";
import { useApp } from "../../store";
import { Art } from "../../ui/Art";
import { Icon } from "../../ui/Icon";
import { PriceChart } from "../../ui/PriceChart";
import { brief, change, useGoTo } from "./parts";
import { PAPER_HUE, PaperPicture } from "./pictures";
import { edition, subject } from "./stories";

/** So many stories of a group are on the page; the rest is one tap away. */
const SHOWN = 4;

const Move = ({ x }: { x: number }) => <span className={`tdr-move ${x < 0 ? "neg" : "pos"}`}><Icon name={x < 0 ? "down" : "up"} size={11} />{change(x).slice(1)}</span>;
/** Printed quotation marks. */
const print = (t: string) => t.replace(/"([^"]*)"/g, "“$1”").replace(/(\p{L})'/gu, "$1’");
const moved = (x?: number): x is number => x !== undefined && Math.abs(x) >= 0.002;

/** How the week went for all shares, at a glance. */
function Weather({ s }: { s: Story }) {
  const x = s.move ?? 0, sky = x > 0.004 ? "sun" : x < -0.004 ? "rain" : "cloud";
  return (
    <div className="tdr-sky">
      <Icon name={sky} size={34} />
      <span><small>All shares</small><b className={x < 0 ? "neg" : "pos"}>{change(x)}</b></span>
      {[{ word: "Best", ...s.sides!.best }, { word: "Worst", ...s.sides!.worst }].map((r) => <span key={r.word}><small>{r.word}: {r.label}</small><b className={r.change < 0 ? "neg" : "pos"}>{change(r.change)}</b></span>)}
    </div>
  );
}

/** One story: a drawing and a headline. A tap shows the rest of it, and the way to the company. */
function Item({ game, s, lead, open, onTap }: { game: GameState; s: Story; lead?: boolean; open: boolean; onTap: () => void }) {
  const go = useGoTo(), setSheet = useApp((a) => a.setSheet), close = useApp((a) => a.closeWeekReport);
  const { picture, label } = subject(game, s), c = s.listedId ? game.exchange?.companies[s.listedId] : undefined, st = s.startupId ? game.startups?.[s.startupId] : undefined;
  // A story about shares comes with their price: of the company, or of all shares together.
  const values = c ? c.history.slice(-26) : s.market ? game.exchange?.index.slice(-26) : undefined, chart = values && values.length >= 4 ? values : null;
  const to = s.tag === "Rich list" ? { text: "See the rich list", go: () => { close(); setSheet({ kind: "rich" }); } } : st ? { text: `Go to ${st.name}`, go: () => go({ kind: "startup", startupId: st.id }) } : c ? { text: `Go to ${c.name}`, go: () => go({ kind: "listed", listedId: c.id }) } : null;
  const more = !!chart || !!to || !!s.chip || (!lead && !!s.body), Head = more ? "button" : "div";
  return (
    <div className={`tdr-item ${lead ? "tdr-lead" : ""}`} style={{ "--c": PAPER_HUE[picture] } as CSSProperties}>
      <Head className="tdr-head" {...(more ? { onClick: onTap, "aria-expanded": open } : {})}>
        <span className="tdr-pic"><PaperPicture of={picture} /></span>
        <span className="tdr-text">
          <span className="tdr-kick">{s.badge === "vote" ? <em>Your vote</em> : <span>{label}</span>}{moved(s.move) && <Move x={s.move} />}</span>
          <b>{print(s.headline)}</b>
          {lead && s.body && <span className="tdr-body">{print(s.body)}</span>}
        </span>
        {more && <Icon name={open ? "minus" : "plus"} size={17} className="tdr-tap" />}
      </Head>
      {open && (
        <div className="tdr-more">
          {!lead && s.body && <p className="tdr-body">{print(s.body)}</p>}
          {s.chip && <p className="tdr-chip">{s.chip.label}<b>{brief(s.chip.amount)}</b></p>}
          {chart && <figure><PriceChart values={chart} height={72} /><figcaption><span>{chart.length} weeks ago{c && <> <b>{usd(chart[0]!)}</b></>}</span><span>{c ? <>A share now <b>{usd(chart.at(-1)!)}</b></> : "All shares, now"}</span></figcaption></figure>}
          {to && <button className="btn small" onClick={to.go}>{to.text}<Icon name="next" size={16} /></button>}
        </div>
      )}
    </div>
  );
}

function Group({ title, list, game, open, tap }: { title: string; list: Story[]; game: GameState; open: string | null; tap: (s: Story) => void }) {
  const [all, setAll] = useState(false), few = all || list.length <= SHOWN + 1 ? list : list.slice(0, SHOWN);
  if (!list.length) return null;
  return (
    <section>
      <h4>{title}</h4>
      {few.map((s) => <Item key={s.headline} game={game} s={s} open={open === s.headline} onTap={() => tap(s)} />)}
      {list.length > SHOWN + 1 && <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}><span>{all ? "Show fewer" : `${list.length - SHOWN} more stories`}</span><Icon name={all ? "minus" : "plus"} size={17} /></button>}
    </section>
  );
}

export function Paper({ game, report }: { game: GameState; report: WeekReport }) {
  const { market, lead, yours, others } = useMemo(() => edition(report), [report]), [open, setOpen] = useState<string | null>(null);
  const tap = (s: Story) => setOpen(open === s.headline ? null : s.headline), city: CityId = game.cities[report.week % game.cities.length] ?? game.startCity;
  return (
    <article className="tdr">
      <header>
        <svg className="tdr-mark" viewBox="0 0 120 26" aria-hidden><path d="M2 14h38M80 14h38M8 17.5h26M86 17.5h26" /><ellipse cx="60" cy="14" rx="8" ry="10.5" transform="rotate(28 60 14)" /><path className="cut" d="M64.5 5.2c-6 4.5-2 11.5-9 17.5" /></svg>
        <h3>The Daily Roast</h3>
      </header>
      {market && <Weather s={market} />}
      {lead ? <Item game={game} s={lead} lead open={open === lead.headline} onTap={() => tap(lead)} /> : (
        <div className="tdr-item tdr-lead"><div className="tdr-head"><span className="tdr-pic"><Art name={`city-${city}`} alt={CITIES[city].name} /></span><span className="tdr-text"><b>A quiet week in {CITIES[city].name}</b><span className="tdr-body">No votes, no sales, no shocks on the market.</span></span></div></div>
      )}
      <Group title="About you" list={yours} game={game} open={open} tap={tap} />
      <Group title={yours.length ? "Other news" : "More news"} list={others} game={game} open={open} tap={tap} />
    </article>
  );
}
