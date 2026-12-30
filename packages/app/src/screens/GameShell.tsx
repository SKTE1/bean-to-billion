import { ClubPlace } from "../places/ClubPlace";
import { AirPlace } from "../places/AirPlace";
import { BlockPlace } from "../places/BlockPlace";
import { EnergyPlace } from "../places/EnergyPlace";
import { FactoryPlace } from "../places/FactoryPlace";
import { IndustryPlace } from "../places/IndustryPlace";
import { PlantsPlace } from "../places/PlantsPlace";
import { Drill } from "../components/Drill";
import { Countdown } from "../components/Countdown";
import { Summons } from "../components/Summons";
import { Crash } from "../components/Crash";
import { WorldPlace } from "../places/WorldPlace";
import { PoliticsPlace } from "../places/PoliticsPlace";
import { MegaPlace } from "../places/MegaPlace";
import { AirRoutePlace, NewRoutePlace } from "../places/AirRoute";
import { AirportPlace } from "../places/AirportPlace";
import { SportsPlace } from "../places/SportsPlace";
import { RegionPlace } from "../places/RegionPlace";
import { ChainPlace, StoresPlace } from "../places/StoresPlace";
import { LabelPlace, NewLabelPlace } from "../places/LabelPlace";
import { HotelListingPlace, PackagePlace } from "../places/ForSale";
import { MoneySheet } from "../components/MoneySheet";
import { Component, createRef, useEffect, useMemo, useState, type ReactNode } from "react";
import { HotelPlace, HotelsPlace } from "../places/HotelPlace";
import { AiLabPlace } from "../places/AiLabPlace";
import { BuildingListingPlace, BuildingPlace, PropertyPlace } from "../places/PropertyPlace";
import { DiningPlace, NewRestaurantPlace, RestaurantPlace } from "../places/DiningPlace";
import { LawPlace } from "../places/LawPlace";
import { RivalsPlace } from "../places/RivalsPlace";
import { StatsSheet } from "../components/StatsSheet";
import { FundsPlace } from "../places/FundsDept";
import { CITIES, START_YEAR } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { CityMap } from "../map/CityMap";
import { MonumentPlace } from "../places/MonumentPlace";
import { RestylePlace } from "../places/RestylePlace";
import { WeekReportSheet } from "../components/WeekReportSheet";
import { Toast, Unsaved } from "../components/Toast";
import { CitySheet } from "../components/CitySheet";
import { EventPopup } from "../components/EventPopup";
import { SettingsSheet } from "../components/SettingsSheet";
import { NetWorthSheet } from "../components/NetWorthSheet";
import { RichSheet } from "../components/RichSheet";
import { Moment } from "../components/Moment";
import { Coach, useStep } from "../components/Coach";
import { HowTo } from "../components/HowTo";
import { NewPart, Tip } from "../components/NewPart";
import { Party } from "../components/Party";
import { AgendaSheet, MeetingSheet } from "../components/BoardSheets";
import { OutcomeSheet } from "../components/OutcomeSheet";
import { ExchangePlace, ListedPlace } from "../places/ExchangePlace";
import { PlayedSheet, PlayingOn, PlayOnAsk } from "../components/PlayOn";
import { Crown } from "../components/Crown";
import { CrownPlace } from "../places/CrownPlace";
import { SkipConfirm } from "../components/SkipConfirm";
import { usdShort } from "../lib/format";
import { useTheme } from "../lib/settings";
import { AvatarEditor } from "../components/AvatarEditor";
import { Duel } from "../components/Duel";
import { Hammer } from "../components/Hammer";
import { groupCash, signed } from "../map/text";
import { Icon } from "../ui/Icon";
import { You } from "../ui/You";
import { ShopPlace } from "../places/ShopPlace";
import { OfficePlace } from "../places/OfficePlace";
import { BankPlace } from "../places/BankPlace";
import { AgencyPlace } from "../places/AgencyPlace";
import { LeasePlace } from "../places/LeasePlace";
import { LockedPlace } from "../places/LockedPlace";
import { HubPlace, StartupPlace } from "../places/HubPlace";
import { LandListPlace, PlotPlace } from "../places/LandPlace";
import { auctionOpen, canPlayOn, hasDept, challenger, waitsForYou } from "@b2b/engine";

export function GameShell() {
  const game = useApp((s) => s.game)!;
  const place = useApp((s) => s.place);
  const theme = useTheme();
  // Tint the iPhone status bar / home-bar area like the screen behind it: sky on the map, page colour elsewhere.
  useEffect(() => {
    const color = getComputedStyle(document.documentElement).getPropertyValue(place ? "--bg" : "--sky").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color || "#cfe8f0");
  }, [place, theme]);
  const open = useApp((s) => s.open);
  const showReport = useApp((s) => s.showWeekReport);
  const showEvents = useApp((s) => s.showEvents);
  const menuOpen = useApp((s) => s.menuOpen);
  const face = useApp((s) => s.face), setFace = useApp((s) => s.setFace), act = useApp((s) => s.act);
  const citySheet = useApp((s) => s.citySheet);
  const sheet = useApp((s) => s.sheet);
  const viewCity = useApp((s) => s.viewCity) ?? game.startCity;
  const covered = useApp((s) => !!s.playing || !!s.played) || showReport || showEvents;

  return (
    <div className="game">
      <CityMap game={game} city={viewCity} place={place} covered={covered} onOpen={open} />
      {!place && <TopBar />}
      {!place && <BottomBar />}
      {!place && <Coach />}
      {menuOpen && <SettingsSheet />}
      {citySheet && <CitySheet />}
      <PageSlide open={!!place} still={covered}>{place && <PlaceView place={place} />}</PageSlide>
      {sheet?.kind === "networth" && <NetWorthSheet />}
      {sheet?.kind === "money" && <MoneySheet />}
      {sheet?.kind === "rich" && <RichSheet />}
      {sheet?.kind === "stats" && <StatsSheet />}
      {sheet?.kind === "meeting" && <MeetingSheet key={sheet.companyId} companyId={sheet.companyId} />}
      {sheet?.kind === "agenda" && <AgendaSheet companyId={sheet.companyId} />}
      {sheet?.kind === "outcomes" && <OutcomeSheet items={sheet.items} />}
      {showEvents && <EventPopup />}
      {!showEvents && showReport && <WeekReportSheet />}
      <PlayingOn />
      <PlayedSheet />
      {game.party && !covered && !sheet && !game.gameOver && <Party />}
      {game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !face && !game.gameOver && <Moment />}
      <Crown ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "crown"} />
      <Hammer ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "rivals" && place?.kind !== "airport"} />
      <Drill ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "rivals" && place?.kind !== "block" && !auctionOpen(game)} />
      <Crash ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "rivals"} />
      <Summons ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "rivals"} />
      <Countdown ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "rivals"} />
      <Duel ready={!game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && place?.kind !== "rivals"} />
      {!!game.partsNew?.length && !place && !game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver && <NewPart />}
      <Tip ready={!game.partsNew?.length && !place && !game.shows?.open && !game.party && !covered && !sheet && !menuOpen && !citySheet && !face && !game.gameOver} />
      <HowTo />
      {face && <AvatarEditor name={game.playerName || "You"} from={game.avatar} onClose={() => setFace(false)} onDone={(look) => { act({ type: "setAvatar", look }); setFace(false); }} />}
      <Toast />
      <Unsaved />
    </div>
  );
}

/**
 * Lets a closing page slide away while the map moves back underneath. React has already let go of the page by then, so a
 * picture of it (a copy of its elements) does the last movement.
 */
class PageSlide extends Component<{ open: boolean; still: boolean; children: ReactNode }> {
  private box = createRef<HTMLDivElement>();
  override getSnapshotBeforeUpdate(prev: { open: boolean }): HTMLElement | null {
    const page = this.box.current?.firstElementChild as HTMLElement | null | undefined;
    if (!prev.open || this.props.open || this.props.still || !page || page.getElementsByTagName("*").length > 2500 || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    const copy = page.cloneNode(true) as HTMLElement, at = page.querySelector(".place-scroll")?.scrollTop ?? 0;
    copy.classList.add("leaving"); copy.setAttribute("aria-hidden", "true"); copy.inert = true;
    copy.style.setProperty("--scrolled", `${-at}px`);
    return copy;
  }
  override componentDidUpdate(_p: unknown, _s: unknown, copy: HTMLElement | null): void {
    if (!copy) return;
    this.box.current?.parentElement?.append(copy);
    setTimeout(() => copy.remove(), 300);
  }
  override render() { return <div ref={this.box}>{this.props.children}</div>; }
}

function PlaceView({ place }: { place: Place }) {
  switch (place.kind) {
    case "shop": return <ShopPlace shopId={place.shopId} />;
    case "office": return <OfficePlace dept={place.dept} />;
    case "bank": return <BankPlace tab={place.tab} />;
    case "agency": return <AgencyPlace />;
    case "land": return <LandListPlace />;
    case "plot": return <PlotPlace plotId={place.plotId} />;
    case "lease": return <LeasePlace listingId={place.listingId} />;
    case "exchange": return <ExchangePlace />;
    case "funds": return <FundsPlace />;
    case "law": return <LawPlace />;
    case "world": return <WorldPlace />;
    case "politics": return <PoliticsPlace bloc={place.bloc} />;
    case "rivals": return <RivalsPlace />;
    case "crown": return <CrownPlace />;
    case "dining": return <DiningPlace />;
    case "property": return <PropertyPlace />;
    case "building": return <BuildingPlace buildingId={place.buildingId} />;
    case "hotels": return <HotelsPlace />;
    case "hotel": return <HotelPlace hotelId={place.hotelId} />;
    case "ai": return <AiLabPlace key={place.tab} start={place.tab} />;
    case "buildingListing": return <BuildingListingPlace listingId={place.listingId} />;
    case "hotelListing": return <HotelListingPlace listingId={place.listingId} />;
    case "sports": return <SportsPlace key={place.at ? `${place.at.city}${place.at.sport}` : "all"} at={place.at} />;
    case "club": return <ClubPlace clubId={place.clubId} ground={place.ground} />;
    case "air": return <AirPlace key={place.tab ?? ""} start={place.tab} />;
    case "airRoute": return <AirRoutePlace key={place.routeId} routeId={place.routeId} />;
    case "newRoute": return <NewRoutePlace key={`${place.a}${place.b}`} a={place.a} b={place.b} />;
    case "airport": return <AirportPlace key={place.city} city={place.city} />;
    case "mega": return <MegaPlace key={place.project ?? ""} project={place.project} />;
    case "industry": return <IndustryPlace key={place.tab ?? ""} start={place.tab} />;
    case "factory": return <FactoryPlace key={place.city} city={place.city} product={place.product} />;
    case "energy": return <EnergyPlace key={place.tab ?? ""} start={place.tab} />;
    case "block": return <BlockPlace key={place.id} id={place.id} />;
    case "plants": return <PlantsPlace key={place.city} city={place.city} />;
    case "stores": return <StoresPlace key={place.tab ?? ""} start={place.tab} city={place.city} />;
    case "region": return <RegionPlace key={place.regionId} regionId={place.regionId} />;
    case "chain": return <ChainPlace chainId={place.chainId} />;
    case "label": return <LabelPlace key={place.labelId} labelId={place.labelId} />;
    case "newLabel": return <NewLabelPlace />;
    case "package": return <PackagePlace packId={place.packId} />;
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
  const report = useApp((s) => s.lastReport);
  const pending = useApp((s) => s.pending.length);
  const nextWeek = useApp((s) => s.nextWeek);
  const open = useApp((s) => s.open);
  const go = useApp((s) => s.go);
  const setSheet = useApp((s) => s.setSheet);
  const [ask, setAsk] = useState(false), [on, setOn] = useState(false), playOn = useMemo(() => canPlayOn(game), [game]);
  const [busy, setBusy] = useState(false), hint = !!useStep()?.week;
  const meetings = Object.values(game.boards ?? {}).filter((b) => waitsForYou(game, b)).length;
  const waiting = game.pendingEvents.length + meetings + (challenger(game) ? 1 : 0);
  const { cash, change, group } = groupCash(game, report);
  // The week is worked out in one go: first let the button show that it is busy.
  const run = () => { setBusy(true); requestAnimationFrame(() => setTimeout(() => void nextWeek().finally(() => setBusy(false)))); };
  const play = () => (localStorage.getItem("b2b.skipConfirm") === "off" ? run() : setAsk(true));
  return (
    <header className="hud-top">
      <div className="purse">
        <button className="purse-face" onClick={() => setSheet({ kind: "networth" })} aria-label={`${game.playerName}: your net worth`}>
          <You size={46} />
          {meetings > 0 && <i className="dot-badge">{meetings}</i>}
        </button>
        <button className="purse-cash" aria-label={`${usdShort(cash)}. See where your money came from`} onClick={() => setSheet({ kind: "money" })}>
          <small>{game.companyName}{group ? " group" : ""}</small>
          <span><b className={cash < 0 ? "neg" : ""} key={game.week}>{usdShort(cash)}</b>{change !== null && <em className={change < 0 ? "neg" : "pos"} aria-label={`${signed(change)} last week`}>{signed(change)}</em>}</span>
        </button>
      </div>
      {game.gameOver ? (
        <button className="weekbtn over" onClick={() => go("title")}><span><b>Game over</b><small>Back to the title</small></span></button>
      ) : (
        <div className="hud-next">
        <button className={`weekbtn ${busy ? "busy" : hint ? "hint" : ""}`} disabled={busy} onClick={play} aria-label={`Play week ${(game.week % 52) + 1}${waiting ? `, ${waiting} decisions wait` : ""}`}>
          <span><b>{busy ? "One moment" : "Next week"}</b><small>{pending > 0 ? `${pending} queued` : `W${(game.week % 52) + 1} · ${START_YEAR + Math.floor(game.week / 52)}`}</small></span>
          <i className="go" aria-hidden><svg viewBox="0 0 24 24" width="16" height="16"><path d="M7 4.8v14.4a1.2 1.2 0 0 0 1.8 1l12-7.2a1.2 1.2 0 0 0 0-2l-12-7.2A1.2 1.2 0 0 0 7 4.8z" fill="currentColor" /></svg></i>
          {waiting > 0 && !busy && <i className="dot-badge">{waiting}</i>}
        </button>
        {playOn && <button className="po-btn" disabled={busy} onClick={() => setOn(true)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden><path d="M3 5.6v12.8a1 1 0 0 0 1.6.8L11.5 14v4.4a1 1 0 0 0 1.6.8l8.2-6.4a1 1 0 0 0 0-1.6l-8.2-6.4a1 1 0 0 0-1.6.8V10L4.6 4.8A1 1 0 0 0 3 5.6z" fill="currentColor" /></svg>Play on</button>}
        </div>
      )}
      {on && <PlayOnAsk onClose={() => setOn(false)} />}
      {ask && <SkipConfirm onClose={() => setAsk(false)} onSkip={() => { setAsk(false); run(); }} />}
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
      <button className="citypill" onClick={() => setCitySheet(true)} aria-label={`${city.name}. Your cities`}>
        <span className="flag">{city.flag}</span>
        <b>{city.name}</b>
        <small>{game.cities.length === 1 ? "1 city" : `${game.cities.length} cities`}</small>
        <Icon name="more" size={16} />
      </button>
      <button className="hud-round" onClick={() => setMenu(true)} aria-label="Settings"><Icon name="gear" size={24} /></button>
    </nav>
  );
}
