import { useState } from "react";
import { START_YEAR, groupMoney, oilOff, oilTold, partOpen } from "@b2b/engine";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { FirstWeeks } from "./Coach";
import { SheetBar } from "./SheetBar";
import { SmallList } from "./SmallCard";
import { OilRows, oilLine, oilSum } from "../places/WorldFelt";
import { signed } from "../places/parts";
import { Section } from "./report/parts";
import { Agenda } from "./report/Agenda";
import { Finals } from "./report/Finals";
import { Hero } from "./report/Hero";
import { Market } from "./report/Market";
import { Paper } from "./report/Paper";
import { People } from "./report/People";
import { Places } from "./report/Places";
import { Stood } from "./report/Stood";

/** What happened this week: first how it went, then the paper (it moves the shares), then what stood out and the details. */
export function WeekReportSheet() {
  const report = useApp((s) => s.lastReport);
  const game = useApp((s) => s.game)!;
  const close = useApp((s) => s.closeWeekReport), open = useApp((s) => s.open);
  const [seen, setSeen] = useState(-1);
  if (!report) return null;
  const d = report.digest;
  if (d?.finals?.length && seen !== report.week && !game.gameOver) return <Finals days={d.finals} onDone={() => setSeen(report.week)} />;
  const market = d?.market && (d.market.own.length > 0 || d.market.you || report.shops.length >= 3) ? d.market : null;
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet report wr" role="dialog" aria-modal="true" aria-label="Week report" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Your week" subtitle={`Week ${(report.week % 52) + 1}, ${START_YEAR + Math.floor(report.week / 52)}`} onClose={close} />
        {report.warnings.map((w, i) => <div key={i} className="wr-warn"><Icon name="warning" size={20} /><span>{w}</span></div>)}
        {groupMoney(game) < 0 && !game.gameOver && <button className="btn" onClick={() => { close(); open({ kind: "bank" }); }}>Go to the bank</button>}
        <Hero game={game} report={report} />
        <FirstWeeks report={report} />
        {partOpen(game, "exchange") && <Paper game={game} report={report} />}
        <Stood game={game} report={report} i={2} />
        {oilTold(game) && <Section title={oilOff(game) < 0 ? "Oil is cheap" : "Oil is dear"} note={signed(oilSum(game))} i={3}><div className="wr-card"><p className="small wf-top">{oilLine(game)}.</p><OilRows game={game} top={5} /></div></Section>}
        {!!report.small?.length && <Section title="Done without you" note={`${report.small.length === 1 ? "one small thing" : `${report.small.length} small things`}`} i={3}><div className="wr-card"><SmallList done={report.small} show={2} /></div></Section>}
        {market && <Market market={market} i={3} />}
        {!!d?.people.length && <People people={d.people} i={4} />}
        {!!d?.agenda.length && !game.gameOver && <Agenda items={d.agenda} week={game.week} i={5} />}
        {d && (d.places.length > 0 || report.group) && <Places places={d.places} report={report} i={6} />}
        <div className="sheet-foot"><button className="btn primary" onClick={close}>Continue</button></div>
      </div>
    </div>
  );
}
