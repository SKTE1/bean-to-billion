import { useState, type ReactNode } from "react";
import type { CityId } from "@b2b/engine";
import { inArea } from "../lib/areas";
import { BUILD_LOAN_YEARS, BUILD_SOLD_RATE, BUILD_STAKE, bankBuilds, bankBuildsPrice, bankCo, bankStake, bankTakes, buildBankBlocked, buildBankRoom, buildPay, buildings, emptyWith, groupMoney, hotels, siteLoan, siteOf, type Cents, type GameState } from "@b2b/engine";
import { useApp } from "../store";
import { Head, Item, Picks, plural, usdShort, type Alert } from "./parts";

const NEED = `${BUILD_STAKE * 100}%`, pc = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
export const Fact = ({ label, value, sub }: { label: string; value: ReactNode; sub: ReactNode }) => <div className="fact"><small>{label}</small><b>{value}</b><small>{sub}</small></div>;

/** What owners of a piece of the bank get, and how far you are. */
export function BankPerk({ title }: { title: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = bankCo(game), have = bankStake(game);
  if (!c) return null;
  return bankBuilds(game)
    ? <Item icon="crane" tone="gold" title={title} sub={`You own ${pc(have)} of ${c.name}. It lends you ${usdShort(buildBankRoom(game))} more for buildings now`} />
    : <Item icon="lock" tone="gold" title={title} sub={`Only for owners of ${NEED} of ${c.name}. ${have > 0.0005 ? `You have ${(have * 100).toFixed(1)}%, the rest` : "That"} costs about ${usdShort(bankBuildsPrice(game))}, and the shares stay yours`} onClick={() => open({ kind: "listed", listedId: c.id })} />;
}

/** On a design: the three moments you pay, and who pays the last part. */
export function PayPlan({ city, total, weeks, bank, onBank, lend = BUILD_LOAN_YEARS, open = "Once it is open" }: { /** Its bank lends, at the rate of that country. */ city: CityId; total: Cents; weeks: number; bank: boolean; onBank: (on: boolean) => void; /** How many years the bank lends for it. */ lend?: number; open?: string }) {
  const game = useApp((s) => s.game)!, [asked, ask] = useState(false), c = bankCo(game), may = bankBuilds(game), years = `${lend} years`, theirs = buildPay(game, city, total, weeks, true, lend), p = bank ? theirs : buildPay(game, city, total, weeks), no = may ? buildBankBlocked(game, theirs.later) : null;
  // Enough for the first part is not enough: the rest comes week by week, on top of all you build already.
  const dry = (y: typeof p) => emptyWith(game, y.first, [{ perWeek: y.perWeek, from: 0, weeks }, { perWeek: y.backPerWeek, from: weeks, weeks: y.bank ? lend * 52 : y.backWeeks }]), empty = groupMoney(game) >= p.first ? dry(p) : null;
  return (
    <>
      <h3>How you pay</h3>
      {c && <Picks value={bank ? "bank" : "own"} onPick={(x) => { if (x === "own" || (may && !no)) onBank(x === "bank"); ask(x === "bank" && (!may || !!no)); }} options={[
        { id: "own", icon: "hammer", tone: "accent", label: "You pay it all", sub: <>week by week,<br />no interest</> },
        { id: "bank", icon: may ? "bank" : "lock", tone: "gold", label: "The bank pays 60%", sub: may ? <>you pay it back<br />in {years}</> : <>for owners of<br />{NEED} of a bank</> }]} />}
      {asked && !bank && <div className="card lines">{no ? <Item icon="warning" tone="gold" title="Not for this one" sub={no} /> : <BankPerk title={`${c!.name} pays 60%`} />}</div>}
      <div className="facts">
        <Fact label="Now" value={usdShort(p.first)} sub="to start" />
        <Fact label="While it goes up" value={usdShort(p.perWeek)} sub={`a week, ${weeks} weeks`} />
        <Fact label={open} value={usdShort(p.backPerWeek)} sub={p.bank ? `a week, ${years}` : `a week, ${p.backWeeks} weeks`} />
      </div>
      {empty !== null && <Item icon="warning" tone="accent" title={`Your balance would be empty in ${plural(Math.max(1, empty), "week")}`} sub={!bank && may && !no && dry(theirs) === null ? "With all else you are building, more goes out than comes in. Let the bank pay 60% and you can carry it" : "With all else you are building, more goes out than comes in. Wait a little, or order less"} />}
      {bank && <p className="tiny muted">{pc(p.rate)} interest a year, the rate in {inArea(city)}. Sell your part of the bank and it becomes {pc(p.rate + BUILD_SOLD_RATE)}.</p>}
    </>
  );
}

/** On a building site, and after the opening while something is still owed. */
export function SitePay({ siteId, named, open = "it is open", until = "it opens" }: { siteId: string; /** Put its name and this line above it, where more than one stands on a page. */ named?: string; open?: string; until?: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), site = siteOf(game, siteId), l = siteLoan(game, siteId)?.l, c = bankCo(game);
  const years = `${site?.years} years`, w = site?.status === "building" ? site.works : null, offer = bankTakes(game, siteId);
  if (!site || (!w && !l)) return null;
  const later = w?.later ?? 0, back = w?.bank ? buildPay(game, site.city, site.buildCost, w.weeksLeft, true, site.years) : null, per = back ? Math.round((back.backPerWeek * later) / Math.max(1, back.later)) : w?.perWeek ?? 0;
  const no = offer && bankBuilds(game) ? buildBankBlocked(game, offer.later) : null;
  return (
    <div className="card">
      <Head icon={l && !l.builder ? "bank" : "hammer"} tone="gold" end={named && (w ? <span className="right"><b>{plural(w.weeksLeft, "week")}</b><small className={w.paused ? "neg" : "muted"}>{w.paused ? "builders stopped" : "to go"}</small></span> : <span className="pos">running</span>)}>{named ? <>{site.name}<small className="muted sub">{named}</small></> : l ? (l.builder ? "You still owe the builders" : `Loan from ${c?.name ?? "the bank"}`) : "How it is paid"}</Head>
      {w ? <div className="facts">
        <Fact label={`Until ${until}`} value={usdShort(w.toPay > 0 ? w.perWeek : 0)} sub="a week" />
        {later > 0 && <Fact label={`Once ${open}`} value={usdShort(per)} sub={w.bank ? `a week, ${years}` : `a week, ${plural(Math.ceil(later / Math.max(1, w.perWeek)), "week")}`} />}
      </div> : <div className="facts">
        <Fact label="Still to pay" value={usdShort(l!.balance)} sub={l!.builder ? "to the builders, no interest" : `${pc(l!.annualRate + (l!.penalty ?? 0))} a year`} />
        <Fact label="You pay" value={usdShort(Math.min(l!.weeklyPayment, l!.balance))} sub={`a week, ${plural(l!.weeksLeft, "week")}`} />
      </div>}
      {!!l?.penalty && <p className="tiny neg">You own less than {NEED} of {c?.name}, so this costs {pc(l.penalty)} more.</p>}
      {offer && <div className="lines">{bankBuilds(game)
        ? <Item icon="bank" tone="gold" title={`Let ${c!.name} pay the rest`} sub={no ?? `${w ? `${usdShort(offer.perWeek)} a week until ${until}, then ` : ""}${usdShort(offer.backPerWeek)} a week for ${years}, ${pc(offer.rate)} interest`}>{!no && <button className="mini" onClick={() => act({ type: "bankSite", siteId })}>Do it</button>}</Item>
        : <BankPerk title="The bank can pay the rest" />}</div>}
      {l && groupMoney(game) >= l.balance && <button className="btn small" onClick={() => act({ type: "repaySiteLoan", siteId, amount: l.balance })}>Pay it off now: {usdShort(l.balance)}</button>}
    </div>
  );
}

/** For the list of a company: the bank can take over what is left of buildings you pay yourself. */
export function bankAlert(game: GameState, kind: "hotels" | "buildings", go: (id: string) => void): Alert | false {
  if (!bankBuilds(game)) return false;
  const list = (kind === "hotels" ? hotels(game) : buildings(game)).filter((x) => { const o = bankTakes(game, x.id); return !!o && !buildBankBlocked(game, o.later); });
  return !!list.length && { icon: "bank", tone: "gold", title: `The bank can pay the rest of ${list.length === 1 ? list[0]!.name : `${list.length} ${kind}`}`, sub: "Less a week for you, with interest", go: () => go(list[0]!.id) };
}
