import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { ShopTab } from "../tabs/ShopTab";

export function ShopPlace({ shopId }: { shopId: string }) {
  const game = useApp((s) => s.game)!;
  const shop = game.shops[shopId];
  if (!shop) return <PlaceFrame title="Café"><p className="small muted">This café no longer exists.</p></PlaceFrame>;
  return (
    <PlaceFrame title={shop.name.replace(`${game.companyName} · `, "")} subtitle={game.districts[shop.districtId]?.name} icon="☕">
      <ShopTab shopId={shopId} />
    </PlaceFrame>
  );
}
