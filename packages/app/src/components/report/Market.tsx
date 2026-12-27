import type { DigestMarket, Mover } from "@b2b/engine";
import { usd } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Logo } from "../OutcomeSheet";
import { Section, change, tone, useGoTo } from "./parts";

const Change = ({ x }: { x: number }) => <span className={`wr-change ${tone(x)}`}><Icon name={x < 0 ? "down" : "up"} size={12} />{change(x).slice(1)}</span>;

/** Who rose and fell most, with the reason when there is one. Your own shares are in the paper. */
export function Market({ market: m, i }: { market: DigestMarket; i: number }) {
  const go = useGoTo();
  const mover = (x: Mover) => (
    <button key={x.id} className="wr-row" onClick={() => go({ kind: "listed", listedId: x.id })}>
      <Logo logo={x.logo} size={36} /><span className="wr-mid"><b>{x.name}</b><small>{x.why}</small></span><span className="wr-side"><Change x={x.change} /><small>{usd(x.price)}</small></span>
    </button>
  );
  return (
    <Section title="The market" note={<>All shares <Change x={m.change} /></>} i={i}>
      <div className="wr-card">
        {m.up.length > 0 && <><h4 className="wr-sub">Rose most</h4>{m.up.map(mover)}</>}
        {m.down.length > 0 && <><h4 className="wr-sub">Fell most</h4>{m.down.map(mover)}</>}
      </div>
    </Section>
  );
}
