import { Step } from "../ui/Step";
import { useState } from "react";
import { CITIES, FOUNDER_MAX_HOURS, hiringPlan, requiredStaffHours, staffGap, staffHours, whoDoes, type Decision, type Shop, type ShopPolicy } from "@b2b/engine";
const WHO: Record<string, string> = { you: "you", manager: "the manager", chro: "your CHRO", cmo: "your CMO" };
import { useApp } from "../store";
import { usd, usd0 } from "../lib/format";
import { Icon } from "../ui/Icon";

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
      <Step disabled={value <= min} onStep={() => onChange(Math.max(min, value - step))}>−</Step>
      <span className="price">{format(value)}</span>
      <Step disabled={value >= max} onStep={() => onChange(Math.min(max, value + step))}>+</Step>
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button className={`toggle ${on ? "on" : ""}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><span /></button>;
}

export function TeamCard({ shop }: { shop: Shop }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const [hiring, setHiring] = useState(false);
  const city = CITIES[shop.city];
  const applicants = game.applicants.filter((a) => a.city === shop.city).sort((a, b) => b.skill - a.skill);
  // Your own hours: what you give one café, you take from another. Everything counts at once, so both pages always agree.
  const others = Object.values(game.shops).filter((x) => x.id !== shop.id && x.status !== "closed" && x.founderHours > 0), elsewhere = others.reduce((a, x) => a + x.founderHours, 0), left = Math.max(0, FOUNDER_MAX_HOURS - elsewhere - shop.founderHours);
  const hirer = whoDoes(game, shop, "hiring");
  const gap = staffGap(shop);
  const plan = hirer === "you" && gap > 0 ? hiringPlan(game, shop) : [], have = staffHours(shop), need = requiredStaffHours(shop);
  const hire = (...d: Decision[]) => {
    if (!act(...d)) return;
    const now = useApp.getState().game!.shops[shop.id]!, open = staffGap(now), who = now.staff.at(-1)!.name;
    useApp.setState({ toast: { text: `${d.length > 1 ? `${d.length} new baristas` : `${who} is hired`}. ${open > 0 ? `Still ${open} hours open.` : "All hours are filled."}`, tone: "good" } });
  };

  return (
    <div className="card">
      <div className="row between">
        <span className="card-head"><Icon name="team" size={17} />Team</span>
        <span className={`tiny ${gap > 0 ? "neg" : "pos"}`}><b>{have} of {need} hours filled</b></span>
      </div>
      <div className="meter thin" role="img" aria-label={gap > 0 ? `${gap} hours open` : "Enough people"}><span style={{ width: `${Math.min(100, (have / Math.max(1, need)) * 100)}%`, background: gap > 0 ? "var(--neg)" : "var(--pos)" }} /></div>

      <div className="row between small">
        <span>You <small className="muted">work for free</small></span>
        <Stepper value={shop.founderHours} step={5} min={0} max={shop.founderHours + left} format={(v) => `${v}h`}
          onChange={(v) => act({ type: "setFounderHours", shopId: shop.id, hours: v })} />
      </div>
      <p className="tiny muted">You have {FOUNDER_MAX_HOURS} hours a week for all your cafés: {shop.founderHours} here{others.slice(0, 2).map((x) => `, ${x.founderHours} at ${x.name.replace(`${game.companyName} · `, "")}`).join("")}{others.length > 2 ? `, ${others.slice(2).reduce((a, x) => a + x.founderHours, 0)} at others` : ""}, <b>{left} left</b>.{left === 0 && others.length > 0 ? " Take some away there to work more here." : ""}</p>

      {shop.staff.map((b) => (
        <div key={b.id} className="staff-row">
          <div className="grow">
            <div className="small"><b>{b.name}</b>{b.weeksEmployed === 0 && <span className="badge good" style={{ marginLeft: 6 }}>New</span>}</div>
            <div className="tiny muted">skill {Math.round(b.skill * 100)} · mood {Math.round(b.morale * 100)} · {b.hoursPerWeek}h · {usd(b.hourlyWage)}/h</div>
          </div>
          <button className="mini" onClick={() => { if (confirm(b.weeksEmployed === 0 ? `Let ${b.name} go? They did not start yet, so it costs nothing.` : `Let ${b.name} go? Two weeks' severance is paid now.`)) act({ type: "fire", shopId: shop.id, baristaId: b.id }); }}>Let go</button>
        </div>
      ))}

      <p className="tiny muted">{hirer === "you" ? "You do the hiring. Later a Café Manager can do it for you." : <>Hiring is done by <b>{WHO[hirer]}</b>.{gap > 0 ? ` ${gap}h open, filled at the start of next week.` : ""}</>}</p>
      {plan.length > 0 && (
        <button className="btn primary" onClick={() => hire(...plan)}>Hire {plan.length} to cover {gap}h<span className="btn-sub">best-value applicants right now</span></button>
      )}
      <button className="btn ghost" onClick={() => setHiring(!hiring)}>{hiring ? "Hide applicants" : `Hire barista (${applicants.length} applicants)`}</button>
      {hiring && applicants.map((a) => (
        <div key={a.id} className="staff-row">
          <div className="grow">
            <div className="small"><b>{a.name}</b></div>
            <div className="tiny muted">skill {Math.round(a.skill * 100)} · asks {usd(Math.round(city.baristaWageHourly * a.wageAsk * 100))}/h · available {a.weeksLeft} wk</div>
          </div>
          <button className="mini" onClick={() => hire({ type: "hire", shopId: shop.id, applicantId: a.id, hoursPerWeek: 20 })}>20h</button>
          <button className="mini dark" onClick={() => hire({ type: "hire", shopId: shop.id, applicantId: a.id, hoursPerWeek: 38 })}>38h</button>
        </div>
      ))}
    </div>
  );
}

export function ManagerCard({ shop }: { shop: Shop }) {
  const game = useApp((s) => s.game)!;
  const queue = useApp((s) => s.queue);
  const act = useApp((s) => s.act);
  const pending = useApp((s) => s.pending);
  const [open, setOpen] = useState(false);
  const city = CITIES[shop.city];
  const payroll = 1 + city.employerPayrollTax;
  const m = shop.manager;
  const follow = usePendingValue((d) => (d.type === "setFollowTemplate" && d.shopId === shop.id ? d.on : undefined), shop.followTemplate);
  const hiring = pending.find((d) => d.type === "hireManager" && d.shopId === shop.id);
  const leaving = pending.some((d) => d.type === "fireManager" && d.shopId === shop.id);
  const candidates = game.managerCandidates.filter((c) => c.city === shop.city).sort((a, b) => b.skill - a.skill);

  if (m) {
    return (
      <div className="card manager">
        <div className="row between"><span className="card-head"><Icon name="suit" size={17} />{m.name}</span><span className="tiny muted">Café Manager · skill {Math.round(m.skill * 100)}</span></div>
        <div className="row between small"><span className="muted">Salary</span><span>{usd0(Math.round(m.hourlyWage * 40 * payroll))}/wk incl. charges</span></div>
        <p className="tiny muted">Runs pricing, stock, staffing and small decisions; works 20 h behind the bar.</p>
        <div className="row between small"><span>Follow chain standards</span><Toggle on={follow} onChange={(v) => queue({ type: "setFollowTemplate", shopId: shop.id, on: v })} /></div>
        {leaving ? <span className="tiny muted">Leaving at the end of the week</span>
          : <button className="mini" onClick={() => { if (confirm(`Let ${m.name} go? Four weeks' notice pay is paid now.`)) act({ type: "fireManager", shopId: shop.id }); }}>Let go</button>}
      </div>
    );
  }
  return (
    <div className="card">
      <div className="row between"><span className="card-head"><Icon name="suit" size={17} />No manager</span><span className="tiny muted">you run this café yourself</span></div>
      <p className="tiny muted">A Café Manager takes over pricing, stock, staffing and small decisions, and applies your chain standards — so you can focus on growth.</p>
      {hiring ? <span className="small">Café Manager hired — starts next week.</span> : (
        <>
          <button className="btn ghost" onClick={() => setOpen(!open)}>{open ? "Hide candidates" : `See ${candidates.length} manager candidates`}</button>
          {open && candidates.map((c) => (
            <div key={c.id} className="staff-row">
              <div className="grow">
                <div className="small"><b>{c.name}</b>{c.star && <span className="badge" style={{ marginLeft: 6 }}>STAR</span>}</div>
                {c.bio && <div className="tiny muted">{c.bio}</div>}
                <div className="tiny muted">skill {Math.round(c.skill * 100)} · {usd0(Math.round(city.baristaWageHourly * c.wageAsk * 40 * payroll * 100))}/wk · available {c.weeksLeft} wk</div>
              </div>
              <button className="mini dark" onClick={() => queue({ type: "hireManager", shopId: shop.id, candidateId: c.id })}>Hire</button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export function OperationsCard({ shop }: { shop: Shop }) {
  const queue = useApp((s) => s.queue);
  const act = useApp((s) => s.act);
  const game = useApp((s) => s.game)!;
  const marketer = whoDoes(game, shop, "marketing");
  const restocker = whoDoes(game, shop, "restock");
  const managed = !!shop.manager && shop.followTemplate;
  const hours = usePendingValue((d) => (d.type === "setHours" && d.shopId === shop.id ? d.hoursPerDay : undefined), shop.hoursPerDay);
  const mkt = usePendingValue((d) => (d.type === "setMarketing" && d.shopId === shop.id ? d.perWeek : undefined), shop.marketingPerWeek);
  const policy = usePendingValue<ShopPolicy>(
    (d) => (d.type === "setPolicy" && d.shopId === shop.id ? { ...shop.policy, ...d.policy } : undefined), shop.policy);
  const setPolicy = (p: Partial<ShopPolicy>) => queue({ type: "setPolicy", shopId: shop.id, policy: { ...policy, ...p } });

  return (
    <div className="card">
      <span className="card-head"><Icon name="box" size={17} />Hours and supplies</span>
      {managed && <p className="tiny muted">Opening hours follow your chain standards.</p>}
      <div className={`row between small ${managed ? "off" : ""}`}><span>Opening hours / day</span>
        <Stepper value={hours} step={1} min={6} max={18} format={(v) => `${v}h`} onChange={(v) => queue({ type: "setHours", shopId: shop.id, hoursPerDay: v })} />
      </div>
      {marketer !== "you" && <p className="tiny muted">Marketing is set by {WHO[marketer]}.</p>}
      <div className={`row between small ${marketer !== "you" ? "off" : ""}`}><span>Local marketing / week</span>
        <Stepper value={mkt} step={5_000} min={0} max={200_000} format={(v) => usd0(v)} onChange={(v) => queue({ type: "setMarketing", shopId: shop.id, perWeek: v })} />
      </div>
      <strong className="small">Beans & cups</strong>
      {restocker !== "you"
        ? <p className="tiny muted">{shop.manager?.name ?? "The manager"} checks stock every day and reorders.</p>
        : <p className="tiny muted">Your standing order with the supplier, checked every evening; delivery the next morning.</p>}
      <div className={`row between small ${restocker !== "you" ? "off" : ""}`}><span>Reorder when below</span>
        <Stepper value={policy.reorderAt ?? 2} step={1} min={0} max={10} format={(v) => (v === 0 ? "never" : `${v} days`)} onChange={(v) => setPolicy({ reorderAt: v })} />
      </div>
      <div className={`row between small ${restocker !== "you" ? "off" : ""}`}><span>Order up to</span>
        <Stepper value={policy.stockDays} step={1} min={2} max={21} format={(v) => `${v} days`} onChange={(v) => setPolicy({ stockDays: v })} />
      </div>
      <div className="row between small"><span className="muted">On the shelf</span><span>{shop.lastDailyUsage.beansG > 0 ? `${Math.floor(shop.stock.beansG / shop.lastDailyUsage.beansG)} days` : "—"}</span>
        <button className="mini" onClick={() => act({ type: "orderStock", shopId: shop.id, days: policy.stockDays })}>Order now</button>
      </div>
      <div className="row between small"><span>Bake food to match demand</span><Toggle on={policy.autoFood} onChange={(v) => setPolicy({ autoFood: v })} /></div>
      {!policy.autoFood && (
        <div className="row between small"><span>Food prepared / day</span>
          <Stepper value={policy.foodPerDay} step={5} min={0} max={300} onChange={(v) => setPolicy({ foodPerDay: v })} />
        </div>
      )}
    </div>
  );
}
