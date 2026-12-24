import { useState } from "react";
import {
  FEE_RANGE, FRANCHISE_CITIES, FRANCHISE_MIN_BRAND, FRANCHISE_MIN_CAFES, FRANCHISE_MIN_VALUE, FRANCHISE_START_COST, SUPPORT, TROUBLES, franchiseBlocked, franchiseNeeds, franchiseWeek, groupMoney, helpCost, partnerCafes, partnerKeeps, partnerMood,
  partnerSales, startFee, type FranchiseCityId, type Partner, type SupportLevel,
} from "@b2b/engine";
import { useApp } from "../store";
import { usd0, usdShort } from "../lib/format";
import { Icon, IconTile } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { WorldDots } from "../ui/WorldDots";
import { Toggle } from "../components/ShopCards";
import { Bar, Fold, Look, Section, Setting, WeekBars, brief, plural, signed, weeks } from "./office/parts";

const where = (c: FranchiseCityId) => `${FRANCHISE_CITIES[c].flag} ${FRANCHISE_CITIES[c].name}`;
const MOOD = (h: number) => (h >= 0.65 ? { icon: "smile", tone: "pos", text: "happy" } : h >= 0.4 ? { icon: "smile", tone: "warn-text", text: "all right" } : { icon: "frown", tone: "neg", text: "unhappy" });
/** How good someone is, as stars: 1 to 5. */
const Stars = ({ skill }: { skill: number }) => { const n = Math.max(1, Math.min(5, Math.round(skill * 5.4))); return <span className="fr-stars" role="img" aria-label={`${n} of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={14} className={i <= n ? "on" : ""} />)}</span>; };

/** Franchise: others open cafés under your name in cities where you have none. */
export function FranchiseDept() {
  const game = useApp((s) => s.game)!, f = game.franchise;
  return f ? <Running /> : <Start />;
}

function Start() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), n = franchiseNeeds(game), blocked = franchiseBlocked(game), cash = groupMoney(game), cost = FRANCHISE_START_COST;
  const need = (label: string, now: number, goal: number, text: string) => <div className="fr-need"><span>{label}</span><b className={now >= goal ? "pos" : ""}>{now >= goal ? <><Icon name="check" size={15} /> Done</> : text}</b><Bar v={now / goal} tone={now >= goal ? "var(--pos)" : "var(--gold)"} /></div>;
  const one = partnerSales(game, { city: "tokyo", skill: 0.6 });
  return (
    <section className="stack">
      <div className="fr-map"><WorldDots own={game.cities} partners={[{ city: "tokyo", n: 9 }, { city: "berlin", n: 4 }, { city: "chicago", n: 6 }, { city: "sao_paulo", n: 5 }, { city: "singapore", n: 2 }]} label="The world, with cities where others could open your cafés" /></div>
      <div className="of-line fr-line" aria-label="How it works">
        <div><IconTile name="person" tone="violet" size={50} /><b>They open</b><small>with their money</small></div>
        <div><IconTile name="cup" tone="accent" size={50} /><b>Your name</b><small>on their door</small></div>
        <div><IconTile name="coins" tone="gold" size={50} /><b>You earn</b><small>a part of every sale</small></div>
      </div>
      <Section title={blocked ? "Before you can start" : "You are ready"} i={1}>
        <div className="wr-card of-detail">
          <div>{need("Your cafés", n.cafes, FRANCHISE_MIN_CAFES, `${n.cafes} of ${FRANCHISE_MIN_CAFES}`)}{need("People know you", n.brand, FRANCHISE_MIN_BRAND, `${Math.round(n.brand * 100)} of ${Math.round(FRANCHISE_MIN_BRAND * 100)}`)}{need("Worth of your company", n.value, FRANCHISE_MIN_VALUE, `${usdShort(n.value)} of ${usdShort(FRANCHISE_MIN_VALUE)}`)}</div>
          <p className="small muted">You write a handbook once. After that a good partner in Tokyo sells about {usd0(one)} a week in one café, and pays you {usd0(one * 0.06)} of it.</p>
          <button className="btn primary" disabled={!!blocked || cash < cost} onClick={() => act({ type: "startFranchise" })}>Lend out your name<span className="btn-sub">{blocked ? "Not yet" : cash < cost ? `You need ${usd0(cost - cash)} more` : `${usd0(cost)} for the handbook`}</span></button>
        </div>
      </Section>
    </section>
  );
}

function Running() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), f = game.franchise!, cash = groupMoney(game), [all, setAll] = useState(false), [openId, setOpenId] = useState<string | null>(null);
  const now = franchiseWeek(game), n = partnerCafes(game), last = f.history.at(-1), coming = f.partners.reduce((a, p) => a + (p.building?.n ?? 0), 0), happy = f.partners.length ? f.partners.reduce((a, p) => a + p.happy, 0) / f.partners.length : 0;
  const spots = new Map<FranchiseCityId, { n: number; soon: boolean }>();
  for (const p of f.partners) { const x = spots.get(p.city) ?? { n: 0, soon: true }; spots.set(p.city, { n: x.n + p.open, soon: x.soon && !p.open }); }
  const trouble = f.partners.filter((p) => p.trouble), rest = f.partners.filter((p) => !p.trouble).sort((a, b) => b.sales - a.sales || b.open - a.open), show = all ? rest : rest.slice(0, 6), mood = MOOD(happy);
  return (
    <section className="stack">
      <div className="fr-map"><WorldDots own={game.cities} partners={[...spots].map(([city, x]) => ({ city, ...x }))} label={`${plural(n, "café")} of partners in ${plural(spots.size, "city", "cities")}`} /><div className="fr-key"><span><i className="own" />your own</span><span><i className="partner" />partners</span>{coming > 0 && <span><i className="soon" />opens soon</span>}</div></div>
      <Look tone="gold" icon="handshake" label="Your name brings you" value={<>{signed(last?.net ?? now.net)} <small>last week</small></>} note={n ? <>Partners pay you {Math.round(f.fee * 1000) / 10}% of what they sell{last && last.starts > 0 ? <>, and {usdShort(last.starts)} came in for new cafés</> : ""}.</> : coming ? "The first cafés are being built." : "Say yes to someone to begin."}
        facts={[[n, n === 1 ? "café" : "cafés"], [coming, "on the way"], [f.partners.length ? <span key="m" className={mood.tone}><Icon name={mood.icon} size={18} /> {mood.text}</span> : "–", "partners"]]}>
        <WeekBars points={f.history.slice(-26).map((h) => ({ week: h.week, profit: h.net }))} />
      </Look>

      {trouble.length > 0 && <Section title="Trouble" i={1}>{trouble.map((p) => (
        <div key={p.id} className="wr-card fr-alert">
          <div className="wr-row"><Portrait name={p.name} size={46} /><span className="wr-mid"><b>{p.name}</b><small>{where(p.city)}, {plural(p.open, "café")}</small></span></div>
          <p><Icon name="warning" size={17} /> {p.name.split(" ")[0]} {TROUBLES[p.trouble!.kind]}. Without an answer in {weeks(Math.max(1, p.trouble!.until - game.week))} the papers write about it, and you lose this partner.</p>
          <div className="row"><button className="btn primary grow" disabled={cash < helpCost(p)} onClick={() => act({ type: "helpPartner", partnerId: p.id })}>Send help<span className="btn-sub">{usd0(helpCost(p))}</span></button><button className="btn ghost grow" onClick={() => act({ type: "endPartner", partnerId: p.id })}>Stop with them<span className="btn-sub">{plural(p.open, "café")} gone</span></button></div>
        </div>
      ))}</Section>}

      <Section title="They want your name" note={f.applicants.length ? `${f.applicants.length} waiting` : undefined} i={2}>
        {f.applicants.length === 0 ? <div className="of-locked"><IconTile name="phone" tone="muted" size={40} /><span className="grow">{f.auto ? "Your COO answers the phone." : "Nobody now. The bigger and better known you are, the more often they call."}</span></div> : f.applicants.map((a) => {
          const pays = startFee(a.city) * a.wants, later = Math.round(partnerSales(game, a) * f.fee) * a.wants;
          return (
            <div key={a.id} className="wr-card fr-ask">
              <div className="wr-row"><Portrait name={a.name} size={52} /><span className="wr-mid"><b>{a.name}</b><small>{where(a.city)}</small></span><Stars skill={a.skill} /></div>
              <div className="fr-facts"><span><b>{a.wants}</b><small>{a.wants === 1 ? "café" : "cafés"}</small></span><span><b>{usdShort(pays)}</b><small>to start</small></span><span><b>{brief(later)}</b><small>a week later on</small></span></div>
              <div className="row"><button className="btn primary grow" onClick={() => act({ type: "answerPartner", applicantId: a.id, accept: true })}>Yes, welcome</button><button className="btn ghost" onClick={() => act({ type: "answerPartner", applicantId: a.id, accept: false })}>No</button></div>
              <small className="muted fr-wait">{a.skill < 0.4 ? "Little experience: expect more trouble. " : ""}Waits {weeks(Math.max(1, a.until - game.week))} for your answer.</small>
            </div>
          );
        })}
      </Section>

      <Section title="Your deal with them" i={3}><Deal /></Section>

      {rest.length > 0 && <Section title="Your partners" note={plural(f.partners.length, "partner")} i={4}>
        <div className="wr-card">{show.map((p) => <PartnerRow key={p.id} p={p} open={openId === p.id} onClick={() => setOpenId(openId === p.id ? null : p.id)} />)}
          {rest.length > 6 && <Fold open={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `${rest.length - 6} more`}</Fold>}</div>
      </Section>}
    </section>
  );
}

function PartnerRow({ p, open, onClick }: { p: Partner; open: boolean; onClick: () => void }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), m = MOOD(p.happy), fee = Math.round(p.sales * game.franchise!.fee);
  return (
    <div className="fr-partner">
      <button className="wr-row" aria-expanded={open} onClick={onClick}>
        <Portrait name={p.name} size={42} /><span className="wr-mid"><b>{where(p.city)}</b><small>{p.name}, {p.open ? plural(p.open, "café") : `opens in ${weeks(p.building?.weeks ?? 1)}`}{p.open && p.building ? `, ${p.building.n} on the way` : ""}</small></span>
        <span className="right"><b className={fee ? "pos" : "muted"}>{fee ? `+${brief(fee)}` : "–"}</b><small className={m.tone}><Icon name={m.icon} size={14} /> {m.text}</small></span>
      </button>
      {open && <div className="fr-more"><div className="wr-kv"><span>How good they are</span><Stars skill={p.skill} /></div><div className="wr-kv"><span>They sell</span><b>{usd0(p.sales)} a week</b></div>
        <button className="btn ghost" onClick={() => { if (confirm(`Take your name back from ${p.name}? You lose ${plural(p.open, "café")} in ${FRANCHISE_CITIES[p.city].name}.`)) act({ type: "endPartner", partnerId: p.id }); }}>Take your name back</button></div>}
    </div>
  );
}

/** What they pay and what you do for them, with what it means for a normal partner. */
function Deal() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), f = game.franchise!, [fee, setFee] = useState(f.fee), coo = !!game.executives?.coo;
  const mid = f.partners.length ? f.partners.reduce((a, p) => a + p.skill, 0) / f.partners.length : 0.55, mood = MOOD(partnerMood(mid, fee, f.support)), keeps = Math.round(partnerKeeps(mid, fee, f.support) * 100), week = franchiseWeek(game, fee), put = (v: number) => setFee(Math.round(v * 200) / 200);
  return (
    <div className="wr-card of-detail">
      <div className="amount">
        <div className="amount-now"><small>They pay you of every sale</small><b>{Math.round(fee * 1000) / 10}%</b></div>
        <div className="move"><div className="move-track"><div className="move-fill" style={{ left: 0, width: `${((fee - FEE_RANGE[0]) / (FEE_RANGE[1] - FEE_RANGE[0])) * 100}%` }} />
          <input type="range" min={FEE_RANGE[0] * 1000} max={FEE_RANGE[1] * 1000} step={5} value={Math.round(fee * 1000)} aria-label="Their weekly fee" aria-valuetext={`${Math.round(fee * 1000) / 10} percent`} onChange={(e) => put(Number(e.target.value) / 1000)} /></div></div>
        <div className="fr-facts"><span><b className={mood.tone}><Icon name={mood.icon} size={19} /> {mood.text}</b><small>partners will be</small></span><span><b>{keeps} cents</b><small>they keep of $1</small></span><span><b>{brief(week.fees)}</b><small>for you, a week</small></span></div>
        {fee !== f.fee && <button className="btn primary" onClick={() => act({ type: "setFranchise", fee })}>Make it {Math.round(fee * 1000) / 10}% for everyone</button>}
      </div>
      <div className="pg-seg"><small className="muted">How much you help them</small>
        <div className="pg-picks" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>{SUPPORT.map((x, i) => <button key={x.label} className={f.support === i ? "on" : ""} aria-pressed={f.support === i} onClick={() => act({ type: "setFranchise", support: i as SupportLevel })}><Icon name={["phone", "person", "cap"][i]!} size={22} /><b>{x.label}</b><small>{usd0(x.perCafe)} a café</small></button>)}</div>
        <p className="small muted">{SUPPORT[f.support].text}. {f.support === 0 ? "Cheap, but more goes wrong." : f.support === 1 ? "A fair middle." : "Partners get better, are happier, and less goes wrong."}</p>
      </div>
      <Setting name="Your COO does it" note={coo ? "Picks the good ones and solves trouble" : "You need a COO for this"} off={!coo}><Toggle on={f.auto} onChange={(auto) => act({ type: "setFranchise", auto })} /></Setting>
    </div>
  );
}
