import { BadTimes } from "./BadTimes";
import { useMemo, useState } from "react";
import {
  CITIES, restaurantName, restaurantNames, CONCEPTS, CONCEPT_IDS, CUISINES, CUISINE_IDS, DECORS, DINING_MIN_CAFES, DINING_MIN_VALUE, KITCHENS, MENU_SIZES, PRODUCE, RESTAURANT_FIT_WEEKS, RESTAURANT_MIN_M2,
  START_NEED, avgTicket, chefsFor, groupMoney, restaurantEstimate, restaurantsNear, diningWhoDoes, gmsFor, diningBlocked, diningCo, diningValue, expectedCovers, maxRestaurantSeats, recommendedStaff, restaurantCost, restaurantQuality, restaurants,
  valuation, weekToDate, weeklyStaffCost, type CityId, type Concept, type Cuisine, type MenuSize, type Produce, type Restaurant, type RestaurantPatch, type SegmentId, type Tier,
} from "@b2b/engine";
import { useApp } from "../store";
import { AmountPicker } from "../components/AmountPicker";
import { SaleCard, SoldNote } from "../components/BidsCard";
import { PlaceFrame } from "../components/PlaceFrame";
import { Stepper, Toggle } from "../components/ShopCards";
import { pct, usd0 } from "../lib/format";
import { Icon, type Tone } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Portrait } from "../ui/Portrait";
import { PremisesCard } from "./PropertyPlace";
import { RoomDrawing } from "./drawing";
import { crewCount, Alerts, Bar, By, CrewCard, Empty, Facts, Glance, Head, Item, Person, Picks, Seg, Setting, StartCompany, Tabs, goodBad, plural, tenure, usdShort, type Alert } from "./parts";

const TIERS: Tier[] = [1, 2, 3];
const CONCEPT_LOOK: Record<Concept, { icon: string; tone: Tone }> = { bistro: { icon: "bowl", tone: "gold" }, brasserie: { icon: "wine", tone: "rose" }, fine: { icon: "star", tone: "violet" } };
const CUISINE_ICON: Record<Cuisine, string> = { local: "home", italian: "dining", asian: "bowl", steak: "steak", plant: "salad" };
const GUESTS: Record<SegmentId, string> = { students: "students", office: "office workers", tourists: "tourists", snobs: "food lovers", families: "families" };
/** Stars of the restaurant guide. */
const Guide = ({ n }: { n?: number }) => (n ? <> {Array.from({ length: n }, (_, i) => <Icon key={i} name="star" size={14} className="warn-text" />)}</> : null);

type OTab = "mine" | "spaces" | "money";
/** The restaurant group's office: restaurants, spaces for the next one, and money. */
export function DiningPlace() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const city: CityId = useApp((s) => s.viewCity) ?? game.startCity;
  const [tab, setTab] = useState<OTab>("mine"), [show, setShow] = useState<"all" | "loss" | CityId>("all");
  const d = diningCo(game);
  if (!d) {
    const value = valuation(game).equity, cafes = Object.values(game.shops).filter((x) => x.status === "open").length;
    return (
      <PlaceFrame title="Restaurants" subtitle="Your next business" icon="restaurant"><SoldNote kind="dining" />
        <StartCompany icon="restaurant" tone="rose" headline="Your own restaurants, from bistro to fine dining" why={diningBlocked(game, value)} need={START_NEED.dining} suffix="Dining"
          promises={[["dining", "Bigger bills than coffee", "Dinner brings $30 to $160 a guest"], ["chef", "Chefs make the name", "A great cook brings reviews and guide stars"], ["wallet", "One balance", "It spends and earns on the balance of your group"]]}
          needs={[{ label: "Open cafés", have: cafes, want: DINING_MIN_CAFES, show: String }, { label: "Worth of your company", have: value, want: DINING_MIN_VALUE, show: usdShort }]}
          hint="A brasserie costs about $250K to $500K to open, fine dining $700K to $1.5M." onStart={(name) => act({ type: "foundDining", name })} />
      </PlaceFrame>
    );
  }
  const list = restaurants(game).filter((r) => r.status !== "closed"), week = (r: Restaurant) => r.history.at(-1);
  const last = list.reduce((a, r) => a + (week(r)?.profit ?? 0), 0), sales = list.reduce((a, r) => a + (week(r)?.revenueNet ?? 0), 0);
  const guests = list.reduce((a, r) => a + (week(r)?.covers ?? 0), 0);
  const spots = game.listings.filter((l) => l.city === city && l.sizeM2 >= RESTAURANT_MIN_M2).sort((a, b) => b.sizeM2 - a.sizeM2);
  const losing = list.filter((r) => (week(r)?.profit ?? 0) < 0), chefless = list.filter((r) => !r.chef && diningWhoDoes(game, r, "chef") === "you"), fitting = list.filter((r) => r.status === "fitting_out").sort((a, b) => a.weeksUntilOpen - b.weeksUntilOpen);
  const cities = [...new Set(list.map((r) => r.city))];
  const rows = list.filter((r) => show === "all" || (show === "loss" ? (week(r)?.profit ?? 0) < 0 : r.city === show)).sort((a, b) => (week(b)?.profit ?? -1e15) - (week(a)?.profit ?? -1e15));
  const go = (r: Restaurant) => open({ kind: "restaurant", restaurantId: r.id });
  const alerts: (Alert | false)[] = [
    chefless.length > 0 && { icon: "chef", tone: "gold", title: `${plural(chefless.length, "kitchen")} without a head chef`, sub: chefless[0]!.name, go: () => go(chefless[0]!) },
    losing.length > 0 && list.length > 1 && { icon: "trend_down", tone: "neg", title: `${plural(losing.length, "restaurant")} lost money last week`, sub: "See which ones", go: () => { setTab("mine"); setShow("loss"); } },
    !!fitting[0] && { icon: "hammer", tone: "blue", title: `${fitting[0].name} opens in ${plural(fitting[0].weeksUntilOpen + 1, "week")}`, sub: fitting.length > 1 ? `${fitting.length - 1} more on the way` : CITIES[fitting[0].city].name, go: () => go(fitting[0]!) },
  ];
  return (
    <PlaceFrame title={d.name} subtitle={`${plural(list.length, "restaurant")} in ${plural(cities.length, "city", "cities")}`} icon="restaurant">
      <Glance tone="rose" items={[{ label: "Worth", value: usdShort(diningValue(game)), sub: "in your group" }, { label: "Profit last week", value: usdShort(last), tone: goodBad(last), sub: `of ${usdShort(sales)} sales` }, { label: "Guests", value: guests.toLocaleString("en-US"), sub: "last week" }]} />
      <BadTimes parts={[["dining", "Restaurants"]]} />
      <Tabs value={tab} onPick={setTab} options={[["mine", "Restaurants", list.length], ["spaces", "Open one", plural(spots.length, "space")], ["money", "Who runs it", crewCount(game.executives, ["coo", "cmo", "chro"])]]} />
      {tab === "mine" && <section className="stack">
        <SaleCard kind="dining" />
        <Alerts list={alerts} />
        {(cities.length > 1 || losing.length > 0) && list.length > 6 && <div className="chips">
          <button className={show === "all" ? "on" : ""} onClick={() => setShow("all")}>All</button>{losing.length > 0 && <button className={show === "loss" ? "on" : ""} onClick={() => setShow("loss")}><Icon name="trend_down" size={16} /> Losing money</button>}
          {cities.map((c) => <button key={c} className={show === c ? "on" : ""} onClick={() => setShow(c)}>{CITIES[c].name}</button>)}</div>}
        {rows.length ? <div className="card lines">{rows.map((r) => { const h = week(r), l = CONCEPT_LOOK[r.concept]; return (
          <Item key={r.id} icon={l.icon} tone={l.tone} title={<>{r.name}<Guide n={r.guideStars} /></>} sub={`${CITIES[r.city].name} · ${CUISINES[r.cuisine].label}${h ? ` · ${pct(h.occupancy)} full` : ""}`} onClick={() => go(r)}
            right={h ? <span className={goodBad(h.profit)}>{usdShort(h.profit)}</span> : r.status === "fitting_out" ? `${r.weeksUntilOpen + 1} wk` : "–"} note={h ? "a week" : r.status === "fitting_out" ? "to opening" : undefined} />); })}</div>
          : <Empty icon="restaurant" title={list.length ? "None here" : "No restaurants yet"}>{!list.length && "Pick a space and make it yours."}</Empty>}
        {!list.length && <button className="btn primary" onClick={() => setTab("spaces")}>See the spaces in {CITIES[city].name}</button>}
      </section>}
      {tab === "spaces" && <section className="stack">
        <h3>For rent in {CITIES[city].name}</h3>
        {spots.length ? <div className="card lines">{spots.map((l) => <Item key={l.id} icon="key" tone="gold" title={l.address} sub={`${game.districts[l.districtId]?.name} · ${l.sizeM2} m²`} right={`${usd0(l.rentPerWeek)}`} note={`up to ${maxRestaurantSeats(l.sizeM2, "brasserie")} seats`} onClick={() => open({ kind: "newRestaurant", listingId: l.id })} />)}</div>
          : <Empty icon="key" title="Nothing big enough right now">A restaurant needs {RESTAURANT_MIN_M2} m². New spaces come every week; other cities have their own.</Empty>}
        {spots.length > 0 && <p className="tiny muted">Rent is per week. For another city, tap a space to rent on its map.</p>}
      </section>}
      {tab === "money" && <section className="stack">
        <CrewCard duties={{ coo: "Upgrades kitchens", cmo: "Sets prices and marketing", chro: "Hires Restaurant Managers and chefs" }} />
      </section>}
    </PlaceFrame>
  );
}

const DECOR_WORD: Record<Tier, string> = { 1: "Wood and paper", 2: "Plants and light", 3: "Designer room" };
export function NewRestaurantPlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const l = game.listings.find((x) => x.id === listingId);
  const [concept, setConcept] = useState<Concept>("brasserie"), [cuisine, setCuisine] = useState<Cuisine>("local"), [kitchen, setKitchen] = useState<Tier>(2), [decor, setDecor] = useState<Tier>(2);
  const [seatsWanted, setSeats] = useState(0), [name, setName] = useState("");
  const seatsNow = l ? Math.min(maxRestaurantSeats(l.sizeM2, concept), seatsWanted || Math.round(maxRestaurantSeats(l.sizeM2, concept) * 0.9)) : 0;
  const bring = useMemo(() => (l ? restaurantEstimate(game, l, { concept, cuisine, kitchen, decor, seats: seatsNow }) : null), [game, l, concept, cuisine, kitchen, decor, seatsNow]);
  const d = diningCo(game), back = () => open({ kind: "dining" });
  if (!l || !d || !bring) return <PlaceFrame title="Restaurant" onBack={back}><Empty icon="key" title={d ? "Someone else took this space" : "You need a restaurant group first"} /></PlaceFrame>;
  const net = bring.weeklyProfit - bring.takes, max = maxRestaurantSeats(l.sizeM2, concept), seats = seatsNow, near = restaurantsNear(game, l.districtId), cost = restaurantCost(l, concept, kitchen, decor);
  const district = game.districts[l.districtId]!, C = CONCEPTS[concept], enough = groupMoney(game) >= cost.grandTotal;
  const ticket = (c: Concept, sv: "lunch" | "dinner") => avgTicket({ concept: c, city: l.city, priceLevel: 1, produce: "fresh", menuSize: "medium" }, sv);
  const food = restaurantQuality({ kitchen, cuisine, produce: "fresh", menuSize: "medium", chef: { skill: 0.6, style: cuisine } } as Restaurant);
  const crowd = (Object.entries(C.appeal) as [SegmentId, number][]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g]) => GUESTS[g]).join(" and ");
  const money = (tier: Tier) => usdShort(Math.round(KITCHENS[tier].dollars * CITIES[l.city].constructionIndex) * 100);
  return (
    <PlaceFrame title={l.address} subtitle={`${district.name} · ${l.sizeM2} m² · ${usd0(l.rentPerWeek)} rent a week`} icon="restaurant" onBack={back}
      footer={enough
        ? <button className="btn primary" onClick={() => { if (act({ type: "openRestaurant", listingId: l.id, name, concept, cuisine, kitchen, decor, seats })) back(); }}>Open it for {usd0(cost.grandTotal)}<span className="btn-sub">Paid by {d.name} · ready in {RESTAURANT_FIT_WEEKS} weeks</span></button>
        : <button className="btn ghost" onClick={back}>You are {usd0(cost.grandTotal - groupMoney(game))} short<span className="btn-sub">Take a loan first, or choose something cheaper</span></button>}>
      <section className="stack">
        <RoomDrawing concept={concept} kitchen={kitchen} decor={decor} seats={seats}><span>{seats} seats</span></RoomDrawing>
        <div className="card">
          <Bar label="Food" value={food} word={`${Math.round(food * 100)}`} /><Bar label="Atmosphere" value={DECORS[decor].ambiance} word={`${Math.round(DECORS[decor].ambiance * 100)}`} color="var(--violet)" /><Bar label="Kitchen speed" value={KITCHENS[kitchen].capacity / 1.25} word={pct(KITCHENS[kitchen].capacity)} color="var(--teal)" />
          <p className="tiny muted">With a good chef (skill 60). Draws mostly {crowd}.</p>
        </div>
        <div className="card"><strong>What it should bring</strong>
          <Facts rows={[["Guests a day", String(bring.covers)], ["Profit a week", `${bring.weeklyProfit < 0 ? "−" : ""}${usd0(Math.abs(bring.weeklyProfit))}`, bring.weeklyProfit < 0 ? "neg" : "pos"], ...(bring.takes >= 100 ? [["Your others there lose", `−${usd0(bring.takes)}`, "neg"] as [string, string, string]] : []), ["Pays itself back in", net <= 0 ? "never like this" : bring.upfront / net > 520 ? "more than 10 years" : `about ${plural(Math.ceil(bring.upfront / net), "week")}`]]} />
          <p className="tiny muted">Once people know it, after about a year.{near > 0 && ` You already have ${plural(near, "restaurant")} in ${district.name}: they share the same guests.`}</p>
        </div>
        <h3>Concept</h3>
        <Picks value={concept} onPick={setConcept} options={CONCEPT_IDS.map((c) => ({ id: c, label: CONCEPTS[c].label, ...CONCEPT_LOOK[c], sub: `${usd0(ticket(c, "dinner"))} a dinner` }))} />
        <p className="small muted">{C.text}</p>
        <h3>Food</h3>
        <Picks value={cuisine} onPick={setCuisine} cols={3} options={CUISINE_IDS.map((c) => ({ id: c, label: CUISINES[c].label, icon: CUISINE_ICON[c], tone: "green", ...((CUISINES[c].fit[l.city] ?? 1) > 1 ? { sub: `loved in ${CITIES[l.city].name}`, subTone: "pos" } : {}) }))} />
        <h3>Kitchen</h3>
        <Picks value={kitchen} onPick={setKitchen} options={TIERS.map((t) => ({ id: t, label: KITCHENS[t].label.replace(" kitchen", ""), sub: <>{KITCHENS[t].quality ? `food +${Math.round(KITCHENS[t].quality * 100)}` : "plain food"}<br />{money(t)}</> }))} />
        <h3>Dining room</h3>
        <Picks value={decor} onPick={setDecor} options={TIERS.map((t) => ({ id: t, label: DECORS[t].label, sub: <>{DECOR_WORD[t]}<br />{usdShort(restaurantCost(l, concept, kitchen, t).fitout)}</> }))} />
        <div className="card"><Setting title="Seats" sub={`Room for ${max}`} icon="chair"><Stepper value={seats} min={10} max={max} step={4} onChange={setSeats} /></Setting>
          <label className="field">Name<input value={name} placeholder={restaurantName(concept, l.address, restaurantNames(game))} onChange={(e) => setName(e.target.value)} maxLength={40} /></label></div>
        <div className="card"><strong>What you pay</strong>
          <Facts rows={[["Building the room", usd0(cost.fitout)], ["Kitchen", usd0(cost.kitchen)], ["Deposit, 13 weeks of rent", usd0(cost.deposit)], [<b key="t">Together</b>, usd0(cost.grandTotal)], [`${d.name} has`, usd0(groupMoney(game)), enough ? "" : "neg"]]} /></div>
      </section>
    </PlaceFrame>
  );
}

type RTab = "overview" | "team" | "menu" | "premises";
export function RestaurantPlace({ restaurantId }: { restaurantId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  const [tab, setTab] = useState<RTab>("overview");
  const r = game.restaurants?.[restaurantId], back = () => open({ kind: "dining" });
  if (!r || r.status === "closed") return <PlaceFrame title="Restaurant" onBack={back}><Empty icon="restaurant" title="This restaurant has closed" /></PlaceFrame>;
  const h = r.history.at(-1), look = CONCEPT_LOOK[r.concept];
  return (
    <PlaceFrame title={r.name} subtitle={`${CUISINES[r.cuisine].label} ${CONCEPTS[r.concept].label.toLowerCase()} · ${game.districts[r.districtId]?.name}, ${CITIES[r.city].name}`} icon={look.icon} onBack={back}>
      <Glance tone={look.tone} items={h ? [{ label: "Profit last week", value: usdShort(h.profit), tone: goodBad(h.profit), sub: `of ${usdShort(h.revenueNet)} sales` }, { label: "Room", value: pct(h.occupancy), sub: `full, ${plural(h.covers, "guest")}` }, { label: "Reviews", value: <>{r.rating.toFixed(1)}<Guide n={r.guideStars} /></>, sub: "of 5" }]
        : [{ label: "Opens in", value: plural(r.weeksUntilOpen + 1, "week"), sub: "the builders are in" }, { label: "Seats", value: r.seats, sub: CONCEPTS[r.concept].label }]} />
      <Tabs value={tab} onPick={setTab} options={[["overview", "Overview"], ["team", "Team"], ["menu", "Menu"], ["premises", "Building"]]} />
      {tab === "overview" && <RestaurantOverview r={r} go={setTab} />}
      {tab === "team" && <RestaurantTeam r={r} />}
      {tab === "menu" && <RestaurantMenu r={r} />}
      {tab === "premises" && <RestaurantPremises r={r} />}
    </PlaceFrame>
  );
}

type Duty = "staff" | "prices" | "marketing" | "chef" | "hours";
/** Who decides what: you, the manager or one of your executives. */
function useWho(r: Restaurant) {
  const game = useApp((s) => s.game)!, ex = game.executives, who = (d: Duty) => diningWhoDoes(game, r, d);
  const name = (w: ReturnType<typeof who>) => (w === "manager" ? r.gm?.name ?? "Manager" : w === "cmo" ? ex?.cmo?.name ?? "CMO" : w === "chro" ? ex?.chro?.name ?? "CHRO" : "You");
  return { who, name };
}
const DUTY: [Duty, string][] = [["chef", "head chef"], ["staff", "team"], ["hours", "opening hours"], ["prices", "prices"], ["marketing", "marketing"]];

function RestaurantOverview({ r, go }: { r: Restaurant; go: (t: RTab) => void }) {
  const game = useApp((s) => s.game)!, { who, name } = useWho(r), h = r.history.at(-1), q = restaurantQuality(r);
  const people = [...new Set(DUTY.map(([d]) => who(d)))].map((w) => ({ w, duties: DUTY.filter(([d]) => who(d) === w).map(([, t]) => t) }));
  return (
    <section className="stack">
      <Alerts list={[
        !r.chef && who("chef") === "you" && { icon: "chef", tone: "neg", title: "No head chef", sub: "The cooks improvise and the food suffers", go: () => go("team") },
        !!h && h.lostCovers > 20 && { icon: "door", tone: "gold", title: `${h.lostCovers} guests turned away`, sub: "The room is full: raise prices or open more days", go: () => go("menu") },
        r.status === "fitting_out" && !r.gm && { icon: "suit", tone: "blue", title: "Hire a Restaurant Manager before you open", sub: "They find the chef and run the days", go: () => go("team") }]} />
      {r.history.length > 2 && <div className="card"><strong>Profit a week</strong><LineChart height={140} from={0} series={[{ name: "Profit", color: "var(--teal)", points: r.history.slice(-52).map((x) => [x.week, x.profit] as const) }]} format={usdShort} label={weekToDate} /></div>}
      <div className="card"><strong>Why guests come</strong>
        <Bar label="Food" value={q} word={`${Math.round(q * 100)}`} /><Bar label="Atmosphere" value={DECORS[r.decor].ambiance} word={`${Math.round(DECORS[r.decor].ambiance * 100)}`} color="var(--violet)" /><Bar label="Known" value={r.awareness} word={pct(r.awareness)} color="var(--blue)" />
        {restaurantsNear(game, r.districtId, r.id) > 0 && <p className="tiny muted">You have {plural(restaurantsNear(game, r.districtId, r.id), "other restaurant")} in {game.districts[r.districtId]?.name}: they share the same guests.</p>}
        {h && <Facts rows={[["Average bill", usd0(h.avgTicket)], ["Food cost", `${pct(h.foodCostPct)} of sales`], ["Wages", `${usd0(weeklyStaffCost(r))} a week`]]} />}
      </div>
      <h3>Who runs it</h3>
      <div className="card lines">{people.map(({ w, duties }) => <Item key={w} pic={<Portrait name={w === "you" ? game.playerName : name(w)} look={w === "you" ? game.avatar : undefined} role={w === "you" ? "player" : w} size={42} />} title={name(w)} sub={`Decides ${duties.join(", ")}`} right={w === "you" || w === "manager" ? undefined : <span className="badge quiet">{w.toUpperCase()}</span>} />)}
        {!r.gm && <Item icon="plus" tone="muted" title="Hire a Restaurant Manager" sub="Picks the chef, sets the team and the hours" onClick={() => go("team")} />}</div>
    </section>
  );
}

function RestaurantTeam({ r }: { r: Restaurant }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), set = (patch: RestaurantPatch) => act({ type: "setRestaurant", restaurantId: r.id, patch });
  const { who, name } = useWho(r), need = recommendedStaff(r, expectedCovers(r, game)), pool = chefsFor(game, r.city), gms = gmsFor(game, r.city), chefBy = who("chef"), staffBy = who("staff");
  return (
    <section className="stack">
      <div className="card">
        <Head icon="suit" tone="blue">Manager</Head>
        {r.gm ? <Person name={r.gm.name} role="manager" star={r.gm.star} skill={r.gm.skill} pay={r.gm.salaryWeek} sub={r.gm.weeks ? tenure(r.gm.weeks) : "new"}><button className="btn small ghost" onClick={() => act({ type: "hireGm", restaurantId: r.id, candidateId: null })}>Let go</button></Person>
          : <p className="small muted">Picks the head chef, sets the team and the hours{game.executives?.cmo ? "" : ", prices and marketing"}. Without one you do it all.{game.executives?.chro ? ` ${game.executives.chro.name} (CHRO) is looking for one.` : ""}</p>}
        {!r.gm && gms.map((c) => <Person key={c.id} name={c.name} role="manager" star={c.star} skill={c.skill} pay={c.salaryWeek} sub={c.star ? "proven star" : undefined}><button className="btn small" onClick={() => act({ type: "hireGm", restaurantId: r.id, candidateId: c.id! })}>Hire {c.name.split(" ")[0]}</button></Person>)}
        {!r.gm && !gms.length && <p className="tiny muted">Nobody is looking for work now. New names come every 4 weeks.</p>}
      </div>
      <div className="card">
        <Head icon="chef" tone="rose" end={chefBy !== "you" && <By>{name(chefBy)}</By>}>Head chef</Head>
        {r.chef ? <Person name={r.chef.name} role="chef" skill={r.chef.skill} pay={r.chef.salaryWeek} sub={`${CUISINES[r.chef.style].label}${r.chef.fame ? `, famous +${Math.round(r.chef.fame * 100)}%` : ""}`} />
          : <p className="small muted">{r.chefLeftSkill !== undefined ? `The last one left (skill ${Math.round(r.chefLeftSkill * 100)}). ` : ""}Without a head chef the cooks improvise and the food suffers.</p>}
        {chefBy === "you" ? <>
          {pool.length > 0 && <h4 className="pg-sub">Looking for work in {CITIES[r.city].name}</h4>}
          {pool.map((c) => <Person key={c.id} name={c.name} role="chef" skill={c.skill} star={!!c.fame} pay={c.salaryWeek} sub={<span className={c.style === r.cuisine ? "pos" : ""}>{CUISINES[c.style].label}{c.style === r.cuisine ? ", your kind of food" : ""}{c.fame ? ", famous" : ""}</span>}><button className="btn small" onClick={() => act({ type: "hireChef", restaurantId: r.id, chefId: c.id })}>Hire {c.name.split(" ")[0]}</button></Person>)}
          {!r.chef && <button className="btn small ghost" onClick={() => act({ type: "hireChef", restaurantId: r.id, chefId: "promote" })}>Promote a cook (cheap, skill 35)</button>}
        </> : <p className="tiny muted">{name(chefBy)} {r.chef ? "keeps an eye out for someone better" : "is looking for one"}.</p>}
      </div>
      <div className="card">
        <Head icon="team" tone="green" end={staffBy !== "you" && <By>{name(staffBy)}</By>}>Kitchen and floor</Head>
        {(["cooks", "waiters"] as const).map((k) => <Setting key={k} title={k === "cooks" ? "Cooks" : "Waiters"} sub={`${need[k]} would be right`}>{staffBy === "you" ? <Stepper value={r[k]} min={1} max={40} step={1} onChange={(n) => set({ [k]: n })} /> : <b>{r[k]}</b>}</Setting>)}
      </div>
    </section>
  );
}

function RestaurantMenu({ r }: { r: Restaurant }) {
  const act = useApp((s) => s.act), set = (patch: RestaurantPatch) => act({ type: "setRestaurant", restaurantId: r.id, patch });
  const { who, name } = useWho(r), hoursBy = who("hours"), priceBy = who("prices"), adsBy = who("marketing"), spends = (x: number) => (x === 1 ? "usual bill" : `bill ${x > 1 ? "+" : "−"}${Math.abs(Math.round((x - 1) * 100))}%`), effect = (q: number) => (q ? `food ${q > 0 ? "+" : "−"}${Math.abs(Math.round(q * 100))}` : "food as is");
  return (
    <section className="stack">
      <div className="card">
        <Head icon="price" tone="green" end={priceBy !== "you" && <By>{name(priceBy)}</By>}>Prices</Head>
        <div className="facts"><div className="fact"><small>Lunch</small><b>{usd0(avgTicket(r, "lunch"))}</b></div><div className="fact"><small>Dinner</small><b>{usd0(avgTicket(r, "dinner"))}</b></div><div className="fact"><small>Against others</small><b>{Math.round(r.priceLevel * 100)}%</b></div></div>
        {priceBy === "you" && <Setting title="Price level" sub="100% is what others here ask"><Stepper value={Math.round(r.priceLevel * 100)} min={70} max={160} step={5} format={(v) => `${v}%`} onChange={(v) => set({ priceLevel: v / 100 })} /></Setting>}
      </div>
      <div className="card">
        <Head icon="dining" tone="rose">The menu</Head>
        <Picks<MenuSize> value={r.menuSize} onPick={(menuSize) => set({ menuSize })} options={(Object.keys(MENU_SIZES) as MenuSize[]).map((m) => ({ id: m, label: MENU_SIZES[m].label, sub: <>{effect(MENU_SIZES[m].quality)}<br />{spends(MENU_SIZES[m].ask)}</> }))} />
        <p className="tiny muted">Full every night? A long menu sells more to every guest. Tables free? A short one cooks better and brings them in.</p>
        <h4 className="pg-sub">Ingredients</h4>
        <Picks<Produce> value={r.produce} onPick={(produce) => set({ produce })} options={(Object.keys(PRODUCE) as Produce[]).map((p) => ({ id: p, label: PRODUCE[p].label, sub: <>{effect(PRODUCE[p].quality)}<br />cost {pct(PRODUCE[p].cost)}<br />{spends(PRODUCE[p].ask[r.concept])}</> }))} />
      </div>
      <div className="card">
        <Head icon="clock" tone="gold" end={hoursBy !== "you" && <By>{name(hoursBy)}</By>}>Opening hours</Head>
        {hoursBy === "you" ? <>
          <Setting title="Lunch"><Toggle on={r.lunch} onChange={(v) => set({ lunch: v })} /></Setting><Setting title="Dinner"><Toggle on={r.dinner} onChange={(v) => set({ dinner: v })} /></Setting>
          <Seg<5 | 6 | 7> value={r.daysOpen} options={[[5, "5 days"], [6, "6 days"], [7, "7 days"]]} onPick={(daysOpen) => set({ daysOpen })} />
        </> : <><Facts rows={[["Open for", [r.lunch && "lunch", r.dinner && "dinner"].filter(Boolean).join(" and ") || "nothing"], ["Days a week", r.daysOpen]]} /><p className="tiny muted">Lunch opens when enough guests want it; days follow how full the dinners are.</p></>}
      </div>
      <div className="card">
        <Head icon="megaphone" tone="violet" end={adsBy !== "you" && <By>{name(adsBy)}</By>}>Marketing</Head>
        {adsBy === "you" ? <AmountPicker label="A week" value={r.marketingPerWeek} max={1_000_000} grain={10_000} quick={false} onChange={(marketingPerWeek) => set({ marketingPerWeek })} /> : <Facts rows={[["A week", usd0(r.marketingPerWeek)], ["Known by", pct(r.awareness)]]} />}
      </div>
    </section>
  );
}

function RestaurantPremises({ r }: { r: Restaurant }) {
  const act = useApp((s) => s.act), open = useApp((s) => s.open);
  return (
    <section className="stack">
      <RoomDrawing concept={r.concept} kitchen={r.kitchen} decor={r.decor} seats={r.seats}><span>{r.seats} seats</span></RoomDrawing>
      <div className="card"><Facts rows={[["Kitchen", KITCHENS[r.kitchen].label], ["Dining room", DECORS[r.decor].label], ["Seats", r.seats]]} /></div>
      <PremisesCard kind="restaurant" id={r.id} />
      <button className="btn danger" onClick={() => { if (confirm(`Close ${r.name}? The fit-out is written off and the landlord keeps the deposit.`)) { if (act({ type: "closeRestaurant", restaurantId: r.id })) open({ kind: "dining" }); } }}>Close this restaurant</button>
    </section>
  );
}
