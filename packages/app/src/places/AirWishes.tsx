import { useMemo, useState } from "react";
import { USUAL_OIL, AIR_STYLES, CITIES, airPlan, buildWeeks, fuelNow, groupMoney, kmBetween, routeName, usualFare, type AirState, type PlaneWish } from "@b2b/engine";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { Ends, paidBack, planeCount } from "./AirPlace";
import { Head, Item, plural, signed, usdShort } from "./parts";

const FEW = 5;
const sum = (list: PlaneWish[], f: (x: PlaneWish) => number) => list.reduce((c, x) => c + f(x), 0);

/** All routes in one go: which full ones want more planes, and where your own ticket price is wrong. One tap per answer, no route by route. */
export function AirWishes({ a }: { a: AirState }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), plan = useMemo(() => airPlan(game), [game]), money = groupMoney(game);
  const [flips, setFlips] = useState<Record<string, boolean>>({}), [all, setAll] = useState(false);
  // Chosen beforehand: what pays well, as far as the money goes.
  const start = useMemo(() => {
    const out = new Set<string>();
    let left = money;
    for (const x of plan.planes) if (x.good && x.cost <= left) { out.add(x.route.id); left -= x.cost; }
    return out;
  }, [plan, money]);
  const on = (x: PlaneWish) => flips[x.route.id] ?? start.has(x.route.id), chosen = plan.planes.filter(on), cost = sum(chosen, (x) => x.cost), n = sum(chosen, (x) => x.n);
  const shown = all ? plan.planes : plan.planes.slice(0, FEW), full = plan.planes.length + plan.enough.length + plan.coming.length + plan.packed.length, short = cost - money;
  const wait = chosen.length ? Math.min(...chosen.map((x) => buildWeeks(game, x.route.plane, 1)[0])) : 0, dear = Math.abs(fuelNow(game) / USUAL_OIL - 1) > 0.1;
  const enough = plan.enough.length, rooms = [...new Set(plan.packed.map((x) => CITIES[x.city].name))];
  const rest = [
    plan.coming.length > 0 && `${plural(plan.coming.length, "full route")} ${plan.coming.length === 1 ? "waits" : "wait"} for planes that are being built.`,
    enough > 0 && (enough === full ? "One more plane would earn too little there." : `${plan.planes.length ? plural(enough, "other route") : plural(enough, "route")} ${enough === 1 ? "is" : "are"} full too, but one more plane earns too little there.`),
    rooms.length > 0 && `${plural(plan.packed.length, "full route")} must wait: no room for more take-offs in ${rooms.join(" and ")}.`,
  ].filter(Boolean).join(" ");
  const why = !n ? (plan.planes.every((x) => x.cost > money) ? `You have ${usdShort(money)}` : "Tap the box in front of it")
    : short > 0 ? `You are ${usdShort(short)} short` : `${signed(sum(chosen, (x) => x.week))} a week, the first in ${plural(wait, "week")}`;
  const fare = (r: PlaneWish["route"], price: number) => `$${Math.round(usualFare(kmBetween(r.a, r.b)) * AIR_STYLES[a.style].fare * price).toLocaleString("en-US")}`;
  const order = () => { if (act({ type: "addPlanes", list: chosen.map((x) => ({ routeId: x.route.id, n: x.n })) })) setFlips({}); };
  const one = plan.tickets.length === 1;
  return (
    <>
      {plan.planes.length > 0 && (
        <div className="card aw">
          <Head icon="up" tone="green" end={<small className="muted">{plural(full, "full route")}</small>}>Room for more planes</Head>
          <div className="lines">
            {shown.map((x) => (
              <div key={x.route.id} className="line aw-row">
                <button className="aw-tick" role="checkbox" aria-checked={on(x)} aria-label={`More planes for ${routeName(x.route)}`} onClick={() => setFlips({ ...flips, [x.route.id]: !on(x) })}><i>{on(x) && <Icon name="check" size={16} />}</i></button>
                <button className="plain line grow" onClick={() => open({ kind: "airRoute", routeId: x.route.id })}>
                  <Ends a={x.route.a} b={x.route.b} />
                  <span className="grow"><b>{routeName(x.route)}</b><small className="muted">+{planeCount(x.n, x.route.plane)}, {usdShort(x.cost)}</small></span>
                  <span className="right"><b className="pos">{signed(x.week)}</b><small className={x.good ? "pos" : "muted"}>{paidBack(x.back)}</small></span>
                </button>
              </div>
            ))}
          </div>
          {plan.planes.length > FEW && <button className="btn small ghost" onClick={() => setAll(!all)}>{all ? "Only the best" : `All ${plan.planes.length} routes`}</button>}
          <button className="btn primary block" disabled={!n || short > 0} onClick={order}>{n ? `Order ${plural(n, "plane")} for ${usdShort(cost)}` : "Choose a route"}<span className="btn-sub">{why}</span></button>
          <p className="tiny muted">{dear ? `With fuel at its usual price, because a plane flies for 25 years.${n ? ` With the price of today it is ${signed(sum(chosen, (x) => x.today))} a week.` : ""}` : "In an ordinary week, with the best ticket price."}{rest && ` ${rest}`}</p>
        </div>
      )}
      {!plan.planes.length && rest && <div className="card lines"><Item icon="check" tone="green" title={full === 1 ? "One route is full" : `${full} routes are full`} sub={rest} /></div>}
      {plan.tickets.length > 0 && (
        <div className="card aw">
          <Head icon="ticket" tone="gold" end={<b className="pos">{signed(plan.tickets.reduce((c, x) => c + x.week, 0))}</b>}>A better ticket price</Head>
          <div className="lines">
            {plan.tickets.map((x) => <Item key={x.route.id} pic={<Ends a={x.route.a} b={x.route.b} />} title={routeName(x.route)} sub={`${fare(x.route, x.price)} instead of ${fare(x.route, x.route.price)}`} right={<span className="pos">{signed(x.week)}</span>} note="a week" onClick={() => open({ kind: "airRoute", routeId: x.route.id })} />)}
          </div>
          <button className="btn block" onClick={() => act({ type: "bestTickets", routes: plan.tickets.map((x) => x.route.id) })}>{one ? "Ask this price" : `Ask these ${plan.tickets.length} prices`}<span className="btn-sub">It costs nothing</span></button>
          <p className="tiny muted">You set {one ? "this price" : "these prices"} yourself{a.boss ? `, so ${a.boss.name.split(" ")[0]} leaves ${one ? "it" : "them"} alone` : ""}.</p>
        </div>
      )}
    </>
  );
}
