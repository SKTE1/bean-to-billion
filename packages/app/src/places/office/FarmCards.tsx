import { useState } from "react";
import {
  BEANS, FARM_TRAITS, ORIGINS, beanNeed, farmOpexWeek, farmOutlook, farmPromise, farmWorth, farmYieldKg, forecastOf, groupMoney, monthOf, nextHarvestWeek, weatherWord,
  type BeanOutlook, type BeanTier, type FarmOffer, type FarmPromise, type FarmTrait, type GameState, type Origin, type PackId, type Plantation,
} from "@b2b/engine";
import { useApp } from "../../store";
import { usd0, usdShort, weekly } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Bag } from "./ShelfCards";
import { KV, Section, plural, weeks } from "./parts";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const PACK: Record<BeanTier, PackId> = { commodity: "house", specialty: "fine", single_origin: "farm" };
const TRAIT_ICON: Record<FarmTrait, string> = { river: "drop", drying: "check", machines: "gear", young: "farm", hurry: "clock" };
const tons = (kg: number) => `${kg < 9_950 ? (kg / 1000).toFixed(1) : Math.round(kg / 1000).toLocaleString("en-US")} t`;
const years = (n: number) => (n < 1.25 ? "a year" : `${n < 4 ? (Math.round(n * 2) / 2).toString().replace(".5", "½") : Math.round(n)} years`);
const list = (xs: string[]) => (xs.length < 2 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const usedFor = ({ bottles, cafes, sacks, shelves }: BeanOutlook["uses"]) => list([bottles && "cold brew", cafes && plural(cafes, "café"), sacks && "sacks", shelves && plural(shelves, "supermarket")].filter(Boolean) as string[]);

/** The year in twelve steps: filled where you roast beans of your own, and what a new farm would add. */
function Year({ tier, months, before, now }: { tier: BeanTier; months: number[]; before?: number[]; now: number }) {
  const own = Math.round((months.reduce((a, b) => a + b, 0) / 12) * 100);
  return <div className={`fa-year k-${PACK[tier]}`} role="img" aria-label={`Your own beans for ${own}% of a normal year`}>{months.map((m, i) => (
    <span key={i} className={i === now ? "now" : ""}><i>{before && <u style={{ height: `${m * 100}%` }} />}<b style={{ height: `${(before ? before[i]! : m) * 100}%` }} /></i><small>{MONTHS[i]![0]}</small></span>
  ))}</div>;
}

/** Your coffee farms: which beans you need, what you have, and what is for sale. */
export function FarmCards() {
  const game = useApp((s) => s.game)!, { farms, roastery } = game.supply, out = farmOutlook(game), now = monthOf(game.week), used = out.kinds.filter((k) => k.needKg > 0), idle = out.kinds.filter((k) => k.needKg <= 0);
  const back = Math.max(0, ...farms.map((f) => (f.fullPriceUntil ?? 0) - game.week)), wait = out.next ? out.next.week - game.week : 0;
  return (
    <>
      {roastery && <Section title="Beans you need" i={4}>
        <div className="wr-card fa-kinds">
          {used.map((k) => (
            <div key={k.tier} className="fa-kind">
              <div className="fa-top"><Bag pack={PACK[k.tier]} size={42} /><span className="wr-mid"><b>{BEANS[k.tier].label}</b><small>For {usedFor(k.uses) || BEANS[k.tier].what.toLowerCase()}</small></span><span className="right"><b className={k.share > 0.995 ? "pos" : ""}>{k.share > 0.995 ? "100%" : `${Math.min(99, Math.round(k.share * 100))}%`}</b><small>your own</small></span></div>
              <Year tier={k.tier} months={k.months} now={now} />
              <small className="muted">You use {tons(k.needKg)} a year{farms.length > 0 && <>, your farms grow {k.growKg > 0 ? tons(k.growKg) : "none"}</>}.{k.stockKg >= 1 && <> In stock: {k.stockWeeks < 1 ? "less than a week" : weeks(k.stockWeeks)}.</>}</small>
            </div>
          ))}
          <p className="small muted"><Icon name="info" size={15} /> <span>Coloured months are your own beans, in a normal year. The rest you buy. Beans stay good for nine months, so farms that harvest in different months work best.{idle.length > 0 && idle.length < 3 && <> You don't use {list(idle.map((k) => BEANS[k.tier].label.toLowerCase()))} now.</>}</span></p>
        </div>
      </Section>}
      {farms.length > 0 && <Section title="Your farms" note={plural(farms.length, "farm")} i={5}>
        {back > 0 && <div className="fa-new"><Icon name="farm" size={22} /><span><b>Every country now grows its own bean</b><small>Vietnam, for one, only fills blends and cold brew. You can still sell the farms you had for what you paid, for {weeks(back)}.</small></span></div>}
        <div className="wr-card">
          {[...new Set(farms.map((f) => f.origin))].map((o) => <Country key={o} game={game} origin={o} farms={farms.filter((f) => f.origin === o)} />)}
          {out.next && <div className="ro-row fa-next"><Icon name="clock" size={18} /><span className="wr-mid"><b>Next harvest</b><small>{list(out.next.origins.map((x) => ORIGINS[x].label))}, about {tons(out.next.kg)}</small></span><b>{wait < 1 ? "this week" : `in ${weeks(wait)}`}</b></div>}
        </div>
      </Section>}
      <ForSale game={game} now={now} />
    </>
  );
}

/** All farms in one country: they share the weather, and the month of the harvest. */
function Country({ game, origin, farms }: { game: GameState; origin: Origin; farms: Plantation[] }) {
  const act = useApp((s) => s.act), [open, setOpen] = useState(false), o = ORIGINS[origin], sky = forecastOf(game, farms[0]!), all = farms.reduce((a, f) => a + farmWorth(game, f), 0);
  const sell = (fs: Plantation[], what: string, get: number) => { if (confirm(`Sell ${what} for ${usd0(get)}?`)) act(...fs.map((f) => ({ type: "sellPlantation" as const, farmId: f.id }))); };
  return (
    <div className="sh-city">
      <button className="wr-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="wr-flag">{o.flag}</span>
        <span className="wr-mid"><b>{o.label}</b><small><i className={`fa-dot k-${PACK[o.tier]}`} />{BEANS[o.tier].label}{farms.length > 1 && `, ${farms.length} farms`}</small>{sky && sky !== "normal" && <small className={sky === "bad" ? "neg" : "pos"}>It is {weatherWord(origin, sky)}</small>}</span>
        <span className="right"><b>{tons(farms.reduce((a, f) => a + farmYieldKg(f), 0))}</b><small>in {MONTHS[o.harvestMonth]}</small></span><Icon name={open ? "minus" : "plus"} size={18} className="chev" />
      </button>
      {open && <div className="fa-list">
        {farms.map((f, i) => <div key={f.id} className="ro-row"><span className="wr-mid"><b>{f.name ?? `Farm ${i + 1}`}, {f.hectares} ha</b><small>{f.lastHarvestWeek === null ? `First harvest in ${MONTHS[monthOf(nextHarvestWeek(f, game.week))]}` : `Last harvest ${tons(f.lastHarvestKg)}`}, {usd0(farmOpexWeek(f))} a week</small></span><button className="mini" onClick={() => sell([f], f.name ?? `this ${o.label} farm`, farmWorth(game, f))}>Sell, {usdShort(farmWorth(game, f))}</button></div>)}
        {farms.length > 2 && <button className="btn ghost" onClick={() => sell(farms, `all ${farms.length} farms in ${o.label}`, all)}>Sell all {farms.length} for {usdShort(all)}</button>}
      </div>}
    </div>
  );
}

/** What is for sale now, the best fit for your roastery first. */
function ForSale({ game, now }: { game: GameState; now: number }) {
  const [open, setOpen] = useState<string | null>(null), need = beanNeed(game), offers = game.supply.forSale.map((x) => ({ x, p: farmPromise(game, x, need) })).sort((a, b) => (a.p.payback ?? 999) - (b.p.payback ?? 999));
  return (
    <Section title="Farms for sale" note="new ones come by" i={6}>
      {!offers.length && <p className="card small muted">Nothing is for sale now. Look again in a few weeks.</p>}
      {offers.length > 0 && <div className="wr-card">{offers.map(({ x, p }) => { const o = ORIGINS[x.origin], fits = p.useKg > p.kg * 0.25; return (
        <div key={x.id} className="sh-city">
          <button className="wr-row" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
            <span className="wr-flag">{o.flag}</span>
            <span className="wr-mid"><b>{x.name}</b><small><i className={`fa-dot k-${PACK[o.tier]}`} />{o.label}, {usdShort(x.price)}</small></span>
            <span className="right"><b className={p.gain > 0 ? (fits ? "pos" : "") : "neg"}>{p.gain > 0 ? "+" : "−"}{usdShort(Math.abs(weekly(p.gain)))}</b><small>{fits || !game.supply.roastery ? "a week" : need[o.tier] > 0 ? "you have enough" : "you don't use these"}</small></span><Icon name={open === x.id ? "minus" : "plus"} size={18} className="chev" />
          </button>
          {open === x.id && <Offer game={game} x={x} p={p} now={now} />}
        </div>
      ); })}</div>}
    </Section>
  );
}

function Offer({ game, x, p, now }: { game: GameState; x: FarmOffer; p: FarmPromise; now: number }) {
  const act = useApp((s) => s.act), cash = groupMoney(game), o = ORIGINS[x.origin], left = x.until - game.week, roasts = !!game.supply.roastery, rest = p.kg - p.useKg;
  return (
    <div className="sh-pick">
      <p>{o.note}</p>
      {x.trait && <div className="fa-trait"><Icon name={TRAIT_ICON[x.trait]} size={19} /><span><b>{FARM_TRAITS[x.trait].label}</b><small>{FARM_TRAITS[x.trait].text}</small></span></div>}
      {roasts && p.useKg > 0 && <div><Year tier={o.tier} months={p.months} before={p.before} now={now} /><small className="muted">The light part is what this farm adds.</small></div>}
      <div>
        <KV k="It grows" v={BEANS[o.tier].label} />
        <KV k="Normal harvest" v={`${tons(p.kg)} in ${MONTHS[o.harvestMonth]}`} />
        {roasts && <KV k="You would roast" v={p.useKg < 100 ? "none, you sell it there" : rest < p.kg * 0.03 ? "all of it" : `${tons(p.useKg)}, the rest is sold`} />}
        <KV k="To run it" v={`${usd0(farmOpexWeek(x))} a week`} />
        <KV k="Pays itself back in" v={p.payback === null ? "never, as it is now" : p.payback > 20 ? "more than 20 years" : `about ${years(p.payback)}`} />
      </div>
      {!roasts && <p className="small muted">Without a roastery you sell the harvest at the farm, for half the market price.</p>}
      <button className="btn primary" disabled={cash < x.price} onClick={() => act({ type: "buyPlantation", offerId: x.id })}>Buy {x.name}<span className="btn-sub">{cash < x.price ? `You need ${usd0(x.price - cash)} more` : `${usd0(x.price)} now, for sale ${left <= 1 ? "this week only" : `for ${weeks(left)}`}`}</span></button>
    </div>
  );
}
