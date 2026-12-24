import { whoDoes, type Shop } from "@b2b/engine";
import { useApp } from "../../store";
import { Stepper } from "../../components/ShopCards";
import { pct, stars, usd0 } from "../../lib/format";

export function MarketingDept() {
  const game = useApp((s) => s.game)!;
  const pending = useApp((s) => s.pending);
  const queue = useApp((s) => s.queue);
  const shops = Object.values(game.shops);
  const budgetOf = (s: Shop) => {
    const q = [...pending].reverse().find((d) => d.type === "setMarketing" && d.shopId === s.id);
    return q && q.type === "setMarketing" ? q.perWeek : s.marketingPerWeek;
  };
  const total = shops.reduce((a, s) => a + budgetOf(s), 0);
  return (
    <section className="stack">
      <div className="card">
        <div className="row between"><strong>Marketing budget</strong><span>{usd0(total)}/wk</span></div>
        <p className="tiny muted">Your marketing team makes every dollar work 25% harder. Your city brand (see Rivals) grows with marketing too.</p>
      </div>
      {shops.length === 0 && <p className="small muted">Open a café first.</p>}
      {shops.map((s) => (
        <div key={s.id} className="card">
          <div className="row between"><strong>{s.name.replace(`${game.companyName} · `, "")}</strong><span className="tiny muted">{game.districts[s.districtId]?.name}</span></div>
          <div className="row between small"><span className="muted">Known locally</span><span>{pct(s.awareness)}</span></div>
          <div className="row between small"><span className="muted">Rating</span><span>{s.rating.toFixed(2)} {stars(s.rating)}</span></div>
          {whoDoes(game, s, "marketing") !== "you" && <p className="tiny muted">Set by {whoDoes(game, s, "marketing") === "cmo" ? "your CMO" : "the manager"}.</p>}
          <div className={`row between small ${whoDoes(game, s, "marketing") !== "you" ? "off" : ""}`}><span>Budget / week</span>
            <Stepper value={budgetOf(s)} step={5_000} min={0} max={200_000} format={(v) => usd0(v)} onChange={(v) => queue({ type: "setMarketing", shopId: s.id, perWeek: v })} />
          </div>
        </div>
      ))}
    </section>
  );
}
