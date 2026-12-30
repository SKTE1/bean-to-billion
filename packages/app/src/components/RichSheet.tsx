import { useMemo, useState } from "react";
import { RICH_SIZE, crownRematch, richView } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { plural } from "../places/parts";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { You } from "../ui/You";
import { Fold } from "./report/parts";
import { SheetBar } from "./SheetBar";

type Person = ReturnType<typeof richView>["full"][number];
const Move = ({ up }: { up: number }) => (up === 0 ? <small className="rl-move">–</small> : <small className={`rl-move ${up > 0 ? "pos" : "neg"}`} aria-label={`${Math.abs(up)} ${up > 0 ? "up" : "down"}`}><Icon name={up > 0 ? "up" : "down"} size={11} />{Math.abs(up)}</small>);

/** The richest people of the world, with you in it. */
export function RichSheet() {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), set = useApp((s) => s.setSheet), close = () => set(null), [more, setMore] = useState(10);
  const v = useMemo(() => richView(game), [game]), { rank, full } = v, up = rank && v.was ? v.was - rank : 0, need = full.at(-1)!.worth;
  const near = rank ? full.slice(Math.max(0, rank - 4), rank + 3) : full.slice(-4), movers = [...full].filter((p) => !p.you && p.rank <= 100 && Math.abs(p.up) < 200).sort((a, b) => Math.abs(b.up) / Math.sqrt(b.rank) - Math.abs(a.up) / Math.sqrt(a.rank)).slice(0, 3);
  const row = (p: Person) => {
    const body = <><span className="rl-no">{p.rank}</span><Portrait name={p.name} role={p.you ? "player" : "investor"} look={p.you ? game.avatar : undefined} size={38} /><span className="wr-mid"><b>{p.you ? "You" : p.name}</b><small>{p.from}{p.rival && <> · <em className="neg">your rival</em></>}</small></span><span className="right"><b>{usdShort(p.worth)}</b><Move up={p.up} /></span></>;
    if (p.rival) return <button key={p.name} className="wr-row" onClick={() => { close(); open({ kind: "rivals" }); }}>{body}</button>;
    return p.listedId ? <button key={p.name} className="wr-row" onClick={() => { close(); open({ kind: "listed", listedId: p.listedId! }); }}>{body}</button> : <div key={p.name + p.rank} className={`wr-row ${p.you ? "you" : ""}`}>{body}</div>;
  };
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Rich list" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Rich list" subtitle={`The ${RICH_SIZE} richest people`} onBack={() => set({ kind: "networth" })} onClose={close} />
        <div className="rl-hero">
          <span className="rl-face"><You size={76} />{rank && <i><Icon name="crown" size={20} /></i>}</span>
          {rank ? <><small>You are number</small><b>{rank}</b><span>{usdShort(v.worth)}{up !== 0 && <> · <em className={up > 0 ? "pos" : "neg"}>{up > 0 ? "up" : "down"} {Math.abs(up)} this month</em></>}</span></>
            : <><small>You are not on it yet</small><b>{usdShort(need - v.worth)}</b><span>more to get in</span><span className="meter"><span style={{ width: `${Math.max(2, Math.min(100, (v.worth / need) * 100))}%`, background: "var(--gold)" }} /></span></>}
          {rank && v.above && <p><Icon name="target" size={16} /> {usdShort(v.gap)} more and you pass {v.above.name}.</p>}
        </div>

        {game.crown?.foe && game.crown.phase !== "wait" && <button className="menu-item" onClick={() => { close(); open({ kind: "crown" }); }}><IconTile name="crown" tone="gold" /><span className="wr-mid"><b>{game.crown.phase === "won" ? "You are number one" : `You against ${game.crown.foe.name}`}</b><small>{game.crown.phase === "asked" ? "Wants to talk to you" : game.crown.phase === "on" ? `Round ${game.crown.round + 1}` : game.crown.phase === "vote" ? "The shareholders vote soon" : crownRematch(game) ? <em className="pos">Challenge them again</em> : game.crown.phase === "lost" && game.week < game.crown.from ? `You can try again in ${plural(game.crown.from - game.week, "week")}` : "How it went"}</small></span><Icon name="next" size={18} className="chev" /></button>}
        <div className="rl-top">{[full[1]!, full[0]!, full[2]!].map((p) => <div key={p.name} className={`p${p.rank}`}><Portrait name={p.you ? game.playerName || "You" : p.name} role={p.you ? "player" : "investor"} look={p.you ? game.avatar : undefined} size={p.rank === 1 ? 62 : 50} /><b>{p.you ? "You" : p.name}</b><small>{usdShort(p.worth)}</small><i>{p.rank}</i></div>)}</div>

        {!(rank && rank <= 10) && <><h3>{rank ? "Around you" : "The last ones on it"}</h3><div className="wr-card rl">{near.map(row)}</div></>}
        <h3>Moved most this month</h3><div className="wr-card rl">{movers.map(row)}</div>
        <h3>The top</h3>
        <div className="wr-card rl">{full.slice(0, more).map(row)}{more < RICH_SIZE && <Fold open={false} onClick={() => setMore(more === 10 ? 50 : more === 50 ? 150 : RICH_SIZE)}>Show more</Fold>}</div>
      </div>
    </div>
  );
}
