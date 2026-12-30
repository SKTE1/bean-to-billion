import { weekToDate } from "@b2b/engine";
import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { CITIES, currentChapter, inboxItems } from "@b2b/engine";
import { useApp } from "../store";

import { ActiveEffects, EventCards } from "../components/EventCards";
import { Mentor } from "../components/Mentor";
import { BackupCard } from "../components/BackupCard";
import { SmallCard } from "../components/SmallCard";
import { GoalsCard } from "../components/GoalsCard";
import { NextPart } from "../components/NewPart";
import { Art } from "../ui/Art";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Rich } from "../ui/Rich";
import { LastWeek } from "../places/office/LastWeek";
import { brief, Fold, Section } from "../places/office/parts";
import { Today } from "../places/office/Today";

/** The CEO's desk: what needs a decision, goals, last week and news. */
export function DeskTab() {
  const game = useApp((s) => s.game)!, setTab = useApp((s) => s.setTab), [more, setMore] = useState(false), [goals, setGoals] = useState(false);
  const shops = Object.values(game.shops), news = game.news.slice(-8).reverse(), city = CITIES[game.startCity];

  return (
    <section className="stack of-desk">
      {shops.length === 0 && !game.gameOver && (
        <article className="of-start">
          <Art name={`city-${game.startCity}`} />
          <div>
            <span className="of-says"><Portrait name="Rosa" role="mentor" size={46} /><small>Rosa, your mentor</small></span>
            <h3>Find your first café in {city.name}</h3>
            <p>You have {brief(groupMoney(game))} and a dream. A busy street brings more guests but costs more rent, so check the forecast before you sign.</p>
            <button className="btn primary" onClick={() => setTab("city")}>See what is for rent</button>
          </div>
        </article>
      )}

      <EventCards />
      {(shops.length > 0 || inboxItems(game).length > 0) && <Today />}
      <SmallCard />
      {shops.length > 0 && <Mentor />}
      {currentChapter(game) || goals ? <GoalsCard /> : <button className="menu-item" onClick={() => setGoals(true)}><IconTile name="trophy" tone="gold" /><span className="wr-mid"><b>You reached every goal</b><small>Look back at all of them</small></span><Icon name="plus" size={17} className="chev" /></button>}
      <NextPart />
      <LastWeek />
      <ActiveEffects />
      {news.length > 0 && (
        <Section title="News" i={4}>
          <div className="wr-card wr-news of-news">
            {news.slice(0, more ? undefined : 4).map((n, i) => <p key={i} className={n.tone}><Rich text={n.text} size={15} /> <small className="muted">{weekToDate(n.week)}</small></p>)}
            {news.length > 4 && <Fold open={more} onClick={() => setMore(!more)}>{more ? "Show fewer" : `${news.length - 4} more`}</Fold>}
          </div>
        </Section>
      )}
      <BackupCard />
    </section>
  );
}
