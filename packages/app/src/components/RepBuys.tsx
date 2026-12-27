import { REP_SHARES, investingFund, repBuying, repRoom, repShare, type RepBuys as Order } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { Seg, plural, usdShort } from "../places/parts";

const TEXT: Record<Order, string> = {
  none: "You buy shares yourself",
  best: "Buys where the score is high enough to fill the round",
  all: "Buys every share that is for sale, the weak ones too",
};
const pct1 = (x: number) => `${+(x * 100).toFixed(1)}%`;

/** Your order for the board representative at the startup hub: nothing, the most promising, or everything. Your fund always goes first. */
export function RepBuys({ list = 3 }: { /** How many of the last purchases show. */ list?: number }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), e = game.executives?.rep, how = repBuying(game), share = repShare(game), done = game.hub?.repBuys ?? [];
  if (!e) return <div className="card lines"><button className="line rep-row" onClick={() => open({ kind: "office", dept: "csuite" })}><IconTile name="cart" tone="gold" /><span className="grow"><b>Let somebody buy for you</b><small className="muted">A board representative can buy the shares you want</small></span><Icon name="next" size={16} className="chev" /></button></div>;
  const first = e.name.split(" ")[0];
  return (
    <div className="card rep-buys">
      <div className="line"><Portrait name={e.name} role="rep" size={44} /><span className="grow"><b>{how === "none" ? `Let ${first} buy for you` : `${first} buys for you`}</b><small className="muted">{TEXT[how]}</small></span></div>
      <Seg<Order> value={how} onPick={(repBuys) => act({ type: "setExecPolicy", repBuys })} options={[["none", "Nothing"], ["best", "Most promising"], ["all", "Everything"]]} />
      {how !== "none" && <>
        <Seg<number> label="Most of your balance, every 4 weeks" value={share} onPick={(repShare) => act({ type: "setExecPolicy", repShare })} options={REP_SHARES.map((x) => [x, `${Math.round(x * 100)}%`] as [number, string])} />
        <p className="tiny muted">Now up to {usdShort(repRoom(game))}. {investingFund(game) ? `Your fund goes first, ${first} buys what is left.` : `${first} buys once a week.`} Never with borrowed money.</p>
        {done.length > 0 && <div className="lines">{done.slice(0, list).map((x) => { const st = game.startups?.[x.startupId], ago = game.week - x.week; return (
          <button key={`${x.week}${x.startupId}`} className="plain line" disabled={!st} onClick={() => open({ kind: "startup", startupId: x.startupId })}><IconTile name="hub" tone="violet" /><span className="grow"><b>{x.name}</b><small className="muted">{pct1(x.part)} {ago <= 1 ? "last week" : `${plural(ago, "week")} ago`}</small></span><b>{usdShort(x.cost)}</b></button>); })}</div>}
      </>}
    </div>
  );
}
