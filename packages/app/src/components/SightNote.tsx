import { sightsWhy, type CityId } from "@b2b/engine";
import { useApp } from "../store";
import { Icon, IconTile } from "../ui/Icon";

/** "+18% people from Belém Tower, 90 m": why a spot near a sight is busier. Shows nothing when there is none near. Tap: the sight. */
export function SightNote({ spot, note }: { spot: { city: CityId; lot?: string }; /** What it means here. */ note?: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), why = sightsWhy(game, spot);
  if (!why) return null;
  return (
    <button className="sight-note" onClick={() => open({ kind: "monument", id: why.sights[0]!.id })}>
      <IconTile name="monument" tone="gold" size={36} />
      <span className="grow"><b>{why.text.replace("% from", "% people from")}</b>{note && <small>{note}</small>}</span>
      <Icon name="next" size={16} className="chev" />
    </button>
  );
}
