import { airMoment } from "./airasks";
import { airChoice, noFlyers, worthLess } from "./airless";
import { energyMoment } from "./energyasks";
import { industryMoment } from "./industryasks";
import { orderLate } from "./industryorders";
import { megaMoment } from "./megaasks";
import { BLOCS } from "./politics";
import { CRISES } from "./crisisdata";
import { crisisMoment } from "./crisisasks";
import { hearingNow, probeMoment } from "./probe";
import { stateMoment } from "./politicsasks";
import { MEGA } from "./megadata";
import { inWork, megaTitle } from "./mega";
import { blockName, fieldWeek, nextOdds } from "./oil";
import { USUAL_OIL, oilPrice, perBarrel } from "./energydata";
import { airportName } from "./airports";
import { ownGpus } from "./ai";
import { CHIPS } from "./aichips";
import { CITIES } from "./data/cities";
import { casesToAnswer, winChance } from "./cases";
import { refinanceRate } from "./finance";
import { hasManyPlaces } from "./market";
import { GOALS } from "./goals";
import { FRANCHISE_CITIES, TROUBLES, franchiseBlocked, helpCost } from "./franchise";
import { SUPERMARKETS, shelfBlocked } from "./shelves";
import { roastUpgrade, shelvesShort } from "./roastery";
import { execLocked } from "./execs";
import { RESEARCH, RESEARCH_IDS } from "./research";
import { bankView, covenantAtRisk } from "./bankView";
import { covenantLimit, leverageRatio } from "./credit";
import { staffGap, whoDoes } from "./duties";
import { INSOLVENCY_WEEKS } from "./finance";
import { askText, labels } from "./labels";
import { storeMoment } from "./chainlife";
import { crownLeft, crownRematch, crownVoteNow } from "./crown";
import { hoardBoss, hoardNow } from "./hoard";
import { labMoment } from "./aiasks";
import { raceMoment } from "./airace";
import { battleOf, emptyChairs, rivals } from "./moguls";
import { GROUP_KINDS, bidsFor, groupCompanyId, type GroupKind } from "./bids";
import { waitsForYou } from "./boards";
import { listingWaits } from "./startups";
import { groupMoney, pursesOf } from "./groupCash";
import { billsAhead } from "./debts";
import { fmtM } from "./sisters";
import { REGIONS } from "./data/regions";
import { depotCost, depotFits, fullChains, fullText } from "./regions";
import { EXTEND_YEARS, MONUMENTS, leftText, longerTerm, ownedIds, type LandmarkId } from "./monuments";
import type { CityId, GameState } from "./types";

export type InboxPriority = "urgent" | "opportunity" | "info";

/** Where tapping an item takes you (mirrors the app's places). */
export type InboxLink =
  | { kind: "shop"; shopId: string } | { kind: "label"; labelId: string }
  | { kind: "bank"; tab?: "debts" }
  | { kind: "startup"; startupId: string }
  | { kind: "lease"; listingId: string } | { kind: "building"; buildingId: string } | { kind: "hotel"; hotelId: string }
  | { kind: "law" } | { kind: "politics" } | { kind: "world" } | { kind: "rivals" } | { kind: "club"; clubId: string } | { kind: "airport"; city: CityId } | { kind: "energy" } | { kind: "block"; id: string } | { kind: "mega"; project?: import("./megadata").MegaKind }
  | { kind: "package"; packId: string }
  | { kind: "crown" }
  | { kind: "stores"; tab: "regions" } | { kind: "monument"; id: LandmarkId }
  | { kind: GroupKind } | { kind: "ai"; tab: "compute" }
  | { kind: "office"; dept: "growth" | "market" | "hr" | "desk" | "csuite" | "rnd" | "supply" | "owners" | "franchise" };

export interface InboxItem {
  id: string;
  priority: InboxPriority;
  icon: string;
  title: string;
  text: string;
  link?: InboxLink;
  /** Inline actions the desk can show (poach offers, proposals). */
  poachOfferId?: string;
  proposalId?: string;
}

const ORDER: Record<InboxPriority, number> = { urgent: 0, opportunity: 1, info: 2 };
export const INBOX_LIMIT = 6;

/**
 * The CEO inbox: everything that wants your attention, most important first,
 * capped so a turn stays short. Anything not here can safely be ignored.
 */
export function inboxItems(s: GameState): InboxItem[] {
  const out: InboxItem[] = [];
  const co = s.entities[s.mainCompanyId]!;
  const last = s.week - 1;
  const shortName = (n: string) => n.replace(`${s.companyName} · `, "");

  // ── Urgent ──
  const money = groupMoney(s);
  if (money < 0) {
    const left = INSOLVENCY_WEEKS - Math.max(...pursesOf(s).map((e) => e.weeksInsolvent));
    out.push({ id: "cash", priority: "urgent", icon: "🚨", title: `You are $${Math.round(-money / 100).toLocaleString("en-US")} short`, text: `Borrow at the bank or sell something. After ${left} week${left === 1 ? "" : "s"} below zero the bank closes your accounts.`, link: { kind: "bank" } });
  }
  // What you ordered takes more every week than comes in.
  const ahead = money < 0 ? null : billsAhead(s);
  if (ahead && ahead.empty !== null && ahead.empty < 26) out.push({ id: "bills", priority: "urgent", icon: "⏳", title: ahead.empty < 2 ? "Your balance is almost empty" : `Your balance is empty in ${ahead.empty} weeks`, text: `What you are building takes ${fmtM(ahead.perWeek)} a week.${ahead.bank.ids.length ? " The bank can pay the rest." : " Don't order more now."}`, link: { kind: "bank", tab: "debts" } });
  const cov = co.credit?.covenant.status;
  if (cov && cov !== "ok") {
    out.push({ id: "covenant", priority: "urgent", icon: "⚠️", title: cov === "breach" ? "Loan covenant broken twice" : "Loan covenant broken", text: "Pay down debt or grow profits before the next quarterly test.", link: { kind: "bank" } });
  }
  if ((!cov || cov === "ok") && covenantAtRisk(s)) {
    out.push({ id: "covrisk", priority: "urgent", icon: "📏", title: "Debt close to the covenant limit", text: `Net debt is ${leverageRatio(bankView(s)).toFixed(1)}× EBITDA (limit ${covenantLimit(co)}×). Grow profit or hold cash before the quarterly test.`, link: { kind: "bank" } });
  }
  // A General Counsel answers lawsuits; the desk only sees them without one.
  for (const x of (s.executives?.gc ? [] : s.legal?.suits ?? []).filter((y) => y.status === "open")) {
    const left = x.answerBy - s.week;
    out.push({ id: `law:${x.id}`, priority: "urgent", icon: "⚖️", title: x.title, text: `${x.plaintiff} wants $${Math.round(x.claim / 100).toLocaleString("en-US")}. ${left <= 0 ? "Settle or fight this week." : `Settle or fight within ${left} week${left === 1 ? "" : "s"}.`}`, link: { kind: "law" } });
  }
  // Partners with your name on the door: their trouble is yours.
  for (const p of s.franchise?.partners ?? []) if (p.trouble) {
    const left = p.trouble.until - s.week;
    out.push({ id: `partner:${p.id}`, priority: "urgent", icon: "🤝", title: `Trouble in ${FRANCHISE_CITIES[p.city].name}`, text: `${p.name} ${TROUBLES[p.trouble.kind]}. Help costs $${Math.round(helpCost(p) / 100).toLocaleString("en-US")}. ${left <= 1 ? "Decide this week." : `Decide within ${left} weeks.`}`, link: { kind: "office", dept: "franchise" } });
  }
  const calls = s.franchise?.auto ? 0 : s.franchise?.applicants.length ?? 0;
  if (calls) out.push({ id: "partners", priority: "opportunity", icon: "🤝", title: calls === 1 ? "Someone wants to open a café with your name" : `${calls} people want to open cafés with your name`, text: "Look at who they are and say yes or no.", link: { kind: "office", dept: "franchise" } });
  // One call for all supermarkets that run short, and only advice that you can follow.
  if (Object.values(s.supply?.shelves ?? {}).some((x) => x && x.short >= 2)) {
    const x = shelvesShort(s), n = x?.cities.length ?? 0, bigger = (roastUpgrade(s, "size")?.gain ?? 0) > 0;
    if (x) out.push({ id: "shelves", priority: "urgent", icon: "🛒", title: n > 1 ? `Too little coffee for ${n} supermarkets` : `Half-empty shelves at ${SUPERMARKETS[x.cities[0]!].name}`, text: `${n > 1 ? "The first stop" : "They stop"} in ${x.weeks} week${x.weeks === 1 ? "" : "s"}. ${bigger ? "A bigger roastery can fill them." : "Your roastery is full: keep the ones that pay best."}`, link: { kind: "office", dept: "supply" } });
  }
  // A rival is up to something. Nobody answers for you.
  const CR = s.crown;
  if (CR?.foe && (CR.phase === "asked" || (CR.phase === "on" && !CR.set) || crownVoteNow(s))) out.push({ id: `crown:${CR.phase}:${CR.from}:${CR.round}`, priority: "urgent", icon: "👑", ...(CR.phase === "asked" ? { title: `${CR.foe.name} wants to talk to you`, text: "About who is number one." } : CR.phase === "on" ? { title: `Round ${CR.round + 1}: place your teams`, text: `${CR.foe.name} has done it already. ${crownLeft(s) <= 1 ? "This is the last week." : `You have ${crownLeft(s)} weeks.`}` } : { title: "The shareholders vote today", text: `You against ${CR.foe.name}.` }), link: { kind: "crown" } });
  // The year after a lost vote is over. It stays here for half a year; the rich list always has it.
  if (CR?.foe && s.week < CR.from + 26 && crownRematch(s)) out.push({ id: `crown:again:${CR.from}`, priority: "opportunity", icon: "👑", title: `Challenge ${CR.foe.name} again`, text: "The year is over. You choose when it starts.", link: { kind: "crown" } });
  for (const m of rivals(s)) { const q = battleOf(s, m); if (q) out.push({ id: `rival:${m.id}:${m.battle!.week}`, priority: "urgent", icon: "⚔️", title: q.title, text: `${q.text} ${q.until - s.week <= 1 ? "Answer this week." : `Answer within ${q.until - s.week} weeks.`}`, link: { kind: "rivals" } }); }
  for (const x of emptyChairs(s)) out.push({ id: `chair:${x.seat}`, priority: "opportunity", icon: "🪑", title: x.title, text: "A rival took them. Look for somebody new.", link: x.link });
  // Something came up at a chain of your own.
  const sq = storeMoment(s), lq = labMoment(s), within = (until: number, who?: string) => `${until - s.week <= 1 ? "Decide this week" : `Decide within ${until - s.week} weeks`}${who ? `, or ${who} does.` : "."}`;
  if (sq) out.push({ id: `scene:${s.storeGroup!.scene!.week}`, priority: "urgent", icon: "🛍️", title: sq.title, text: `${sq.text} ${within(sq.until, s.storeGroup!.boss?.name)}`, link: { kind: "stores" } });
  // Governments: what they ask, an investigation, and what is still open from it.
  const G = s.politics, pq = probeMoment(s), aq2 = stateMoment(s), gov = { kind: "politics" as const };
  if (pq) out.push({ id: `probe:${G!.probe!.id}:${pq.kind}`, priority: "urgent", icon: "🏛️", title: pq.title, text: `${pq.text} ${within(pq.until, s.executives?.gc?.name)}`, link: gov });
  if (G?.probe?.step?.kind === "hearing" && hearingNow(s)!.asks.some((q) => q.pick === undefined)) out.push({ id: `hearing:${G.probe.id}`, priority: "urgent", icon: "🏛️", title: "You are invited to a hearing", text: `Three members of the parliament want to ask you something. ${G.probe.step.until - s.week <= 1 ? "This is the last week you can come." : `You can come for ${G.probe.step.until - s.week} weeks.`}`, link: gov });
  if (G?.verdict?.fine) out.push({ id: `fine:${G.verdict.id}`, priority: "urgent", icon: "🏛️", title: `A fine from ${BLOCS[G.verdict.bloc].label}`, text: "Pay it now, in 52 weeks, or go to a judge.", link: gov });
  if (G?.order) out.push({ id: `order:${G.order.week}`, priority: "urgent", icon: "✂️", title: "A part of your company has to go", text: `${BLOCS[G.order.bloc].label} gives you ${Math.max(1, G.order.until - s.week)} more weeks to choose which part.`, link: gov });
  if (aq2) out.push({ id: `state:${G!.ask!.week}`, priority: "opportunity", icon: "🏛️", title: aq2.title, text: `${aq2.text} ${aq2.until - s.week <= 1 ? "Decide this week." : `Decide within ${aq2.until - s.week} weeks.`}`, link: gov });
  const cq = crisisMoment(s), hm = s.crises?.rumour;
  if (cq) out.push({ id: `crisis:${s.crises!.now!.ask!.week}`, priority: "urgent", icon: "🌍", title: cq.title, text: `${cq.text} ${cq.until - s.week <= 1 ? "Decide this week." : `Decide within ${cq.until - s.week} weeks.`}`, link: { kind: "world" } });
  if (hm && s.crises!.dials[hm.kind] > 0.5) out.push({ id: `rumour:${hm.from}`, priority: "opportunity", icon: "👀", title: "Something hangs in the air", text: `It looks a bit like ${CRISES[hm.kind].name.replace(/^The /, "the ")}. It can also blow over.`, link: { kind: "world" } });
  const mm = megaMoment(s);
  if (mm) out.push({ id: `mega:${s.mega!.ask!.week}`, priority: "urgent", icon: MEGA[s.mega!.ask!.on].emoji, title: mm.title, text: `${mm.text} ${within(mm.until, s.mega!.boss?.name)}`, link: { kind: "mega", project: s.mega!.ask!.on } });
  for (const p of s.mega?.projects ?? []) if (inWork(p).some((q) => q.dry)) out.push({ id: `dry:${p.kind}`, priority: "urgent", icon: "🚧", title: "The builders went home", text: `There is no money for ${megaTitle(p)}. They come back as soon as there is.`, link: { kind: "mega", project: p.kind } });
  const iq = industryMoment(s), I = s.industry;
  if (iq) out.push({ id: `industry:${I!.ask!.week}`, priority: "urgent", icon: "🏭", title: iq.title, text: `${iq.text} ${within(iq.until, I!.boss?.name)}`, link: { kind: "industry" } });
  for (const o of I?.orders ?? []) if (orderLate(s, o) > 0 && o.due - s.week <= 6) out.push({ id: `order:${o.id}`, priority: "urgent", icon: "📦", title: `The order of ${o.who} will be late`, text: `${o.due - s.week} weeks left. Being late costs ${fmtM(o.fine)}.`, link: { kind: "industry" } });
  const en = energyMoment(s), E = s.energy;
  if (en) out.push({ id: `energy:${E!.ask!.week}`, priority: "urgent", icon: "⚡", title: en.title, text: `${en.text} ${within(en.until, E!.boss?.name)}`, link: { kind: "energy" } });
  // Whoever waits for a better price wants to know when it is there.
  const asleep = E && !E.fixed && oilPrice(s) >= USUAL_OIL ? E.blocks.filter((b) => b.state === "pumping" && b.rest) : [];
  if (asleep.length) out.push({ id: "tap", priority: "opportunity", icon: "🛢️", title: `Oil is at $${perBarrel(s)}, and your taps are closed`, text: `Open them and you earn ${fmtM(asleep.reduce((x, b) => x + fieldWeek(b, oilPrice(s), E!.care, false).profit - fieldWeek(b, oilPrice(s), E!.care, true).profit, 0))} a week more.`, link: { kind: "energy" } });
  for (const b of E?.blocks ?? []) {
    if (b.state === "look") out.push({ id: `look:${b.id}:${b.layer}`, priority: "urgent", icon: "⛏️", title: `${blockName(b)}: deeper, or stop?`, text: `Nothing so far. The next layer has a chance of ${Math.round(nextOdds(b) * 100)}%.`, link: { kind: "block", id: b.id } });
    if (b.state === "found") out.push({ id: `found:${b.id}`, priority: "opportunity", icon: "🛢️", title: `Oil at ${blockName(b)}`, text: `${Math.round(b.size! * b.share).toLocaleString("en-US")} million barrels for you. Build a platform, or sell the find.`, link: { kind: "block", id: b.id } });
    if (b.state === "empty") out.push({ id: `empty:${b.id}`, priority: "opportunity", icon: "🧹", title: `${blockName(b)} is empty`, text: "Clean it up, or leave it there.", link: { kind: "block", id: b.id } });
  }
  const hoard = hoardNow(s), keeper = hoardBoss(s);
  if (hoard && !hoard.mine && (!keeper || s.week - hoard.since < 3)) out.push({ id: `hoard:${hoard.since}`, priority: "urgent", icon: "🧻", title: "People empty your supermarkets", text: `The shelves are ${Math.round(hoard.stock * 100)}% full. Who gets the last packet? ${keeper ? `You decide, or else ${keeper.name} does.` : "You decide."}`, link: { kind: "stores" } });
  if (s.air && !s.air.boss && !s.air.fly && noFlyers(s)) {
    const x = airChoice(s);
    if (worthLess(x)) out.push({ id: `empty:${s.crises!.now!.id}`, priority: "urgent", icon: "🛬", title: "Your planes fly nearly empty", text: `Everything in the air: ${fmtM(x.all)} this week. With ${x.still} of ${x.planes} planes on the ground: ${fmtM(x.less)}.`, link: { kind: "air" } });
  }
  const aq = airMoment(s), sale = s.air?.auction, want = s.air?.wish;
  if (want && want.until > s.week && want.cost <= groupMoney(s)) out.push({ id: `planes:${want.week}`, priority: "opportunity", icon: "🛫", title: want.routes === 1 ? "A full route wants more planes" : `${want.routes} full routes want more planes`, text: `${s.air!.boss ? `${s.air!.boss.name} asks for` : "It would take"} ${want.n} plane${want.n === 1 ? "" : "s"} for ${fmtM(want.cost)}. ${want.n === 1 ? "It brings" : "They bring"} ${fmtM(want.gain)} more a week.`, link: { kind: "air" } });
  if (aq) out.push({ id: `air:${s.air!.ask!.week}`, priority: "urgent", icon: "✈️", title: aq.title, text: `${aq.text} ${within(aq.until, s.air!.boss?.name)}`, link: { kind: "air" } });
  if (sale) {
    const open = sale.opens <= s.week, left = sale.until - s.week;
    out.push({ id: `airport:${sale.city}:${sale.opens}:${open}`, priority: open ? "urgent" : "opportunity", icon: "🏛️", title: open ? `Bid for ${airportName(sale.city)}` : `${airportName(sale.city)} is for sale`, text: open ? `${left <= 1 ? "This is the last week." : `${left} weeks left.`} Who bids the most gets it.` : `The bidding starts in ${sale.opens - s.week} week${sale.opens - s.week === 1 ? "" : "s"}. Put money aside.`, link: { kind: "airport", city: sale.city } });
  }
  // Told as long as no region is open: after that the page of the stores says it.
  if (s.storeGroup && !Object.keys(s.storeGroup.regions ?? {}).length) {
    const full = fullChains(s), r = REGIONS.filter((x) => full.some((c) => c.city === x.city)).sort((a, b) => depotCost(a) - depotCost(b))[0];
    if (r && depotFits(s, r)) out.push({ id: "regions", priority: "opportunity", icon: "🚚", title: fullText(s)!, text: "With a depot they grow on in the rest of the country.", link: { kind: "stores", tab: "regions" } });
  }
  // The city offers more years with a monument: told when the talks open, a year before the end, and in the last weeks.
  for (const id of ownedIds(s)) {
    const t = longerTerm(s, id)!, since = EXTEND_YEARS * 52 - t.left;
    if (t.opensIn > 0 || !(since < 4 || (t.left <= 52 && t.left > 48) || t.left <= 8)) continue;
    out.push({ id: `monument:${id}`, priority: t.left <= 8 ? "urgent" : "opportunity", icon: "🏛️", title: `${MONUMENTS[id].name}: ${leftText(t.left)}`, text: `The city offers you ${t.years} more years. ${t.left <= 52 ? "If you do nothing, it goes back." : "The earlier you say yes, the lower the price."}`, link: { kind: "monument", id } });
  }
  const race = raceMoment(s);
  if (race) out.push({ id: `race:${s.ai!.race!.week}`, priority: "urgent", icon: "⚔️", title: race.title, text: `${race.text} ${race.until - s.week <= 1 ? "Answer this week" : `Answer within ${race.until - s.week} weeks`}, or it happens.`, link: { kind: "ai" } });
  if (lq) out.push({ id: `lab:${s.ai!.ask!.week}`, priority: "urgent", icon: "🤖", title: lq.title, text: `${lq.text} ${within(lq.until, s.ai!.scientist?.name)}`, link: { kind: "ai" } });
  const shop = s.ai?.shop, kind = shop && CHIPS[shop.gen];
  if (kind && shop.gen && s.week - shop.since <= 6 && ownGpus(s.ai!) >= 2000) out.push({ id: `chips:${shop.gen}`, priority: "opportunity", icon: "🖥️", title: `${kind.name} chips are in the shops`, text: `${kind.speed} times the work of the first chips, for the same power. See what they can do for your lab.`, link: { kind: "ai", tab: "compute" } });
  for (const l of labels(s)) if (l.ask) { const t = askText(s, l, l.ask), left = l.ask.until - s.week; out.push({ id: `ask:${l.id}`, priority: "urgent", icon: "🛍️", title: `${l.name}: ${t.title}`, text: `${t.text} ${left <= 1 ? "Decide this week" : `Decide within ${left} weeks`}${l.ceo ? ", or your Brand CEO does." : "."}`, link: { kind: "label", labelId: l.id } }); }
  // Someone wants to buy one of your companies: the page of that company has the buttons.
  for (const k of GROUP_KINDS) {
    const bids = bidsFor(s, k), e = s.entities[groupCompanyId(s, k) ?? ""], left = Math.max(0, Math.min(...bids.map((b) => b.expires)) - s.week);
    if (bids.length && e) out.push({ id: `bid:${k}`, priority: "urgent", icon: "💰", title: `${bids.length > 1 ? `${bids.length} buyers want` : `${bids[0]!.buyer} wants`} ${e.name}`, text: `The ${bids.length > 1 ? "best offer" : "offer"} is ${(bids[0]!.price / 1e8).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 1 })}M. Sell or say no ${left < 1 ? "this week" : `within ${left} week${left === 1 ? "" : "s"}`}.`, link: { kind: k } });
  }
  for (const p of s.brokers?.packages ?? []) out.push({ id: p.id, priority: "opportunity", icon: p.kind === "hotels" ? "🏨" : "🏢", title: `${p.ids.length} ${p.kind} for sale in one go`, text: `${p.name}, ${Math.round((1 - p.price / p.apart) * 100)}% cheaper than one by one. ${p.weeksLeft} week${p.weeksLeft === 1 ? "" : "s"} left.`, link: { kind: "package", packId: p.id } });
  // Every country got its own bean: tell the people who already had farms.
  if ((s.supply?.farms ?? []).some((f) => (f.fullPriceUntil ?? 0) - s.week > 20)) out.push({ id: "beans", priority: "opportunity", icon: "🌱", title: "Every country now grows its own bean", text: "Your farms only help with the kind they grow. For now you can sell them for what you paid.", link: { kind: "office", dept: "supply" } });
  // What is possible now and was not before.
  if (!s.franchise && s.shops && !franchiseBlocked(s)) out.push({ id: "franchise", priority: "info", icon: "🤝", title: "Your name is worth money", text: "Others can open cafés under your name and pay you every week.", link: { kind: "office", dept: "franchise" } });
  if (!Object.keys(s.supply?.shelves ?? {}).length && s.cities.some((c) => !shelfBlocked(s, c))) out.push({ id: "shelves", priority: "info", icon: "🛒", title: "Supermarkets can sell your coffee", text: "Your roastery is ready for it.", link: { kind: "office", dept: "supply" } });
  // Suing someone is your own choice, also with a General Counsel.
  for (const x of casesToAnswer(s)) {
    const left = x.answerBy - s.week, usd = (v: number) => `$${Math.round(v / 100).toLocaleString("en-US")}`;
    out.push({
      id: `case:${x.id}`, priority: "opportunity", icon: "⚖️", title: x.title, link: { kind: "law" },
      text: x.offer !== undefined ? `${x.against} offers ${usd(x.offer)} to stop the case.`
        : `You can sue ${x.against} for about ${usd(x.award)}, ${Math.round(winChance(s, x) * 100)}% to win. ${left <= 0 ? "Decide this week." : `Decide within ${left} week${left === 1 ? "" : "s"}.`}`,
    });
  }
  const sites = [
    ...Object.values(s.buildings ?? {}).map((x) => ({ id: x.id, name: x.name, works: x.works, link: { kind: "building" as const, buildingId: x.id } })),
    ...Object.values(s.hotels ?? {}).map((x) => ({ id: x.id, name: x.name, works: x.works, link: { kind: "hotel" as const, hotelId: x.id } })),
    ...(s.ai?.datacenters ?? []).map((x) => ({ id: x.id, name: `the datacenter in ${CITIES[x.city].name}`, works: x.works, link: { kind: "ai" as const } })),
    ...(s.ai?.extras ?? []).map((x) => ({ id: x.id, name: x.name, works: x.works, link: { kind: "ai" as const } })),
  ];
  for (const x of sites) {
    if (x.works?.paused) out.push({ id: `works:${x.id}`, priority: "urgent", icon: "🚧", title: `Works at ${x.name} have stopped`, text: `The builders need $${Math.round(x.works.perWeek / 100).toLocaleString("en-US")} a week. They go on as soon as your companies have it.`, link: x.link });
  }
  for (const o of s.executives?.chro ? [] : s.poachOffers ?? []) {
    out.push({ id: `poach:${o.id}`, priority: "urgent", icon: "📨", title: `${o.chainName} wants ${o.managerName}`, text: `Match +${Math.round(o.raise * 100)}% pay or they leave (${o.weeksLeft} week${o.weeksLeft === 1 ? "" : "s"} to decide).`, link: { kind: "shop", shopId: o.shopId }, poachOfferId: o.id });
  }
  for (const shop of Object.values(s.shops)) {
    if (shop.status !== "open") continue;
    const k = shop.history.at(-1);
    if (!k) continue;
    const name = shortName(shop.name);
    // Problems someone else fixes stay off your desk: a manager or the COO restocks and adds
    // capacity, the CHRO handles morale, the COO trims a café that keeps losing money.
    const ex = s.executives ?? {};
    const runs = !!shop.manager || !!ex.coo;
    if (runs) { /* handled */ } else if (k.stockoutRate > 0.05) out.push({ id: `stock:${shop.id}`, priority: "urgent", icon: "📦", title: `${name} ran out of stock`, text: `${Math.round(k.stockoutRate * 100)}% of orders couldn't be served. Raise the stock days.`, link: { kind: "shop", shopId: shop.id } });
    else if (k.utilization > 0.95) out.push({ id: `busy:${shop.id}`, priority: "urgent", icon: "⏳", title: `${name} is overloaded`, text: "Customers walk out at peak hours. Add staff or a bigger machine.", link: { kind: "shop", shopId: shop.id } });
    if (whoDoes(s, shop, "hiring") === "you" && staffGap(shop) > 8) out.push({ id: `staff:${shop.id}`, priority: "urgent", icon: "🧑‍🍳", title: `${name} is short-staffed`, text: `${staffGap(shop)} hours a week aren't covered. Hire baristas or work there yourself.`, link: { kind: "shop", shopId: shop.id } });
    if (!ex.chro && shop.staff.some((b) => b.morale < 0.4)) out.push({ id: `mood:${shop.id}`, priority: "urgent", icon: "😟", title: `Unhappy staff at ${name}`, text: "Low morale means slow service and people quitting.", link: { kind: "shop", shopId: shop.id } });
    const weeksOpen = shop.openedWeek === null ? 0 : s.week - shop.openedWeek;
    const recent = shop.history.slice(-8);
    if (!ex.coo && weeksOpen > 20 && recent.length === 8 && recent.every((h) => h.profit < 0)) {
      out.push({ id: `loss:${shop.id}`, priority: "urgent", icon: "📉", title: `${name} keeps losing money`, text: "Eight weeks in the red. Check its diagnosis card.", link: { kind: "shop", shopId: shop.id } });
    }
  }

  for (const st of Object.values(s.startups ?? {})) if (listingWaits(s, st)) {
    const w = st.listing!.week - s.week + 1;
    out.push({ id: `list:${st.id}`, priority: "urgent", icon: "🔔", title: `${st.name} goes to the exchange`, text: `Sell your shares or keep some? ${w < 1 ? "Today is the day." : `You have ${w} week${w === 1 ? "" : "s"}.`} Without a choice all of them are sold.`, link: { kind: "startup", startupId: st.id } });
  }

  // ── Opportunities ──
  if (s.tidy) {
    const n = s.tidy.list.length;
    out.push({ id: "tidy", priority: "opportunity", icon: "🧹", title: n === 1 ? "One place you had better close" : `${n} places you had better close`, text: `They stand too close to your others and take their guests. ${n === 1 ? "Closing it" : "Closing them"} brings $${Math.round(s.tidy.list.reduce((a, x) => a + x.takes - x.own, 0) / 100).toLocaleString("en-US")} a week.`, link: { kind: "office", dept: "growth" } });
  }
  for (const p of s.proposals ?? []) {
    out.push({ id: `prop:${p.id}`, priority: "opportunity", icon: "🚀", title: p.title ?? "Expansion proposal", text: p.note, link: { kind: "office", dept: "growth" }, proposalId: p.id });
  }
  if (!cov || cov === "ok") {
    const cheaper = co.loans.find((l) => refinanceRate(s, co, l) <= l.annualRate - 0.005);
    if (cheaper) out.push({ id: "refi", priority: "opportunity", icon: "💸", title: "Refinance a loan", text: `Today's rate is ${(refinanceRate(s, co, cheaper) * 100).toFixed(1)}% vs. ${(cheaper.annualRate * 100).toFixed(1)}% you pay.`, link: { kind: "bank" } });
  }
  for (const c of s.managerCandidates) {
    if (c.star && s.cities.includes(c.city) && Object.values(s.shops).some((x) => x.city === c.city && x.status === "open" && !x.manager)) {
      const target = Object.values(s.shops).find((x) => x.city === c.city && x.status === "open" && !x.manager)!;
      out.push({ id: `star:${c.id}`, priority: "opportunity", icon: "⭐", title: `Star Café Manager available: ${c.name}`, text: `${c.bio ?? ""} Only here for ${c.weeksLeft} week${c.weeksLeft === 1 ? "" : "s"}.`, link: { kind: "shop", shopId: target.id } });
    }
  }
  if (!hasManyPlaces(s)) for (const l of s.listings) {
    if (l.prime && s.cities.includes(l.city)) {
      out.push({ id: `prime:${l.id}`, priority: "opportunity", icon: "🔑", title: "Prime spot for lease", text: `${l.address} — corners like this go fast.`, link: { kind: "lease", listingId: l.id } });
    }
  }

  if (!execLocked(s) && Object.keys(s.executives ?? {}).length === 0 && s.execCandidates.length > 0) {
    out.push({ id: "csuite", priority: "opportunity", icon: "👔", title: "You can hire a C-suite", text: "Headhunters have shortlists for CFO, COO, CMO, CHRO, a General Counsel and a Board Representative.", link: { kind: "office", dept: "csuite" } });
  }

  // ── Info ──
  for (const b of [...Object.values(s.boards ?? {}), ...Object.values(s.startups ?? {}).filter((x) => x.status === "active" && (x.shareholders[s.holdingId] ?? 0) / x.sharesOutstanding >= 0.1).map((x) => x.board)]) if (b.meeting && waitsForYou(s, b)) out.push({ id: `board:${b.meeting.id}`, priority: "urgent", icon: "🏛️", title: `${b.meeting.title}: ${b.meeting.decisions.length} to vote on`, text: `${b.meeting.decisions.map((d) => d.question).join(" · ")} Votes without you in ${b.meeting.weeksLeft} week${b.meeting.weeksLeft === 1 ? "" : "s"}.`, link: s.startups?.[b.companyId] ? { kind: "startup", startupId: b.companyId } : { kind: "office", dept: "owners" } });
  for (const o of s.ownership?.offers ?? []) out.push({ id: `offer:${o.id}`, priority: "opportunity", icon: "💼", title: `${o.name} wants to invest`, text: `${Math.round(o.amount / 100).toLocaleString("en-US")} USD for ${Math.round(o.stake * 100)}% · ${o.boardSeat ? "board seat" : "no board seat"} · ${o.weeksLeft} wk left`, link: { kind: "office", dept: "owners" } });
  for (const id of RESEARCH_IDS) if (s.research?.done[id] === last) out.push({ id: `rnd:${id}`, priority: "info", icon: "🧪", title: `Research done: ${RESEARCH[id].label}`, text: RESEARCH[id].what, link: { kind: "office", dept: "rnd" } });
  const rated = co.credit?.history.at(-1);
  if (rated && rated.week === last) out.push({ id: "rating", priority: "info", icon: "🏦", title: `Credit rating now ${rated.rating}`, text: "See what it changes at the bank.", link: { kind: "bank" } });
  for (const g of GOALS) if (s.goals?.[g.id] === last) out.push({ id: `goal:${g.id}`, priority: "info", icon: "🏆", title: `Goal reached: ${g.title}`, text: "Nice work.", link: { kind: "office", dept: "desk" } });

  return out.sort((a, b) => ORDER[a.priority] - ORDER[b.priority]);
}

/** Number of urgent items (for the map badge). */
export const urgentCount = (s: GameState) => inboxItems(s).filter((i) => i.priority === "urgent").length;
