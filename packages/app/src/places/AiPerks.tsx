import { useEffect, useRef, useState } from "react";
import { PERKS, PERK_LEVELS, bestModel, perkBlocked, perkGain, perkLevel, perksNow, type PerkId } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { Head, usdShort } from "./parts";

const Pips = ({ n }: { n: number }) => <i className="pk-pips" aria-hidden>{Array.from({ length: PERK_LEVELS }, (_, i) => <u key={i} className={i < n ? "on" : ""} />)}</i>;

/** What your AI does for the rest of the group. You choose, once for every five points of score. */
export function PerksCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, m = bestModel(game), now = perksNow(game), [at, setAt] = useState<PerkId | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (at) box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [at]);
  if (!m) return null;
  const open = PERKS.filter((p) => m.score >= p.need), far = PERKS.filter((p) => m.score < p.need), row = far.slice(0, 4 - (open.length % 4)), p = open.find((x) => x.id === at), n = p ? perkLevel(a, p.id) : 0, no = p && perkBlocked(game, p.id), gain = p && perkGain(game, p.id), brings = p && n > 0 ? perkGain(game, p.id, n) : undefined;
  return (
    <div className="card pk"><Head icon="spark" tone="gold" end={now.free > 0 ? <b className="pk-free">{now.free} to choose</b> : <small className="muted">Next at {now.next}</small>}>What it does for you</Head>
      <p className="small muted">{open.length ? "Every 5 points your AI learns one thing for your group. You choose, and it stays." : "From a score of 100 your AI starts to help the rest of your group."}</p>
      <div className="pk-bar" role="img" aria-label={`Your model scores ${m.score.toFixed(1)}, the next choice comes at ${now.next}`}><i><u style={{ width: `${Math.max(3, now.part * 100)}%` }} /></i><small>{m.score.toFixed(1)}</small><small>{now.next}</small></div>
      <div className="pk-grid">
        {open.map((x) => { const l = perkLevel(a, x.id), off = l < PERK_LEVELS && now.free > 0 && !!perkBlocked(game, x.id); return (
          <button key={x.id} className={`${at === x.id ? "on" : ""} ${off ? "off" : ""}`} aria-pressed={at === x.id} aria-label={`${x.label}, level ${l} of ${PERK_LEVELS}`} onClick={() => setAt(at === x.id ? null : x.id)}>
            <IconTile name={x.icon} tone={off && !l ? "muted" : x.tone} size={42} /><b>{x.label}</b><Pips n={l} /></button>); })}
        {row.map((x) => <div key={x.id} className="pk-far"><IconTile name="lock" tone="muted" size={42} /><b>{x.label}</b><small>at {x.need}</small></div>)}
      </div>
      {p && <div className="pk-one" key={p.id} ref={box}>
        <b>{p.text}</b>
        <div className="pk-steps"><span><small>Now</small>{n ? p.says(p.x * n) : "Nothing yet"}</span>{n < PERK_LEVELS && <span className="up"><small>Then</small>{p.says(p.x * (n + 1))}</span>}</div>
        {(gain !== undefined || brings !== undefined) && <p className="small">{brings !== undefined && <>Brings <b className="pos">{usdShort(brings)}</b> a week. </>}{gain !== undefined && n < PERK_LEVELS && <>One more brings about <b className="pos">{usdShort(gain)}</b> a week.</>}</p>}
        {n < PERK_LEVELS && (no ? <p className="small muted">{no}</p> : <button className="btn primary" onClick={() => act({ type: "pickPerk", perk: p.id })}><Icon name="plus" size={18} /> Teach it this</button>)}
        {n >= PERK_LEVELS && <p className="small pos">It can't get better at this.</p>}
      </div>}
      {far.length > row.length && <p className="tiny muted">{far.length - row.length} more after that, up to a score of {far.at(-1)!.need}.</p>}
    </div>
  );
}
