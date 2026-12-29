import { CITIES, MACHINES, chainStoresIn, managerWeeklyCost, passersPerDay, refPrice, rivalCount, shopQualities, type GameState, type Shop } from "@b2b/engine";
import { pct, usd, usd0 } from "../lib/format";
import { Icon } from "../ui/Icon";

interface Finding { tone: "bad" | "warn" | "good"; title: string; text: string }

/** Plain-language diagnosis of why a café earns or loses money. */
export function diagnose(game: GameState, shop: Shop): { findings: Finding[]; passers: number } {
  const d = game.districts[shop.districtId]!;
  const city = CITIES[shop.city];
  const k = shop.history.at(-1);
  const passers = Math.round(passersPerDay(game, shop));
  const out: Finding[] = [];
  if (!k) return { findings: out, passers };
  const revenue = k.revenueNet;
  const wages = shop.staff.reduce((a, b) => a + b.hourlyWage * b.hoursPerWeek, 0) * (1 + city.employerPayrollTax) + managerWeeklyCost(shop);
  const q = shopQualities(shop, game);
  const weeksOpen = shop.openedWeek === null ? 0 : game.week - shop.openedWeek;
  // In the first weeks every café has too much rent and too many hours for its sales: that says nothing yet.
  const young = weeksOpen < 8 && shop.awareness < 0.5;
  const founderShop = Object.values(game.shops).find((s) => s.founderHours > 0);

  if (shop.awareness < 0.5) out.push({ tone: "warn", title: `Still getting known (${pct(shop.awareness)} of locals)`, text: `Open ${weeksOpen} week${weeksOpen === 1 ? "" : "s"}. New cafés need 3–5 months to build a following; local marketing and good reviews speed it up. ${young ? "Rent and wages look big next to the first sales, but that gets better by itself." : "Price cuts barely help here."}` });
  if (passers < 9000) out.push({ tone: "bad", title: `Quiet street: ${(passers / 1000).toFixed(1)}k people/day`, text: `Only ${pct(shop.visibility)} visibility in ${d.name}. Busy cafés usually have 12k+ passers-by. This limits how many customers you can ever get.` });
  const rivals = rivalCount(game, d.id);
  const chainsHere = chainStoresIn(game, d.id);
  const war = chainsHere.find((x) => x.chain.priceCuts[shop.city]);
  if (war) out.push({ tone: "bad", title: `${war.chain.name} is running a price war`, text: `Their café${war.count > 1 ? "s" : ""} in ${d.name} ${war.count > 1 ? "are" : "is"} ${Math.round((1 - war.chain.priceCuts[shop.city]!.factor) * 100)}% cheaper for a few weeks. Price-sensitive guests drift away; quality and loyalty keep the rest. It ends on its own.` });
  if (rivals >= 10) out.push({ tone: "warn", title: `${rivals} rival cafés nearby`, text: `${chainsHere.length ? `Including ${chainsHere.map((x) => x.chain.name).join(", ")}. ` : ""}Lots of choice for customers — you need better quality, ambiance or price to stand out.` });
  if (!young && revenue > 0 && wages / revenue > 0.45) out.push({ tone: "bad", title: `Staff costs eat ${pct(wages / revenue)} of sales`, text: `About ${usd0(Math.round(wages))}/week on wages for ${Math.round(k.visits / 7)} guests a day. Healthy cafés stay under 35%. Fewer hours or part-timers help until traffic grows.` });
  if (!young && revenue > 0 && shop.rentPerWeek / revenue > 0.25) out.push({ tone: "bad", title: `Rent is ${pct(shop.rentPerWeek / revenue)} of sales`, text: "Aim for under 15–20%. If traffic can't grow here, the location may simply be too expensive." });
  if (founderShop && founderShop.id !== shop.id && shop.founderHours === 0 && !shop.manager) out.push({ tone: "warn", title: "You don't work here", text: `Your unpaid hours all go to ${founderShop.name.replace(`${game.companyName} · `, "")}. Every hour here is paid staff.` });
  if (q.priceIndex > 1.15) out.push({ tone: "warn", title: `Prices ${pct(q.priceIndex - 1)} above the city norm`, text: "Price-sensitive students and families go elsewhere. Premium only pays off with top quality and ambiance." });
  if (q.priceIndex < 0.92) out.push({ tone: "warn", title: "Cheaper than the city norm", text: "You may be leaving money on the table unless you deliberately chase volume." });
  if (k.utilization > 0.95) out.push({ tone: "bad", title: "Too busy at peak hours", text: `Customers walk out. Add a barista or get a faster machine than the ${MACHINES[shop.machine].label}.` });
  if (k.stockoutRate > 0.05) out.push({ tone: "bad", title: `Ran out of stock (${pct(k.stockoutRate)})`, text: "Raise the stock days under Operations." });
  if (k.profit > 0 && out.length === 0) out.push({ tone: "good", title: "Healthy café", text: "Traffic, costs and prices are in balance. Keep an eye on rivals and staff mood." });
  return { findings: out.slice(0, 4), passers };
}

export function ShopHealth({ game, shop }: { game: GameState; shop: Shop }) {
  const k = shop.history.at(-1);
  if (!k) return null;
  const { findings, passers } = diagnose(game, shop);
  const d = game.districts[shop.districtId]!;
  const ref = refPrice(CITIES[shop.city], "cappuccino");
  return (
    <div className={`card health ${k.profit < 0 ? "losing" : ""}`}>
      <div className="row between">
        <span className="card-head"><Icon name="heart" size={17} />{k.profit < 0 ? "Why it loses money" : "Café health"}</span>
        <span className={k.profit >= 0 ? "pos" : "neg"}>{k.profit >= 0 ? "+" : ""}{usd0(k.profit)}/wk</span>
      </div>
      <div className="health-stats tiny">
        <span><Icon name="walk" size={14} /> {(passers / 1000).toFixed(1)}k/day</span>
        <span><Icon name="cup" size={14} /> {rivalCount(game, d.id)} rivals</span>
        <span><Icon name="megaphone" size={14} /> {pct(shop.awareness)} known</span>
        <span><Icon name="tag" size={14} /> cappuccino norm {usd(ref)}</span>
      </div>
      {findings.map((f, i) => (
        <div key={i} className={`finding ${f.tone}`}>
          <b className="small">{f.title}</b>
          <p className="tiny muted">{f.text}</p>
        </div>
      ))}
    </div>
  );
}
