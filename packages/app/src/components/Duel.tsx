import { useEffect, useRef, useState } from "react";
import { battleOf, challenger, groupMoney, quoteOf, rivals, type Mogul } from "@b2b/engine";
import { BidLine, Score, Won } from "../places/RivalsPlace";
import { usdShort } from "../places/parts";
import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { End } from "./momentParts";
import "../css/moments.css";
import "../css/nights.css";

/** The challenge you put away: it waits on the map, and comes back when it is the last week to answer. */
let away = "";
/** The week in which another big moment was on the screen. One in a week is enough: the challenge waits on the map until the next. */
let busy = -1;
type Got = NonNullable<Mogul["last"][number]["got"]>;
const first = (name: string) => name.split(" ")[0]!;

/** A rival comes for something of yours: the two of you face to face, and your answer. `ready`: nothing else is on the screen. */
export function Duel({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), [, again] = useState(0), [over, end] = useState<{ m: Mogul; text: string; who: "you" | "them" | null; got?: Got } | null>(null);
  const m = over?.m ?? challenger(game), q = m && !over ? battleOf(game, m) : null, box = useRef<HTMLDivElement>(null), key = m?.battle ? `${m.id}:${m.battle.week}:${m.battle.until - game.week <= 1 ? "last" : ""}` : "", wait = busy === game.week && !!q && q.until - game.week > 1, shown = ready && !!m && (!!over || (away !== key && !wait));
  useEffect(() => { if (game.shows?.open) busy = game.week; }, [game]);
  useEffect(() => { if (shown) box.current?.focus({ preventScroll: true }); }, [shown]);
  if (!ready || !m || (!q && !over)) return null;
  const put = (k: string) => { away = k; busy = -1; again((n) => n + 1); }, close = () => { end(null); put(key); };
  if (!shown) return <button className="mom-chip" onClick={() => put("")}><Icon name="swords" size={22} />{first(m.name)} waits</button>;
  if (over?.got) return <Won m={m} got={over.got} onDone={close} />;
  const pick = (i: number) => {
    if (!act({ type: "answerRival", rivalId: m.id, pick: i })) return;
    // A bidding goes on with their next bid. Anything else is decided now.
    const now = useApp.getState().game!, r = rivals(now).find((x) => x.id === m.id), l = r?.last[0];
    if (r?.battle && battleOf(now, r) && r.battle.kind !== "prize") return;
    end({ m: r ?? m, text: l?.text ?? "That is settled.", who: l?.who ?? null, ...(l?.got && l.week === now.week ? { got: l.got } : {}) });
  };
  const left = q ? q.until - game.week : 0, money = groupMoney(game);
  return (
    <div ref={box} tabIndex={-1} className={`mom mom-duel ${m.style}`} role="dialog" aria-modal="true" aria-label={`${m.name} against you`}>
      {!over && <button className="mom-x" aria-label="Not now" onClick={close}><Icon name="close" size={20} /></button>}
      <div className="du">
        <div className="du-faces"><span><You size={90} /><b>You</b></span><i><Icon name="swords" size={34} /></i><span><Portrait name={m.name} role="investor" size={90} /><b>{m.name}</b></span></div>
        <div className="mom-card du-card">
          <Score m={m} />
          {over ? <End done={{ pick: 0, good: over.who === "you" ? true : over.who === "them" ? false : null, head: over.who === "you" ? "One for you" : over.who === "them" ? `One for ${first(m.name)}` : "Settled", text: /[.!?]$/.test(over.text) ? over.text : `${over.text}.` }} close={close} icon={over.who === "you" ? "trophy" : over.who === "them" ? "frown" : "handshake"} />
            : <>
              <blockquote className="du-says">{quoteOf(game, m)}</blockquote>
              <h2>{q!.title}</h2><p>{q!.text}</p>
              {(q!.kind === "auction" || q!.kind === "poach") && <BidLine m={m} />}
              <div className="mom-opts">{q!.options.map((o, i) => <button key={o.label} disabled={o.off || (o.cost ?? 0) > money} onClick={() => pick(i)}><span><b>{o.label}</b><small>{o.sub}</small>{o.warn && <small className="du-warn">{o.warn}</small>}</span>{!!o.cost && <strong>{usdShort(o.cost)}</strong>}</button>)}</div>
              <small className="muted">{left <= 1 ? "Answer this week" : `You have ${left} weeks`}, or it becomes “{q!.options[q!.quiet]!.label}”</small>
              <button className="du-more" onClick={() => { put(key); open({ kind: "rivals" }); }}>All your rivals<Icon name="next" size={16} /></button></>}
        </div>
      </div>
    </div>
  );
}
