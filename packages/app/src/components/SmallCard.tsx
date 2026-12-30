import { useState } from "react";
import { smallJobs, smallLimits, smallOpen, type SmallDone } from "@b2b/engine";
import { brief, Fold, plural, Section } from "../places/office/parts";
import { usdShort } from "../places/parts";
import { useApp } from "../store";
import { IconTile } from "../ui/Icon";
import { Toggle } from "./ShopCards";
import "../css/playon.css";

/** What your people did without you: what it was, what they did, and what it cost. */
export function SmallList({ done, show = 3, week }: { done: SmallDone[]; show?: number; /** Also say when. */ week?: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {done.slice(0, all ? undefined : show).map((x, i) => (
        <div key={`${x.week}:${i}`} className="wr-row"><IconTile name={x.icon} size={36} tone="muted" /><span className="wr-mid"><b>{x.title}</b><small>{x.how}, says {x.who.split(" ")[0]}{week ? ` · week ${(x.week % 52) + 1}` : ""}</small></span>{!!x.cost && <b className="wr-num">{brief(-x.cost)}</b>}</div>
      ))}
      {done.length > show && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${done.length - show} more`}</Fold>}
    </>
  );
}

/** You say what is small. Whoever runs that part answers it, and you only see what they did. */
export function SmallCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), S = game.small, on = S?.limit ?? 0;
  if (!smallOpen(game)) return null;
  const limits = smallLimits(game), waiting = on ? 0 : smallJobs(game, limits[1]!).filter((j) => !j.plan && j.size <= limits[1]!).length;
  const set = (limit: number, plans = !!S?.plans) => act({ type: "setSmall", limit, plans });
  return (
    <Section title="Small things" note={on ? `up to ${usdShort(on)}` : "you answer all of it"} i={1}>
      <div className="wr-card sm-card">
        <p>{on ? "Your people answer these without you. What is dearer, or bad for you, still comes here." : `Lawyers, shop bosses and drillers can answer small questions for you.${waiting ? ` ${plural(waiting, "thing")} on your desk now would be done.` : ""}`}</p>
        <div className="sm-limits" role="group" aria-label="What is small">
          <button className={on ? "" : "on"} aria-pressed={!on} onClick={() => set(0)}>Ask me</button>
          {limits.map((x) => <button key={x} className={on === x ? "on" : ""} aria-pressed={on === x} onClick={() => set(x)}>{usdShort(x)}</button>)}
        </div>
        {!!on && game.growthOfficer && <div className="of-set"><span className="wr-mid"><b>Plans to grow too</b><small>{game.growthOfficer.name.split(" ")[0]} does one a week, no new companies</small></span><Toggle on={!!S?.plans} onChange={(v) => set(on, v)} /></div>}
        {!!S?.done.length && <SmallList done={S.done} week />}
      </div>
    </Section>
  );
}
