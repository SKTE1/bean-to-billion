import { useState } from "react";
import { BEAN_TIERS, CITIES, MENU, MENU_IDS, STRATEGY_MULT, type BeanTier, type CityId, type Decision, type MenuItemId, type PriceStrategy, type Shop } from "@b2b/engine";
import { useApp } from "../store";
import { Stepper } from "../components/ShopCards";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { BadTimes } from "./BadTimes";
import { Bar, byCity, Fold, Look, plural, Section, Setting, shortName } from "./office/parts";

const STRATS: { id: PriceStrategy; label: string; note: string }[] = [
  { id: "budget", label: "Budget", note: "10% below" },
  { id: "match", label: "Market", note: "city price" },
  { id: "premium", label: "Premium", note: "15% above" },
];
const PIC: Record<MenuItemId, string> = { espresso: "grinder", cappuccino: "cup", latte: "heart", filter: "beans", cold_brew: "juice", tea: "leaf", pastry: "bread", sandwich: "salad" };
type Template = Extract<Decision, { type: "setTemplate" }>["template"];

/** Chain standards: what every managed café applies each week. */
export function ChainDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), queue = useApp((s) => s.queue), pending = useApp((s) => s.pending);
  const t = game.template, shops = Object.values(game.shops), set = (template: Template) => act({ type: "setTemplate", template });
  const joins = (s: Shop) => [...pending].reverse().find((d): d is Extract<Decision, { type: "setFollowTemplate" }> => d.type === "setFollowTemplate" && d.shopId === s.id)?.on ?? s.followTemplate;
  const on = shops.filter((s) => s.manager && joins(s)), own = shops.filter((s) => s.manager && !joins(s)), alone = shops.filter((s) => !s.manager);
  return (
    <section className="stack">
      <BadTimes parts={[["coffee", "Cafés"]]} />
      <Look tone="teal" icon="clipboard" label="Cafés that follow your standards" value={shops.length ? <>{on.length} <small>of {shops.length}</small></> : "None yet"} note={shops.length ? "A café needs a Café Manager to follow them. They apply them every week." : "Set the rules now. Your cafés follow them as soon as they have a manager."}>{shops.length > 0 && <Bar v={on.length / shops.length} tone="var(--teal)" />}</Look>

      <Section title="Prices" note="against the city" i={1}>
        <div className="seg">{STRATS.map((s) => <button key={s.id} className={t.priceStrategy === s.id ? "on" : ""} aria-pressed={t.priceStrategy === s.id} onClick={() => set({ priceStrategy: s.id })}>{s.label}<small>{s.note}</small></button>)}</div>
        <p className="of-hint">Managers start at {Math.round(STRATEGY_MULT[t.priceStrategy] * 100)}% of the local price. They go up when queues form and down when it is quiet.</p>
      </Section>

      <Section title="Beans" i={2}>
        <div className="offers of-beans">{(Object.keys(BEAN_TIERS) as BeanTier[]).map((b, i) => <button key={b} className={`offer ${t.beanTier === b ? "on" : ""}`} aria-pressed={t.beanTier === b} onClick={() => set({ beanTier: b })}><span>{Array.from({ length: i + 1 }, (_, k) => <Icon key={k} name="beans" size={21} />)}</span><b>{BEAN_TIERS[b].label}</b><small>${BEAN_TIERS[b].costPerKg} a kilo</small><small>taste {Math.round(BEAN_TIERS[b].quality * 100)}</small></button>)}</div>
      </Section>

      <Section title="Menu" note={`${MENU_IDS.filter((id) => t.menu[id]).length} of ${MENU_IDS.length} on the board`} i={3}>
        <div className="of-menu">{MENU_IDS.map((id) => <button key={id} role="switch" aria-checked={t.menu[id]} className={t.menu[id] ? "on" : ""} onClick={() => set({ menu: { ...t.menu, [id]: !t.menu[id] } })}><Icon name={PIC[id]} size={24} /><span>{MENU[id].label}</span><i><Icon name={t.menu[id] ? "check" : "plus"} size={12} /></i></button>)}</div>
        <div className="wr-card"><Setting name="Open each day" note="for guests"><Stepper value={t.hoursPerDay} step={1} min={6} max={18} format={(v) => `${v} hours`} onChange={(v) => set({ hoursPerDay: v })} /></Setting></div>
        <p className="of-hint">Marketing is not a standard: each Café Manager spends 3 to 6% of sales, or a CMO sets it per city.</p>
      </Section>

      <Section title="Cafés" note={shops.length ? plural(shops.length, "café") : undefined} i={4}>
        {own.length > 0 && <div className="of-locked"><IconTile name="clipboard" tone="gold" /><span className="grow">{plural(own.length, "café uses", "cafés use")} rules of {own.length === 1 ? "its" : "their"} own.</span><button className="mini dark" onClick={() => queue(...own.map((s) => ({ type: "setFollowTemplate" as const, shopId: s.id, on: true })))}>Let {own.length === 1 ? "it" : "all"} follow</button></div>}
        {alone.length > 0 && shops.length > 1 && <p className="of-hint">{plural(alone.length, "café has", "cafés have")} no manager. You run {alone.length === 1 ? "it" : "them"} yourself.</p>}
        {shops.length ? <Cafes shops={shops} follows={joins} /> : <div className="wr-card"><div className="empty"><Icon name="cup" size={36} /><b>No cafés yet</b>They appear here when you open one.</div></div>}
      </Section>
    </section>
  );
}

/** Every café, or one line per city when there are many. */
function Cafes({ shops, follows }: { shops: Shop[]; follows: (s: Shop) => boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [city, setCity] = useState<CityId | null>(null), [all, setAll] = useState(false), groups = byCity(shops);
  const rows = (list: Shop[]) => <>{(all ? list : list.slice(0, 8)).map((s) => (
    <button key={s.id} className="wr-row" onClick={() => open({ kind: "shop", shopId: s.id })}>
      {s.manager ? <Portrait name={s.manager.name} role="manager" size={38} /> : <IconTile name="cup" size={38} tone="muted" />}
      <span className="wr-mid"><b>{shortName(game, s)}</b><small>{s.manager ? `${s.manager.name}${follows(s) ? "" : ", own rules"}` : "No manager, you run it"}</small></span>
      {s.manager && follows(s) && <Icon name="check" size={18} className="pos" />}<Icon name="next" size={17} className="chev" />
    </button>
  ))}{list.length > 8 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${list.length - 8} more`}</Fold>}</>;
  if (groups.length === 1) return <div className="wr-card">{rows(shops)}</div>;
  return <div className="wr-card">{groups.map(({ city: c, list }) => { const n = list.filter((s) => s.manager && follows(s)).length; return (
    <div key={c} className="wr-group">
      <button className="wr-row" aria-expanded={city === c} onClick={() => { setAll(false); setCity(city === c ? null : c); }}><span className="wr-flag">{CITIES[c].flag}</span><span className="wr-mid"><b>{CITIES[c].name}</b><small>{n === list.length ? `All ${n} follow` : `${n} of ${list.length} follow`}</small></span><Icon name={city === c ? "minus" : "plus"} size={16} className="muted" /></button>
      {city === c && rows([...list].sort((a, b) => Number(!!a.manager && follows(a)) - Number(!!b.manager && follows(b))))}
    </div>
  ); })}</div>;
}
