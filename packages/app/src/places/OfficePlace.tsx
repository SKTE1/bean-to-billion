import { useEffect } from "react";
import { CITIES, hqCity, officeIn, type CityId } from "@b2b/engine";
import { useApp, type Department } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { DeskTab } from "../tabs/DeskTab";
import { FinanceTab } from "../tabs/FinanceTab";
import { ChainDept } from "./ChainDept";
import { MarketDept } from "./MarketDept";
import { GrowthDept } from "./GrowthDept";
import { CSuiteDept } from "./CSuiteDept";
import { ResearchDept } from "./ResearchDept";
import { SupplyDept } from "./SupplyDept";
import { OwnersDept } from "./OwnersDept";
import { FloorsDept } from "./FloorsDept";
import { RoomStrip } from "./office/House";
import { HrDept } from "./office/HrDept";
import { MarketingDept } from "./office/MarketingDept";
import { storeys } from "./office/rooms";

/** The head office: the desk with all rooms, or one department with a slim line to the others. */
export function OfficePlace({ dept }: { dept: Department }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const here = officeIn(game, city), floors = here?.floors.length ?? 0;
  const room = storeys(game).flatMap((f) => f.rooms).find((r) => r.id === dept);
  // Finance, marketing and HR need a team of their own: without one the page shows what it costs.
  const noTeam = !!room?.locked && (dept === "finance" || dept === "marketing" || dept === "hr"), show: Department = noTeam ? "floors" : dept;

  // Another room starts at its top.
  useEffect(() => { document.querySelector(".place-scroll")?.scrollTo({ top: 0 }); }, [dept]);

  if (!room) return (
    <PlaceFrame title={floors ? (hqCity(game) === city ? "Head office" : `${CITIES[city].name} office`) : "Office tower"} icon="building"
      subtitle={floors ? `${here!.address}, ${floors} floor${floors > 1 ? "s" : ""} rented` : `Floors for rent in the business district of ${CITIES[city].name}`}>
      <DeskTab />
    </PlaceFrame>
  );
  return (
    <PlaceFrame title={room.label} subtitle={noTeam ? "Needs a floor and a specialist" : room.about} icon={room.icon} onBack={() => open({ kind: "office", dept: "desk" })}>
      <RoomStrip at={dept} />
      {show === "chain" && <ChainDept />}
      {show === "market" && <MarketDept />}
      {show === "growth" && <GrowthDept />}
      {show === "csuite" && <CSuiteDept />}
      {show === "rnd" && <ResearchDept />}
      {show === "supply" && <SupplyDept />}
      {show === "owners" && <OwnersDept />}
      {show === "finance" && <FinanceTab />}
      {show === "marketing" && <MarketingDept />}
      {show === "hr" && <HrDept />}
      {show === "floors" && <FloorsDept city={city} highlight={noTeam ? dept : undefined} />}
    </PlaceFrame>
  );
}
