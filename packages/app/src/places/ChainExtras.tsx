import { useState } from "react";
import { CHAIN_KINDS, PLANS, SERVICES, SERVICE_SLOTS, SERVICE_WEEKS, CITIES, groupMoney, modsOf, planOf, rivalTakes, serviceCost, serviceElsewhere, serviceGain, servicesFor, storeMoment, wantsService, type ServiceId, type StoreChain, type StorePlan } from "@b2b/engine";
import { useApp } from "../store";
import { ChoiceCard } from "../components/ChoiceCard";
import { pct } from "../lib/format";
import { Bar, Head, Item, Picks, Works, plural, signed, usdShort, yearsBack } from "./parts";

const WANT = { few: ["Few people here want it", "neg"], some: ["Some people here want it", "muted"], many: ["Many people here want it", "pos"] } as const;
const SOON = { food: "supermarkets", beauty: "beauty chains", home: "home chains" };

/** The question on the table for the chains you took over. */
export function StoreQuestion() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), q = storeMoment(game);
  return q && <ChoiceCard ask={q} until={q.until} who={game.storeGroup?.boss?.name} onPick={(pick) => act({ type: "answerStores", pick })} />;
}

/** How many shoppers go to the other chain in the city. */
export function RivalBar({ c }: { c: StoreChain }) {
  const game = useApp((s) => s.game)!, r = c.rival, takes = r ? rivalTakes(game, c) : 0;
  return r ? <Bar label={r.name} value={takes / 0.3} word={takes < 0.005 ? "Takes nobody" : `Takes ${pct(takes)}`} tone={takes < 0.05 ? "pos" : takes < 0.12 ? "warn-text" : "neg"} /> : null;
}

/** What goes on now, and for how long. */
export function GoingOn({ c }: { c: StoreChain }) {
  const game = useApp((s) => s.game)!, all = modsOf(game, c), names = [...new Set(all.map((m) => m.what))];
  if (!names.length) return null;
  return <div className="chips st-now" aria-label="Going on now">{names.map((n) => { const x = all.filter((m) => m.what === n), good = x.reduce((a, m) => a + (m.sales ?? 0) + (m.margin ?? 0) * 4 - (m.costs ?? 0), 0) > 0; return <span key={n} className={good ? "pos" : "neg"}>{n}<small>{plural(Math.max(...x.map((m) => m.until)) - game.week, "week")}</small></span>; })}</div>;
}

/** What the stores offer next to what is on the shelves. Two things at most, and the boss leaves the choice to you. */
export function ExtrasCard({ c }: { c: StoreChain }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [look, setLook] = useState<ServiceId | null>(null), now = c.services ?? [], used = now.length + (c.adding ? 1 : 0), money = groupMoney(game);
  const list = servicesFor(c.kind).map((id) => ({ id, S: SERVICES[id], on: now.includes(id), gain: serviceGain(game, c, id), want: WANT[wantsService(game, c, id)] })).sort((a, b) => Number(b.on || b.id === c.adding?.id) - Number(a.on || a.id === c.adding?.id) || b.gain - a.gain);
  const add = (service: ServiceId, more: { all?: boolean; instead?: ServiceId } = {}) => { if (act({ type: "addService", chainId: c.id, service, ...more })) setLook(null); };
  return (
    <div className="card lines"><Head icon="spark" tone="violet" end={<small className="muted">{used} of {SERVICE_SLOTS}</small>}>Something extra</Head>
      {list.map(({ id, S, on, gain, want }) => {
        const cost = serviceCost(c, id), far = serviceElsewhere(game, c, id), full = now.length >= SERVICE_SLOTS, poor = cost > money;
        return (
          <div key={id} className={`st-extra${on ? " on" : ""}`}>
            <Item icon={S.icon} tone={S.tone} title={S.label} onClick={() => setLook(look === id ? null : id)} sub={c.adding?.id === id ? <Works word="Getting ready" weeksLeft={c.adding.weeksLeft} /> : <span className={want[1] === "muted" ? "" : want[1]}>{want[0]}</span>} right={<span className={gain > 0 ? "pos" : "neg"}>{signed(gain)}</span>} note={on ? "now, a week" : "a week"} />
            {look === id && <div className="st-extra-more">
              <p className="small">{S.text}.{!on && c.adding?.id !== id && ` ${usdShort(cost)}, ready in ${SERVICE_WEEKS} weeks${gain > 0 ? `, ${yearsBack(cost / (gain * 52))}` : ""}.`}</p>
              {on ? <button className="btn small ghost" onClick={() => { act({ type: "dropService", chainId: c.id, service: id }); setLook(null); }}>Stop with it</button>
                : c.adding ? c.adding.id !== id && <p className="tiny muted">First the builders finish what they are doing.</p>
                : full ? <div className="pg-two">{now.map((x) => <button key={x} className="btn small" disabled={poor} onClick={() => add(id, { instead: x })}>Instead of {SERVICES[x].label.toLowerCase()}</button>)}</div>
                : <div className="pg-two">{far.list.length > 0 && <button className="btn small ghost" disabled={far.cost > money} onClick={() => add(id, { all: true })}>In {far.list.length + 1} {SOON[c.kind]}<span className="btn-sub">{usdShort(far.cost)}</span></button>}<button className="btn small primary" disabled={poor} onClick={() => add(id)}>{poor ? "Too little money" : `Only in ${CITIES[c.city].name}`}<span className="btn-sub">{usdShort(cost)}</span></button></div>}
            </div>}
          </div>
        );
      })}
      <p className="tiny muted">Two at most. What it brings is after tax, once people are used to it. {CHAIN_KINDS[c.kind].label} elsewhere want something else.</p>
    </div>
  );
}

/** What the boss works for this year. */
export function PlanCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), plan = planOf(game), P = PLANS[plan];
  return (
    <div className="card"><Head icon="compass" tone="teal">What counts most</Head>
      <Picks<StorePlan> cols={4} value={plan} onPick={(x) => act({ type: "setStorePlan", plan: x })} options={(Object.keys(PLANS) as StorePlan[]).map((id) => ({ id, label: PLANS[id].label, icon: PLANS[id].icon }))} />
      <p className="small muted">{P.text}.</p></div>
  );
}
