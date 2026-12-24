import { useState } from "react";
import type { AgendaItem } from "@b2b/engine";
import { IconTile, type Tone } from "../../ui/Icon";
import { Fold, Section, signedShort, tone, useGoTo } from "./parts";

const TONE: Record<string, Tone> = { cup: "accent", dining: "rose", hotel: "violet", building: "blue", bank: "blue", law: "violet", vote: "violet", chart: "blue", flask: "teal", handshake: "gold", tag: "gold", warning: "neg", party: "green", monument: "gold", chip: "violet", fund: "green", bulb: "gold", clipboard: "blue", hourglass: "muted", mail: "rose" };
const when = (n: number) => (n <= 0 ? "Coming week" : n === 1 ? "The week after" : `In ${n} weeks`);

/** What is coming, week by week. What waits for you carries a mark. */
export function Agenda({ items, week, i }: { items: AgendaItem[]; /** The week that comes now. */ week: number; i: number }) {
  const go = useGoTo(), [all, setAll] = useState(false);
  const shown = all || items.length <= 7 ? items : items.slice(0, 6), weeks = [...new Set(shown.map((x) => x.week))], due = items.filter((x) => x.needsYou).length;
  return (
    <Section title="Coming up" note={due ? <span className="badge">{due === 1 ? "1 waits for you" : `${due} wait for you`}</span> : undefined} i={i}>
      <div className="wr-card wr-agenda">
        {weeks.map((w) => (
          <div key={w} className="wr-when">
            <h4 className="wr-sub">{when(w - week)}<span>Week {(w % 52) + 1}</span></h4>
            {shown.filter((x) => x.week === w).map((x, k) => {
              const body = <><IconTile name={x.icon} tone={TONE[x.icon]} size={38} /><span className="wr-mid"><b>{x.title}</b><small>{x.needsYou && <em>Your turn. </em>}{x.text}</small></span>{!!x.amount && <b className={`wr-num ${tone(x.amount)}`}>{signedShort(x.amount)}</b>}</>;
              return x.link ? <button key={k} className="wr-row" onClick={() => go(x.link!)}>{body}</button> : <div key={k} className="wr-row">{body}</div>;
            })}
          </div>
        ))}
        {items.length > 7 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${items.length - 6} more in the next months`}</Fold>}
      </div>
    </Section>
  );
}
