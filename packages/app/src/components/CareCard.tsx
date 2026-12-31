import { useMemo, useState } from "react";
import { FIND_WEEKS, CARE_SHARES, CARE_YEARS, careBudget, careChoices, careOf, careTeam, upgradesFor, worthDoing, type CareOf } from "@b2b/engine";
import { useApp } from "../store";
import { Head, Item, Person, Picks, SureButton, Works, plural, usdShort } from "../places/parts";

const WORDS: Record<CareOf, { one: string; all: string }> = { hotels: { one: "hotel", all: "hotels" }, property: { one: "building", all: "buildings" } };
const LABEL: Record<number, string> = { 0.1: "Careful", 0.25: "Normal", 0.5: "Big" };

/** Who looks after the upgrades of your hotels or buildings, and how much they may spend. */
export function CareCard({ of }: { of: CareOf }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), open = useApp((s) => s.open), [look, setLook] = useState(false), care = careOf(game, of), b = care.boss, W = WORDS[of];
  const next = useMemo(() => worthDoing(game, of), [game, of]), all = useMemo(() => upgradesFor(game, of).filter((u) => u.years <= CARE_YEARS), [game, of]);
  const cost = all.reduce((a, u) => a + u.cost, 0), gain = all.reduce((a, u) => a + u.gain, 0), money = careBudget(game, of), last = [...care.jobs].reverse().slice(0, 3);
  const go = (id: string) => open(of === "hotels" ? { kind: "hotel", hotelId: id } : { kind: "building", buildingId: id });
  const left = (id: string, what: string) => (of === "hotels" ? game.hotels?.[id]?.works?.what === what && game.hotels[id]!.works!.weeksLeft : game.buildings?.[id]?.works?.weeksLeft) || 0;
  const people = (!b || look) && careChoices(game, of).map((x) => <Person key={x.id} name={x.name} role="suit" skill={x.skill} pay={x.salaryWeek} sub={`${usdShort(x.salaryWeek * FIND_WEEKS)} to find one`}><button className="btn small primary" onClick={() => { setLook(false); act({ type: "hireCare", of, bossId: x.id }); }}>Hire</button></Person>);
  return (
    <div className="card"><Head icon="hammer" tone="accent" end={b ? undefined : <small className="muted">{all.length ? plural(all.length, "chance") : "all done"}</small>}>Upgrades</Head>
      {!b && <>
        <p className="small muted">{all.length ? <>{plural(all.length, "upgrade")} would pay for {all.length === 1 ? "itself" : "themselves"} within {CARE_YEARS} years: <b className="pos">+{usdShort(gain)} a week</b> for {usdShort(cost)}.</> : `Everything that pays off is done. Somebody can do the same for every ${W.one} you buy.`}</p>
        {look ? people : <button className="btn small" onClick={() => setLook(true)}>Let somebody look after this</button>}
      </>}
      {b && <>
        <Person name={b.name} role="suit" skill={b.skill} pay={b.salaryWeek} sub="Head of Renovation" />
        <p className="tiny muted">Goes past all your {W.all} every month with a team for {plural(careTeam(game, of), "job")} at once. Only does what is earned back within {CARE_YEARS} years, and never borrows.</p>
        <h4 className="sp-ask">May spend, from what your {W.all} earn</h4>
        <Picks<number> value={care.share} onPick={(share) => act({ type: "setCare", of, share })} options={CARE_SHARES.map((x) => ({ id: x, label: LABEL[x]!, sub: `${usdShort(Math.round(careBudget(game, of, x).year / 52))} a week` }))} />
        {last.length > 0 && <div className="lines">{last.map((j) => { const w = left(j.id, j.what); return <Item key={`${j.id}${j.what}`} title={j.what} sub={<>{j.name}{w > 0 && <Works word="Busy" weeksLeft={w} />}</>} right={<span className="pos">+{usdShort(j.gain)}</span>} note={`a week, for ${usdShort(j.cost)}`} onClick={() => go(j.id)} />; })}</div>}
        <p className="small muted">{next.length ? <>Next: {next[0]!.what.toLowerCase()} at {next[0]!.name}{next.length > 1 ? `, and ${plural(next.length - 1, "more", "more")}` : ""}.{money.left < next[0]!.cost ? " There is not enough left to spend this year." : ""}</> : `Nothing left that pays off. Every new ${W.one} gets a visit within a month.`}</p>
        <div className="row"><button className="btn small ghost" onClick={() => setLook(!look)}>{look ? "Never mind" : "Other candidates"}</button><SureButton yes={`Yes, pay ${usdShort(b.salaryWeek * 8)}`} onYes={() => act({ type: "fireCare", of })}>Let go</SureButton></div>
        {people}
      </>}
    </div>
  );
}
