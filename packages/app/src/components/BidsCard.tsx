import { LABEL, bidLeaves, bidsFor, groupCoValue, type GroupKind } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { Facts } from "../places/parts";
import { IconTile } from "../ui/Icon";

/** Every open bid for one of your group companies: any number of buyers can bid at once. */
export function BidsCard({ kind }: { kind: GroupKind }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const bids = bidsFor(game, kind);
  if (!bids.length) return null;
  const value = groupCoValue(game, kind);
  const co = game.entities[game.mainCompanyId]!;
  return (
    <div className="card highlight">
      <strong>{bids.length === 1 ? "A buyer wants" : `${bids.length} buyers want`} your {LABEL[kind]}</strong>
      <p className="tiny muted">It's worth {usdShort(value)} now. Selling pays {co.name}; the company, its staff and its debts leave the group, and the other bids lapse.</p>
      {bids.map((b, i) => (
        <div key={b.id} className="stack" style={{ gap: 6 }}>
          <div className="line"><IconTile name={b.icon} tone="gold" /><span className="grow"><b>{b.buyer}{i === 0 && bids.length > 1 && <> <span className="badge good">Best</span></>}</b><small className="muted">+{Math.round((b.price / Math.max(1, value) - 1) * 100)}% · answer by week {b.expires}</small></span><b>{usdShort(b.price)}</b></div>
          {(({ tax, cash, left }) => <Facts rows={[tax > 0 && ["Tax on the profit", `−${usdShort(tax)}`], cash > 0 && ["Cash that goes with the company", `−${usdShort(cash)}`], ["Extra in your account", usdShort(left), left >= 0 ? "pos" : "neg"]]} />)(bidLeaves(game, b))}
          <div className="row"><button className="btn small ghost grow" onClick={() => act({ type: "answerBid", bidId: b.id, accept: false })}>Say no</button><button className="btn small grow" onClick={() => act({ type: "answerBid", bidId: b.id, accept: true })}>Sell for {usdShort(b.price)}</button></div>
        </div>
      ))}
    </div>
  );
}

/** A note that the company was sold, shown on its empty page. */
export function SoldNote({ kind }: { kind: GroupKind }) {
  const game = useApp((s) => s.game)!;
  const x = [...(game.sold ?? [])].reverse().find((s) => s.kind === kind);
  if (!x) return null;
  return <div className="card"><div className="line"><IconTile name="money" tone="gold" /><span className="grow"><b>{x.name} was sold</b><small className="muted">{x.buyer} bought it in week {x.week} for {usdShort(x.price)}. You can start a new one.</small></span></div></div>;
}
