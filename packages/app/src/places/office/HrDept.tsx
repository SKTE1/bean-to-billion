import { useState } from "react";
import { CITIES, deptEffect, hasDept, hiringPlan, staffGap, teamPower, whoDoes, type CityId, type Decision, type Shop } from "@b2b/engine";
import { useApp } from "../../store";
import { TeamCard } from "../../components/ShopCards";
import { Icon, IconTile } from "../../ui/Icon";
import { Portrait } from "../../ui/Portrait";
import { pct, usd0 } from "../../lib/format";
import { brief, byCity, Fold, Look, plural, Section, shortName } from "./parts";

type Hire = Extract<Decision, { type: "hire" }>;
const moodOf = (l: Shop[]) => { const s = l.flatMap((x) => x.staff); return s.length ? s.reduce((a, b) => a + b.morale, 0) / s.length : 0; };
const face = (m: number) => <span className={`of-face ${m >= 0.6 ? "good" : m < 0.4 ? "bad" : ""}`}><Icon name={m < 0.45 ? "frown" : "smile"} size={17} />{pct(m)}</span>;

/** HR: how people feel, where hands are missing, and every team. */
export function HrDept() {
  const game = useApp((s) => s.game)!, pending = useApp((s) => s.pending), queue = useApp((s) => s.queue);
  const [city, setCity] = useState<CityId | null>(null), [team, setTeam] = useState<string | null>(null), [all, setAll] = useState(false);
  const shops = Object.values(game.shops), groups = byCity(shops), staff = shops.flatMap((s) => s.staff), chro = game.executives?.chro;
  const happy = staff.filter((b) => b.morale >= 0.6).length, sad = staff.filter((b) => b.morale < 0.4).length, fine = staff.length - happy - sad, gaps = shops.reduce((a, s) => a + Math.max(0, staffGap(s)), 0), wages = Math.round(staff.reduce((a, b) => a + b.hourlyWage * b.hoursPerWeek, 0));
  // One tap for all cafés you hire for yourself; every applicant goes to one café only.
  const taken = new Set(pending.flatMap((d) => (d.type === "hire" ? [d.applicantId] : []))), plan: Hire[] = [];
  for (const s of shops) if (whoDoes(game, s, "hiring") === "you" && staffGap(s) > 0 && !pending.some((d) => d.type === "hire" && d.shopId === s.id)) for (const d of hiringPlan(game, s)) if (d.type === "hire" && !taken.has(d.applicantId)) { taken.add(d.applicantId); plan.push(d); }
  const need = (s: Shop) => Math.max(0, staffGap(s)) + (s.staff.some((b) => b.morale < 0.4) ? 5 : 0);
  const mix: [number, string, string][] = [[happy, "happy", "var(--pos)"], [fine, "fine", "var(--butter)"], [sad, "unhappy", "var(--neg)"]];

  const rows = (list: Shop[]) => <>{[...list].sort((a, b) => need(b) - need(a) || moodOf([a]) - moodOf([b])).slice(0, all ? undefined : 8).map((s) => { const gap = staffGap(s), on = team === s.id; return (
    <div key={s.id} className="of-ad">
      <button className="wr-row" aria-expanded={on} onClick={() => setTeam(on ? null : s.id)}>{s.manager ? <Portrait name={s.manager.name} role="manager" size={38} /> : <IconTile name="team" size={38} tone="muted" />}
        <span className="wr-mid"><b>{shortName(game, s)}</b><small>{game.districts[s.districtId]?.name}, {plural(s.staff.length, "person", "people")}{gap > 0 && <span className="neg">, {gap} hours open</span>}</small></span>{s.staff.length > 0 && face(moodOf([s]))}<Icon name={on ? "minus" : "plus"} size={15} className="muted" /></button>
      {on && <div className="of-team"><TeamCard shop={s} /></div>}
    </div>
  ); })}{list.length > 8 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${list.length - 8} more`}</Fold>}</>;

  return (
    <section className="stack">
      <Look tone="green" icon="team" label="Baristas who work for you" value={staff.length.toLocaleString("en-US")} note={shops.length ? undefined : "Your first café needs its first baristas."} facts={staff.length ? [[pct(moodOf(shops)), "mood"], [brief(wages), "wages a week"], [gaps ? `${gaps} h` : "None", gaps ? "to fill each week" : "hours open"]] : undefined}>
        {staff.length > 0 && <div><div className="sharebar of-tall" role="img" aria-label={mix.map(([n, w]) => `${n} ${w}`).join(", ")}>{mix.filter(([n]) => n).map(([n, w, c]) => <i key={w} style={{ width: `${(n / staff.length) * 100}%`, background: c }} />)}</div>
          <div className="share-legend tiny">{mix.map(([n, w, c]) => <span key={w}><i style={{ background: c }} />{n} {w}</span>)}</div></div>}
      </Look>

      {plan.length > 0 && <div className="of-locked"><IconTile name="person" tone="green" /><span className="grow">{plural(plan.length, "applicant fits", "applicants fit")} the open hours.</span><button className="mini dark" onClick={() => queue(...plan)}>Hire {plan.length}</button></div>}
      {chro && <div className="wr-card"><div className="wr-row"><Portrait name={chro.name} role="chro" size={46} /><span className="wr-mid"><b>{chro.name} looks after them</b><small>Your CHRO hires, raises pay and answers offers from rivals.</small></span></div></div>}

      {shops.length > 0 && <Section title={groups.length > 1 ? "City by city" : "Your teams"} note={groups.length > 1 ? "Tap a city" : "Tap a team"} i={1}>
        <div className="wr-card">
          {groups.length === 1 ? rows(shops) : groups.map(({ city: c, list }) => { const gap = list.reduce((a, s) => a + Math.max(0, staffGap(s)), 0); return (
            <div key={c} className="wr-group">
              <button className="wr-row" aria-expanded={city === c} onClick={() => { setAll(false); setTeam(null); setCity(city === c ? null : c); }}><span className="wr-flag">{CITIES[c].flag}</span><span className="wr-mid"><b>{CITIES[c].name}</b><small>{plural(list.reduce((a, s) => a + s.staff.length, 0), "person", "people")}{gap > 0 && <span className="neg">, {gap} hours open</span>}</small></span>{face(moodOf(list))}<Icon name={city === c ? "minus" : "plus"} size={15} className="muted" /></button>
              {city === c && <>{hasDept(game, "hr", c) && <p className="of-by of-help"><Icon name="team" size={16} />{deptEffect("hr", teamPower(game, "hr", c))}</p>}{rows(list)}</>}
            </div>
          ); })}
        </div>
        <p className="of-hint">An HR team brings more and better applicants to its city and keeps people happier. All wages together: {usd0(wages)} a week.</p>
      </Section>}
    </section>
  );
}
