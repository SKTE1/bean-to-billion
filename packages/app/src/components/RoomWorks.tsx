import { useState } from "react";
import { BUILDERS, DECOR, groupMoney, maxSeats, refitCost, type DecorTier, type Shop } from "@b2b/engine";
import { useApp } from "../store";
import { usd0 } from "../lib/format";

/** A finer finish and more seats for an open café. */
export function RoomWorks({ shop }: { shop: Shop }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [pick, setPick] = useState<{ decor?: DecorTier; seats?: number }>({});
  const decor = Math.max(shop.decor, pick.decor ?? 0) as DecorTier, room = Math.max(shop.seats, maxSeats(shop.sizeM2)), seats = Math.min(room, Math.max(shop.seats, pick.seats ?? 0));
  const cost = refitCost(shop, { decor, seats }), short = cost - groupMoney(game), busy = game.modifiers.some((m) => m.shopId === shop.id && m.label === BUILDERS);
  if (shop.decor === 3 && shop.seats >= room) return null;
  return (
    <div className="room-works">
      <div className="row between small"><b>Finish</b><span className="muted">finer pleases guests more</span></div>
      <div className="tiers">{([0, 1, 2, 3] as DecorTier[]).map((d) => <button key={d} className={d === decor ? "on" : ""} disabled={d < shop.decor} onClick={() => setPick({ ...pick, decor: d })}><b>{DECOR[d].label}</b><small>{d === shop.decor ? "now" : d < shop.decor ? "" : usd0(refitCost(shop, { decor: d }))}</small></button>)}</div>
      {room > shop.seats && <div className="row between small seats-row"><span><b>Seats</b><span className="muted"> room for {room}</span></span><span className="row"><button className="step" aria-label="Fewer seats" disabled={seats <= shop.seats} onClick={() => setPick({ ...pick, seats: seats - 1 })}>−</button><b className="price">{seats}</b><button className="step" aria-label="More seats" disabled={seats >= room} onClick={() => setPick({ ...pick, seats: seats + 1 })}>+</button></span></div>}
      {busy ? <p className="tiny muted">The builders are at work here this week.</p>
        : cost > 0 && <button className="btn primary" disabled={short > 0} onClick={() => { if (act({ type: "refitShop", shopId: shop.id, decor, seats })) setPick({}); }}>{short > 0 ? `${usd0(short)} short` : `Start the works · ${usd0(cost)}`}<span className="btn-sub">One week with half the guests</span></button>}
    </div>
  );
}
