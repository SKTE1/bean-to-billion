import { useState } from "react";
import { bankBuilds, bankCo, billsAhead, type BillsAhead, type GameState } from "@b2b/engine";
import { useApp } from "../store";
import { BankPerk, Fact } from "./BuildPay";
import { Head, Item, plural, usdShort } from "./parts";

/** What you ordered and still pay week by week: how much, for how long, whether you can carry it, and the way out. */
export function StillToPay({ game, bills = billsAhead(game) }: { game: GameState; bills?: BillsAhead }) {
  const act = useApp((s) => s.act), [all, setAll] = useState(false), { list, bank, empty } = bills, c = bankCo(game), less = list.reduce((x, b) => x + (bank.ids.includes(b.id) ? b.perWeek : 0), 0) - bank.perWeek;
  if (!list.length) return null;
  return (
    <div className="card lines"><Head icon="hammer" tone="gold" end={<b>{usdShort(bills.left)}</b>}>Still to pay for building</Head>
      <div className="facts">
        <Fact label="Comes in" value={usdShort(bills.earn)} sub="a week" />
        <Fact label="Builders take" value={usdShort(bills.perWeek)} sub="a week" />
        <Fact label="Your balance" value={<span className={bills.keeps < 0 ? "neg" : "pos"}>{bills.keeps > 0 && "+"}{usdShort(bills.keeps)}</span>} sub="a week" />
      </div>
      {empty !== null && <Item icon="warning" tone="accent" title={empty < 2 ? "Your balance is almost empty" : `Empty in about ${empty} weeks`} sub="If nothing changes. Then the builders stop until there is money again" />}
      {bank.ids.length > 0 ? <Item icon="bank" tone="gold" title={`Let ${c!.name} pay ${usdShort(bank.later)}`} sub={`You pay ${usdShort(less)} a week less from now, and ${usdShort(bank.backPerWeek)} a week back once they are ready`}><button className="mini dark" onClick={() => act({ type: "bankSite", siteId: "all" })}>Do it</button></Item>
        : empty !== null && !bankBuilds(game) && <BankPerk title="The bank can pay the rest" />}
      {(all ? list : list.slice(0, 3)).map((b) => <Item key={b.id} title={b.name} sub={`${usdShort(b.perWeek)} a week, ${plural(b.weeks, "week")}`} right={usdShort(b.left)} />)}
      {list.length > 3 && <button className="wr-fold" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${list.length}`}</button>}
    </div>
  );
}
