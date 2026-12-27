import { REP_KEEPS, repSells, repSellsShares, type RepSale } from "@b2b/engine";
import { useApp } from "../store";
import { IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Seg, Setting, goodBad, plural, signed, usdShort } from "../places/parts";
import { Toggle } from "./ShopCards";

const LOOK: Record<RepSale["kind"], [icon: string, tone: Tone]> = { buyer: ["handshake", "gold"], listing: ["bell", "teal"], shares: ["exchange", "blue"] };

/** Your order for the board representative when somebody wants to buy: ask you, or decide. With what they sold and why. */
export function RepSells({ list = 3 }: { /** How many of the last sales show. */ list?: number }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = game.executives?.rep, on = repSells(game), shares = repSellsShares(game), done = game.hub?.repSales ?? [];
  if (!e) return null;
  const first = e.name.split(" ")[0];
  return (
    <div className="card rep-buys">
      <div className="line"><Portrait name={e.name} role="rep" size={44} /><span className="grow"><b>{on ? `${first} sells for you` : `Let ${first} sell for you`}</b><small className="muted">{on ? "Answers buyers, and picks what to keep when a startup goes to the exchange" : "Buyers and the exchange wait for your answer"}</small></span></div>
      <Seg<string> value={on ? "rep" : "you"} onPick={(v) => act({ type: "setExecPolicy", repAsks: v === "you" })} options={[["you", "You decide"], ["rep", `${first} decides`]]} />
      <Setting title="Shares on the exchange too" sub={shares ? `Sells what looks too dear. A stake of ${Math.round(REP_KEEPS * 100)}% or more stays` : "Off: only you sell those"}><Toggle on={shares} onChange={(repShares) => act({ type: "setExecPolicy", repShares })} /></Setting>
      <p className="tiny muted">Your own companies are never sold without you.</p>
      {done.length > 0 && <div className="lines">{done.slice(0, list).map((x) => { const ago = game.week - x.week, [icon, tone] = LOOK[x.kind], st = game.startups?.[x.id], lc = game.exchange?.companies[x.id]; return (
        <button key={`${x.week}${x.id}${x.kind}`} className="plain line" disabled={!st && !lc} onClick={() => open(lc ? { kind: "listed", listedId: x.id } : { kind: "startup", startupId: x.id })}><IconTile name={icon} tone={tone} /><span className="grow"><b>{x.name}</b><small className="muted">{x.why}, {ago <= 1 ? "last week" : `${plural(ago, "week")} ago`}</small></span><span className="right"><b>{usdShort(x.got)}</b><small className={goodBad(x.got - x.cost)}>{signed(x.got - x.cost)}</small></span></button>); })}</div>}
    </div>
  );
}
