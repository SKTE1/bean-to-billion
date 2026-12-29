import { BEANS, CITIES, ROAST_SALES, ROAST_SIZE, ROAST_TASTE, ROAST_TRACKS, SECOND_FACTORY, beansGone, bestRoastUpgrade, groupMoney, roastLevel, roastTop, roastUpgrade, roasteryWeek, type RoastTrack, type RoasteryWeek } from "@b2b/engine";
import { useApp } from "../../store";
import { Icon, IconTile } from "../../ui/Icon";
import { usd, usd0, usdShort } from "../../lib/format";
import { ShelfCards } from "./ShelfCards";
import { Bar, Look, Section, WeekBars, signed, weeks } from "./parts";

export const kg = (n: number) => `${Math.round(n).toLocaleString("en-US")} kg`;
export const perKg = (c: number) => usd(Math.round(c * 100));

/** The roastery you own: what it brings, where the beans go, and the three ways to make it better. */
export function RoasteryCards() {
  const game = useApp((s) => s.game)!, r = game.supply.roastery!;
  // Just built or upgraded: show what we expect until the first week has run.
  const step = r.step && game.week - r.step.week <= 52 ? r.step : undefined, gone = beansGone(game), ran = !!step && !!r.last && r.last.week >= step.week, seen = !step || ran ? r.last : undefined, w = seen ?? roasteryWeek(game, r);
  const names = step?.tracks.map((t) => roastLevel(t, r[t]).name).join(" and "), left = r.spent - r.earned, best = bestRoastUpgrade(game), home = game.hqCity ?? game.startCity;
  const where = r.size >= SECOND_FACTORY && home !== r.city ? `Your factories in ${CITIES[r.city].name} and ${CITIES[home].name}` : `Your roastery in ${CITIES[r.city].name}`;
  return (
    <>
      <Look tone={w.net < 0 ? "neg" : "gold"} icon="roastery" label={`${where}${seen ? "" : ", what we expect"}`} value={<>{signed(w.net)} <small>{seen ? "last week" : "a week"}</small></>}
        note={left <= 0 ? <>It has paid for itself. You put in {usdShort(r.spent)}, it brought {usdShort(r.earned)}.</> : r.earned > 0 ? <>It has earned back {usdShort(r.earned)} of the {usdShort(r.spent)} you put in{w.net > 0 && <>. {weeks(Math.ceil(left / w.net))} to go</>}.</> : <>You put in {usdShort(r.spent)}. From now on it earns that back.</>}>
        {left > 0 && <Bar v={r.earned / r.spent} tone="var(--tone)" />}
        {gone && <div className="ro-step down"><Icon name="beans" size={20} /><span><b>{gone.left ? `Your ${BEANS[gone.tier].label.toLowerCase()} last ${weeks(gone.left)} more` : `Your ${BEANS[gone.tier].label.toLowerCase()} ran out`}</b>
          <small>{gone.left ? `The next harvest is in ${weeks(gone.wait)}. Buying them costs ${usdShort(gone.cost)} a week more.` : gone.wait ? `Buying them costs ${usdShort(gone.cost)} a week more. The next harvest is in ${weeks(gone.wait)}.` : `Buying them cost about ${usdShort(gone.cost)} last week. The new harvest is in, so next week is normal again.`}</small></span></div>}
        {step && <div className={`ro-step ${ran && w.net < step.before ? "down" : ""}`}><Icon name={ran ? (w.net < step.before ? "down" : "up") : "hourglass"} size={20} />
          {ran ? <span><b>{names}</b><small>Before {signed(step.before)} a week, now {signed(w.net)}</small></span> : <span><b>{names}</b><small>Starts this week. It brought {signed(step.before)} a week until now.</small></span>}</div>}
        {best && <button className="ro-go" onClick={() => document.getElementById(`ro-${best.track}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}><Icon name={TRACK[best.track].icon} size={20} /><span className="wr-mid"><b>{roastLevel(best.track, best.level).name}</b><small>Best step: {signed(best.gain)} a week</small></span><b>{usdShort(best.cost)}</b><Icon name="down" size={18} /></button>}
        <WeekBars points={r.history.slice(-26).map((h) => ({ week: h.week, profit: h.net }))} />
      </Look>
      <Beans w={w} />
      <ShelfCards />
      <Section title="Make it better" i={3}><Upgrades /></Section>
    </>
  );
}

/** Where the kilos go and what each part brings; the bar and the rows share their colours. */
function Beans({ w }: { w: RoasteryWeek }) {
  const used = w.bottlesKg + w.cafesKg + w.soldKg + w.shelfKg, short = w.needKg - w.cafesKg;
  const parts = [
    { id: "a", name: "Your cafés", kg: w.cafesKg, money: w.beans, note: w.cafesKg > 0 ? `cheaper beans for ${short > 1 ? `${Math.round((w.cafesKg / w.needKg) * 100)}% of what they use` : "all of them"}` : w.needKg > 0 ? "nothing left for them" : "no open café yet" },
    { id: "b", name: "Sold in sacks", kg: w.soldKg, money: w.sold, note: w.soldKg > 0 ? "to other cafés and restaurants" : "nothing left to sell" },
    ...(w.bottlesKg > 0 ? [{ id: "c", name: "Cold brew", kg: w.bottlesKg, money: w.bottles, note: "bottles with your name on them" }] : []),
    ...(w.shelfKg > 0 ? [{ id: "d", name: "Supermarkets", kg: w.shelfKg, money: w.shelf, note: "bags on the shelf" }] : []),
  ];
  return (
    <Section title="Where the beans go" note={`${kg(used)} of ${kg(w.canKg)}`} i={1}>
      <div className="wr-card ro-beans">
        <div className="ro-bar" role="img" aria-label={parts.map((p) => `${p.name} ${kg(p.kg)}`).join(", ")}>{parts.filter((p) => p.kg > 0).map((p) => <i key={p.id} className={`c-${p.id}`} style={{ flexGrow: p.kg }} />)}{w.canKg - used > w.canKg * 0.005 && <i className="free" style={{ flexGrow: w.canKg - used }} />}</div>
        {short > 1 && <p className="ro-short"><Icon name="warning" size={17} /><span>Too small for your company. Your cafés still buy {kg(short)} at a supplier, for {perKg(w.buyPerKg)} a kilo.</span></p>}
        {parts.map((p) => <Row key={p.id} dot={`c-${p.id}`} name={p.name} note={`${p.kg > 0 ? `${kg(p.kg)}, ` : ""}${p.note}`} money={p.money} />)}
        {w.taste > 0 && <Row icon="star" name="Better taste" note="extra guests in your cafés, an estimate" money={w.taste} />}
        <Row icon="hammer" name="Running it" note="rent, people and energy" money={-w.run} />
        <div className="ro-row sum"><span className="wr-mid"><b>It brings you</b></span><b className={w.net < 0 ? "neg" : "pos"}>{signed(w.net)}</b></div>
      </div>
    </Section>
  );
}
const Row = ({ dot, icon, name, note, money }: { dot?: string; icon?: string; name: string; note: string; money: number }) => (
  <div className="ro-row">{dot ? <i className={`ro-dot ${dot}`} /> : <Icon name={icon!} size={18} />}<span className="wr-mid"><b>{name}</b><small>{note}</small></span><b className={money < 0 ? "neg" : money > 0 ? "pos" : "zero"}>{money ? signed(money) : usd0(0)}</b></div>
);

const TRACK: Record<RoastTrack, { name: string; icon: string; does: (level: number) => string; whyNot: (w: RoasteryWeek) => string }> = {
  size: { name: "Size", icon: "roastery", does: (l) => `Roasts ${kg(ROAST_SIZE[l]!.kg)} a week`, whyNot: () => "It is big enough for now. Open more cafés first." },
  taste: { name: "Taste", icon: "star", does: (l) => (l ? `Coffee quality +${(ROAST_TASTE[l]!.quality * 100).toFixed(1).replace(".0", "")} points` : "The taste of any good supplier"), whyNot: (w) => (w.cafesKg < 1 ? "Your cafés get no beans from you yet. Make it bigger first." : "You need more cafés before better taste pays.") },
  sales: { name: "Sacks", icon: "truck", does: (l) => `Sells at ${Math.round(ROAST_SALES[l]!.price * 100)}% of the normal price${l ? `, ${Math.round((ROAST_SALES[l]!.reach - 1) * 100)}% more buyers` : ""}${l === 1 ? ". Opens the door to supermarkets" : ""}`, whyNot: (w) => (w.canKg - w.bottlesKg - w.cafesKg < 1 ? "There is nothing left to sell. Make it bigger first." : "You sell too little for this now.") },
};

/** Three ways to grow; each says what the next step costs, what it brings, and when it has paid for itself. */
function Upgrades() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), r = game.supply.roastery!, cash = groupMoney(game), best = bestRoastUpgrade(game), now = roasteryWeek(game, r);
  return (
    <div className="ro-ups">{ROAST_TRACKS.map((t) => {
      const d = TRACK[t], level = r[t], u = roastUpgrade(game, t), good = !!u && u.gain > 0, first = best?.track === t;
      return (
        <div key={t} id={`ro-${t}`} className={`wr-card ro-up ${first ? "best" : ""}`}>
          <div className="ro-top"><IconTile name={d.icon} tone={first ? "gold" : "muted"} size={46} /><span className="wr-mid"><small>{d.name}</small><b>{roastLevel(t, level).name}</b><small>{d.does(level)}</small></span>
            <span className="ro-dots" role="img" aria-label={`Level ${level + 1} of ${roastTop(t) + 1}`}>{Array.from({ length: roastTop(t) + 1 }, (_, i) => <i key={i} className={i <= level ? "on" : ""} />)}</span></div>
          {!u ? <p className="ro-done"><Icon name="check" size={17} />This is as good as it gets.</p> : <>
            <div className="ro-next"><span className="wr-mid"><small>Next</small><b>{roastLevel(t, u.level).name}</b><small>{d.does(u.level)}</small></span>
              <span className="ro-gain"><b className={good ? "pos" : "neg"}>{signed(u.gain)}</b><small>a week</small></span></div>
            <p className="ro-why">{good ? u.payback! <= 260 ? `Paid back in about ${weeks(u.payback!)}.` : "It takes more than five years to pay this back." : d.whyNot(now)}</p>
            <button className={`btn ${first ? "primary" : "ghost"}`} disabled={cash < u.cost} onClick={() => act({ type: "upgradeRoastery", track: t })}>{first ? "Best step: upgrade" : good ? "Upgrade" : "Upgrade anyway"} for {usdShort(u.cost)}{cash < u.cost && <span className="btn-sub">You need {usd0(u.cost - cash)} more</span>}</button>
          </>}
        </div>
      );
    })}</div>
  );
}
