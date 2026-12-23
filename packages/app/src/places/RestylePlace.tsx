import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";

/** Change how an existing café looks. */
export function RestylePlace({ shopId }: { shopId: string }) {
  const shop = useApp((s) => s.game)!.shops[shopId];
  const open = useApp((s) => s.open);
  if (!shop) return null;
  return <PlaceFrame title="New look" subtitle={shop.name} icon="brush" onBack={() => open({ kind: "shop", shopId })}><p className="small muted">Choose how this café looks.</p></PlaceFrame>;
}
