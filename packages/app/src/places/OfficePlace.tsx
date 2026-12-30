import { weekToDate } from "@b2b/engine";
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
import { FranchiseDept } from "./FranchiseDept";
import { FloorsDept } from "./FloorsDept";
import { House, Neighbours } from "./office/House";
import { HrDept } from "./office/HrDept";
import { TrophyRoom } from "./office/TrophyRoom";
import { MarketingDept } from "./office/MarketingDept";
import { floorsOf } from "./office/rooms";

/** The head office: the building with its floors, or one room of it. */
export function OfficePlace({ dept }: { dept: Department }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const hq = hqCity(game), away = city !== hq, seat = officeIn(game, hq), here = officeIn(game, city), room = floorsOf(game).flatMap((f) => f.rooms).find((r) => r.id === dept);
  // Finance, marketing and HR need a team of their own: without one the page shows what it costs.
  const noTeam = !!room?.locked && (dept === "finance" || dept === "marketing" || dept === "hr"), show: Department = noTeam ? "floors" : dept;
  // Another room starts at its top.
  useEffect(() => { document.querySelector(".place-scroll")?.scrollTo({ top: 0 }); }, [dept]);

  // The head office is only in its own city. Elsewhere you find the office of that city, or floors to rent.
  if (away && (!room || dept === "floors")) return (
    <PlaceFrame title={here ? `Office in ${CITIES[city].name}` : "Offices to let"} subtitle={here ? `${here.address}, ${CITIES[city].name}` : `No office in ${CITIES[city].name} yet`} icon="building"><FloorsDept city={city} /></PlaceFrame>
  );
  if (!room) return (
    <PlaceFrame title={game.companyName} subtitle={seat ? `Head office, ${seat.address}, ${CITIES[hq].name}` : "A small office with big plans"} icon="building">
      {game.gameOver && <div className="card alert"><strong>Game over</strong><p className="small">{game.gameOver.reason} The bank closed your accounts in {weekToDate(game.gameOver.week)}.</p></div>}
      <House />
    </PlaceFrame>
  );
  return (
    <PlaceFrame title={room.label} subtitle={noTeam ? "Rent its floor to start" : room.about} icon={room.icon} onBack={away ? undefined : () => open({ kind: "office", dept: "desk" })}>
      {!away && <Neighbours at={dept} />}
      {show === "today" && <DeskTab />}
      {show === "chain" && <ChainDept />}
      {show === "market" && <MarketDept />}
      {show === "growth" && <GrowthDept />}
      {show === "csuite" && <CSuiteDept />}
      {show === "rnd" && <ResearchDept />}
      {show === "supply" && <SupplyDept />}
      {show === "owners" && <OwnersDept />}
      {show === "franchise" && <FranchiseDept />}
      {show === "finance" && <FinanceTab />}
      {show === "marketing" && <MarketingDept />}
      {show === "hr" && <HrDept />}
      {show === "trophies" && <TrophyRoom />}
      {show === "floors" && <FloorsDept city={city} highlight={noTeam ? dept : undefined} />}
    </PlaceFrame>
  );
}
