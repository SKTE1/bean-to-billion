import { useMemo, useState } from "react";
import { groupMoney } from "@b2b/engine";
import { CITIES, CITY_ORDER, cityEntryCost, partOpen, type CityId } from "@b2b/engine";
import { SheetBar } from "./SheetBar";
import { useApp } from "../store";
import { CITY_LEVEL, cityFacts, cityWords, type CityFacts } from "../lib/cities";
import { usd0, usdShort } from "../lib/format";
import { Art } from "../ui/Art";
import { Icon, IconTile } from "../ui/Icon";

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const signed = (c: number) => `${c >= 0 ? "+" : "−"}${usdShort(Math.abs(c))}`;
const tone = (c: number | null) => (c === null ? "muted" : c < 0 ? "neg" : "pos");
const free = (f: CityFacts) => f.toRent + f.plots + f.forSale;

type Sort = "value" | "profit" | "economy" | "rivals" | "free";
const SORTS: Record<Sort, { label: string; of: (f: CityFacts) => number; show: (f: CityFacts) => string; /** Fewest first. */ up?: boolean }> = {
  value: { label: "Value", of: (f) => f.value, show: (f) => usdShort(f.value) },
  profit: { label: "Last week", of: (f) => f.profit ?? 0, show: (f) => (f.profit === null ? "nothing yet" : signed(f.profit)) },
  economy: { label: "Economy", of: (f) => f.economy.gap, show: (f) => f.economy.label },
  rivals: { label: "Fewest rivals", of: (f) => f.rivals, show: (f) => `${f.rivals}`, up: true },
  free: { label: "Places free", of: free, show: (f) => `${free(f)}` },
};

export function CitySheet() {
  const game = useApp((s) => s.game)!;
  const view = useApp((s) => s.viewCity) ?? game.startCity;
  const close = useApp((s) => s.setCitySheet);
  const [sort, setSort] = useState<Sort>("value"), [compare, setCompare] = useState(false);
  const mine = useMemo(() => CITY_ORDER.filter((c) => game.cities.includes(c)).map((c) => cityFacts(game, c)), [game]);
  const list = useMemo(() => [...mine].sort((a, b) => (SORTS[sort].of(b) - SORTS[sort].of(a)) * (SORTS[sort].up ? -1 : 1)), [mine, sort]);
  const others = CITY_ORDER.filter((c) => !game.cities.includes(c)), several = mine.length > 1;

  return (
    <div className="sheet-backdrop" onClick={() => close(false)}>
      <div className="sheet cities" onClick={(e) => e.stopPropagation()}>
        <SheetBar title="Your cities" subtitle={several ? `${mine.length} of ${CITY_ORDER.length}` : undefined} onClose={() => close(false)} />
        {several && <Totals all={mine} />}
        {several && (
          <div className="ct-sort">
            <div className="chips" role="group" aria-label="Sort by">{(Object.keys(SORTS) as Sort[]).map((k) => <button key={k} className={sort === k ? "on" : ""} aria-pressed={sort === k} onClick={() => setSort(k)}>{SORTS[k].label}</button>)}</div>
            <div className="seg small"><button className={compare ? "" : "on"} aria-pressed={!compare} onClick={() => setCompare(false)}>Pictures</button><button className={compare ? "on" : ""} aria-pressed={compare} onClick={() => setCompare(true)}>Compare</button></div>
          </div>
        )}
        {several && compare ? <Compare list={list} sort={sort} view={view} /> : list.map((f) => <CityCard key={f.id} f={f} here={f.id === view} />)}
        {others.length > 0 && <><h3>{several ? "Where next?" : "Open a second city"}</h3>
          <p className="small muted ct-intro">Opening pays for permits, lawyers and scouts. After that you rent and hire at the prices of that city.</p>
          {others.map((c, i) => <NewCity key={c} id={c} first={i === 0} />)}</>}
      </div>
    </div>
  );
}

/** The group in one look. */
function Totals({ all }: { all: CityFacts[] }) {
  const sum = (of: (f: CityFacts) => number) => all.reduce((a, f) => a + of(f), 0), profit = sum((f) => f.profit ?? 0), needs = sum((f) => f.needs);
  return (
    <div className="card ct-total">
      <div className="ct-two"><div><small>Worth in all cities</small><b>{usdShort(sum((f) => f.value))}</b></div><div><small>Last week</small><b className={tone(profit)}>{signed(profit)}</b></div></div>
      <Counts f={{ cafes: sum((f) => f.cafes), restaurants: sum((f) => f.restaurants), hotels: sum((f) => f.hotels), buildings: sum((f) => f.buildings), chains: sum((f) => f.chains), clubs: sum((f) => f.clubs), monuments: sum((f) => f.monuments) }} />
      {needs > 0 && <div className="ct-needs"><Icon name="bell" size={17} />{many(needs, "place needs", "places need")} you</div>}
    </div>
  );
}

const KINDS = [["cafes", "cup", "café"], ["restaurants", "restaurant", "restaurant"], ["hotels", "hotel", "hotel"], ["buildings", "building", "building"], ["chains", "cart", "chain"], ["clubs", "trophy", "club"], ["monuments", "monument", "monument"]] as const;
/** What you own, as small icons with numbers. */
function Counts({ f }: { f: Pick<CityFacts, (typeof KINDS)[number][0]> }) {
  const has = KINDS.filter(([k]) => f[k] > 0);
  if (!has.length) return <div className="ct-counts muted">Nothing here yet. Tap to find your first place.</div>;
  // A few kinds get their word as well, many only the number.
  return <div className="ct-counts">{has.map(([k, icon, word]) => <span key={k} aria-label={many(f[k], word)}><Icon name={icon} size={19} /><b>{f[k]}</b>{has.length < 4 && <small>{f[k] === 1 ? word : `${word}s`}</small>}</span>)}</div>;
}

function CityCard({ f, here }: { f: CityFacts; here: boolean }) {
  const go = useApp((s) => s.setViewCity), c = CITIES[f.id], land = partOpen(useApp((s) => s.game)!, "property");
  const offers = [f.toRent && `${f.toRent} to rent`, land && f.plots && many(f.plots, "plot"), f.forSale && `${f.forSale} for sale`].filter(Boolean).join(", ");
  return (
    <button className={`ct-card ${here ? "here" : ""}`} onClick={() => go(f.id)} aria-label={`${c.name}. Go there`}>
      <span className="ct-pic">
        <Art name={`city-${f.id}`} />
        <span className="ct-name"><span className="flag">{c.flag}</span><b>{c.name}</b></span>
        {(here || f.seat) && <span className="ct-tag">{here ? "You are here" : f.seat === "hq" ? "Head office" : "Office"}</span>}
        {f.needs > 0 && <span className="ct-bell"><Icon name="bell" size={15} />{f.needs}</span>}
      </span>
      <span className="ct-body">
        <Counts f={f} />
        <span className="ct-three">
          <span><small>Worth</small><b>{usdShort(f.value)}</b></span>
          <span><small>Last week</small><b className={tone(f.profit)}>{f.profit === null ? "None yet" : signed(f.profit)}</b></span>
          <span><small>Economy</small><b><i className={`dot ${f.economy.tone}`} />{f.economy.label}</b></span>
        </span>
        <span className="ct-foot"><span><Icon name="swords" size={16} />{many(f.rivals, "rival café")}</span><span><Icon name="key" size={16} />{offers || "nothing free"}</span></span>
      </span>
    </button>
  );
}

/** The same cities as bars, by what you sort on. */
function Compare({ list, sort, view }: { list: CityFacts[]; sort: Sort; view: CityId }) {
  const go = useApp((s) => s.setViewCity), s = SORTS[sort], low = sort === "economy" ? -1.3 : 0, top = sort === "economy" ? 1.3 : Math.max(1, ...list.map((f) => Math.abs(s.of(f))));
  return (
    <div className="card ct-bars">
      {list.map((f) => {
        const v = s.of(f), part = sort === "economy" ? (v - low) / (top - low) : Math.abs(v) / top;
        return (
          <button key={f.id} className={`plain ${f.id === view ? "here" : ""}`} onClick={() => go(f.id)}>
            <span className="flag">{CITIES[f.id].flag}</span>
            <span className="grow"><span className="row between"><b>{CITIES[f.id].name}</b><b className={sort === "profit" ? tone(f.profit) : ""}>{s.show(f)}</b></span>
              <span className="meter"><span style={{ width: `${Math.max(2, part * 100)}%`, background: sort === "profit" ? (v < 0 ? "var(--neg)" : "var(--pos)") : sort === "economy" ? `var(--${f.economy.tone === "good" ? "pos" : f.economy.tone === "bad" ? "neg" : "gold"})` : undefined }} /></span></span>
            {f.needs > 0 ? <span className="ct-dot" aria-label={`${f.needs} need you`}>{f.needs}</span> : <Icon name="next" size={16} className="chev" />}
          </button>
        );
      })}
    </div>
  );
}

function NewCity({ id, first }: { id: CityId; first: boolean }) {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), go = useApp((s) => s.setViewCity);
  const [more, setMore] = useState(first);
  const c = CITIES[id], fee = cityEntryCost(id), short = fee - groupMoney(game);
  return (
    <div className="card ct-new">
      <button className="plain ct-newhead" aria-expanded={more} onClick={() => setMore(!more)}>
        <Art name={`city-${id}`} />
        <span className="grow"><b><span className="flag">{c.flag}</span> {c.name}</b><small className={`diff d${c.difficulty}`}>{CITY_LEVEL[c.difficulty]}</small><small className="muted">{c.blurb}</small></span>
        <Icon name={more ? "up" : "down"} size={16} className="chev" />
      </button>
      {more && <div className="ct-words">{cityWords(c).map((w) => <div key={w.label}><IconTile name={w.icon} size={34} tone={w.good === null ? "gold" : w.good ? "pos" : "neg"} /><span>{w.label}</span><span className="right"><b>{w.word}</b><small>{w.figure}</small></span></div>)}</div>}
      <button className={`btn small ${short <= 0 && more ? "primary" : ""}`} disabled={short > 0} onClick={() => { if (act({ type: "enterCity", city: id })) go(id); }}>{short > 0 ? `Opening costs ${usd0(fee)}, you are ${usd0(short)} short` : `Open ${c.name} · ${usd0(fee)}`}</button>
    </div>
  );
}
