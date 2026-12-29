import { Step } from "../ui/Step";
import { useMemo, useState } from "react";
import { groupMoney } from "@b2b/engine";
import {
  BEAN_TIERS, CITIES, DECOR, DISTRICT_TEMPLATES, INSIDE, MACHINES, OUTSIDE, RESTAURANT_MIN_M2, SEGMENTS, chainStoresIn, defaultLook, forecastShop, insideStyle,
  maxSeats, openingCost, outsideStyle, passersPerDay, rivalCount, styleFit,
  type BeanTier, type CafeLook, type DecorTier, type Fitout, type Listing, type SegmentId, type StyleDef,
} from "@b2b/engine";
import { useApp } from "../store";
import { pct, shopNameFor, streetOf, usd0 } from "../lib/format";
import { Sparkline } from "../components/Sparkline";
import { PlaceFrame } from "../components/PlaceFrame";
import { MachineGrid, StyleGrid } from "../components/StylePicker";
import { Stage } from "../components/Stage";
import { BuildShow } from "../components/BuildShow";
import { SightNote } from "../components/SightNote";
import { Icon } from "../ui/Icon";
import { Rosa, useStep } from "../components/Coach";

type Fit = Fitout & { look: CafeLook };
interface Draft { step: number; seen: number; fit: Fit }
/** What you chose stays, also when you close the page and come back. */
const drafts = new Map<string, Draft>();
const STEPS = ["Place", "Outside", "Inside", "Coffee", "Sign"];

export function LeasePlace({ listingId }: { listingId: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open);
  const [built, setBuilt] = useState<{ fit: Fit; listing: Listing } | null>(null);
  const listing = game.listings.find((l) => l.id === listingId);
  if (built) return <BuildShow scene={{ kind: "outside", city: built.listing.city, look: built.fit.look.outside }} name={streetOf(built.listing.address)} note="The fitters finish inside. Doors open in 2 weeks." onDone={() => open(null)} />;
  if (!listing) return <PlaceFrame title="Property"><p className="small muted">This property is no longer on the market.</p></PlaceFrame>;
  return <LeaseDesigner key={listing.id} listing={listing} onSigned={(fit) => { drafts.delete(listing.id); setBuilt({ fit, listing }); }} />;
}

function LeaseDesigner({ listing, onSigned }: { listing: Listing; onSigned: (fit: Fit) => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open);
  const company = game.entities[game.mainCompanyId]!, d = game.districts[listing.districtId]!, ci = CITIES[listing.city].constructionIndex, max = maxSeats(listing.sizeM2), tmpl = DISTRICT_TEMPLATES[d.kind];
  const [draft, setDraft] = useState<Draft>(() => drafts.get(listing.id) ?? { step: 0, seen: 0, fit: { machine: 2, decor: 1, seats: Math.min(max, 20), beanTier: "specialty", look: { ...defaultLook(game, listing) } } });
  const { step, fit } = draft, guided = useStep()?.id === "rent";
  const change = (p: Partial<Draft>) => { const n = { ...draft, ...p }; n.seen = Math.max(n.seen, n.step); drafts.set(listing.id, n); setDraft(n); };
  const set = (p: Partial<Fit>) => change({ fit: { ...fit, ...p } });
  const go = (to: number) => { change({ step: to }); requestAnimationFrame(() => document.querySelector(".place-scroll")?.scrollTo({ top: 0 })); };

  const cost = openingCost(listing, fit), cash = groupMoney(game), affordable = cash >= cost.grandTotal;
  const forecast = useMemo(() => (step === 0 || step === 4 ? forecastShop(game, listing, fit) : null), [game, listing, fit, step]);
  const passers = Math.round(passersPerDay(game, listing)), chains = chainStoresIn(game, d.id).reduce((a, x) => a + x.count, 0);
  const last = Object.values(game.shops).filter((x) => x.ownerId === company.id && x.status !== "closed").at(-1);

  const surprise = () => {
    const pick = (all: StyleDef[]) => { const w = all.map((s) => Math.pow(styleFit(s, d.kind), 25)); let at = Math.random() * w.reduce((a, b) => a + b, 0); return all.find((_, i) => (at -= w[i]!) < 0)?.id ?? all[0]!.id; };
    change({ step: 4, fit: { ...fit, look: { outside: pick(OUTSIDE), inside: pick(INSIDE) } } });
  };
  const same = () => { if (last) change({ step: 4, fit: { machine: last.machine, decor: last.decor, seats: Math.min(max, last.seats), beanTier: last.beanTier, look: last.look ?? defaultLook(game, last) } }); };
  const sign = () => { if (act({ type: "openShop", listingId: listing.id, name: shopNameFor(game.companyName, listing.address), fitout: fit })) onSigned(fit); };

  const price = (s: StyleDef) => Math.round(s.cost * ci) * 100;
  const hero = step === 0 ? undefined : step === 1 || step === 4
    ? <Stage scene={{ kind: "outside", city: listing.city, look: fit.look.outside }} still={`cafe-out-${fit.look.outside}`} />
    : <Stage scene={{ kind: "inside", city: listing.city, look: fit.look.inside, seats: fit.seats, machine: fit.machine, decor: fit.decor, baristas: 2, guests: Math.round(fit.seats * 0.5) }} still={`cafe-in-${fit.look.inside}`} />;
  const title = [listing.address, "Outside", "Inside", "Coffee and seats", streetOf(listing.address)][step]!;
  const next = <button className="btn primary" onClick={() => go(step + 1)}>{["Design your café", "Next: inside", "Next: coffee and seats", "Next: check and sign"][step]}<span className="btn-sub">{step ? `So far ${usd0(cost.grandTotal)}, deposit included · you have ${usd0(cash)}` : `Rent ${usd0(listing.rentPerWeek)} a week`}</span></button>;
  const footer = step < 4 ? next : affordable ? (
    <button className="btn primary" onClick={sign}>Sign and build · {usd0(cost.grandTotal)}<span className="btn-sub">Opens in 2 weeks · {usd0(cash - cost.grandTotal)} cash left</span></button>
  ) : (
    <button className="btn ghost" onClick={() => open({ kind: "bank" })}>{usd0(cost.grandTotal - cash)} short · go to the bank<span className="btn-sub">Take a loan, or choose something cheaper</span></button>
  );

  return (
    <PlaceFrame title={title} icon={["key", "brush", "sofa", "machine", "scroll"][step]} hero={hero} onBack={step ? () => go(step - 1) : undefined} footer={footer}
      subtitle={[`${d.name} · ${listing.prime ? "prime corner" : listing.visibility > 0.65 ? "main street" : "side street"}`, "This is what the street sees.", "This is where your guests sit.", "What stands on the counter.", `${d.name} · ${listing.sizeM2} m²`][step]}>
      <nav className="lease-steps" aria-label="Steps">
        {STEPS.map((s, i) => <button key={s} className={i === step ? "on" : i <= draft.seen ? "seen" : ""} disabled={i > draft.seen} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}><i />{s}</button>)}
      </nav>
      <div className="stack">
        {guided && step === 0 && <Rosa>Look for three things: many people who walk past, a low rent, and a <b>green</b> number at What to expect.</Rosa>}
        {guided && step === 1 && <Rosa>Choose what you like. The styles on top fit this street best.</Rosa>}
        {guided && step === 4 && <Rosa>{!affordable ? "This costs more than you have. Go back for something simpler, or choose another street." : forecast && forecast.steadyProfit < 0 ? "Red here means: this café loses money, also after a year. I would look for another street." : forecast && forecast.steadyProfit < 500_00 ? "It earns only a little, also after a year. Maybe another street does better." : cash - cost.grandTotal < 10_000_00 ? "It can be done, but little money is left for the first weeks. Fewer seats or a simpler machine help, and if it gets tight there is the bank." : "This looks good, and you keep some money for the first weeks. Sign it!"}</Rosa>}
        {step === 0 && <>
          <div className="spot-facts">
            <div className="wide"><Icon name="walk" size={26} /><span><b>{passers.toLocaleString("en-US")}</b><small>people walk past every day</small></span></div>
            <div><b>{usd0(listing.rentPerWeek)}</b><small>rent a week</small></div>
            <div><b>{rivalCount(game, d.id)}</b><small>{chains ? `rivals, ${chains} from chains` : "rival cafés nearby"}</small></div>
            <div><b>{listing.sizeM2} m²</b><small>room for {max} seats</small></div>
            <div><b>{pct(listing.visibility)}</b><small>easy to see</small></div>
          </div>
          <div className="card">
            <strong>Who walks here</strong>
            {(Object.entries(tmpl.segmentMix) as [SegmentId, number][]).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k} className="mix"><span>{SEGMENTS[k].label.replace("snobs", "lovers")}</span><i><u style={{ width: pct(v / 0.7) }} /></i><b>{pct(v)}</b></div>)}
          </div>
          <SightNote spot={listing} note="Tourists walk past; the rent already counts it in part" />
          {forecast && <div className="card"><strong>What to expect</strong><p className="small">A café of normal size gets about <b>{forecast.steadyVisitsPerDay}</b> guests a day after a year and {forecast.steadyProfit >= 0 ? "earns" : "loses"} <b className={forecast.steadyProfit >= 0 ? "pos" : "neg"}>{usd0(Math.abs(forecast.steadyProfit))}</b> a week.</p></div>}
          <div className="quick">
            <button className="btn" onClick={surprise}><span className="row"><Icon name="spark" size={18} />Surprise me</span></button>
            {last && <button className="btn" onClick={same}><span className="row"><Icon name="refresh" size={18} />Like my last café</span></button>}
          </div>
          {game.dining && listing.sizeM2 >= RESTAURANT_MIN_M2 && <button className="btn ghost" onClick={() => open({ kind: "newRestaurant", listingId: listing.id })}><span className="row"><Icon name="restaurant" size={18} />Open a restaurant here instead</span></button>}
        </>}

        {step === 1 && <StyleGrid styles={OUTSIDE} side="out" kind={d.kind} value={fit.look.outside} price={price} onPick={(outside) => set({ look: { ...fit.look, outside } })} />}

        {step === 2 && <>
          <StyleGrid styles={INSIDE} side="in" kind={d.kind} value={fit.look.inside} price={price} onPick={(inside) => set({ look: { ...fit.look, inside } })} />
          <div className="card">
            <strong>How rich?</strong><p className="tiny muted">Better furniture and finish make a nicer café. Guests stay for it, and tell others.</p>
            <div className="tiers">{([0, 1, 2, 3] as DecorTier[]).map((t) => <button key={t} className={fit.decor === t ? "on" : ""} onClick={() => set({ decor: t })}><b>{DECOR[t].label}</b><small>{usd0(Math.round(DECOR[t].costPerM2 * ci * listing.sizeM2) * 100)}</small></button>)}</div>
          </div>
        </>}

        {step === 3 && <>
          <MachineGrid value={fit.machine} price={(t) => Math.round(MACHINES[t].cost * Math.sqrt(ci)) * 100} onPick={(machine) => set({ machine })} />
          <div className="card">
            <div className="row between"><div><strong>Seats</strong><p className="tiny muted">Room for {max}</p></div>
              <div className="row"><Step big label="Fewer seats" disabled={fit.seats <= 0} onStep={() => set({ seats: Math.max(0, fit.seats - 2) })}>−</Step><span className="price">{fit.seats}</span><Step big label="More seats" disabled={fit.seats >= max} onStep={() => set({ seats: Math.min(max, fit.seats + 2) })}>+</Step></div></div>
          </div>
          <div className="card">
            <strong>Beans</strong>
            <div className="tiers three">{(Object.keys(BEAN_TIERS) as BeanTier[]).map((t) => <button key={t} className={fit.beanTier === t ? "on" : ""} onClick={() => set({ beanTier: t })}><b>{BEAN_TIERS[t].label}</b><small>${BEAN_TIERS[t].costPerKg} a kilo</small></button>)}</div>
          </div>
        </>}

        {step === 4 && forecast && <>
          <div className="chosen">
            {([["brush", outsideStyle(fit.look.outside).label, 1], ["sofa", `${insideStyle(fit.look.inside).label}, ${DECOR[fit.decor].label.toLowerCase()}`, 2], ["machine", MACHINES[fit.machine].label, 3], ["chair", `${fit.seats} seats`, 3], ["beans", BEAN_TIERS[fit.beanTier].label, 3]] as const).map(([i, t, to]) => <button key={t} onClick={() => go(to)}><Icon name={i} size={16} />{t}</button>)}
          </div>
          <div className="card">
            <strong>After a year</strong>
            <div className="outlook"><div><b>{forecast.steadyVisitsPerDay}</b><small>guests a day</small></div><div><b className={forecast.steadyProfit >= 0 ? "pos" : "neg"}>{usd0(forecast.steadyProfit)}</b><small>profit a week</small></div><div><b>{forecast.paybackWeek ? `${forecast.paybackWeek} weeks` : "over a year"}</b><small>to earn it back</small></div></div>
            <Sparkline values={forecast.cumulative} />
            <p className="tiny muted">An estimate before tax, with an average crew and normal prices.{forecast.cannibal > 0 ? ` Your cafés nearby lose ${usd0(forecast.cannibal)} a week to it; that is in the numbers.` : ""}{forecast.managerCost > 0 ? " A store manager is included." : ""}</p>
          </div>
          <div className="card costs">
            <strong>What you pay now</strong>
            {([["Fit-out inside", cost.interior], ["Style", cost.style], ["Seats", cost.seats], ["Machine and tools", cost.equipment], ["Rent deposit", cost.deposit]] as const).map(([k, v]) => v > 0 && <div key={k} className="row between small"><span className="muted">{k}</span><span>{usd0(v)}</span></div>)}
            <div className="row between total"><b>Together</b><b>{usd0(cost.grandTotal)}</b></div>
          </div>
        </>}
      </div>
    </PlaceFrame>
  );
}
