import { whoDoes, urgentCount, CITIES, DEPARTMENTS, DEPARTMENT_IDS, MACHINES, departmentStaffCost, floorDeposit, floorRent, hasDept, hqCity, officeCities, officeIn, type CityId, type Shop } from "@b2b/engine";
import { useApp, type Department } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { DeskTab } from "../tabs/DeskTab";
import { FinanceTab } from "../tabs/FinanceTab";
import { ChainDept } from "./ChainDept";
import { MarketDept } from "./MarketDept";
import { GrowthDept } from "./GrowthDept";
import { CSuiteDept } from "./CSuiteDept";
import { ResearchDept } from "./ResearchDept";
import { SupplyDept } from "./SupplyDept";
import { OwnersDept } from "./OwnersDept";
import { FundsDept } from "./FundsDept";
import { Stepper, TeamCard } from "../components/ShopCards";
import { pct, stars, usd0 } from "../lib/format";

export function OfficePlace({ dept }: { dept: Department }) {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const here = officeIn(game, city);
  const floors = here?.floors.length ?? 0;
  const isHq = hqCity(game) === city;
  const tabs: { id: Department; label: string; icon: string; locked: boolean }[] = [
    { id: "desk", label: "CEO Desk", icon: "🗂️", locked: false },
    { id: "chain", label: "Chain", icon: "📋", locked: false },
    { id: "csuite", label: "C-suite", icon: "👔", locked: false },
    { id: "growth", label: "Growth", icon: "🚀", locked: false },
    { id: "rnd", label: "R&D", icon: "🧪", locked: false },
    { id: "supply", label: "Supply", icon: "🌱", locked: false },
    { id: "owners", label: "Owners", icon: "🏛️", locked: false },
    { id: "funds", label: "Funds", icon: "🏦", locked: false },
    { id: "market", label: "Rivals", icon: "🥊", locked: false },
    ...DEPARTMENT_IDS.map((d) => ({ id: d as Department, label: DEPARTMENTS[d].label, icon: DEPARTMENTS[d].icon, locked: !hasDept(game, d) })),
    { id: "floors", label: "Floors", icon: "🏢", locked: false },
  ];
  const current = tabs.find((t) => t.id === dept);
  const show: Department = current?.locked ? "floors" : dept;

  return (
    <PlaceFrame title={floors ? (isHq ? "Head office" : `${CITIES[city].name} office`) : "Office tower"}
      subtitle={floors ? `${here!.address} · ${floors} floor${floors > 1 ? "s" : ""} rented` : `Floors for rent in ${CITIES[city].name}'s business district`} icon="🏢">
      <div className="dept-tabs">
        {tabs.map((t) => (
          <button key={t.id} className={`${show === t.id ? "on" : ""} ${t.locked ? "locked" : ""}`} onClick={() => open({ kind: "office", dept: t.id })}>
            <span aria-hidden>{t.locked ? "🔒" : t.icon}</span>{t.label}
            {t.id === "desk" && game.pendingEvents.length + urgentCount(game) > 0 && <i className="dot-badge">{game.pendingEvents.length + urgentCount(game)}</i>}
            {t.id === "growth" && game.proposals.length > 0 && <i className="dot-badge">{game.proposals.length}</i>}
          </button>
        ))}
      </div>
      {show === "desk" && <DeskTab />}
      {show === "chain" && <ChainDept />}
      {show === "market" && <MarketDept />}
      {show === "growth" && <GrowthDept />}
      {show === "csuite" && <CSuiteDept />}
      {show === "rnd" && <ResearchDept />}
      {show === "supply" && <SupplyDept />}
      {show === "owners" && <OwnersDept />}
      {show === "funds" && <FundsDept />}
      {show === "finance" && <FinanceTab />}
      {show === "marketing" && <MarketingDept />}
      {show === "hr" && <HrDept />}
      {show === "floors" && <FloorsDept city={city} highlight={current?.locked ? dept : undefined} />}
    </PlaceFrame>
  );
}

function FloorsDept({ city, highlight }: { city: CityId; highlight?: Department }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const rent = floorRent(game, city);
  const deposit = floorDeposit(game, city);
  const here = officeIn(game, city);
  const hq = hqCity(game);
  const others = officeCities(game).filter((c) => c !== city);
  return (
    <section className="stack">
      <div className="card">
        <div className="row between"><strong>Office space in {CITIES[city].name}</strong>{here && <span className="badge">{hq === city ? "HEAD OFFICE" : "REGIONAL"}</span>}</div>
        <p className="tiny muted">You can open an office in every city you're in. Each department needs its own floor (150 m²) and a specialist. Marketing and HR help the cafés of their own city; one Finance team serves the whole company. Your first office becomes the head office. The deposit comes back when you give a floor up.</p>
        <div className="row between small"><span className="muted">Rent per floor</span><span>{usd0(rent)}/wk</span></div>
        <div className="row between small"><span className="muted">Deposit per floor</span><span>{usd0(deposit)}</span></div>
      </div>
      {here && hq !== city && <button className="mini" onClick={() => act({ type: "moveHq", city })}>Make {CITIES[city].name} the head office</button>}
      {DEPARTMENT_IDS.map((d) => {
        const rented = !!here?.floors.some((f) => f.dept === d);
        const elsewhere = !rented && DEPARTMENTS[d].scope === "company" ? officeCities(game).find((c) => officeIn(game, c)!.floors.some((f) => f.dept === d)) : undefined;
        const staff = departmentStaffCost(game, d, city);
        return (
          <div key={d} className={`card ${highlight === d ? "highlight" : ""}`}>
            <div className="row between"><strong>{DEPARTMENTS[d].icon} {DEPARTMENTS[d].label}</strong>{rented ? <span className="badge">RENTED</span> : elsewhere ? <span className="tiny muted">in {CITIES[elsewhere].name}</span> : <span className="tiny muted">{usd0(rent + staff)}/wk</span>}</div>
            <p className="small muted">{DEPARTMENTS[d].perk}</p>
            <div className="row between tiny muted"><span>Floor rent {usd0(rent)} + specialist {usd0(staff)} per week</span></div>
            {rented
              ? <button className="mini" onClick={() => { if (confirm(`Give up the ${DEPARTMENTS[d].label} floor in ${CITIES[city].name}? You lose its perks.`)) act({ type: "closeOfficeFloor", dept: d, city }); }}>Give up floor</button>
              : elsewhere ? <p className="tiny muted">Your {DEPARTMENTS[d].label} team in {CITIES[elsewhere].name} already covers every city.</p>
              : <button className="btn primary" onClick={() => act({ type: "rentOfficeFloor", dept: d, city })}>Rent a floor for {DEPARTMENTS[d].label}<span className="btn-sub">{usd0(deposit)} deposit now · {usd0(rent + staff)} per week</span></button>}
          </div>
        );
      })}
      {others.length > 0 && (
        <div className="card">
          <strong>Your other offices</strong>
          {others.map((c) => (
            <div key={c} className="row between small"><span>{CITIES[c].flag} {CITIES[c].name}{c === hq ? " · HQ" : ""}</span><span className="muted">{officeIn(game, c)!.floors.map((f) => DEPARTMENTS[f.dept].icon).join(" ")}</span></div>
          ))}
          <p className="tiny muted">Switch city with the pill at the bottom of the map to manage them.</p>
        </div>
      )}
    </section>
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
        <p className="tiny muted">Your marketing team makes every dollar work 25% harder. Your city brand (see Rivals) grows with marketing too.</p>
      </div>
      {shops.length === 0 && <p className="small muted">Open a café first.</p>}
      {shops.map((s) => (
        <div key={s.id} className="card">
          <div className="row between"><strong>{s.name.replace(`${game.companyName} · `, "")}</strong><span className="tiny muted">{game.districts[s.districtId]?.name}</span></div>
          <div className="row between small"><span className="muted">Known locally</span><span>{pct(s.awareness)}</span></div>
          <div className="row between small"><span className="muted">Rating</span><span>{s.rating.toFixed(2)} {stars(s.rating)}</span></div>
          {whoDoes(game, s, "marketing") !== "you" && <p className="tiny muted">Set by {whoDoes(game, s, "marketing") === "cmo" ? "your CMO" : "the manager"}.</p>}
          <div className={`row between small ${whoDoes(game, s, "marketing") !== "you" ? "off" : ""}`}><span>Budget / week</span>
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
