import { useEffect, useRef, useState } from "react";
import { GROUNDS, PLACES, blockName, challenger, fieldPlan, type Block, type GroundId } from "@b2b/engine";
import { DeeperChoice, barrels, drillView } from "../places/BlockPlace";
import { plural, usdShort } from "../places/parts";
import { useApp } from "../store";
import { DrillArt } from "../ui/DrillArt";
import { Icon } from "../ui/Icon";
import { Confetti } from "./Confetti";
import "../css/moments.css";
import "../css/energy.css";

/** What you have seen already in this game. */
const seen = new Set<string>();
interface Show { key: string; name: string; ground: GroundId; b?: Block; spent: number }

/** The drill is there: the moment you find out. `ready`: nothing else is on the screen. */
export function Drill({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), a = game.energy, [shown, setShown] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), [done, setDone] = useState(false);
  const all: Show[] = !a ? [] : [
    ...a.blocks.filter((b) => (b.state === "found" && b.until - game.week === 26) || (b.state === "look" && b.until - game.week === 4)).map((b) => ({ key: `${a.founded}:${b.id}:${b.layer}`, name: blockName(b), ground: b.ground, b, spent: b.spent })),
    ...(a.empty && a.empty.week === game.week - 1 && !game.small?.done.some((d) => d.icon === "🛢️" && d.week >= game.week - 2 && d.title.includes(blockName(a.empty!))) ? [{ key: `${a.founded}:${a.empty.place}:${a.empty.week}`, name: blockName(a.empty), ground: PLACES.find((p) => p.id === a.empty!.place)!.ground, spent: a.empty.spent }] : []),
  ], x = all.find((y) => !seen.has(y.key)), show = ready && !!x && !challenger(game), key = show ? x!.key : null;
  useEffect(() => { if (key && key !== shown) { setShown(key); setDone(matchMedia("(prefers-reduced-motion: reduce)").matches); } }, [key, shown]);
  useEffect(() => { if (!key || done) return; const t = setTimeout(() => setDone(true), 2300); return () => clearTimeout(t); }, [key, done, shown]);
  useEffect(() => { if (key) box.current?.focus({ preventScroll: true }); }, [key]);
  if (!show) return null;
  const { b } = x!, close = () => { seen.add(x!.key); setDone(false); setShown(null); }, G = GROUNDS[x!.ground], oil = b?.state === "found", go = () => { close(); open(b ? { kind: "block", id: b.id } : { kind: "energy", tab: "oil" }); }, plan = oil ? fieldPlan(game, b!, b!.size!) : null, layer = b?.layer ?? 3;
  return (
    <div ref={box} tabIndex={-1} className="mom mom-drill" role="dialog" aria-modal="true" aria-label={`The drill at ${x!.name}`} onClick={() => setDone(true)}>
      {done && oil && <Confetti count={90} />}
      <button className="mom-x" aria-label="Not now" onClick={close}><Icon name="close" size={20} /></button>
      <div className="mom-card hm-card">
        <div className="dl-art"><DrillArt key={x!.key} {...(b ? drillView(b) : { ground: x!.ground, layer: 3 })} rig="drill" play /></div>
        <span className="mom-tag">{x!.name}, {G.layers[layer - 1]!.toLocaleString("en-US")} metres down</span>
        <div className={`dl-body ${done ? "in" : "wait"}`} aria-live="polite">
          {oil ? <><h2>Oil!</h2><p><b>{barrels(b!.size! * b!.share)} barrels</b> for you. A platform costs {usdShort(plan!.cost)}, and brings about {usdShort(plan!.week)} a week for {plural(Math.round(plan!.years), "year")}.</p><button className="btn primary block" onClick={go}>What do you do with it?</button></>
            : b ? <><h2>Nothing yet</h2><p>{b.mud === "good" ? "But the mud smells of oil. The engineers look at you." : "Only stone, and the engineers look at their shoes."}</p><div style={{ width: "100%" }}><DeeperChoice b={b} onPick={close} /></div><button className="du-more" onClick={go}>Everything about this place<Icon name="next" size={16} /></button></>
              : <><h2>Dry, all the way down</h2><p>{usdShort(x!.spent)} is gone. It happens to everybody who drills, and nobody gets used to it.</p><button className="btn primary block" onClick={close}>Fill the hole</button></>}
        </div>
      </div>
    </div>
  );
}
