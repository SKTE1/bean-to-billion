import { useEffect, useRef, useState } from "react";
import { CRISES, crisisRows, stuckIn, type Crisis, type CrisisPlan, type PastCrisis } from "@b2b/engine";
import { Plans, SHORT, pct } from "../places/WorldPlace";
import { Facts, plural, usdShort } from "../places/parts";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { SkyArt } from "../ui/SkyArt";
import "../css/moments.css";
import "../css/energy.css";
import "../css/world.css";

/** What you put away: it waits on the page of the world. */
const seen = new Set<string>();
/** The day bad times start, and the day they are over. `ready`: nothing else is on the screen. */
export function Crash({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, box = useRef<HTMLDivElement>(null), [, again] = useState(0), C = game.crises, c = C?.now, done = C?.done, key = done ? `d${done.id}` : c && game.week - c.week <= 6 && c.ran.save + c.ran.push === 0 ? c.id : "", up = ready && !!key && !seen.has(key);
  useEffect(() => { if (up) box.current?.focus({ preventScroll: true }); }, [up, key]);
  if (!up) return null;
  const close = () => { seen.add(key); again((n) => n + 1); };
  return (
    <div ref={box} tabIndex={-1} className={`mom mom-crash ${done ? "over" : ""}`} role="dialog" aria-modal="true" aria-label={done ? "It is over" : CRISES[c!.kind].name}>
      {!done && <button className="mom-x" aria-label="Not now" onClick={close}><Icon name="close" size={20} /></button>}
      <div className="mom-card hm-card">{done ? <Over p={done} close={close} /> : <Hit c={c!} close={close} />}</div>
    </div>
  );
}

function Hit({ c, close }: { c: Crisis; close: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), D = CRISES[c.kind], rows = crisisRows(game, c), left = rows.reduce((a, r) => a + r.was * r.worst, 0) / Math.max(1, rows.reduce((a, r) => a + r.was, 0)), stuck = stuckIn(c), most = [...rows].sort((a, b) => b.was * (1 - b.worst) - a.was * (1 - a.worst)).slice(0, 3);
  const pick = (plan: CrisisPlan) => { if (plan === c.plan || act({ type: "crisisPlan", plan })) { useApp.setState({ toast: null }); close(); } };
  return <>
    <div className="dl-art"><SkyArt w={c.kind} /></div>
    <div className="dl-body in"><span className="mom-tag">{D.name}</span><h2>{D.head}</h2><p>{D.text}</p>
      <div className="cr-now"><span className={left > 0.97 ? "calm" : ""}><b>{left < 1 ? "−" : "+"}{pct(left - 1)}</b><small>sales, at its worst</small></span>{c.owed > 0 && <span><b>{usdShort(c.owed)}</b><small>bills nobody pays any more</small></span>}{stuck > 0 && <span><b>{usdShort(stuck)}</b><small>of yours is locked in a bank</small></span>}</div>
      <div className="cr-who">{most.map((r) => <span key={r.e.id}>{SHORT[r.e.sector!] ?? "Cafés"}<b className={r.worst < 1 ? "neg" : "pos"}>{r.worst < 1 ? "−" : "+"}{pct(r.worst - 1)}</b></span>)}</div>
      <Plans worst={c.before.sales * left} onPick={pick} /></div>
  </>;
}
function Over({ p, close }: { p: PastCrisis; close: () => void }) {
  const act = useApp((s) => s.act), D = CRISES[p.kind];
  return <>
    <div className="dl-art"><SkyArt w="quiet" /></div>
    <div className="dl-body in"><span className="mom-tag">{D.name}, {plural(p.weeks, "week")}</span><h2>It is over</h2><p>{D.over}</p>
      <Facts rows={[["Sales that never came", usdShort(p.missed), "neg"], p.saved > 0 && ["What you saved", usdShort(p.saved), "pos"], p.spent > 0 && ["What you spent on it", usdShort(p.spent)], ["You are worth", `${usdShort(p.worth[0])} → ${usdShort(p.worth[1])}`, p.worth[1] >= p.worth[0] ? "pos" : "neg"], ["Customers, the coming year", `${p.after > 0 ? "+" : p.after < 0 ? "−" : ""}${Math.round(Math.abs(p.after) * 1000) / 10}%`, p.after > 0 ? "pos" : p.after < 0 ? "neg" : ""]]} />
      <p className="small muted">{{ hold: "You kept everybody. They remember it.", save: "You saved where you could. Some customers did not come back.", push: "You were open when nobody else was." }[p.plan]}</p>
      <button className="btn primary block" onClick={() => { act({ type: "closeCrisis" }); useApp.setState({ toast: null }); close(); }}>Open the windows</button></div>
  </>;
}
