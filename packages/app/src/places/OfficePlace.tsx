import { CITIES, MACHINES, type Shop } from "@b2b/engine";
import { useApp, type Department } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { DeskTab } from "../tabs/DeskTab";
import { FinanceTab } from "../tabs/FinanceTab";
import { Stepper, TeamCard } from "../components/ShopCards";
import { pct, stars, usd0 } from "../lib/format";

const DEPTS: { id: Department; label: string; icon: string }[] = [
  { id: "desk", label: "CEO Desk", icon: "🗂️" },
  { id: "finance", label: "Finance", icon: "📊" },
  { id: "marketing", label: "Marketing", icon: "📣" },
  { id: "hr", label: "HR", icon: "👥" },
];

export function OfficePlace({ dept }: { dept: Department }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  return (
    <PlaceFrame title="Head office" subtitle={`${game.companyName} · ${CITIES[game.startCity].name}`} icon="🏢">
      <div className="dept-tabs">
        {DEPTS.map((d) => (
          <button key={d.id} className={dept === d.id ? "on" : ""} onClick={() => open({ kind: "office", dept: d.id })}>
            <span aria-hidden>{d.icon}</span>{d.label}
            {d.id === "desk" && game.pendingEvents.length > 0 && <i className="dot-badge">{game.pendingEvents.length}</i>}
          </button>
        ))}
      </div>
      {dept === "desk" && <DeskTab />}
      {dept === "finance" && <FinanceTab />}
      {dept === "marketing" && <MarketingDept />}
      {dept === "hr" && <HrDept />}
    </PlaceFrame>
  );
}

function MarketingDept() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const shops = Object.values(game.shops);
  const budgetOf = (s: Shop) => {
    const q = [...pending].reverse().find((d) => d.type === "setMarketing" && d.shopId === s.id);
    return q && q.type === "setMarketing" ? q.perWeek : s.marketingPerWeek;
  };
  const total = shops.reduce((a, s) => a + budgetOf(s), 0);
  return (
    <section className="stack">
      <div className="card">
        <div className="row between"><strong>Marketing budget</strong><span>{usd0(total)}/wk</span></div>
        <p className="tiny muted">Local marketing raises how many people in the district know your café — and how fast. Brand campaigns across cities arrive with the chain update (M3).</p>
      </div>
      {shops.length === 0 && <p className="small muted">Open a café first.</p>}
      {shops.map((s) => (
        <div key={s.id} className="card">
          <div className="row between"><strong>{s.name.replace(`${game.companyName} · `, "")}</strong><span className="tiny muted">{game.districts[s.districtId]?.name}</span></div>
          <div className="row between small"><span className="muted">Known locally</span><span>{pct(s.awareness)}</span></div>
          <div className="row between small"><span className="muted">Rating</span><span>{s.rating.toFixed(2)} {stars(s.rating)}</span></div>
          <div className="row between small"><span>Budget / week</span>
            <Stepper value={budgetOf(s)} step={5_000} min={0} max={200_000} format={(v) => usd0(v)} onChange={(v) => queue({ type: "setMarketing", shopId: s.id, perWeek: v })} />
          </div>
        </div>
      ))}
    </section>
  );
}

function HrDept() {
  const game = useApp((s) => s.game)!;
  const shops = Object.values(game.shops);
  const staff = shops.flatMap((s) => s.staff);
  const avgMood = staff.length ? staff.reduce((a, b) => a + b.morale, 0) / staff.length : 0;
  const wageBill = staff.reduce((a, b) => a + b.hourlyWage * b.hoursPerWeek, 0);
  return (
    <section className="stack">
      <div className="card">
        <strong>Workforce</strong>
        <div className="row between small"><span className="muted">Employees</span><span>{staff.length}</span></div>
        <div className="row between small"><span className="muted">Average mood</span><span>{pct(avgMood)}</span></div>
        <div className="row between small"><span className="muted">Gross wages / week</span><span>{usd0(Math.round(wageBill))}</span></div>
      </div>
      {shops.map((s) => (
        <div key={s.id} className="stack">
          <h3>{s.name.replace(`${game.companyName} · `, "")} <span className="tiny muted">· {MACHINES[s.machine].label}</span></h3>
          <TeamCard shop={s} />
        </div>
      ))}
    </section>
  );
}
