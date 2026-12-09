import { useState } from "react";
import { ARCHETYPE_LABEL, CITIES, chainDef, chainPriceIndex, type CityId, type GameState, type RivalChain } from "@b2b/engine";
import { useApp } from "../store";
import { Sparkline } from "../components/Sparkline";
import { pct } from "../lib/format";

const YOU = "var(--text)";
const INDIE = "#c4c4c8";

function qualityLabel(q: number) {
  return q >= 0.7 ? "Excellent" : q >= 0.55 ? "Good" : q >= 0.42 ? "Average" : "Basic";
}

function chainStores(chain: RivalChain, city: CityId) {
  return chain.stores.filter((s) => s.city === city);
}

/** Rival chains and your market share, city by city. */
export function MarketDept() {
  const game = useApp((s) => s.game)!;
  const viewCity = useApp((s) => s.viewCity);
  const [city, setCity] = useState<CityId>(viewCity && game.cities.includes(viewCity) ? viewCity : game.startCity);
  const m = game.market?.[city];
  const total = m?.totalPerDay ?? 0;
  const share = (n: number) => (total > 0 ? n / total : 0);
  const chains = Object.values(game.rivalChains ?? {})
    .filter((c) => c.status === "active" && chainStores(c, city).length > 0)
    .sort((a, b) => (m?.chains[b.id] ?? 0) - (m?.chains[a.id] ?? 0));
  const defunct = Object.values(game.rivalChains ?? {}).filter((c) => c.status === "defunct");
  const brand = game.brand?.[city] ?? 0;
  const yourShops = Object.values(game.shops).filter((s) => s.city === city && s.status === "open").length;
  const slices = m ? [
    { id: "you", label: "You", color: YOU, v: share(m.playerPerDay) },
    ...chains.map((c) => ({ id: c.id, label: c.name, color: chainDef(c.id)?.color ?? "#888", v: share(m.chains[c.id] ?? 0) })),
    { id: "indie", label: "Independents", color: INDIE, v: share(m.independentsPerDay) },
  ] : [];

  return (
    <section className="stack">
      {game.cities.length > 1 && (
        <div className="chips">
          {game.cities.map((c) => (
            <button key={c} className={`chip ${c === city ? "on" : ""}`} onClick={() => setCity(c)}>{CITIES[c].flag} {CITIES[c].name}</button>
          ))}
        </div>
      )}

      <div className="card">
        <div className="row between"><strong>Coffee market · {CITIES[city].name}</strong>{m && <span className="tiny muted">{Math.round(total).toLocaleString("en-US")} coffees/day</span>}</div>
        {!m ? (
          <p className="small muted">Market figures appear after your first week.</p>
        ) : (
          <>
            <div className="share-big"><b>{pct(share(m.playerPerDay))}</b><span className="small muted">your market share</span></div>
            <div className="sharebar" role="img" aria-label="Market share">
              {slices.filter((s) => s.v > 0.002).map((s) => <i key={s.id} style={{ width: `${s.v * 100}%`, background: s.color }} />)}
            </div>
            <div className="share-legend tiny">
              {slices.map((s) => <span key={s.id}><i style={{ background: s.color }} />{s.label} {pct(s.v)}</span>)}
            </div>
            {m.history.length > 2 && (
              <>
                <p className="tiny muted" style={{ marginTop: 10 }}>Your share, last {m.history.length} weeks</p>
                <Sparkline values={m.history.map((h) => h.share * 100)} height={44} />
              </>
            )}
          </>
        )}
      </div>

      <div className="card">
        <div className="row between"><strong>Your brand in {CITIES[city].name}</strong><span>{pct(brand)}</span></div>
        <div className="meter" style={{ margin: "8px 0", background: "var(--line)" }}><span style={{ width: `${brand * 100}%` }} /></div>
        <p className="tiny muted">
          {yourShops === 0 ? "Nobody knows you here yet. " : `Grows with every café people know (${yourShops} open) and with marketing. `}
          New cafés here start with {pct(Math.max(0.06, brand * 0.55))} awareness instead of starting from scratch.
        </p>
      </div>

      <h3>Rival chains</h3>
      {chains.length === 0 && <p className="small muted">No chains active here.</p>}
      {chains.map((c) => <ChainCard key={c.id} game={game} chain={c} city={city} share={share(m?.chains[c.id] ?? 0)} />)}
      {m && (
        <div className="card">
          <div className="row between"><strong><span className="dot" style={{ background: INDIE }} /> Independent cafés</strong><span className="tiny muted">{pct(share(m.independentsPerDay))} share</span></div>
          <p className="tiny muted">{Object.values(game.districts).filter((d) => d.city === city).reduce((a, d) => a + d.competitors, 0)} small cafés. Chains sometimes buy them up.</p>
        </div>
      )}
      {defunct.length > 0 && <p className="tiny muted">Gone out of business: {defunct.map((c) => c.name).join(", ")}.</p>}
    </section>
  );
}

function ChainCard({ game, chain, city, share }: { game: GameState; chain: RivalChain; city: CityId; share: number }) {
  const def = chainDef(chain.id);
  const stores = chainStores(chain, city);
  const byDistrict = new Map<string, number>();
  for (const s of stores) byDistrict.set(s.districtId, (byDistrict.get(s.districtId) ?? 0) + 1);
  const price = chainPriceIndex(chain, city);
  const cut = chain.priceCuts[city];
  const recent = stores.filter((s) => game.week - s.openedWeek <= 8).length;
  const nearYou = stores.filter((s) => Object.values(game.shops).some((x) => x.districtId === s.districtId && x.status !== "closed")).length;
  return (
    <div className="card rival" style={{ borderLeftColor: def?.color }}>
      <div className="row between">
        <strong><span className="dot" style={{ background: def?.color }} />{chain.name}</strong>
        <span className="badge">{ARCHETYPE_LABEL[chain.archetype]}</span>
      </div>
      {def && <p className="tiny muted">{def.tagline}</p>}
      {cut && <div className="finding bad"><b className="small">⚔️ Price war: −{Math.round((1 - cut.factor) * 100)}% for {cut.weeksLeft} more week{cut.weeksLeft === 1 ? "" : "s"}</b><p className="tiny muted">Price-sensitive students and families follow the discount.</p></div>}
      <div className="rival-stats tiny">
        <div><small>Cafés</small><b>{stores.length}</b>{recent > 0 && <em>+{recent} new</em>}</div>
        <div><small>Share</small><b>{pct(share)}</b></div>
        <div><small>Prices</small><b>{price >= 1 ? "+" : "−"}{Math.abs(Math.round((price - 1) * 100))}%</b></div>
        <div><small>Coffee</small><b>{qualityLabel(chain.quality)}</b></div>
        <div><small>Brand</small><b>{pct(chain.brand[city] ?? 0)}</b></div>
      </div>
      <p className="tiny muted">
        {[...byDistrict].map(([id, n]) => `${game.districts[id]?.name ?? id}${n > 1 ? ` ×${n}` : ""}`).join(" · ")}
        {nearYou > 0 && <b> · {nearYou} on your streets</b>}
      </p>
    </div>
  );
}
