import { useEffect, useRef, type CSSProperties } from "react";
import type { BigDay } from "@b2b/engine";
import { useApp } from "../../store";
import { nth } from "../../places/SportsPlace";
import { Icon } from "../../ui/Icon";
import { Confetti } from "../Confetti";
import { Crest } from "../Crest";
import { plural } from "../../places/parts";
import "../../css/sports.css";

/** Finals of your clubs, and seasons that ended: first the results, then the week report. */
export function Finals({ days, onDone }: { days: BigDay[]; onDone: () => void }) {
  const close = useApp((s) => s.closeWeekReport), open = useApp((s) => s.open), card = useRef<HTMLDivElement>(null), both = (d: BigDay, f: BigDay["finals"][number]) => days.find((o) => o.name === f.vs && o.finals.some((g) => g.cup === f.cup && g.vs === d.name)), /** A final between two clubs of yours is one match: only the winner shows it. */ games = days.flatMap((d) => d.finals.filter((f) => f.won || !both(d, f)).map((f) => ({ d, f }))), ends = days.filter((d) => d.end), won = games.filter((x) => x.f.won).length + ends.filter((d) => d.end!.place === 1).length;
  useEffect(() => { card.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="party fin" role="dialog" aria-modal="true" aria-label={games.length ? "Finals" : "End of the season"}>
      {won > 0 && <Confetti count={44} wait={0.6} over={1.6} />}
      <div ref={card} tabIndex={-1} className="party-card">
        <h2>{games.length > 1 ? `${plural(games.length, "final")} this week` : games.length ? "The final" : "The season is over"}</h2>
        {games.map(({ d, f }, i) => (
          <div key={d.clubId + f.cup} className={`fin-game ${f.won ? "won" : ""}`} style={{ "--d": `${0.35 + i * 0.5}s` } as CSSProperties}>
            <small><Icon name="trophy" size={15} />{f.cup}</small>
            <div className="sp-match"><span className="sp-side"><Crest name={d.name} color={d.color} size={42} /><small>{d.name}</small></span><span className="sp-score"><b>{f.us}<i>–</i>{f.them}</b></span><span className="sp-side"><Crest name={f.vs} size={42} /><small>{f.vs}</small></span></div>
            <div className={`fin-word ${f.won ? "pos" : ""}`}>{f.won ? (f.cup === d.end?.league ? "You are the champions!" : both(d, f) ? `${d.name} wins the cup!` : "You win the cup!") : "Lost the final"}{both(d, f) && <small>Both clubs are yours</small>}{(f.pens !== undefined || f.series) && <small>{f.series ? "in matches won" : "after penalties"}</small>}</div>
          </div>
        ))}
        {ends.length > 0 && <div className="fin-ends">
          {ends.map((d) => { const e = d.end!, first = e.place === 1; return (
            <button key={d.clubId} onClick={() => { close(); open({ kind: "club", clubId: d.clubId }); }}><Crest name={d.name} color={d.color} size={30} />
              <span className="grow"><b>{d.name}</b><small>{e.league}{e.next ? `. ${e.move ? (e.move === "up" ? "Goes up to the" : "Goes down to the") : "Next season in the"} ${e.next}` : ""}</small></span>
              <em className={first || e.move === "up" ? "pos" : e.move === "down" ? "neg" : ""}>{first ? "Champions" : e.reach ?? nth(e.place)}</em></button>); })}
        </div>}
        <div className="fin-go"><button className="btn primary" onClick={onDone}>On to the week</button></div>
      </div>
    </div>
  );
}
