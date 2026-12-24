import { MACHINES } from "@b2b/engine";
import { useApp } from "../../store";
import { TeamCard } from "../../components/ShopCards";
import { pct, usd0 } from "../../lib/format";

export function HrDept() {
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
        <p className="tiny muted">Your HR team attracts more and better applicants and keeps people happier.</p>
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
