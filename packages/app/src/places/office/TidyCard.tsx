import { useState } from "react";
import { CITIES, type TidyPlace } from "@b2b/engine";
import { useApp } from "../../store";
import { Icon } from "../../ui/Icon";
import { usd0 } from "../../lib/format";
import { brief, Fold, plural, signedShort } from "./parts";

/** How many streets are shown before "all". */
const FEW = 3;

/** The one-time clean-up: which of your places stand too close together, street by street. */
export function TidyCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const [stay, setStay] = useState<string[]>([]), [seen, setSeen] = useState<string | null>(null), [all, setAll] = useState(false);
  if (!game.tidy) return null;
  const at = (x: TidyPlace) => (x.kind === "cafe" ? game.shops[x.id] : game.restaurants?.[x.id]);
  const list = game.tidy.list.filter((x) => at(x)), closing = list.filter((x) => !stay.includes(x.id));
  const brings = (xs: TidyPlace[]) => xs.reduce((a, x) => a + x.takes - x.own, 0), back = closing.reduce((a, x) => a + x.back, 0);
  const streets = [...new Set(list.map((x) => `${x.kind}:${at(x)!.districtId}`))].map((key) => {
    const mine = list.filter((x) => `${x.kind}:${at(x)!.districtId}` === key), p = at(mine[0]!)!, cafe = mine[0]!.kind === "cafe";
    const here = Object.values(cafe ? game.shops : game.restaurants ?? {}).filter((x) => x.districtId === p.districtId && x.status !== "closed").length;
    return { key, mine, here, cafe, city: p.city, name: game.districts[p.districtId]?.name ?? CITIES[p.city].name };
  }).sort((a, b) => brings(b.mine) - brings(a.mine));
  if (!list.length) return null;
  const flip = (ids: string[], keep: boolean) => setStay((s) => [...s.filter((x) => !ids.includes(x)), ...(keep ? ids : [])]);
  const answer = (close: string[], ask: string) => { if (confirm(ask)) act({ type: "tidyUp", close }); };
  const n = closing.length;
  return (
    <article className="wr-card of-tidy">
      <div className="of-tidy-head"><small>Clean-up, one time only</small><h3>{list.length === 1 ? "One place to close" : `${list.length} places to close`}</h3>
        <p>They stand too close to your others and take their guests. Without them you keep more. New plans now count this, so this list never comes back.</p></div>
      {(all ? streets : streets.slice(0, FEW)).map((x) => {
        const go = x.mine.filter((y) => !stay.includes(y.id)), kind = x.cafe ? "café" : "restaurant", shown = seen === x.key;
        return (
          <section key={x.key} className="of-tidy-street">
            <button className="wr-row" aria-expanded={shown} onClick={() => setSeen(shown ? null : x.key)}>
              <span className="wr-mid"><b>{CITIES[x.city].flag} {x.name}</b><small>{go.length ? `Close ${go.length} of your ${plural(x.here, kind)}` : `Keep all ${plural(x.here, kind)}`}</small></span>
              {go.length > 0 && <span className="of-tidy-gain"><b className="pos">{signedShort(brings(go))}</b><small>a week</small></span>}<Icon name={shown ? "minus" : "plus"} size={17} className="muted" />
            </button>
            <div className="of-tidy-dots" aria-hidden>{Array.from({ length: x.here }, (_, i) => <i key={i} className={i >= x.here - go.length ? "go" : ""}><Icon name={x.cafe ? "cup" : "dining"} size={15} /></i>)}</div>
            {shown && x.mine.map((y) => {
              const p = at(y)!, on = !stay.includes(y.id);
              return (
                <div key={y.id} className="wr-row of-tidy-one">
                  <button className={`of-tidy-tick ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={`Close ${p.name}`} onClick={() => flip([y.id], on)}>{on && <Icon name="check" size={17} />}</button>
                  <button className="wr-mid" onClick={() => open(y.kind === "cafe" ? { kind: "shop", shopId: y.id } : { kind: "restaurant", restaurantId: y.id })}><b>{p.address}</b>
                    <small>{y.own < 0 ? `Loses ${usd0(-y.own)} a week` : `Earns ${usd0(y.own)} a week`}{y.takes > 0 ? `, costs your others ${usd0(y.takes)}` : ""}</small></button>
                  <b className="pos">{signedShort(y.takes - y.own)}</b>
                </div>
              );
            })}
          </section>
        );
      })}
      {streets.length > FEW && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Fewer streets" : `All ${streets.length} streets`}</Fold>}
      <div className="of-tidy-end">
        <button className="btn primary" disabled={!n} onClick={() => answer(closing.map((x) => x.id), `Close ${plural(n, "place")} for good?`)}>{n ? `Close ${plural(n, "place")}` : "Nothing chosen to close"}{n > 0 && <span className="btn-sub">About {brief(brings(closing))} more a week, and {brief(back)} back now</span>}</button>
        <button className="mini" onClick={() => answer([], "Keep them all? This list does not come back.")}>Keep them all</button>
      </div>
    </article>
  );
}
