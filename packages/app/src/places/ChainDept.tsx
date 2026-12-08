import { BEAN_TIERS, MENU, MENU_IDS, STRATEGY_MULT, type BeanTier, type PriceStrategy } from "@b2b/engine";
import { useApp } from "../store";
import { Stepper, Toggle } from "../components/ShopCards";
import { usd0 } from "../lib/format";

const STRATS: { id: PriceStrategy; label: string; note: string }[] = [
  { id: "budget", label: "Budget", note: "−10% vs city" },
  { id: "match", label: "Market", note: "city norm" },
  { id: "premium", label: "Premium", note: "+15% vs city" },
];

/** Chain standards: what every managed café applies each week. */
export function ChainDept() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const t = game.template;
  const shops = Object.values(game.shops);
  const managed = shops.filter((s) => s.manager && s.followTemplate);
  const set = (p: Parameters<typeof act>[0] extends infer D ? D extends { type: "setTemplate"; template: infer T } ? T : never : never) =>
    act({ type: "setTemplate", template: p });

  return (
    <section className="stack">
      <div className="card">
        <strong>Chain standards</strong>
        <p className="tiny muted">Cafés with a manager who follows the standards apply these every week. {managed.length} of {shops.length} cafés follow them.</p>
      </div>

      <div className="card">
        <strong>Pricing strategy</strong>
        <div className="seg">
          {STRATS.map((s) => (
            <button key={s.id} className={t.priceStrategy === s.id ? "on" : ""} onClick={() => set({ priceStrategy: s.id })}>{s.label}<small>{s.note}</small></button>
          ))}
        </div>
        <p className="tiny muted">Managers start at {Math.round(STRATEGY_MULT[t.priceStrategy] * 100)}% of local prices and nudge up when queues form, down when it's quiet.</p>
      </div>

      <div className="card">
        <strong>Beans</strong>
        <div className="seg">
          {(Object.keys(BEAN_TIERS) as BeanTier[]).map((b) => (
            <button key={b} className={t.beanTier === b ? "on" : ""} onClick={() => set({ beanTier: b })}>{BEAN_TIERS[b].label}<small>${BEAN_TIERS[b].costPerKg}/kg</small></button>
          ))}
        </div>
      </div>

      <div className="card">
        <strong>Menu</strong>
        {MENU_IDS.map((id) => (
          <div key={id} className="row between small"><span>{MENU[id].label}</span><Toggle on={t.menu[id]} onChange={(v) => set({ menu: { ...t.menu, [id]: v } })} /></div>
        ))}
      </div>

      <div className="card">
        <div className="row between small"><span>Opening hours / day</span>
          <Stepper value={t.hoursPerDay} step={1} min={6} max={18} format={(v) => `${v}h`} onChange={(v) => set({ hoursPerDay: v })} />
        </div>
        <div className="row between small"><span>Local marketing / café / week</span>
          <Stepper value={t.marketingPerWeek} step={5_000} min={0} max={200_000} format={(v) => usd0(v)} onChange={(v) => set({ marketingPerWeek: v })} />
        </div>
      </div>

      <div className="card">
        <strong>Cafés</strong>
        {shops.length === 0 && <p className="small muted">No cafés yet.</p>}
        {shops.map((s) => (
          <button key={s.id} className="menu-item" onClick={() => open({ kind: "shop", shopId: s.id })}>
            <span className="menu-icon">☕</span>
            <span className="grow left"><b>{s.name.replace(`${game.companyName} · `, "")}</b>
              <small className="muted block">{s.manager ? `${s.manager.name} · ${s.followTemplate ? "follows standards" : "own rules"}` : "no manager — you run it"}</small></span>
            <span className="chev">›</span>
          </button>
        ))}
      </div>
    </section>
  );
}
