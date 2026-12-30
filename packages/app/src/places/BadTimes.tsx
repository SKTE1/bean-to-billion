import { CRISES, crisisNow, hard, hoardNow, storeSeason, type ChainKind, type HardSector } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";
import "../css/world.css";

const STORES: Partial<Record<HardSector, ChainKind>> = { food: "food", beauty: "beauty", home: "home" };
/** What the bad times of now do to this part of the group: some sell less, and some more. */
export function BadTimes({ parts }: { parts: [sector: HardSector, name: string][] }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = crisisNow(game);
  if (!c) return null;
  const list = parts.map(([k, name]) => ({ k, name, x: hard(game, k) * (k === "food" ? hoardNow(game)?.sold ?? 1 : 1) - 1, busy: STORES[k] ? storeSeason(STORES[k]!, game.week - 1) : 1 })), felt = list.filter((p) => Math.abs(p.x) > 0.03), hidden = felt.filter((p) => p.x < 0 && p.busy > 1.1);
  if (!felt.length) return null;
  return (
    <button className="card bad-times" onClick={() => open({ kind: "world" })}>
      <span className="bt-top"><IconTile name={CRISES[c.kind].icon} tone="accent" size={40} /><span className="grow"><b>{CRISES[c.kind].name}</b><small className="muted">Sales now, against a usual week</small></span><Icon name="next" size={16} className="chev" /></span>
      <span className="bt-parts">{felt.map((p) => <span key={p.k} className={p.x < 0 ? "down" : "up"}><small>{p.name}</small><b>{p.x < 0 ? "−" : "+"}{Math.round(Math.abs(p.x) * 100)}%</b></span>)}</span>
      {hidden.length > 0 && <small className="muted">The busy season hides it for now: {hidden.map((p) => p.name.toLowerCase()).join(" and ")} stores sell {Math.round((Math.max(...hidden.map((p) => p.busy)) - 1) * 100)}% more in these weeks.</small>}
    </button>
  );
}
