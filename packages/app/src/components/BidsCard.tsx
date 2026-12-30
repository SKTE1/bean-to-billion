import { weekToDate } from "@b2b/engine";
import { LABEL, bidLeaves, bidsFor, groupCoValue, onSale, over, saleWaits, type GroupKind } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { Facts } from "../places/parts";
import { IconTile } from "../ui/Icon";
import { Toggle } from "./ShopCards";

/** The switch to put a whole company up for sale, and below it what buyers offer. Nobody calls while it is off. */
export function SaleCard({ kind }: { kind: GroupKind }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), on = onSale(game, kind), wait = on ? saleWaits(game, kind) : null, n = bidsFor(game, kind).length;
  const note = !on ? (n ? "Off: no new offers come in." : "Off: nobody makes an offer.") : wait ? ("weeks" in wait ? `Buyers want to see a full year first: ${wait.weeks} more week${wait.weeks === 1 ? "" : "s"}.` : `Buyers only look from ${usdShort(wait.value)}.`)
    : n ? "Buyers can make an offer. You choose." : "Buyers are looking. An offer can come any week, you choose.";
  return (
    <>
      <div className="card lines"><div className="set-row"><IconTile name="tag" tone={on ? "gold" : "muted"} /><span className="grow"><b>Sell this company</b><small>{note}</small></span><Toggle on={on} onChange={(v) => { if (v || !n || confirm(n === 1 ? "Stop selling? The open offer is then gone." : `Stop selling? The ${n} open offers are then gone.`)) act({ type: "offerCompany", kind, on: v }); }} /></div></div>
      <BidsCard kind={kind} />
    </>
  );
}

/** Every open bid for one of your group companies: any number of buyers can bid at once. */
function BidsCard({ kind }: { kind: GroupKind }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const bids = bidsFor(game, kind);
  if (!bids.length) return null;
  const value = groupCoValue(game, kind);
  const co = game.entities[game.mainCompanyId]!;
  return (
    <div className="card highlight">
      <strong>{bids.length === 1 ? "A buyer wants" : `${bids.length} buyers want`} your {LABEL[kind]}</strong>
      <p className="tiny muted">It's worth {usdShort(value)} now. When you sell, its staff and its debts go too, and {co.name} gets the money.</p>
      {bids.map((b, i) => (
        <div key={b.id} className="stack" style={{ gap: 6 }}>
          <div className="line"><IconTile name={b.icon} tone="gold" /><span className="grow"><b>{b.buyer}{i === 0 && bids.length > 1 && <> <span className="badge good">Best</span></>}</b><small className="muted">{over(b.price, value)}, {b.expires <= game.week ? "this week only" : `${b.expires - game.week + 1} weeks left`}</small></span><b>{usdShort(b.price)}</b></div>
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
  return <div className="card"><div className="line"><IconTile name="money" tone="gold" /><span className="grow"><b>{x.name} was sold</b><small className="muted">{x.buyer} bought it in {weekToDate(x.week)} for {usdShort(x.price)}. You can start a new one.</small></span></div></div>;
}
