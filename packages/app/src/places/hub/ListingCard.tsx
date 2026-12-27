import { listingChoices, listingSells, listingWaits, repSells, type Startup } from "@b2b/engine";
import { useApp } from "../../store";
import { Toggle } from "../../components/ShopCards";
import { Head, plural, usdShort } from "../parts";

const NAME: Record<number, string> = { 1: "Sell everything", 0.5: "Sell half", 0: "Keep everything" };
export const listingWeeks = (week: number, now: number) => (week - now > 0 ? `in ${plural(week - now + 1, "week")}` : "this week");
/** What you chose, in a few words. */
export const listingPlan = (sell: number) => ({ 1: "You sell all", 0.5: "You sell half", 0: "You keep all" })[sell] ?? "";

/** A startup of yours goes to the exchange: take the money, keep the shares, or half of both. */
export function ListingCard({ st }: { st: Startup }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), always = game.hub.onListing !== undefined, asks = listingWaits(game, st), sell = asks ? null : listingSells(game, st), rep = st.listing!.sell === undefined && !always && repSells(game) ? game.executives.rep!.name.split(" ")[0] : null;
  const choices = listingChoices(game, st), bonus = Math.round(choices[0]!.bonus * 1000) / 10;
  const pick = (x: number, all = always) => act({ type: "setListing", startupId: st.id, sell: x, always: all });
  return (
    <div className="card highlight li-card">
      <Head icon="bell" tone="gold" end={<small className="muted">{listingWeeks(st.listing!.week, game.week)}</small>}>Goes to the exchange</Head>
      <p className="small muted">The whole company is priced at {usdShort(st.listing!.value)}. What do you do with your {+(choices[2]!.part * 100).toFixed(1)}%?</p>
      <div className="li-picks" role="radiogroup" aria-label="Your shares">{choices.map((c) => (
        <button key={c.sell} role="radio" aria-checked={c.sell === sell} className={c.sell === sell ? "on" : ""} onClick={() => pick(c.sell)}>
          <span className="li-name"><b>{NAME[c.sell]}</b><span>{c.sell > 0 && <i className="cash">{usdShort(c.cash)}</i>}{c.sell < 1 && <i className="shares">{usdShort(c.worth)}</i>}</span></span>
          <span className="li-bar" aria-hidden>{c.sell > 0 && <i className="cash" style={{ flexGrow: c.sell }} />}{c.sell < 1 && <i className="shares" style={{ flexGrow: 1 - c.sell }} />}</span>
        </button>
      ))}</div>
      <p className="li-key"><i className="cash">Money, after tax</i><i className="shares">Shares on the exchange</i></p>
      {bonus > 0 && <p className="tiny muted">You get {bonus}% extra on what you sell now, for your help. Shares you keep can rise or fall, and may pay dividends.</p>}
      {rep ? <p className="small muted">{rep} picked this for you. Tap another one if you want something else.</p> : asks ? <p className="tiny muted">Without a choice, everything is sold.</p>
        : <div className="set-row li-always"><span className="grow"><b>Always do this</b><small>For every startup that goes to the exchange.</small></span><Toggle on={always} onChange={(on) => pick(sell!, on)} /></div>}
    </div>
  );
}
