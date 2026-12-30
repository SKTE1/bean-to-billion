import { useState } from "react";
import { createPortal } from "react-dom";
import { PLAY_ON_WEEKS, START_YEAR, bigItems, smallLimits, smallOpen, type PlayedOn, type PlayOnFor } from "@b2b/engine";
import { brief, plural, Section, signedShort } from "../places/office/parts";
import { usdShort } from "../places/parts";
import { useApp, type Place } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { SheetBar } from "./SheetBar";
import { SmallList } from "./SmallCard";
import "../css/playon.css";

const KEY = "b2b.playOn";
const when = (week: number) => `week ${(week % 52) + 1}, ${START_YEAR + Math.floor(week / 52)}`;

/** Before the weeks run: what may stop them, and what you leave lying. */
export function PlayOnAsk({ onClose }: { onClose: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), playOn = useApp((s) => s.playOn);
  const [what, setWhat] = useState<PlayOnFor>(() => (localStorage.getItem(KEY) === "asks" ? "asks" : "big"));
  const left = bigItems(game), small = smallOpen(game) && !game.small?.limit ? smallLimits(game)[1]! : 0;
  const pick = (v: PlayOnFor) => { localStorage.setItem(KEY, v); setWhat(v); };
  return createPortal(
    <div className="confirm-backdrop" onClick={onClose}>
      <div className="confirm" role="dialog" aria-modal="true" aria-labelledby="po-title" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-top"><Portrait name="Rosa" role="mentor" size={64} /><h2 id="po-title">Play on until something happens?</h2></div>
        <p>Up to {PLAY_ON_WEEKS} weeks in a row, as you left things. I stop for:</p>
        <div className="po-for">
          <button className={what === "big" ? "on" : ""} aria-pressed={what === "big"} onClick={() => pick("big")}><b>Only the big moments</b><small>Finals, rivals, a crisis, bids, money trouble</small></button>
          <button className={what === "asks" ? "on" : ""} aria-pressed={what === "asks"} onClick={() => pick("asks")}><b>Everything that asks me something</b><small>Also calls, strikes, offers and new models</small></button>
        </div>
        {left.length > 0 && <div className="waiting"><Icon name="warning" size={22} /><span><b>{left.length === 1 ? "One thing waits" : `${left.length} things wait`} for you now.</b> {left.slice(0, 2).map((i) => i.title).join(". ")}{left.length > 2 ? `, and ${left.length - 2} more` : ""}.</span></div>}
        {!!small && <div className="po-small"><span>Nobody answers the small things for you yet.</span><button className="mini" onClick={() => act({ type: "setSmall", limit: small })}>Let them, up to {usdShort(small)}</button></div>}
        <div className="row"><button className="btn grow" onClick={onClose}>Not now</button><button className="btn primary grow" onClick={() => { onClose(); void playOn(what); }}>Play on</button></div>
      </div>
    </div>,
    document.getElementById("root")!,
  );
}

/** One bar for every week: up is profit, down is loss. Tap one to read it. */
function Weeks({ p, live }: { p: PlayedOn; live?: boolean }) {
  const [at, setAt] = useState<number | null>(null), top = Math.max(1, ...p.week, 0), low = Math.min(0, ...p.week), span = top - low, zero = (top / span) * 100, n = live ? PLAY_ON_WEEKS : Math.max(p.week.length, 8);
  return (
    <div className="po-weeks">
      <div role="img" aria-label={`Result per week, from ${brief(p.worst)} to ${brief(p.best)}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {p.week.map((x, i) => <button key={i} tabIndex={live ? -1 : 0} className={`${x < 0 ? "neg" : ""} ${at === i ? "on" : ""}`} aria-label={`${when(p.from + i)}: ${signedShort(x)}`} onClick={() => setAt(at === i ? null : i)}><i style={{ top: `${x < 0 ? zero : zero - (x / span) * 100}%`, height: `${Math.max(2, (Math.abs(x) / span) * 100)}%` }} /></button>)}
        <u style={{ top: `${zero}%` }} />
      </div>
      {!live && <small className="muted">{at === null ? "Result per week. Tap a bar." : <>W{when(p.from + at).slice(1)}: <b>{signedShort(p.week[at]!)}</b></>}</small>}
    </div>
  );
}

/** While the weeks run by. */
export function PlayingOn() {
  const p = useApp((s) => s.playing), stop = useApp((s) => s.stopPlaying);
  if (!p) return null;
  const now = p.from + p.weeks, head = p.heads.at(-1);
  return createPortal(
    <div className="po-run" role="dialog" aria-modal="true" aria-label="The weeks go by" aria-live="polite">
      <div className="po-leaf" key={now}><small>{START_YEAR + Math.floor(now / 52)}</small><b>{(now % 52) + 1}</b><span>week</span></div>
      <Weeks p={p} live />
      <p>{head ? head.text : "All quiet so far"}</p>
      <button className="btn" onClick={stop}>Stop here</button>
    </div>,
    document.getElementById("root")!,
  );
}

/** What you missed: why it stopped, how it went, and what was done without you. */
export function PlayedSheet() {
  const p = useApp((s) => s.played), close = useApp((s) => s.closePlayed), open = useApp((s) => s.open);
  if (!p) return null;
  const h = p.halt, worth = p.worth[1] - p.worth[0], cash = p.cash[1] - p.cash[0], go = (place: Place) => { close(); open(place); };
  return (
    <div className="sheet-backdrop" onClick={() => close()}>
      <div className="sheet report wr" role="dialog" aria-modal="true" aria-label="The weeks you played on" onClick={(e) => e.stopPropagation()}>
        <SheetBar title={`${plural(p.weeks, "week")} later`} subtitle={`It is now ${when(p.from + p.weeks)}`} onClose={() => close()} />
        <div className="po-why">
          <IconTile name={h?.icon ?? "calendar"} size={54} tone="accent" />
          <span><small>{h ? "Stopped for" : p.weeks >= PLAY_ON_WEEKS ? "Half a year went by" : "You stopped"}</small><b>{h?.title ?? (p.weeks >= PLAY_ON_WEEKS ? "Nothing big happened" : "Everything goes on as it was")}</b>{h?.text && <p>{h.text}</p>}</span>
          {h && <button className="btn primary" onClick={() => (h.link ? go(h.link as Place) : close())}>Have a look</button>}
        </div>
        <Section title="How it went" i={1}>
          <div className="wr-card po-sums">
            <div><span><small>Result</small><b className={p.profit < 0 ? "neg" : "pos"}>{signedShort(p.profit)}</b></span><span><small>Balance</small><b className={cash < 0 ? "neg" : "pos"}>{signedShort(cash)}</b></span><span><small>Net worth</small><b className={worth < 0 ? "neg" : "pos"}>{signedShort(worth)}</b></span></div>
            <Weeks p={p} />
          </div>
        </Section>
        {p.done.length > 0 && <Section title="Done without you" note={plural(p.done.length, "thing")} i={2}><div className="wr-card"><SmallList done={p.done} week /></div></Section>}
        {p.heads.length > 0 && <Section title="In the paper" i={3}><div className="wr-card po-heads">{p.heads.slice(-6).reverse().map((x) => <p key={x.week}><small>W{(x.week % 52) + 1}</small>{x.text}</p>)}</div></Section>}
        {p.plans > 0 && <div className="wr-card"><button className="wr-row" onClick={() => go({ kind: "office", dept: "today" })}><IconTile name="hub" size={40} tone="green" /><span className="wr-mid"><b>{plural(p.plans, "plan")} to grow {p.plans === 1 ? "waits" : "wait"} for you</b><small>On your desk</small></span><Icon name="next" size={18} className="chev" /></button></div>}
        <div className="sheet-foot po-foot"><button className="btn" onClick={() => close(true)}>Last week's report</button><button className={`btn ${h ? "" : "primary"}`} onClick={() => close()}>Continue</button></div>
      </div>
    </div>
  );
}
