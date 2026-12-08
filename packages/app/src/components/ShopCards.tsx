import { useState } from "react";
import { CITIES, requiredStaffHours, staffHours, type Decision, type Shop, type ShopPolicy } from "@b2b/engine";
import { useApp } from "../store";
import { usd, usd0 } from "../lib/format";

/** Value of a field taking queued decisions into account. */
function usePendingValue<T>(match: (d: Decision) => T | undefined, current: T): T {
  const pending = useApp((s) => s.pending);
  for (let i = pending.length - 1; i >= 0; i--) {
    const v = match(pending[i]!);
    if (v !== undefined) return v;
  }
  return current;
}

export function Stepper({ value, onChange, step, min, max, format = String }: {
  value: number; onChange: (v: number) => void; step: number; min: number; max: number; format?: (v: number) => string;
}) {
  return (
    <div className="row">
      <button className="step" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <span className="price">{format(value)}</span>
      <button className="step" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button className={`toggle ${on ? "on" : ""}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><span /></button>;
}

export function TeamCard({ shop }: { shop: Shop }) {
  const game = useApp((s) => s.game)!;
  const queue = useApp((s) => s.queue);
  const pending = useApp((s) => s.pending);
  const [hiring, setHiring] = useState(false);
  const city = CITIES[shop.city];
  const founder = usePendingValue((d) => (d.type === "setFounderHours" && d.shopId === shop.id ? d.hours : undefined), shop.founderHours);
  const firing = new Set(pending.flatMap((d) => (d.type === "fire" && d.shopId === shop.id ? [d.baristaId] : [])));
  const hired = new Set(pending.flatMap((d) => (d.type === "hire" ? [d.applicantId] : [])));
  const applicants = game.applicants.filter((a) => a.city === shop.city).sort((a, b) => b.skill - a.skill);
  const founderElsewhere = Object.values(game.shops).some((s) => s.id !== shop.id && s.founderHours > 0);

  return (
    <div className="card">
      <div className="row between">
        <strong>Team</strong>
        <span className="tiny muted">{staffHours(shop)} / {requiredStaffHours(shop)} h needed</span>
      </div>

      <div className="row between small">
        <span>You (founder){founderElsewhere && founder === 0 ? <small className="muted"> · working elsewhere</small> : null}</span>
        <Stepper value={founder} step={5} min={0} max={60} format={(v) => `${v}h`}
          onChange={(v) => queue({ type: "setFounderHours", shopId: shop.id, hours: v })} />
      </div>

      {shop.staff.map((b) => (
        <div key={b.id} className={`staff-row ${firing.has(b.id) ? "off" : ""}`}>
          <div className="grow">
            <div className="small"><b>{b.name}</b></div>
            <div className="tiny muted">skill {Math.round(b.skill * 100)} · mood {Math.round(b.morale * 100)} · {b.hoursPerWeek}h · {usd(b.hourlyWage)}/h</div>
          </div>
          {firing.has(b.id)
            ? <span className="tiny muted">leaving</span>
            : <button className="mini" onClick={() => { if (confirm(`Let ${b.name} go? Two weeks' severance is paid.`)) queue({ type: "fire", shopId: shop.id, baristaId: b.id }); }}>Let go</button>}
        </div>
      ))}

      <button className="btn ghost" onClick={() => setHiring(!hiring)}>{hiring ? "Hide applicants" : `Hire barista (${applicants.length} applicants)`}</button>
      {hiring && applicants.map((a) => (
        <div key={a.id} className={`staff-row ${hired.has(a.id) ? "off" : ""}`}>
          <div className="grow">
            <div className="small"><b>{a.name}</b></div>
            <div className="tiny muted">skill {Math.round(a.skill * 100)} · asks {usd(Math.round(city.baristaWageHourly * a.wageAsk * 100))}/h · available {a.weeksLeft} wk</div>
          </div>
          {hired.has(a.id) ? <span className="tiny muted">hired</span> : (
            <>
              <button className="mini" onClick={() => queue({ type: "hire", shopId: shop.id, applicantId: a.id, hoursPerWeek: 20 })}>20h</button>
              <button className="mini dark" onClick={() => queue({ type: "hire", shopId: shop.id, applicantId: a.id, hoursPerWeek: 38 })}>38h</button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export function OperationsCard({ shop }: { shop: Shop }) {
  const queue = useApp((s) => s.queue);
  const hours = usePendingValue((d) => (d.type === "setHours" && d.shopId === shop.id ? d.hoursPerDay : undefined), shop.hoursPerDay);
  const mkt = usePendingValue((d) => (d.type === "setMarketing" && d.shopId === shop.id ? d.perWeek : undefined), shop.marketingPerWeek);
  const policy = usePendingValue<ShopPolicy>(
    (d) => (d.type === "setPolicy" && d.shopId === shop.id ? { ...shop.policy, ...d.policy } : undefined), shop.policy);
  const setPolicy = (p: Partial<ShopPolicy>) => queue({ type: "setPolicy", shopId: shop.id, policy: { ...policy, ...p } });

  return (
    <div className="card">
      <strong>Operations</strong>
      <div className="row between small"><span>Opening hours / day</span>
        <Stepper value={hours} step={1} min={6} max={18} format={(v) => `${v}h`} onChange={(v) => queue({ type: "setHours", shopId: shop.id, hoursPerDay: v })} />
      </div>
      <div className="row between small"><span>Local marketing / week</span>
        <Stepper value={mkt} step={5_000} min={0} max={200_000} format={(v) => usd0(v)} onChange={(v) => queue({ type: "setMarketing", shopId: shop.id, perWeek: v })} />
      </div>
      <div className="row between small"><span>Beans & cups stock</span>
        <Stepper value={policy.stockDays} step={1} min={2} max={21} format={(v) => `${v} days`} onChange={(v) => setPolicy({ stockDays: v })} />
      </div>
      <div className="row between small"><span>Auto-hire to cover hours</span><Toggle on={policy.autoStaff} onChange={(v) => setPolicy({ autoStaff: v })} /></div>
      <div className="row between small"><span>Bake food to match demand</span><Toggle on={policy.autoFood} onChange={(v) => setPolicy({ autoFood: v })} /></div>
      {!policy.autoFood && (
        <div className="row between small"><span>Food prepared / day</span>
          <Stepper value={policy.foodPerDay} step={5} min={0} max={300} onChange={(v) => setPolicy({ foodPerDay: v })} />
        </div>
      )}
    </div>
  );
}
