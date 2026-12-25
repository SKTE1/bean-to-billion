import { useState, type ReactNode } from "react";
import { BUILD_LOAN_YEARS, BUILD_SOLD_RATE, BUILD_STAKE, bankBuilds, bankBuildsPrice, bankCo, bankStake, bankTakes, buildBankBlocked, buildBankRoom, buildPay, buildings, groupMoney, hotels, siteLoan, type Cents, type GameState } from "@b2b/engine";
import { useApp } from "../store";
import { Head, Item, Picks, plural, usdShort, type Alert } from "./parts";

const NEED = `${BUILD_STAKE * 100}%`, years = `${BUILD_LOAN_YEARS} years`, pc = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
const Fact = ({ label, value, sub }: { label: string; value: ReactNode; sub: ReactNode }) => <div className="fact"><small>{label}</small><b>{value}</b><small>{sub}</small></div>;

/** What owners of a piece of the bank get, and how far you are. */
export function BankPerk({ title }: { title: string }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), c = bankCo(game), have = bankStake(game);
  if (!c) return null;
  return bankBuilds(game)
    ? <Item icon="crane" tone="gold" title={title} sub={`You own ${pc(have)} of ${c.name}. It lends you ${usdShort(buildBankRoom(game))} more for buildings now`} />
    : <Item icon="lock" tone="gold" title={title} sub={`Only for owners of ${NEED} of ${c.name}. ${have > 0.0005 ? `You have ${(have * 100).toFixed(1)}%, the rest` : "That"} costs about ${usdShort(bankBuildsPrice(game))}, and the shares stay yours`} onClick={() => open({ kind: "listed", listedId: c.id })} />;
}

/** On a design: the three moments you pay, and who pays the last part. */
export function PayPlan({ total, weeks, bank, onBank }: { total: Cents; weeks: number; bank: boolean; onBank: (on: boolean) => void }) {
  const game = useApp((s) => s.game)!, [asked, ask] = useState(false), c = bankCo(game), may = bankBuilds(game), theirs = buildPay(game, total, weeks, true), p = bank ? theirs : buildPay(game, total, weeks), no = may ? buildBankBlocked(game, theirs.later) : null;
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
        <Fact label="Once it is open" value={usdShort(p.backPerWeek)} sub={p.bank ? `a week, ${years}` : `a week, ${p.backWeeks} weeks`} />
      </div>
      {bank && <p className="tiny muted">{pc(p.rate)} interest a year. Sell your part of the bank and it becomes {pc(p.rate + BUILD_SOLD_RATE)}.</p>}
    </>
  );
}

/** On a building site, and after the opening while something is still owed. */
export function SitePay({ siteId }: { siteId: string }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), site = game.hotels?.[siteId] ?? game.buildings?.[siteId], l = siteLoan(game, siteId)?.l, c = bankCo(game);
  const w = site?.status === "building" ? site.works : null, offer = bankTakes(game, siteId);
  if (!site || (!w && !l)) return null;
  const later = w?.later ?? 0, back = w?.bank ? buildPay(game, site.buildCost, w.weeksLeft, true) : null, per = back ? Math.round((back.backPerWeek * later) / Math.max(1, back.later)) : w?.perWeek ?? 0;
  const no = offer && bankBuilds(game) ? buildBankBlocked(game, offer.later) : null;
  return (
    <div className="card">
      <Head icon={l && !l.builder ? "bank" : "hammer"} tone="gold">{l ? (l.builder ? "You still owe the builders" : `Loan from ${c?.name ?? "the bank"}`) : "How it is paid"}</Head>
      {w ? <div className="facts">
        <Fact label="Until it opens" value={usdShort(w.toPay > 0 ? w.perWeek : 0)} sub="a week" />
        {later > 0 && <Fact label="Once it is open" value={usdShort(per)} sub={w.bank ? `a week, ${years}` : `a week, ${plural(Math.ceil(later / Math.max(1, w.perWeek)), "week")}`} />}
      </div> : <div className="facts">
        <Fact label="Still to pay" value={usdShort(l!.balance)} sub={l!.builder ? "without interest" : `${pc(l!.annualRate + (l!.penalty ?? 0))} a year`} />
        <Fact label="You pay" value={usdShort(Math.min(l!.weeklyPayment, l!.balance))} sub={`a week, ${plural(l!.weeksLeft, "week")}`} />
      </div>}
      {!!l?.penalty && <p className="tiny neg">You own less than {NEED} of {c?.name}, so this costs {pc(l.penalty)} more.</p>}
      {offer && <div className="lines">{bankBuilds(game)
        ? <Item icon="bank" tone="gold" title={`Let ${c!.name} pay the rest`} sub={no ?? `${w ? `${usdShort(offer.perWeek)} a week until it opens, then ` : ""}${usdShort(offer.backPerWeek)} a week for ${years}, ${pc(offer.rate)} interest`}>{!no && <button className="mini" onClick={() => act({ type: "bankSite", siteId })}>Do it</button>}</Item>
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
