import { useState } from "react";
import type { DigestMarket, Mover } from "@b2b/engine";
import { usd } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Logo } from "../OutcomeSheet";
import { brief, Fold, Section, change, signedShort, tone, useGoTo } from "./parts";

const Change = ({ x }: { x: number }) => <span className={`wr-change ${tone(x)}`}><Icon name={x < 0 ? "down" : "up"} size={12} />{change(x).slice(1)}</span>;

/** Your shares first, then who rose and fell most, with the reason when there is one. */
export function Market({ market: m, i }: { market: DigestMarket; i: number }) {
  const go = useGoTo(), [all, setAll] = useState(false);
  const own = all ? m.own : m.own.slice(0, 3), gain = m.own.reduce((a, x) => a + x.gain, 0), value = m.own.reduce((a, x) => a + x.value, 0), paid = m.own.reduce((a, x) => a + x.dividend, 0);
  const mover = (x: Mover) => (
    <button key={x.id} className="wr-row" onClick={() => go({ kind: "listed", listedId: x.id })}>
      <Logo logo={x.logo} size={36} /><span className="wr-mid"><b>{x.name}</b><small>{x.why}</small></span><span className="wr-side"><Change x={x.change} /><small>{usd(x.price)}</small></span>
    </button>
  );
  return (
    <Section title="The market" note={<>All shares <Change x={m.change} /></>} i={i}>
      {(m.own.length > 0 || m.you) && (
        <div className="wr-card">
          {m.you && <button className="wr-row" onClick={() => go({ kind: "office", dept: "owners" })}><span className="wr-mid"><b>Your own company</b><small>{usd(m.you.price)} a share</small></span><Change x={m.you.change} /></button>}
          {m.own.length > 0 && <div className="wr-sum"><span><small>Your shares</small><b>{brief(value)}</b></span><span><small>This week</small><b className={tone(gain)}>{signedShort(gain)}</b></span>{paid > 0 && <span><small>Dividend</small><b className="pos">{signedShort(paid)}</b></span>}</div>}
          {own.map((x) => (
            <button key={x.id} className="wr-row" onClick={() => go({ kind: "listed", listedId: x.id })}>
              <Logo logo={x.logo} size={36} /><span className="wr-mid"><b>{x.name}</b><small>{x.why}</small></span><span className="wr-side"><b className={tone(x.gain)}>{signedShort(x.gain)}</b><Change x={x.change} /></span>
            </button>
          ))}
          {m.own.length > 3 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `All ${m.own.length} companies you own shares of`}</Fold>}
        </div>
      )}
      <div className="wr-card">
        {m.up.length > 0 && <><h4 className="wr-sub">Rose most</h4>{m.up.map(mover)}</>}
        {m.down.length > 0 && <><h4 className="wr-sub">Fell most</h4>{m.down.map(mover)}</>}
      </div>
    </Section>
  );
}
