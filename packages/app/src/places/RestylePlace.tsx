import { useState } from "react";
import { groupMoney } from "@b2b/engine";
import { FRESH_WEEKS, INSIDE, OUTSIDE, RESTYLE_WEEKS, restyleCost, type CafeLook } from "@b2b/engine";
import { useApp } from "../store";
import { usd0 } from "../lib/format";
import { PlaceFrame } from "../components/PlaceFrame";
import { StyleGrid } from "../components/StylePicker";
import { Stage } from "../components/Stage";
import { BuildShow } from "../components/BuildShow";

/** Change how an existing café looks. */
export function RestylePlace({ shopId }: { shopId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), shop = game.shops[shopId];
  const now: CafeLook = shop?.look ?? { outside: "classic", inside: "classic" }, [look, setLook] = useState<CafeLook>(now), [side, setSide] = useState<"out" | "in">("out"), [built, setBuilt] = useState(false);
  if (!shop) return null;
  const back = () => open({ kind: "shop", shopId }), name = shop.name.replace(`${game.companyName} · `, ""), cost = restyleCost(shop, look), cash = groupMoney(game), kind = game.districts[shop.districtId]!.kind;
  const inside = { kind: "inside" as const, city: shop.city, look: look.inside, seats: shop.seats, machine: shop.machine, decor: shop.decor, baristas: 2, guests: Math.round(shop.seats * 0.5) }, outside = { kind: "outside" as const, city: shop.city, look: look.outside };
  if (built) return <BuildShow scene={side === "in" ? inside : outside} name={name} title="A new look" button="Back to your café" note="It is quiet for a week, then people come and see." onDone={back} />;
  return (
    <PlaceFrame title="A new look" subtitle={name} icon="brush" onBack={back} hero={<Stage scene={side === "in" ? inside : outside} still={`cafe-${side}-${side === "in" ? look.inside : look.outside}`} />}
      footer={<button className="btn primary" disabled={cost <= 0 || cash < cost} onClick={() => { if (act({ type: "restyle", shopId, look })) setBuilt(true); }}>
        {cost <= 0 ? "Choose something new" : cash < cost ? `${usd0(cost - cash)} short` : `Start the works · ${usd0(cost)}`}<span className="btn-sub">{cost <= 0 ? "Outside, inside, or both" : `${RESTYLE_WEEKS} week with half the guests, then ${FRESH_WEEKS} weeks a little busier`}</span></button>}>
      <div className="stack">
        <div className="tiers two"><button className={side === "out" ? "on" : ""} onClick={() => setSide("out")}><b>Outside</b></button><button className={side === "in" ? "on" : ""} onClick={() => setSide("in")}><b>Inside</b></button></div>
        {side === "out" ? <StyleGrid styles={OUTSIDE} side="out" kind={kind} value={look.outside} now={now.outside} price={(s) => restyleCost(shop, { outside: s.id })} onPick={(o) => setLook({ ...look, outside: o })} />
          : <StyleGrid styles={INSIDE} side="in" kind={kind} value={look.inside} now={now.inside} price={(s) => restyleCost(shop, { inside: s.id })} onPick={(i) => setLook({ ...look, inside: i })} />}
      </div>
    </PlaceFrame>
  );
}
