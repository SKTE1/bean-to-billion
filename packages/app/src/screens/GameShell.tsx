import { useState , useEffect } from "react";
import { HotelPlace, HotelsPlace } from "../places/HotelPlace";
import { AiLabPlace } from "../places/AiLabPlace";
import { BuildingListingPlace, BuildingPlace, PropertyPlace } from "../places/PropertyPlace";
import { DiningPlace, NewRestaurantPlace, RestaurantPlace } from "../places/DiningPlace";
import { LawPlace } from "../places/LawPlace";
import { StatsSheet } from "../components/StatsSheet";
import { FundsPlace } from "../places/FundsDept";
import { CITIES, START_YEAR } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { CityMap } from "../map/CityMap";
import { MonumentPlace } from "../places/MonumentPlace";
import { RestylePlace } from "../places/RestylePlace";
import { WeekReportSheet } from "../components/WeekReportSheet";
import { Toast } from "../components/Toast";
import { CitySheet } from "../components/CitySheet";
import { EventPopup } from "../components/EventPopup";
import { SettingsSheet } from "../components/SettingsSheet";
import { NetWorthSheet } from "../components/NetWorthSheet";
import { AgendaSheet, MeetingSheet } from "../components/BoardSheets";
import { OutcomeSheet } from "../components/OutcomeSheet";
import { ExchangePlace, ListedPlace } from "../places/ExchangePlace";
import { SkipConfirm } from "../components/SkipConfirm";
import { usdShort } from "../lib/format";
import { ShopPlace } from "../places/ShopPlace";
import { OfficePlace } from "../places/OfficePlace";
import { BankPlace } from "../places/BankPlace";
import { AgencyPlace } from "../places/AgencyPlace";
import { LeasePlace } from "../places/LeasePlace";
import { LockedPlace } from "../places/LockedPlace";
import { HubPlace, StartupPlace } from "../places/HubPlace";
import { LandListPlace, PlotPlace } from "../places/LandPlace";
import { hasDept } from "@b2b/engine";

export function GameShell() {
  const game = useApp((s) => s.game)!;
  const place = useApp((s) => s.place);
  // Tint the iPhone status bar / home-bar area like the screen behind it: sky blue on the map, page colour elsewhere.
  useEffect(() => {
    const m = document.querySelector('meta[name="theme-color"]');
    const page = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#fbf6ee";
    m?.setAttribute("content", place ? page : "#86cfe6");
  }, [place]);
  const open = useApp((s) => s.open);
  const showReport = useApp((s) => s.showWeekReport);
  const showEvents = useApp((s) => s.showEvents);
  const menuOpen = useApp((s) => s.menuOpen);
  const citySheet = useApp((s) => s.citySheet);
  const sheet = useApp((s) => s.sheet);
  const viewCity = useApp((s) => s.viewCity) ?? game.startCity;

  return (
    <div className="game">
      <CityMap game={game} city={viewCity} place={place} covered={showReport || showEvents} onOpen={open} />
      {!place && <TopBar />}
      {!place && <BottomBar />}
      {menuOpen && <SettingsSheet />}
      {citySheet && <CitySheet />}
      {place && <PlaceView place={place} />}
      {sheet?.kind === "networth" && <NetWorthSheet />}
      {sheet?.kind === "stats" && <StatsSheet />}
      {sheet?.kind === "meeting" && <MeetingSheet key={sheet.companyId} companyId={sheet.companyId} />}
      {sheet?.kind === "agenda" && <AgendaSheet companyId={sheet.companyId} />}
      {sheet?.kind === "outcomes" && <OutcomeSheet items={sheet.items} />}
      {showEvents && <EventPopup />}
      {!showEvents && showReport && <WeekReportSheet />}
      <Toast />
    </div>
  );
}

function PlaceView({ place }: { place: Place }) {
  switch (place.kind) {
    case "shop": return <ShopPlace shopId={place.shopId} />;
    case "office": return <OfficePlace dept={place.dept} />;
    case "bank": return <BankPlace />;
    case "agency": return <AgencyPlace />;
    case "land": return <LandListPlace />;
    case "plot": return <PlotPlace plotId={place.plotId} />;
    case "lease": return <LeasePlace listingId={place.listingId} />;
    case "exchange": return <ExchangePlace />;
    case "funds": return <FundsPlace />;
    case "law": return <LawPlace />;
    case "dining": return <DiningPlace />;
    case "property": return <PropertyPlace />;
    case "building": return <BuildingPlace buildingId={place.buildingId} />;
    case "hotels": return <HotelsPlace />;
    case "hotel": return <HotelPlace hotelId={place.hotelId} />;
    case "ai": return <AiLabPlace />;
    case "buildingListing": return <BuildingListingPlace listingId={place.listingId} />;
    case "restaurant": return <RestaurantPlace restaurantId={place.restaurantId} />;
    case "newRestaurant": return <NewRestaurantPlace listingId={place.listingId} />;
    case "listed": return <ListedPlace listedId={place.listedId} />;
    case "monument": return <MonumentPlace id={place.id} />;
    case "restyle": return <RestylePlace shopId={place.shopId} />;
    case "hub": return <HubPlace />;
    case "startup": return <StartupPlace startupId={place.startupId} />;
  }
}

function TopBar() {
  const game = useApp((s) => s.game)!;
  const busy = useApp((s) => s.busy);
  const pending = useApp((s) => s.pending.length);
  const nextWeek = useApp((s) => s.nextWeek);
  const open = useApp((s) => s.open);
  const go = useApp((s) => s.go);
  const setSheet = useApp((s) => s.setSheet);
  const meetings = Object.values(game.boards ?? {}).filter((b) => b.meeting && !b.autoVote).length;
  const [ask, setAsk] = useState(false);
  const play = () => (localStorage.getItem("b2b.skipConfirm") === "off" ? nextWeek() : setAsk(true));
  const company = game.entities[game.mainCompanyId]!;
  const weekOfYear = (game.week % 52) + 1;
  const year = START_YEAR + Math.floor(game.week / 52);
  return (
    <header className="hud-top">
      <div className="hud-left">
      <button className="avatar-btn" onClick={() => setSheet({ kind: "networth" })} aria-label="Net worth">
        {(game.playerName || "?").trim().slice(0, 1).toUpperCase()}
        {meetings > 0 && <i className="dot-badge">{meetings}</i>}
      </button>
      <button key={game.week} className="hud-pill cashpill bump" onClick={() => open(hasDept(game, "finance") ? { kind: "office", dept: "finance" } : { kind: "bank" })}>
        {(() => { const subs = [game.dining?.companyId, game.property?.companyId, game.hotelGroup?.companyId, game.ai?.companyId].map((id) => (id ? game.entities[id] : undefined)).filter(Boolean); const d = subs.length > 0; const cash = company.ledger.cash + subs.reduce((a, x) => a + x!.ledger.cash, 0); return <>
          <span className="tiny muted">{game.companyName}{d ? " group" : ""}</span>
          <b className={cash < 0 ? "neg" : ""}>{usdShort(cash)}</b></>; })()}
      </button>
      </div>
      {game.gameOver ? (
        <button className="weekbtn over" onClick={() => go("title")}>Game over</button>
      ) : (
        <button className={`weekbtn ${busy ? "busy" : ""}`} disabled={busy} onClick={play} aria-label="Play this week">
          <span className="wk">W{weekOfYear} <small>{year}</small></span>
          <span className="go">{pending > 0 ? `${pending} queued` : "play"} ›</span>
        </button>
      )}
      {ask && <SkipConfirm onClose={() => setAsk(false)} onSkip={() => { setAsk(false); nextWeek(); }} />}
    </header>
  );
}

function BottomBar() {
  const game = useApp((s) => s.game)!;
  const setMenu = useApp((s) => s.setMenu);
  const setCitySheet = useApp((s) => s.setCitySheet);
  const city = CITIES[useApp((s) => s.viewCity) ?? game.startCity];
  return (
    <nav className="hud-bottom">
      <button className="hud-pill citypill" onClick={() => setCitySheet(true)}>
        <span className="flag">{city.flag}</span>
        <b>{city.name}</b>
        <span className="tiny muted">{game.cities.length} {game.cities.length === 1 ? "city" : "cities"} ▾</span>
      </button>
      <button className="hud-round" onClick={() => setMenu(true)} aria-label="Settings">⚙︎</button>
    </nav>
  );
}
