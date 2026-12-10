import { BidsCard, SoldNote } from "../components/BidsCard";
import { useState } from "react";
import {
  CITIES, CONCEPTS, CONCEPT_IDS, CUISINES, CUISINE_IDS, DECORS, DINING_MIN_CAFES, DINING_MIN_VALUE, KITCHENS, MENU_SIZES, PRODUCE, RESTAURANT_FIT_WEEKS, RESTAURANT_MIN_M2,
  avgTicket, chefsFor, diningReserve, diningWhoDoes, gmsFor, diningBlocked, diningCo, diningValue, expectedCovers, maxRestaurantSeats, recommendedStaff, restaurantCost, restaurantQuality, restaurants,
  valuation, weeklyStaffCost, type CityId, type Concept, type Cuisine, type MenuSize, type Produce, type Restaurant, type RestaurantPatch, type Tier,
} from "@b2b/engine";
import { useApp } from "../store";
import { PlaceFrame } from "../components/PlaceFrame";
import { MoveMoney } from "../components/MoveSlider";
import { Sparkline } from "../components/Sparkline";
import { Stepper, Toggle } from "../components/ShopCards";
import { PremisesCard } from "./PropertyPlace";
import { pct, usd0, usdShort } from "../lib/format";

const CAPITAL = [250_000_00, 500_000_00, 1_000_000_00, 2_000_000_00];
const TIERS: Tier[] = [1, 2, 3];

function Found() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const co = game.entities[game.mainCompanyId]!;
  const [capital, setCapital] = useState(CAPITAL[1]!);
  const [name, setName] = useState(`${co.name.replace(/[.\s]+$/, "")} Dining`);
  const why = diningBlocked(game, valuation(game).equity);
  return (
    <div className="card">
      <strong>🍽️ Start a restaurant group</strong>
      <p className="tiny muted">A new company, owned by {co.name}, with its own books. Your coffee company puts in the start capital; you can add more or take money back later. Opens at {DINING_MIN_CAFES} cafés and a company worth {usdShort(DINING_MIN_VALUE)}.</p>
      {why ? <p className="small">🔒 {why}</p> : (
        <>
          <label className="tiny muted">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <span className="tiny muted">Start capital (your company has {usdShort(co.ledger.cash)})</span>
          <div className="seg small">{CAPITAL.map((c) => <button key={c} className={capital === c ? "on" : ""} disabled={co.ledger.cash < c} onClick={() => setCapital(c)}>{usdShort(c)}</button>)}</div>
          <p className="tiny muted">A brasserie costs roughly $250K–$500K to open, fine dining $700K–$1.5M, depending on the city.</p>
          <button className="btn primary" disabled={co.ledger.cash < capital} onClick={() => act({ type: "foundDining", name, capital })}>Found {name} · {usdShort(capital)}</button>
        </>
      )}
    </div>
  );
}

/** The restaurant group's office: money, restaurants, and where to open the next one. */
export function DiningPlace() {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const d = diningCo(game);
  if (!d) return <PlaceFrame title="Restaurant group" subtitle="Your next business" icon="🍽️"><SoldNote kind="dining" /><Found /></PlaceFrame>;
  const list = restaurants(game).filter((r) => r.status !== "closed");
  const last = list.reduce((a, r) => a + (r.history.at(-1)?.profit ?? 0), 0);
  const sales = list.reduce((a, r) => a + (r.history.at(-1)?.revenueNet ?? 0), 0);
  const spots = game.listings.filter((l) => l.city === city && l.sizeM2 >= RESTAURANT_MIN_M2).sort((a, b) => b.sizeM2 - a.sizeM2);
  const co = game.entities[game.mainCompanyId]!;
  return (
    <PlaceFrame title={d.name} subtitle={`Owned by ${co.name} · since week ${game.dining!.founded}`} icon="🍽️">
      <BidsCard kind="dining" />
      <div className="card">
        <div className="row between"><strong>💼 The company</strong><b>{usdShort(diningValue(game))}</b></div>
        <div className="row between small"><span className="muted">Cash</span><span className={d.ledger.cash < 0 ? "neg" : ""}>{usd0(d.ledger.cash)}</span></div>
        <div className="row between small"><span className="muted">Sales · profit last week (restaurants)</span><span>{usd0(sales)} · <span className={last >= 0 ? "pos" : "neg"}>{usd0(last)}</span></span></div>
        <p className="tiny muted">Its value counts toward {co.name.replace(/\.$/, "")}. Head office costs, tax and interest come on top of the restaurants' own results.</p>
        <div className="row between small"><span>Send profit to {co.name.replace(/\.$/, "")} each quarter<br /><small className="muted">Keeps {usdShort(diningReserve(game))} in reserve (8 weeks of costs, at least $100K)</small></span><Toggle on={game.dining!.upstream !== false} onChange={(on) => act({ type: "diningUpstream", on })} /></div>
        {(() => { const ex = game.executives ?? {}; const roles = [ex.cfo && "CFO tops up cash", ex.coo && "COO upgrades kitchens", ex.cmo && "CMO sets prices & marketing", ex.chro && "CHRO hires managers & chefs"].filter(Boolean); return roles.length ? <p className="tiny muted">👔 Your C-suite runs the restaurants too: {roles.join(" · ")}.</p> : <p className="tiny muted">👔 Hire a C-suite at the Office and they run the restaurants as well as the cafés.</p>; })()}
        <span className="tiny muted">Move money from {co.name} ({usdShort(co.ledger.cash)} cash)</span>
        <MoveMoney left={Math.max(0, d.ledger.cash)} right={Math.max(0, co.ledger.cash)} fmt={usdShort} leftVerb="Take back" rightVerb="Put in"
          leftLabel={`Take back ${usdShort(Math.max(0, d.ledger.cash))}`} rightLabel={`Put in up to ${usdShort(Math.max(0, co.ledger.cash))}`}
          after={(v) => <div className="row between small"><span className="muted">Cash after here · {co.name}</span><span>{usdShort(d.ledger.cash + v)} · {usdShort(co.ledger.cash - v)}</span></div>}
          onGo={(v) => act({ type: "fundDining", amount: v })} />
      </div>

      <h3>Your restaurants</h3>
      {list.length ? list.map((r) => {
        const h = r.history.at(-1);
        return (
          <button key={r.id} className="card plain" onClick={() => open({ kind: "restaurant", restaurantId: r.id })}>
            <div className="row between"><span><b>{CONCEPTS[r.concept].icon} {r.name}</b>{r.guideStars ? " " + "⭐".repeat(r.guideStars) : ""}<br /><small className="muted">{CITIES[r.city].name} · {CONCEPTS[r.concept].label} · {CUISINES[r.cuisine].label}</small></span>
              <span className="right">{r.status === "fitting_out" ? <small className="muted">opens in {r.weeksUntilOpen + 1} wk</small> : h ? <><b className={h.profit >= 0 ? "pos" : "neg"}>{usd0(h.profit)}</b><br /><small className="muted">{h.covers} covers · {pct(h.occupancy)} full</small></> : null}</span></div>
          </button>
        );
      }) : <p className="small muted">No restaurants yet. Pick a space below, or tap a 🔑 on the map.</p>}

      <h3>Spaces for a restaurant in {CITIES[city].name}</h3>
      {spots.length ? spots.slice(0, 8).map((l) => (
        <button key={l.id} className="card plain" onClick={() => open({ kind: "newRestaurant", listingId: l.id })}>
          <div className="row between"><span><b>{l.address}</b><br /><small className="muted">{game.districts[l.districtId]?.name} · {l.sizeM2} m² · visibility {pct(l.visibility)}</small></span><span className="right">{usd0(l.rentPerWeek)}/wk<br /><small className="muted">up to {maxRestaurantSeats(l.sizeM2, "brasserie")} seats</small></span></div>
        </button>
      )) : <p className="small muted">No space of {RESTAURANT_MIN_M2} m² or more on the market here right now. New listings come in every week.</p>}
    </PlaceFrame>
  );
}

export function NewRestaurantPlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const l = game.listings.find((x) => x.id === listingId);
  const [concept, setConcept] = useState<Concept>("brasserie");
  const [cuisine, setCuisine] = useState<Cuisine>("local");
  const [kitchen, setKitchen] = useState<Tier>(2);
  const [decor, setDecor] = useState<Tier>(2);
  const [seatsWanted, setSeats] = useState(0);
  const [name, setName] = useState("");
  const d = diningCo(game);
  if (!l || !d) return <PlaceFrame title="Restaurant" onBack={() => open({ kind: "dining" })}><p className="small muted">This space is no longer on the market.</p></PlaceFrame>;
  const max = maxRestaurantSeats(l.sizeM2, concept);
  const seats = Math.min(max, seatsWanted || Math.round(max * 0.9));
  const cost = restaurantCost(l, concept, kitchen, decor);
  const district = game.districts[l.districtId]!;
  const ticket = (c: Concept, sv: "lunch" | "dinner") => avgTicket({ concept: c, city: l.city, priceLevel: 1 } as Restaurant, sv);
  const enough = d.ledger.cash >= cost.grandTotal;
  return (
    <PlaceFrame title={l.address} subtitle={`${district.name} · ${l.sizeM2} m² · ${usd0(l.rentPerWeek)}/wk`} icon="🍽️" onBack={() => open({ kind: "dining" })}
      footer={enough
        ? <button className="btn primary" onClick={() => { if (act({ type: "openRestaurant", listingId: l.id, name, concept, cuisine, kitchen, decor, seats })) open({ kind: "dining" }); }}>Sign & fit out · {usd0(cost.grandTotal)}<span className="btn-sub">Paid by {d.name} · opens in {RESTAURANT_FIT_WEEKS} weeks</span></button>
        : <button className="btn ghost" onClick={() => open({ kind: "dining" })}>{d.name} is {usd0(cost.grandTotal - d.ledger.cash)} short<span className="btn-sub">Move money in from your coffee company</span></button>}>
      <div className="stack">
        <div className="block">
          <h3>Concept</h3>
          <div className="seg">{CONCEPT_IDS.map((c) => <button key={c} className={concept === c ? "on" : ""} onClick={() => setConcept(c)}>{CONCEPTS[c].icon} {CONCEPTS[c].label}<small>{usd0(ticket(c, "dinner"))} dinner</small></button>)}</div>
          <p className="tiny muted">{CONCEPTS[concept].text}</p>
        </div>
        <div className="block">
          <h3>Cuisine</h3>
          <div className="seg small">{CUISINE_IDS.map((c) => <button key={c} className={cuisine === c ? "on" : ""} onClick={() => setCuisine(c)}>{CUISINES[c].icon} {CUISINES[c].label}</button>)}</div>
          {(CUISINES[cuisine].fit[l.city] ?? 1) > 1 && <p className="tiny pos">Popular in {CITIES[l.city].name}.</p>}
        </div>
        <div className="block">
          <h3>Kitchen</h3>
          <div className="seg">{TIERS.map((t) => <button key={t} className={kitchen === t ? "on" : ""} onClick={() => setKitchen(t)}>{KITCHENS[t].label}<small>{usdShort(Math.round(KITCHENS[t].dollars * CITIES[l.city].constructionIndex) * 100)}</small></button>)}</div>
        </div>
        <div className="block">
          <h3>Dining room</h3>
          <div className="seg">{TIERS.map((t) => <button key={t} className={decor === t ? "on" : ""} onClick={() => setDecor(t)}>{DECORS[t].label}</button>)}</div>
        </div>
        <div className="row between"><h3>Seats</h3><Stepper value={seats} min={10} max={max} step={4} onChange={setSeats} /></div>
        <label className="tiny muted">Name</label>
        <input className="input" value={name} placeholder={`${CUISINES[cuisine].label} ${CONCEPTS[concept].label}`} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <div className="card">
          <div className="row between small"><span className="muted">Fit-out & dining room</span><span>{usd0(cost.fitout)}</span></div>
          <div className="row between small"><span className="muted">Kitchen</span><span>{usd0(cost.kitchen)}</span></div>
          <div className="row between small"><span className="muted">Rent deposit (13 weeks)</span><span>{usd0(cost.deposit)}</span></div>
          <div className="row between"><b>Total upfront</b><b>{usd0(cost.grandTotal)}</b></div>
          <div className="row between small"><span className="muted">{d.name} has</span><span className={enough ? "" : "neg"}>{usd0(d.ledger.cash)}</span></div>
        </div>
      </div>
    </PlaceFrame>
  );
}

function Seg<T extends string | number>({ value, options, onPick }: { value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return <div className="seg small">{options.map(([v, l]) => <button key={String(v)} className={value === v ? "on" : ""} onClick={() => onPick(v)}>{l}</button>)}</div>;
}

export function RestaurantPlace({ restaurantId }: { restaurantId: string }) {
  const game = useApp((s) => s.game)!;
  const act = useApp((s) => s.act);
  const open = useApp((s) => s.open);
  const r = game.restaurants?.[restaurantId];
  if (!r || r.status === "closed") return <PlaceFrame title="Restaurant" onBack={() => open({ kind: "dining" })}><p className="small muted">This restaurant has closed.</p></PlaceFrame>;
  const set = (patch: RestaurantPatch) => act({ type: "setRestaurant", restaurantId: r.id, patch });
  const h = r.history.at(-1);
  const need = recommendedStaff(r, expectedCovers(r, game));
  const q = restaurantQuality(r);
  const pool = chefsFor(game, r.city);
  const gms = gmsFor(game, r.city);
  const who = (d: "staff" | "prices" | "marketing" | "chef") => diningWhoDoes(game, r, d);
  const BY = { you: "", manager: r.gm ? `Run by ${r.gm.name} (manager)` : "", cmo: `Run by ${game.executives?.cmo?.name} (CMO)`, chro: `${game.executives?.chro?.name} (CHRO) finds chefs and managers` };
  return (
    <PlaceFrame title={r.name} subtitle={`${CONCEPTS[r.concept].label} · ${CUISINES[r.cuisine].label} · ${game.districts[r.districtId]?.name} · ${r.seats} seats`} icon={CONCEPTS[r.concept].icon} onBack={() => open({ kind: "dining" })}>
      {r.status === "fitting_out" && <div className="card"><b>🏗️ Fitting out</b><p className="small">Opens in {r.weeksUntilOpen + 1} week{r.weeksUntilOpen ? "s" : ""}. Hire a head chef now so the kitchen is ready.</p></div>}
      {h && (
        <div className="card">
          <div className="row between"><strong>Last week</strong><b className={h.profit >= 0 ? "pos" : "neg"}>{usd0(h.profit)}</b></div>
          <div className="row between small"><span className="muted">Covers · full</span><span>{h.covers} · {pct(h.occupancy)}{h.lostCovers > 20 ? <small className="neg"> · {h.lostCovers} turned away</small> : null}</span></div>
          <div className="row between small"><span className="muted">Sales · average bill</span><span>{usd0(h.revenueNet)} · {usd0(h.avgTicket)}</span></div>
          <div className="row between small"><span className="muted">Food cost · staff</span><span>{pct(h.foodCostPct)} · {usd0(weeklyStaffCost(r))}</span></div>
          <div className="row between small"><span className="muted">Rating · food quality</span><span>⭐ {r.rating.toFixed(2)} · {Math.round(q * 100)}/100{r.guideStars ? ` · ${"⭐".repeat(r.guideStars)} guide` : ""}</span></div>
          <div className="row between small"><span className="muted">Known in the area</span><span>{pct(r.awareness)}</span></div>
          {r.history.length > 2 && <Sparkline values={r.history.map((x) => x.profit)} height={40} />}
        </div>
      )}

      <div className="card">
        <strong>🧑‍💼 Manager</strong>
        {r.gm ? (
          <div className="row between small"><span>{r.gm.star ? "⭐ " : ""}{r.gm.name}<br /><small className="muted">skill {Math.round(r.gm.skill * 100)} · {usd0(r.gm.salaryWeek)}/wk{r.gm.weeks ? ` · ${r.gm.weeks} wk here` : ""}</small></span>
            <button className="btn small ghost" onClick={() => act({ type: "hireGm", restaurantId: r.id, candidateId: null })}>Let go</button></div>
        ) : <p className="small">No manager: you set the team, prices and marketing yourself.</p>}
        <p className="tiny muted">A manager sets the team to the advice each week{game.executives?.cmo ? "" : ", steers prices on how full the room is and runs local marketing"}. Better managers react faster.{game.executives?.chro ? ` ${BY.chro}.` : ""}</p>
        {!r.gm && <span className="tiny muted">Managers looking for work in {CITIES[r.city].name}</span>}
        {!r.gm && gms.map((c) => (
          <div key={c.id} className="row between small">
            <span>{c.star ? "⭐ " : ""}{c.name}<br /><small className="muted">skill {Math.round(c.skill * 100)}{c.star ? " · proven star" : ""}</small></span>
            <button className="btn small" onClick={() => act({ type: "hireGm", restaurantId: r.id, candidateId: c.id! })}>Hire · {usd0(c.salaryWeek)}/wk</button>
          </div>
        ))}
        {!r.gm && !gms.length && <p className="tiny muted">Nobody is looking right now; new candidates come every 4 weeks.</p>}
      </div>

      <div className="card">
        <strong>👩‍🍳 Head chef</strong>
        {r.chef ? <div className="row between small"><span>{r.chef.name}<br /><small className="muted">{CUISINES[r.chef.style].label} · skill {Math.round(r.chef.skill * 100)}{r.chef.fame ? ` · famous +${Math.round(r.chef.fame * 100)}` : ""}</small></span><span>{usd0(r.chef.salaryWeek)}/wk</span></div>
          : <p className="small">No head chef: the cooks improvise and quality suffers.</p>}
        <span className="tiny muted">Chefs looking for work in {CITIES[r.city].name}</span>
        {pool.map((c) => (
          <div key={c.id} className="row between small">
            <span>{c.name}<br /><small className="muted">{CUISINES[c.style].icon} {CUISINES[c.style].label}{c.style === r.cuisine ? " ✓" : ""} · skill {Math.round(c.skill * 100)}{c.fame ? " · famous" : ""}</small></span>
            <button className="btn small" onClick={() => act({ type: "hireChef", restaurantId: r.id, chefId: c.id })}>Hire · {usd0(c.salaryWeek)}/wk</button>
          </div>
        ))}
        {!r.chef && <button className="btn small" onClick={() => act({ type: "hireChef", restaurantId: r.id, chefId: "promote" })}>Promote a cook (cheap, skill 35)</button>}
      </div>

      <div className="card">
        <strong>🍴 The menu</strong>
        <div className="row between small"><span className="muted">Prices: {Math.round(r.priceLevel * 100)}% of the going rate · lunch {usd0(avgTicket(r, "lunch"))}, dinner {usd0(avgTicket(r, "dinner"))}</span></div>
        {who("prices") === "you" ? <Stepper value={Math.round(r.priceLevel * 100)} min={70} max={160} step={5} format={(v) => `${v}%`} onChange={(v) => set({ priceLevel: v / 100 })} /> : <p className="tiny muted">🔒 {BY[who("prices")]}.</p>}
        <span className="tiny muted">Menu size</span>
        <Seg<MenuSize> value={r.menuSize} options={(Object.keys(MENU_SIZES) as MenuSize[]).map((m) => [m, MENU_SIZES[m].label])} onPick={(menuSize) => set({ menuSize })} />
        <span className="tiny muted">Ingredients</span>
        <Seg<Produce> value={r.produce} options={(Object.keys(PRODUCE) as Produce[]).map((p) => [p, PRODUCE[p].label])} onPick={(produce) => set({ produce })} />
        <p className="tiny muted">A short menu wastes less and cooks better; a long one draws a few more guests. Better ingredients lift quality but cost more.</p>
      </div>

      <div className="card">
        <strong>🕰️ Opening</strong>
        <div className="row between small"><span>Lunch</span><Toggle on={r.lunch} onChange={(v) => set({ lunch: v })} /></div>
        <div className="row between small"><span>Dinner</span><Toggle on={r.dinner} onChange={(v) => set({ dinner: v })} /></div>
        <Seg<5 | 6 | 7> value={r.daysOpen} options={[[5, "5 days"], [6, "6 days"], [7, "7 days"]]} onPick={(daysOpen) => set({ daysOpen })} />
      </div>

      <div className="card">
        <strong>🧑‍🍳 Team</strong>
        {who("staff") === "you" ? <>
          <div className="row between small"><span>Cooks <small className="muted">(advice {need.cooks})</small></span><Stepper value={r.cooks} min={1} max={40} step={1} onChange={(cooks) => set({ cooks })} /></div>
          <div className="row between small"><span>Waiters <small className="muted">(advice {need.waiters})</small></span><Stepper value={r.waiters} min={1} max={40} step={1} onChange={(waiters) => set({ waiters })} /></div>
        </> : <div className="row between small"><span>{r.cooks} cooks · {r.waiters} waiters</span><small className="muted">🔒 {BY.manager}</small></div>}
        {who("marketing") === "you"
          ? <div className="row between small"><span>Marketing a week</span><Stepper value={r.marketingPerWeek} min={0} max={1_000_000} step={10_000} format={(v) => usd0(v)} onChange={(marketingPerWeek) => set({ marketingPerWeek })} /></div>
          : <div className="row between small"><span>Marketing {usd0(r.marketingPerWeek)}/wk</span><small className="muted">🔒 {BY[who("marketing")]}</small></div>}
      </div>

      <PremisesCard kind="restaurant" id={r.id} />
      <button className="btn ghost" onClick={() => { if (confirm(`Close ${r.name}? The fit-out is written off and the landlord keeps the deposit.`)) { if (act({ type: "closeRestaurant", restaurantId: r.id })) open({ kind: "dining" }); } }}>Close this restaurant</button>
    </PlaceFrame>
  );
}
