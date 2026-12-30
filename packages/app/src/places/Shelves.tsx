import { useMemo } from "react";
import { HOARD_PLANS, hoardAhead, hoardBoss, hoardNow, hoardWeek, shelfPart, type GameState, type HoardPlan } from "@b2b/engine";
import { useApp } from "../store";
import { ShelfArt } from "../ui/ShelfArt";
import { Facts, Head, Picks, goodBad, signed, type Alert } from "./parts";

const pc = (x: number) => `${Math.round(x * 100)}%`, WEEKS = 10;
const mood = (x: number): [string, string] => (x > -0.02 ? ["Stay happy", "pos"] : x > -0.09 ? ["A bit less happy", "warn-text"] : ["Many go elsewhere", "neg"]);
/** On the page of a supermarket chain: why it sells less, and where you do something about it. */
export const emptyShelves = (s: GameState): Alert | false => { const h = hoardNow(s); return !!h && { icon: "cart", tone: "rose", title: `The shelves are ${pc(h.stock)} full`, sub: "People buy more than the lorries bring. You decide who gets it", go: () => useApp.getState().open({ kind: "stores" }) }; };

/** Everybody buys food for three weeks: how much is left, and who gets it. */
export function Shelves() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), h = hoardNow(game), ahead = useMemo(() => (h ? hoardAhead(game, WEEKS) : null), [game, h]);
  if (!h || !ahead) return null;
  const boss = hoardBoss(game)?.name.split(" ")[0], own = shelfPart(game), next = hoardWeek(h, game.week - h.since, own, h.plan), [word, tone] = mood(ahead[h.plan].liked), n = next.miss > 0.02 ? Math.max(2, Math.round(1 / next.miss)) : 0;
  return (
    <div className="card hoard"><Head icon="cart" tone="rose" end={<b className={h.stock < 0.35 ? "neg" : h.stock < 0.8 ? "warn-text" : "pos"}>{pc(h.stock)} full</b>}>{h.stock < 0.8 ? "Empty shelves" : "The shelves fill up"}</Head>
      <ShelfArt full={h.stock} />
      <Picks<HoardPlan> value={h.plan} onPick={(plan) => act({ type: "setHoard", plan })} options={(Object.keys(HOARD_PLANS) as HoardPlan[]).map((id) => ({ id, icon: HOARD_PLANS[id].icon, tone: id === "first" ? "gold" : id === "ration" ? "teal" : "blue", label: HOARD_PLANS[id].label, sub: signed(ahead[id].week), subTone: goodBad(ahead[id].week) }))} />
      <p className="small">{HOARD_PLANS[h.plan].sub}.</p>
      <Facts rows={[["Find nothing next week", n ? `1 in ${n} shoppers` : "Nobody", n ? (n < 5 ? "neg" : "warn-text") : "pos"], ["Your shoppers", word, tone], ...(own > 0.01 ? [["From your own factories", pc(own), "pos"] as [string, string, string]] : [])]} />
      <p className="tiny muted">The amounts are what your supermarkets earn a week in the coming {WEEKS} weeks. {h.mine ? "" : boss ? `${boss} decides, unless you do.` : "Nobody decides, unless you do."}</p>
      {h.mine && boss && <button className="btn small ghost" onClick={() => act({ type: "setHoard", plan: null })}>Leave it to {boss}</button>}
    </div>
  );
}
