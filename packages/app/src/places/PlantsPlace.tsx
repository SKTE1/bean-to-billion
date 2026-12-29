import { useState } from "react";
import {
  ASKING, CITIES, PLANTS, PLANT_IDS, chipsOn, campus, energyCo, groupMoney, plantPlan, plantWorth, plantsIn, runs, voteOdds,
  type CityId, type PlantId,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { IconTile, type Tone } from "../ui/Icon";
import { pct } from "./BlockPlace";
import { Empty, Glance, Head, Item, Picks, SureButton, Works, goodBad, plural, signed, usdShort } from "./parts";
import "../css/energy.css";

export const KIND: Record<PlantId, { icon: string; tone: Tone; many: string }> = { sun: { icon: "sun", tone: "gold", many: "sun parks" }, wind: { icon: "wind", tone: "teal", many: "wind parks" }, atom: { icon: "atom", tone: "violet", many: "nuclear plants" } };
export const homes = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : `${Math.round(n / 1000)}K`);
/** What a plant earns in a year against its price, in one word. */
export const goodPlace = (back: number): [string, string] => (back > 0.075 ? ["Very good here", "pos"] : back > 0.055 ? ["Good here", "pos"] : back > 0.03 ? ["Not great here", "warn-text"] : ["Bad here", "neg"]);

/** The power field of one city: what stands there, and what you can build. */
export function PlantsPlace({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), a = game.energy, C = CITIES[city], money = groupMoney(game);
  if (!a || !energyCo(game)) return <PlaceFrame title={`Power for ${C.name}`} icon="bolt" onBack={() => open({ kind: "energy" })}><Empty icon="bolt" title="Start an energy company first" /></PlaceFrame>;
  const mine = plantsIn(a, city), week = mine.reduce((x, p) => x + (p.last?.profit ?? 0), 0), up = mine.filter((p) => runs(game, p)), served = PLANT_IDS.reduce((x, k) => x + plantPlan(game, city, k).homes * up.filter((p) => p.kind === k).length, 0), chips = chipsOn(game, city), lab = game.ai && campus(game, city);
  return (
    <PlaceFrame title={`Power for ${C.name}`} subtitle={mine.length ? PLANT_IDS.flatMap((k) => { const n = mine.filter((p) => p.kind === k).length; return n ? [plural(n, PLANTS[k].name.toLowerCase())] : []; }).join(", ") : "An empty field, and wires that wait"} icon="bolt" onBack={() => open({ kind: "energy", tab: "power" })}>
      <Glance tone="green" items={[{ label: "Profit", value: up.length ? signed(week) : "–", tone: goodBad(week), sub: "a week" }, { label: "Lights up", value: served ? homes(served) : "–", sub: "homes" }, { label: "Or", value: chips ? homes(chips) : "–", sub: "AI chips" }]} />
      <section className="stack">
        {lab && <div className="card lines"><Item icon="ai" tone="teal" title={chips ? `Your own power carries ${homes(chips)} chips` : "Your AI lab wants power"} sub={chips ? `They come on top of what the grid gives, and their power costs a third less` : lab.free < 2000 ? "The grid is full. Every plant here makes room for more chips" : `The grid has room for ${homes(lab.free)} chips. Every plant adds more, and cheaper`} onClick={() => open({ kind: "ai", tab: "compute" })} /></div>}
        {PLANT_IDS.map((k) => <Kind key={k} city={city} kind={k} />)}
        {mine.length > 0 && <><h3>What stands here</h3><div className="card lines">{mine.map((p) => <Item key={p.id} icon={KIND[p.kind].icon} tone={KIND[p.kind].tone} title={PLANTS[p.kind].name} sub={!runs(game, p) ? <Works word={p.late ? `${p.late} weeks late` : "Being built"} weeksLeft={p.ready - game.week} /> : p.shut !== undefined ? <span className="neg">Stands still</span> : <span className={goodBad(p.last?.profit ?? 0)}>{signed(p.last?.profit ?? 0)} a week</span>}>
          <SureButton yes={`Yes, for ${usdShort(plantWorth(game, p))}`} onYes={() => act({ type: "sellPlant", id: p.id })}>Sell</SureButton></Item>)}</div></>}
        <p className="tiny muted">You have {usdShort(money)} on your balance. The sun shines more in summer and the wind blows more in winter, so no two weeks are the same.</p>
      </section>
    </PlaceFrame>
  );
}
function Kind({ city, kind }: { city: CityId; kind: PlantId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.energy!, T = PLANTS[kind], p = plantPlan(game, city, kind), money = groupMoney(game), [word, tone] = goodPlace(p.back), v = a.votes[city], needsYes = kind === "atom" && !v?.yes;
  return (
    <div className="card">
      <div className="en-kind"><IconTile name={KIND[kind].icon} tone={KIND[kind].tone} size={46} /><span className="grow"><b>{T.name}</b><small className={tone} style={{ display: "block" }}>{word}</small></span><span className="right"><b className={goodBad(p.week)}>{signed(p.week)}</b><small className="muted" style={{ display: "block" }}>a week, {(p.back * 100).toFixed(1).replace(/\.0$/, "")}% a year</small></span></div>
      <p className="small muted">{T.text}. Power for {homes(p.homes)} homes, or {homes(p.chips)} AI chips. It lasts {T.years} years.</p>
      {needsYes ? <Ask city={city} /> : p.room > 0
        ? <button className="btn primary block" disabled={p.cost > money} onClick={() => act({ type: "buildPlant", city, kind })}>Build one, {usdShort(p.cost)}<span className="btn-sub">{plural(p.weeks, "week")} of work{kind === "atom" ? ", they say" : ""}. Room for {p.room} more</span></button>
        : <p className="small muted">There is no place left for another one around {CITIES[city].name}.</p>}
    </div>
  );
}
/** The city has to say yes to a nuclear plant. */
function Ask({ city }: { city: CityId }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [how, setHow] = useState<0 | 1 | 2>(1), v = game.energy!.votes[city];
  if (v && v.until > game.week) return <><Head icon="vote" tone="violet" end={<b>{pct(v.odds)}</b>}>{CITIES[city].name} votes</Head><Works word="The result" weeksLeft={v.until - game.week} /></>;
  if (v?.again && v.again > game.week) return <p className="small"><b className="neg">The people said no.</b> You can ask again in {plural(v.again - game.week, "week")}.</p>;
  return (
    <><Head icon="vote" tone="violet">The city has to say yes</Head>
      <Picks value={how} onPick={setHow} options={ASKING.map((x, i) => ({ id: i as 0 | 1 | 2, label: x.label, sub: `${pct(voteOdds(game, city, i as 0 | 1 | 2))} yes`, subTone: voteOdds(game, city, i as 0 | 1 | 2) > 0.6 ? "pos" : voteOdds(game, city, i as 0 | 1 | 2) > 0.4 ? "warn-text" : "neg" }))} />
      <button className="btn block" onClick={() => act({ type: "askAtom", city, how })}>Let them vote, {usdShort(ASKING[how].cost * 100)}<span className="btn-sub">8 weeks. After a no you wait a year and a half</span></button></>
  );
}
