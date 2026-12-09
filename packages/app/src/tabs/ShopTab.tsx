import { BEAN_TIERS, CITIES, DECOR, MACHINES, MENU, MENU_IDS, refPrice, type BeanTier, type Decision, type MenuItemId } from "@b2b/engine";
import { IsoShop } from "@b2b/art";
import { useApp } from "../store";
import { pct, usd, stars, streetOf } from "../lib/format";
import { ManagerCard, OperationsCard, TeamCard } from "../components/ShopCards";
import { InteriorView } from "../components/InteriorView";
import { ShopHealth } from "../components/ShopHealth";

export function ShopTab({ shopId }: { shopId?: string } = {}) {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const act = useApp((s) => s.act);
  const setTab = useApp((s) => s.setTab);
  const selectedId = useApp((s) => s.selectedShopId);
  const selectShop = useApp((s) => s.selectShop);
  const shops = Object.values(game.shops);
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

  return (
    <section className="stack">
      <div className="row between">
        <span className="small muted">{shop.address} · {game.districts[shop.districtId]?.name} · {shop.sizeM2} m²</span>
        <span className="badge">{shop.status === "open" ? "OPEN" : `OPENS IN ${shop.weeksUntilOpen + 1} WK`}</span>
      </div>
      <div className="interior-wrap"><InteriorView shop={shop} /></div>

      {last && (
        <div className="card">
          <div className="kpi-grid">
            <div><span>{Math.round(last.visits / 7)}</span><small>guests/day</small></div>
            <div><span>{shop.rating.toFixed(2)}</span><small>{stars(shop.rating)}</small></div>
            <div><span>{pct(shop.awareness)}</span><small>known locally</small></div>
            <div><span>{pct(last.utilization)}</span><small>peak busy</small></div>
          </div>
        </div>
      )}

      <ShopHealth game={game} shop={shop} />
      <ManagerCard shop={shop} />

      <div className={`card ${managed ? "managed" : ""}`}>
        <strong>Menu & prices</strong>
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
              <button className="step" disabled={!on || managed} onClick={() => queue({ type: "setPrice", shopId: shop.id, item: id, price: Math.max(Math.round(ref * 0.2), price - 10) })}>−</button>
              <span className="price">{usd(price)}</span>
              <button className="step" disabled={!on || managed} onClick={() => queue({ type: "setPrice", shopId: shop.id, item: id, price: Math.min(ref * 4, price + 10) })}>+</button>
            </div>
          );
        })}
      </div>

      <div className={`card ${managed ? "managed" : ""}`}>
        <strong>Beans</strong>
        <div className="seg">
          {(Object.keys(BEAN_TIERS) as BeanTier[]).map((t) => (
            <button key={t} disabled={managed} className={bean === t ? "on" : ""} onClick={() => queue({ type: "setBeanTier", shopId: shop.id, tier: t })}>
              {BEAN_TIERS[t].label}<small>${BEAN_TIERS[t].costPerKg}/kg</small>
            </button>
          ))}
        </div>
      </div>

      <TeamCard shop={shop} />
      <OperationsCard shop={shop} />

      <div className="card">
        <strong>Equipment</strong>
        <div className="row between small"><span>Machine</span><span className="muted">{MACHINES[shop.machine].label} · {MACHINES[shop.machine].drinksPerHour} drinks/h</span></div>
        <div className="row between small"><span>Interior</span><span className="muted">{DECOR[shop.decor].label} · {shop.seats} seats</span></div>
        {shop.machine < 3 && (
          <button className="btn ghost" onClick={() => act({ type: "upgradeMachine", shopId: shop.id, tier: (shop.machine + 1) as 2 | 3 })}>
            Upgrade to {MACHINES[(shop.machine + 1) as 2 | 3].label} · {usd(Math.round(MACHINES[(shop.machine + 1) as 2 | 3].cost * Math.sqrt(city.constructionIndex)) * 100)}
          </button>
        )}
      </div>
    </section>
  );
}
