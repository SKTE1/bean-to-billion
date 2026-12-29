import { Step } from "../ui/Step";
import { useState } from "react";
import { BEAN_TIERS, CITIES, DECOR, MACHINES, MENU, MENU_IDS, insideStyle, outsideStyle, refPrice, staffGap, staffHours, whoDoes, type BeanTier, type Decision, type MachineTier, type MenuItemId } from "@b2b/engine";
import { IsoShop } from "@b2b/art";
import { useApp } from "../store";
import { pct, usd, usd0 } from "../lib/format";
import { ManagerCard, OperationsCard, TeamCard } from "../components/ShopCards";
import { Stage } from "../components/Stage";
import { MachineGrid } from "../components/StylePicker";
import { artUrl } from "../ui/Art";
import { useTheme } from "../lib/settings";
import { Icon } from "../ui/Icon";
import { RoomWorks } from "../components/RoomWorks";
import { ShopHealth } from "../components/ShopHealth";
import { Rosa, useLooked } from "../components/Coach";

export function ShopTab({ shopId }: { shopId?: string } = {}) {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const act = useApp((s) => s.act);
  const setTab = useApp((s) => s.setTab);
  const selectedId = useApp((s) => s.selectedShopId);
  const open = useApp((s) => s.open);
  const theme = useTheme();
  const [swap, setSwap] = useState(false);
  const [machine, setMachine] = useState<MachineTier | null>(null);
  const shops = Object.values(game.shops);
  const first = useLooked(Object.values(game.shops)[0]?.status === "open");
  const shop = (shopId && game.shops[shopId]) || (selectedId && game.shops[selectedId]) || shops[0];

  if (!shop) {
    return (
      <section className="stack center">
        <h2>No café yet</h2>
        <IsoShop width={200} />
        <button className="btn primary" onClick={() => setTab("city")}>Find a location</button>
      </section>
    );
  }

  const city = CITIES[shop.city];
  const last = shop.history.at(-1);
  const priceOf = (item: MenuItemId) => {
    const q = pending.find((d): d is Extract<Decision, { type: "setPrice" }> => d.type === "setPrice" && d.shopId === shop.id && d.item === item);
    return q ? q.price : shop.menu[item].price;
  };
  const enabledOf = (item: MenuItemId) => {
    const q = pending.find((d): d is Extract<Decision, { type: "setMenuItem" }> => d.type === "setMenuItem" && d.shopId === shop.id && d.item === item);
    return q ? q.enabled : shop.menu[item].enabled;
  };
  const beanQ = pending.find((d): d is Extract<Decision, { type: "setBeanTier" }> => d.type === "setBeanTier" && d.shopId === shop.id);
  const bean = beanQ ? beanQ.tier : shop.beanTier;
  const managed = !!shop.manager && shop.followTemplate;

  const look = shop.look ?? { outside: "classic", inside: "classic" }, isOpen = shop.status === "open";
  const baristas = Math.max(1, Math.min(4, Math.round(staffHours(shop) / (shop.hoursPerDay * 7))));
  const machinePrice = (t: MachineTier) => Math.round(MACHINES[t].cost * Math.sqrt(city.constructionIndex)) * 100;
  const wanted = machine ?? shop.machine;
  // Nobody behind the bar is the first thing to solve.
  const [short] = useState(() => whoDoes(game, shop, "hiring") === "you" && staffGap(shop) > 8);

  return (
    <section className="stack cafe-page">
      <div className="room">
        <Stage still={`cafe-in-${look.inside}`} scene={{ kind: "inside", city: shop.city, look: look.inside, seats: shop.seats, machine: shop.machine, decor: shop.decor, baristas: isOpen ? baristas : 0, guests: isOpen && last ? Math.max(1, Math.round(shop.seats * Math.min(1, last.utilization) * 0.75)) : 0 }} />
        <div className="room-bar"><span className={`state ${isOpen ? "" : "wait"}`}>{isOpen ? "Open" : shop.weeksUntilOpen < 1 ? "Opens this week" : `Opens in ${shop.weeksUntilOpen} week${shop.weeksUntilOpen === 1 ? "" : "s"}`}</span>{isOpen && <button onClick={() => open({ kind: "restyle", shopId: shop.id })}><Icon name="brush" size={16} />New look</button>}</div>
      </div>
      {last && (
        <div className="card cafe-kpis" style={{ display: "grid" }}>
          <div><b>{Math.round(last.visits / 7)}</b><small>guests a day</small></div>
          <div><b>{shop.rating.toFixed(1)}</b><small>stars of 5</small></div>
          <div><b>{pct(shop.awareness)}</b><small>know you</small></div>
          <div><b>{pct(last.utilization)}</b><small>full at peak</small></div>
        </div>
      )}

      {first && <Rosa>This is your café from the inside. The card below tells you <b>why it earns or loses money</b>. The prices are fine as they are, you can play with them later.</Rosa>}
      {short && <TeamCard shop={shop} />}
      <ShopHealth game={game} shop={shop} />

      <div className={`card ${managed ? "managed" : ""}`}>
        <span className="card-head"><Icon name="price" size={17} />Menu and prices</span>
        <p className="tiny muted">{game.executives?.cmo ? `Prices and menu are set by ${game.executives.cmo.name} (CMO) against local rivals.` : managed ? `Set by chain standards (${game.template.priceStrategy} pricing) — ${shop.manager!.name} fine-tunes them on traffic.` : "City norm in brackets. Changes apply when you press Next Week."}</p>
        {MENU_IDS.map((id) => {
          const price = priceOf(id);
          const on = enabledOf(id);
          const ref = refPrice(city, id);
          return (
            <div key={id} className={`menu-row ${on ? "" : "off"}`}>
              <label className="row grow">
                <input type="checkbox" checked={on} disabled={managed} onChange={(e) => queue({ type: "setMenuItem", shopId: shop.id, item: id, enabled: e.target.checked })} />
                <span>{MENU[id].label}</span>
              </label>
              <span className="tiny muted">({usd(ref)})</span>
              <Step disabled={!on || managed} onStep={() => queue({ type: "setPrice", shopId: shop.id, item: id, price: Math.max(Math.round(ref * 0.2), price - 10) })}>−</Step>
              <span className="price">{usd(price)}</span>
              <Step disabled={!on || managed} onStep={() => queue({ type: "setPrice", shopId: shop.id, item: id, price: Math.min(ref * 4, price + 10) })}>+</Step>
            </div>
          );
        })}
      </div>

      <div className={`card ${managed ? "managed" : ""}`}>
        <span className="card-head"><Icon name="beans" size={17} />Beans</span>
        <div className="tiers three">
          {(Object.keys(BEAN_TIERS) as BeanTier[]).map((t) => (
            <button key={t} disabled={managed} className={bean === t ? "on" : ""} onClick={() => queue({ type: "setBeanTier", shopId: shop.id, tier: t })}>
              <b>{BEAN_TIERS[t].label}</b><small>${BEAN_TIERS[t].costPerKg} a kilo</small>
            </button>
          ))}
        </div>
      </div>

      {!short && <TeamCard shop={shop} />}
      <ManagerCard shop={shop} />
      <OperationsCard shop={shop} />

      <div className="card">
        <span className="card-head"><Icon name="machine" size={17} />Machine and room</span>
        <div className="gear-row"><img src={artUrl(`machine-${shop.machine}`, theme)} alt="" /><div><b>{MACHINES[shop.machine].label}</b><p className="tiny muted">{MACHINES[shop.machine].drinksPerHour} drinks an hour · upkeep {usd0(MACHINES[shop.machine].maintenancePerWeek * city.constructionIndex * 100)} a week</p></div></div>
        <div className="row between small"><span className="muted">Outside</span><span>{outsideStyle(look.outside).label}</span></div>
        <div className="row between small"><span className="muted">Inside</span><span>{insideStyle(look.inside).label}, {DECOR[shop.decor].label.toLowerCase()}</span></div>
        <div className="row between small"><span className="muted">Room</span><span>{shop.seats} seats · {shop.sizeM2} m²</span></div>
        <button className="btn ghost" onClick={() => { setSwap(!swap); setMachine(null); }}>{swap ? "Keep this machine" : "Get another machine"}</button>
        {isOpen && <RoomWorks key={shop.id} shop={shop} />}
      </div>
      {swap && <><MachineGrid value={wanted} now={shop.machine} price={machinePrice} onPick={setMachine} />
        <button className="btn primary" disabled={wanted === shop.machine} onClick={() => { if (act({ type: "upgradeMachine", shopId: shop.id, tier: wanted })) { setSwap(false); setMachine(null); } }}>{wanted === shop.machine ? "Choose a machine" : `Install the ${MACHINES[wanted].label} · ${usd0(machinePrice(wanted))}`}</button></>}
    </section>
  );
}
