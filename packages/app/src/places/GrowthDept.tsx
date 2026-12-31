import { useMemo, useState } from "react";
import { MANY_PLACES, emptyQuarters, groupMoney } from "@b2b/engine";
import { CITIES, CONCEPTS, DECOR, hard, GROWTH_TIERS, MACHINES, MAX_OPEN_PROPOSALS, GROWTH_PACES, growthFee, paceOf, changesOf, growthMissChance, growthWeeklyCost, type GrowthPace, type GrowthTier, type Proposal } from "@b2b/engine";
import { useApp, type Place } from "../store";
import { Art } from "../ui/Art";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { usd0 } from "../lib/format";
import { planMoney } from "../lib/group";
import { Toggle } from "../components/ShopCards";
import { TidyCard } from "./office/TidyCard";
import { brief, KV, Locked, Look, payback, plural, Section, signedShort, Sure, weeks } from "./office/parts";

const TIERS: GrowthTier[] = ["junior", "senior", "partner"], PACES = Object.keys(GROWTH_PACES).map(Number) as GrowthPace[];
const SHORT: Record<GrowthTier, string> = { junior: "Junior", senior: "Senior", partner: "Chief" };
const expLabel = (n: number) => n < 8 ? "New" : n < 52 ? plural(Math.round(n / 4.3), "month") : `${(n / 52).toFixed(1)} years`;
const oneIn = (miss: number) => `1 in ${Math.max(2, Math.round(1 / Math.max(0.01, miss)))}`;

/** Growth: the advisor, the plans on the table, and who else you could hire. */
export function GrowthDept() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), go = game.growthOfficer, plans = game.proposals;
  return (
    <section className="stack">
      {go ? (
        <div className="of-look t-green">
          <div className="of-look-top"><div><small>{GROWTH_TIERS[go.tier].label}</small><b className="of-big of-name">{go.name}</b></div><Portrait name={go.name} role="executive" size={74} /></div>
          <p>{plans.length >= MAX_OPEN_PROPOSALS ? "The table is full. New plans come when you clear some." : go.tooBig ? "Everything on offer was too big for your money. The search goes on." : hard(game, "dining") < 0.8 ? "Few people go out now, so a new café or restaurant hardly earns anything. More of those plans come when that is over." : "Only brings plans that pay off fast and are big enough for your group. Say “Not now” and it stays away for a year."}</p>
          <div className="of-facts">
            <div><b>{oneIn(growthMissChance(game))}</b><small>plans badly wrong</small></div><div><b>{expLabel(game.week - go.hiredWeek)}</b><small>in the job</small></div><div><b>{usd0(growthWeeklyCost(game, go.tier, paceOf(go)))}</b><small>a week</small></div>
          </div>
        </div>
      ) : <Look tone="green" icon="compass" label="Your growth advisor" value="Nobody yet" note="An advisor looks for new cafés, better machines and rooms for the ones you have, cities and restaurants, and brings you only the plans that pay off fast." />}

      <TidyCard />
      {go && <Section title="Plans on the table" note={plans.length ? plural(plans.length, "plan") : undefined} i={1}>
        {plans.map((p) => <div key={p.id} id={`plan-${p.id}`}><Plan p={p} /></div>)}
        {plans.length === 0 && <div className="wr-card"><div className="empty"><Icon name="map" size={36} /><b>Out scouting</b>{go.name.split(" ")[0]} walks the streets of your cities. A plan lands here and on your desk.</div></div>}
      </Section>}

      {go && <Room />}
      <Advisors />
      {go && <button className="mini of-alone" onClick={() => { if (confirm(`Let ${go.name} go?`)) act({ type: "fireGrowthOfficer" }); }}>Let {go.name.split(" ")[0]} go</button>}
    </section>
  );
}

/** Quarters shown at first. */
const EMPTIEST = 4;
/** Quarters where you have few places yet, and a plan for one of them when you ask. */
function Room() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), [all, setAll] = useState(false), many = Object.keys(game.shops).length + Object.keys(game.restaurants ?? {}).length >= MANY_PLACES;
  const list = useMemo(() => (many ? emptyQuarters(game) : []), [game, many]), small = game.small?.limit;
  if (!list.length) return null;
  const see = (id: string) => document.getElementById(`plan-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <Section title="Room for more" note={plural(list.length, "quarter")} i={2}>
      <div className="wr-card of-room">
        <div className="of-room-order"><span><b>Fill them for me</b><small>{small ? `Every week a plan for one quarter. What costs less than ${brief(small)} is done without you.` : "Every week a plan for one quarter comes to your desk."}</small></span><Toggle on={!!game.growthOfficer!.fill} onChange={(on) => act({ type: "fillQuarters", on })} /></div>
        {(all ? list : list.slice(0, EMPTIEST)).map((q) => { const p = game.proposals.find((x) => x.kind === "quarter" && x.districtId === q.id); return (
          <div key={q.id} className="of-room-row"><span><b>{q.name}</b><small>{CITIES[q.city].name}, {q.have ? plural(q.have, "place") : "nothing yet"}</small><i><u style={{ width: `${Math.max(3, q.share * 100)}%` }} /></i></span>
            {p ? <button className="mini dark" onClick={() => see(p.id)}>See plan</button> : <button className="mini" onClick={() => { if (act({ type: "askQuarter", districtId: q.id })) { const made = useApp.getState().game!.proposals.at(-1)!; setTimeout(() => see(made.id), 60); } }}>Ask for a plan</button>}</div>); })}
        {list.length > EMPTIEST && <button className="mini" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${list.length}`}</button>}
      </div>
    </Section>
  );
}

/** Two choices: how good the advisor is, and how many plans you want. The button says what the two cost together. */
function Advisors() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), go = game.growthOfficer, cash = groupMoney(game);
  const [t, setT] = useState<GrowthTier>(go?.tier ?? "junior"), [n, setN] = useState<GrowthPace>(go ? paceOf(go) : 1);
  const mine = t === go?.tier, same = mine && n === paceOf(go!), cost = growthWeeklyCost(game, t, n), fee = growthFee(game, t, n), poor = cash < fee;
  return (
    <Section title={go ? "Change your advisor" : "Hire an advisor"} i={2}>
      <div className="wr-card of-advisors">
        <b>How good</b>
        <div className="offers">
          {TIERS.map((x) => <button key={x} className={`offer ${x === t ? "on" : ""}`} aria-pressed={x === t} onClick={() => setT(x)}><b>{SHORT[x]}</b><span className="offer-amt">{brief(growthWeeklyCost(game, x, n))}</span><small>a week</small><small>{x === go?.tier ? "works for you" : `${oneIn(GROWTH_TIERS[x].miss)} wrong`}</small></button>)}
        </div>
        <b>About how many plans a month</b>
        <div className="seg">
          {PACES.map((x) => <button key={x} className={x === n ? "on" : ""} aria-pressed={x === n} onClick={() => setN(x)}>{x}<small>{brief(growthWeeklyCost(game, t, x))}</small></button>)}
        </div>
        <p className="small muted">{GROWTH_TIERS[t].pitch}</p>
        {!same && <button className="btn primary" disabled={poor} onClick={() => act({ type: "hireGrowthOfficer", tier: t, pace: n })}>{mine ? `Ask for about ${plural(n, "plan")} a month` : `Hire a ${GROWTH_TIERS[t].label.replace(/^(Junior|Senior) (.*)/, (_, a, b) => `${a.toLowerCase()} ${b}`)}`}<span className="btn-sub">{poor ? `You need ${usd0(fee)} for this` : `${fee ? `${usd0(fee)} now, then ` : ""}${usd0(cost)} a week`}</span></button>}
      </div>
    </Section>
  );
}

/** Rows of a long plan shown at first. */
const FEW = 4;
const KIND: Record<NonNullable<Proposal["kind"]>, [icon: string, tone: Tone, name: string]> = { cafe: ["cup", "accent", "New café"], city: ["plane", "blue", "New city"], upgrade: ["hammer", "accent", "Better cafés"], restaurant: ["dining", "rose", "Restaurant"], building: ["building", "blue", "Building"], chain: ["cart", "rose", "Chain of stores"], hotel: ["hotel", "violet", "Hotel"], quarter: ["homes", "green", "A whole quarter"], found: ["🚀", "green", "New company"] };

/** What a place in a plan for a whole quarter is. */
const PART = { cafe: "Café", restaurant: "Restaurant", hotel: "Hotel for sale", building: "Building for sale" } as const;
const partOf = (x: NonNullable<Proposal["places"]>[number]): keyof typeof PART => (x.hotel ? "hotel" : x.building ? "building" : x.restaurant ? "restaurant" : "cafe");

/** One plan from the advisor, whatever part of the group it is for. */
function Plan({ p }: { p: Proposal }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const kind = p.kind ?? "cafe", [icon, tone, name] = KIND[kind], found = kind === "found", { budget, short, loan } = planMoney(game, p), payer = game.entities[p.payerId ?? game.mainCompanyId], poor = !found && short > 0;
  const listing = game.listings.find((x) => x.id === p.listingId);
  const gone = p.places ? false : (kind === "cafe" || kind === "restaurant") && !listing
    || kind === "building" && !game.property?.listings.some((x) => x.id === p.buildingListingId)
    || kind === "chain" && (!game.chains?.[p.chainId ?? ""] || game.chains[p.chainId!]!.since !== undefined)
    || kind === "hotel" && !(p.hotelListingId ? game.brokers?.hotels.some((x) => x.id === p.hotelListingId) : game.landPlots.some((x) => x.id === p.plotId));
  const look = ((): Place | null => {
    if (p.places) return null;
    switch (kind) {
      case "cafe": return listing ? { kind: "lease", listingId: listing.id } : null;
      case "restaurant": return listing ? { kind: "newRestaurant", listingId: listing.id } : null;
      case "building": return p.buildingListingId ? { kind: "buildingListing", listingId: p.buildingListingId } : null;
      case "hotel": return p.hotelListingId ? { kind: "hotelListing", listingId: p.hotelListingId } : p.plotId ? { kind: "plot", plotId: p.plotId } : null;
      case "chain": return p.chainId ? { kind: "chain", chainId: p.chainId } : null;
      case "upgrade": return p.upgrades?.length === 1 ? { kind: "shop", shopId: p.upgrades[0]!.shopId } : null;
      case "city": return { kind: "agency" };
      case "quarter": return null;
      case "found": return { kind: p.sector === "dining" ? "dining" : p.sector === "property" ? "property" : p.sector === "hotels" ? "hotels" : p.sector === "stores" ? "stores" : p.sector === "sports" ? "sports" : p.sector === "air" ? "air" : p.sector === "energy" ? "energy" : p.sector === "mega" ? "mega" : p.sector === "industry" ? "industry" : "ai" };
    }
  })();
  const first = p.upgrades?.[0] && game.shops[p.upgrades[0].shopId];
  const bits = p.note.split(" · "), [all, setAll] = useState(false), many = p.places ?? [], ups = p.upgrades ?? [], count = Math.max(many.length, ups.length), shown = count > FEW + 1 && !all ? FEW : count;
  const towns = new Set([...many.map((x) => x.city), ...ups.map((u) => game.shops[u.shopId]?.city)]).size;
  const see = (x: (typeof many)[number]): Place => (x.hotel ? { kind: "hotelListing", listingId: x.listingId } : x.building ? { kind: "buildingListing", listingId: x.listingId } : x.restaurant ? { kind: "newRestaurant", listingId: x.listingId } : { kind: "lease", listingId: x.listingId });
  return (
    <article className={`of-plan ${gone ? "gone" : ""}`}>
      <div className="of-plan-view"><Art name={kind === "cafe" ? "cafe-out-classic" : first ? `cafe-in-${first.look?.inside ?? "classic"}` : `city-${p.city}`} /><span className="badge">{towns > 1 ? `${towns} cities` : `${CITIES[p.city].flag} ${CITIES[p.city].name}`}</span></div>
      <div className="of-plan-body">
        <div className="of-plan-head"><IconTile name={icon} tone={tone} size={46} /><div><small>{name}</small><h3>{p.title ?? bits[0]}</h3></div></div>
        <p>{(p.title ? bits : bits.slice(1)).join(", ")}</p>
        {gone ? <Locked text="Someone else took this one." action="Clear it" onClick={() => act({ type: "dismissProposal", proposalId: p.id })} /> : <>
          {!found && <>
            <div className="of-price"><span><small>You pay</small><b>{usd0(p.upfront)}</b></span><Icon name="next" size={15} className="muted" /><span><small>{kind === "upgrade" ? "More each week" : "Each week"}</small><b className={p.estWeeklyProfit < 0 ? "neg" : "pos"}>{signedShort(p.estWeeklyProfit)}</b></span><Sure c={p.confidence} /></div>
            {many.length > 0 && <div className="of-ups">{many.slice(0, shown).map((x) => <button key={x.listingId} className="wr-row" onClick={() => open(see(x))}>
              {kind === "quarter" && <IconTile name={KIND[partOf(x)][0]} tone={KIND[partOf(x)][1]} size={34} />}<span className="wr-mid"><b>{x.address}</b><small>{kind === "quarter" ? (x.restaurant ? CONCEPTS[x.restaurant.concept].label : PART[partOf(x)]) : <>{CITIES[x.city].name}{x.restaurant ? `, ${CONCEPTS[x.restaurant.concept].label.toLowerCase()}` : ""}</>}, {brief(x.weekly)} a week</small></span><b>{brief(x.upfront)}</b><Icon name="next" size={16} className="chev" /></button>)}</div>}
            {p.upgrades && <div className="of-ups">{p.upgrades.slice(0, shown).map((u) => { const x = game.shops[u.shopId]; return x && <button key={u.shopId} className="wr-row" onClick={() => open({ kind: "shop", shopId: x.id })}>
              <span className="wr-mid"><b>{x.address}</b><small>{changesOf(x, u).join(", ").replace(/^an? /, "").replace(/, an? /g, ", ").replace(/^./, (c) => c.toUpperCase())}</small></span><b>{brief(u.cost)}</b><Icon name="next" size={16} className="chev" /></button>; })}</div>}
            {shown < count && <button className="mini of-alone" onClick={() => setAll(true)}>Show the other {count - shown}</button>}
            <div>
              <KV k="Paid back in" v={payback(p.estPaybackWeeks)} />
              {p.estVisitsPerDay > 0 && <KV k={kind === "restaurant" ? "Meals a day" : "Guests a day"} v={p.estVisitsPerDay} />}
              {(kind === "cafe" || kind === "city") && <KV k="Fit-out" v={`${MACHINES[p.fitout.machine].label}, ${p.fitout.seats} seats`} />}
              {(kind === "cafe" || kind === "city") && <KV k="Style" v={DECOR[p.fitout.decor].label} />}
              {payer && kind !== "quarter" && <KV k="Paid by" v={payer.name} />}
              {listing && <KV k="For rent for" v={weeks(listing.weeksLeft)} />}
            </div>
          </>}
          {poor && <p className="wr-warn"><Icon name="wallet" size={18} />You have {usd0(budget)}. {loan ? `The bank can lend you the other ${usd0(short)}.` : `You need ${usd0(short)} more.`}</p>}
          {!found && loan ? <button className="btn primary" onClick={() => open({ kind: "bank" })}>Go to the bank</button> : !found && <button className="btn primary" disabled={poor} onClick={() => act({ type: "approveProposal", proposalId: p.id })}>Approve for {brief(p.upfront)}</button>}
          <div className="of-acts">{look && <button className={`mini grow ${found ? "dark" : ""}`} onClick={() => open(look)}><Icon name="map" size={17} />{found ? "Have a look" : "See the place"}</button>}<button className="mini grow" onClick={() => act({ type: "dismissProposal", proposalId: p.id })}>Not now</button></div>
        </>}
      </div>
    </article>
  );
}
