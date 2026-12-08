import { CITIES, START_YEAR } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { CityView } from "../components/CityView";
import { WeekReportSheet } from "../components/WeekReportSheet";
import { Toast } from "../components/Toast";
import { CitySheet } from "../components/CitySheet";
import { usdShort } from "../lib/format";
import { ShopPlace } from "../places/ShopPlace";
import { OfficePlace } from "../places/OfficePlace";
import { BankPlace } from "../places/BankPlace";
import { AgencyPlace } from "../places/AgencyPlace";
import { LeasePlace } from "../places/LeasePlace";
import { LockedPlace } from "../places/LockedPlace";
import { LandListPlace, PlotPlace } from "../places/LandPlace";
import { hasDept } from "@b2b/engine";

export function GameShell() {
  const game = useApp((s) => s.game)!;
  const place = useApp((s) => s.place);
  const open = useApp((s) => s.open);
  const showReport = useApp((s) => s.showWeekReport);
  const menuOpen = useApp((s) => s.menuOpen);
  const citySheet = useApp((s) => s.citySheet);
  const viewCity = useApp((s) => s.viewCity) ?? game.startCity;

  return (
    <div className="game">
      <CityView key={viewCity} game={game} city={viewCity} onOpen={open} />
      <TopBar />
      <BottomBar />
      {menuOpen && <MenuSheet />}
      {citySheet && <CitySheet />}
      {place && <PlaceView place={place} />}
      {showReport && <WeekReportSheet />}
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
    case "exchange": return <LockedPlace which="exchange" />;
    case "hub": return <LockedPlace which="hub" />;
  }
}

function TopBar() {
  const game = useApp((s) => s.game)!;
  const busy = useApp((s) => s.busy);
  const pending = useApp((s) => s.pending.length);
  const nextWeek = useApp((s) => s.nextWeek);
  const open = useApp((s) => s.open);
  const go = useApp((s) => s.go);
  const company = game.entities[game.mainCompanyId]!;
  const weekOfYear = (game.week % 52) + 1;
  const year = START_YEAR + Math.floor(game.week / 52);
  return (
    <header className="hud-top">
      <button className="hud-pill cashpill" onClick={() => open(hasDept(game, "finance") ? { kind: "office", dept: "finance" } : { kind: "bank" })}>
        <span className="tiny muted">{game.companyName}</span>
        <b className={company.ledger.cash < 0 ? "neg" : ""}>{usdShort(company.ledger.cash)}</b>
      </button>
      {game.gameOver ? (
        <button className="weekbtn over" onClick={() => go("title")}>Game over</button>
      ) : (
        <button className="weekbtn" disabled={busy} onClick={() => nextWeek()} aria-label="Play this week">
          <span className="wk">W{weekOfYear} <small>{year}</small></span>
          <span className="go">{pending > 0 ? `${pending} queued` : "play"} ›</span>
        </button>
      )}
    </header>
  );
}

function BottomBar() {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const setMenu = useApp((s) => s.setMenu);
  const setCitySheet = useApp((s) => s.setCitySheet);
  const city = CITIES[useApp((s) => s.viewCity) ?? game.startCity];
  const inbox = game.pendingEvents.length;
  return (
    <nav className="hud-bottom">
      <button className="hud-round" onClick={() => open({ kind: "office", dept: "desk" })} aria-label="CEO desk">
        🗂️{inbox > 0 && <i className="dot-badge">{inbox}</i>}
      </button>
      <button className="hud-pill citypill" onClick={() => setCitySheet(true)}>
        <span className="flag">{city.flag}</span>
        <b>{city.name}</b>
        <span className="tiny muted">{game.cities.length} {game.cities.length === 1 ? "city" : "cities"} ▾</span>
      </button>
      <button className="hud-round" onClick={() => setMenu(true)} aria-label="Menu">☰</button>
    </nav>
  );
}

function MenuSheet() {
  const game = useApp((s) => s.game)!;
  const open = useApp((s) => s.open);
  const setMenu = useApp((s) => s.setMenu);
  const go = useApp((s) => s.go);
  const shops = Object.values(game.shops);
  const item = (icon: string, label: string, place: Place, note?: string) => (
    <button key={label} className="menu-item" onClick={() => open(place)}>
      <span className="menu-icon">{icon}</span>
      <span className="grow left"><b>{label}</b>{note && <small className="muted"> · {note}</small>}</span>
      <span className="chev">›</span>
    </button>
  );
  return (
    <div className="sheet-backdrop" onClick={() => setMenu(false)}>
      <div className="sheet menu" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <h3>Head office</h3>
        {item("🗂️", "CEO Desk", { kind: "office", dept: "desk" }, game.pendingEvents.length ? `${game.pendingEvents.length} decisions` : undefined)}
        {item(hasDept(game, "finance") ? "📊" : "🔒", "Finance", { kind: "office", dept: "finance" }, hasDept(game, "finance") ? undefined : "rent a floor")}
        {item(hasDept(game, "marketing") ? "📣" : "🔒", "Marketing", { kind: "office", dept: "marketing" }, hasDept(game, "marketing") ? undefined : "rent a floor")}
        {item(hasDept(game, "hr") ? "👥" : "🔒", "HR", { kind: "office", dept: "hr" }, hasDept(game, "hr") ? undefined : "rent a floor")}
        {item("🏢", "Office floors", { kind: "office", dept: "floors" }, `${game.office?.floors.length ?? 0} rented`)}
        <h3>Your cafés</h3>
        {shops.length === 0 && <p className="small muted">No cafés yet — visit the real estate agency.</p>}
        {shops.map((s) => item("☕", s.name.replace(`${game.companyName} · `, ""), { kind: "shop", shopId: s.id }, game.districts[s.districtId]?.name))}
        <h3>City</h3>
        {item("🏦", "Bank", { kind: "bank" })}
        {item("🔑", "Coffee premises", { kind: "agency" }, `${game.listings.length} for lease`)}
        {item("🏗️", "Development land", { kind: "land" }, `${game.landPlots.length} plots`)}
        {item("📈", "Stock exchange", { kind: "exchange" }, "locked")}
        {item("🚀", "Startup hub", { kind: "hub" }, "locked")}
        <button className="btn ghost" onClick={() => { setMenu(false); go("title"); }}>Save & quit to title</button>
      </div>
    </div>
  );
}
