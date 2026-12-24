import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { ShopTab } from "../tabs/ShopTab";
import { PremisesCard } from "./PropertyPlace";

export function ShopPlace({ shopId }: { shopId: string }) {
  const game = useApp((s) => s.game)!;
  const shop = game.shops[shopId];
  if (!shop) return <PlaceFrame title="Café"><p className="small muted">This café no longer exists.</p></PlaceFrame>;
  return (
    <PlaceFrame title={shop.name.replace(`${game.companyName} · `, "")} subtitle={game.districts[shop.districtId]?.name} icon="cup">
      <ShopTab shopId={shopId} />
      <div className="stack" style={{ marginTop: 12 }}><PremisesCard kind="shop" id={shopId} /></div>
    </PlaceFrame>
  );
}
