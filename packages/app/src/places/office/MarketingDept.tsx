import { useState } from "react";
import { CITIES, deptEffect, hasDept, teamPower, whoDoes, type CityId, type Decision, type Shop } from "@b2b/engine";
import { useApp } from "../../store";
import { Stepper } from "../../components/ShopCards";
import { Icon } from "../../ui/Icon";
import { Portrait } from "../../ui/Portrait";
import { pct, usd0 } from "../../lib/format";
import { Bar, brief, byCity, Fold, Look, plural, Section, Setting, shortName } from "./parts";

const MAX = 200_000, STEP = 5_000;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : 0);

/** Marketing: what it costs, who knows you, and the budget per city and café. */
export function MarketingDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), pending = useApp((s) => s.pending), queue = useApp((s) => s.queue);
  const [city, setCity] = useState<CityId | null>(null), [all, setAll] = useState(false);
  const shops = Object.values(game.shops), groups = byCity(shops), cmo = game.executives?.cmo;
  const budget = (s: Shop) => [...pending].reverse().find((d): d is Extract<Decision, { type: "setMarketing" }> => d.type === "setMarketing" && d.shopId === s.id)?.perWeek ?? s.marketingPerWeek;
  const sum = (l: Shop[]) => l.reduce((a, s) => a + budget(s), 0), sales = shops.reduce((a, s) => a + (s.history.at(-1)?.revenueNet ?? 0), 0), yours = (l: Shop[]) => l.filter((s) => whoDoes(game, s, "marketing") === "you");
  const set = (l: Shop[], to: (s: Shop) => number) => queue(...l.map((s) => ({ type: "setMarketing" as const, shopId: s.id, perWeek: Math.max(0, Math.min(MAX, to(s))) })));

  const rows = (list: Shop[]) => <>{[...list].sort((a, b) => a.awareness - b.awareness).slice(0, all ? undefined : 8).map((s) => { const who = whoDoes(game, s, "marketing"); return (
    <div key={s.id} className="of-ad">
      <button className="wr-row" onClick={() => open({ kind: "shop", shopId: s.id })}><span className="wr-mid"><b>{shortName(game, s)}</b><small>{game.districts[s.districtId]?.name}, {s.rating.toFixed(1)} stars</small></span><span className="of-known"><small>{pct(s.awareness)} know it</small><Bar v={s.awareness} tone="var(--teal)" /></span></button>
      {who === "you" ? <Setting name="Budget" note="a week, set by you"><Stepper value={budget(s)} step={STEP} min={0} max={MAX} format={(v) => usd0(v)} onChange={(v) => set([s], () => v)} /></Setting> : <p className="of-by">{usd0(budget(s))} a week, set by {who === "cmo" ? "your CMO" : s.manager?.name ?? "the manager"}</p>}
    </div>
  ); })}{list.length > 8 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${list.length - 8} more`}</Fold>}</>;
  /** All cafés you set yourself, a step up or down at once. */
  const many = (list: Shop[]) => { const l = yours(list); return l.length > 1 && <Setting name={`All ${l.length} together`} note={`${usd0(sum(l))} a week`}><button className="mini" aria-label="Less for all" onClick={() => set(l, (s) => budget(s) - STEP)}>−{usd0(STEP)}</button><button className="mini" aria-label="More for all" onClick={() => set(l, (s) => budget(s) + STEP)}>+{usd0(STEP)}</button></Setting>; };

  return (
    <section className="stack">
      <Look tone="rose" icon="megaphone" label="Marketing, each week" value={usd0(sum(shops))} note={shops.length ? undefined : "Open a café first. Then you set its budget here."} facts={shops.length ? [[sales ? `${((sum(shops) / sales) * 100).toFixed(1)}%` : "0%", "of sales"], [pct(mean(shops.map((s) => s.awareness))), "know their café"], [mean(shops.map((s) => s.rating)).toFixed(1), "stars"]] : undefined} />

      {cmo && <div className="wr-card"><div className="wr-row"><Portrait name={cmo.name} role="cmo" size={46} /><span className="wr-mid"><b>{cmo.name} sets every budget</b><small>Your CMO spends a part of sales, café by café.</small></span></div>
        <Setting name="Part of sales" note="for all cafés"><Stepper value={Math.round((game.cmoBudgetPct ?? 0.04) * 100)} step={1} min={0} max={15} format={(v) => `${v}%`} onChange={(v) => act({ type: "setCmoBudget", pct: v / 100 })} /></Setting></div>}

      {shops.length > 0 && <Section title={groups.length > 1 ? "City by city" : "Your cafés"} note={groups.length > 1 ? "Tap a city" : shops.length > 1 ? "least known first" : undefined} i={1}>
        <div className="wr-card">
          {groups.length === 1 ? <>{many(shops)}{rows(shops)}</> : groups.map(({ city: c, list }) => (
            <div key={c} className="wr-group">
              <button className="wr-row" aria-expanded={city === c} onClick={() => { setAll(false); setCity(city === c ? null : c); }}><span className="wr-flag">{CITIES[c].flag}</span><span className="wr-mid"><b>{CITIES[c].name}</b><span className="of-inline"><Bar v={game.brand?.[c] ?? 0} tone="var(--teal)" /><small>{pct(game.brand?.[c] ?? 0)} know you</small></span></span><span className="wr-side"><b>{brief(sum(list))}</b><small>{plural(list.length, "café")}</small></span><Icon name={city === c ? "minus" : "plus"} size={15} className="muted" /></button>
              {city === c && <>{hasDept(game, "marketing", c) && <p className="of-by of-help"><Icon name="team" size={16} />{deptEffect("marketing", teamPower(game, "marketing", c))}</p>}{many(list)}{rows(list)}</>}
            </div>
          ))}
        </div>
        <p className="of-hint">{groups.length === 1 && hasDept(game, "marketing", groups[0]!.city) ? `${deptEffect("marketing", teamPower(game, "marketing", groups[0]!.city))}.` : "A marketing team in a city makes every dollar there work harder."} Your name in the city grows with it.</p>
      </Section>}
    </section>
  );
}
