import { useEffect, useRef, useState } from "react";
import { CITIES, CITY_ORDER, type Avatar, type CityDef, type CityId } from "@b2b/engine";
import { useApp } from "../store";
import { Art } from "../ui/Art";
import { Icon, IconTile } from "../ui/Icon";
import { AvatarEditor } from "../components/AvatarEditor";
import { avatarFor, Portrait } from "../ui/Portrait";

const LEVEL = ["", "Easy start", "Moderate", "Challenging", "Hard", "Brutal"];

/** What can make a city easy or hard: its value, whether a high value helps you, and the words for both. */
const TRAITS: { of: (c: CityDef) => number; high: boolean; icon: string; good: string; bad: string; show: (c: CityDef) => string }[] = [
  { of: (c) => c.retailRentM2Month, high: false, icon: "key", good: "Low rent", bad: "High rent", show: (c) => `$${c.retailRentM2Month} per m²` },
  { of: (c) => c.baristaWageHourly * (1 + c.employerPayrollTax), high: false, icon: "team", good: "Low wages", bad: "High wages", show: (c) => `$${c.baristaWageHourly} an hour` },
  { of: (c) => c.cappuccinoPrice, high: true, icon: "cup", good: "High prices", bad: "Low prices", show: (c) => `$${c.cappuccinoPrice.toFixed(2)} a cup` },
  { of: (c) => c.salesTaxFoodService, high: false, icon: "receipt", good: "Low sales tax", bad: "High sales tax", show: (c) => `${(c.salesTaxFoodService * 100).toFixed(1).replace(/\.0$/, "")}% of sales` },
  { of: (c) => c.corporateTax, high: false, icon: "percent", good: "Low profit tax", bad: "High profit tax", show: (c) => `${Math.round(c.corporateTax * 100)}% of profit` },
  { of: (c) => c.tourism, high: true, icon: "camera", good: "Many tourists", bad: "Few tourists", show: (c) => (c.tourism > 0.6 ? "Busy all year" : "Mostly locals") },
];

/** The two things that help most here and the two that hurt most, compared with the other cities. */
function traitsOf(c: CityDef) {
  const all = TRAITS.map((t) => {
    const lower = CITY_ORDER.filter((id) => t.of(CITIES[id]) < t.of(c)).length, higher = CITY_ORDER.filter((id) => t.of(CITIES[id]) > t.of(c)).length;
    return { t, score: (lower - higher) * (t.high ? 1 : -1) };
  }).sort((a, b) => b.score - a.score);
  return { good: all.slice(0, 2).filter((x) => x.score > 0), bad: all.slice(-2).reverse().filter((x) => x.score < 0) };
}

export function NewGameScreen() {
  const go = useApp((s) => s.go), start = useApp((s) => s.start);
  const [city, setCity] = useState<CityId>("lisbon");
  const [companyName, setCompanyName] = useState("Bean & Co."), [playerName, setPlayerName] = useState(""), [look, setLook] = useState<Avatar>(), [mirror, setMirror] = useState(false), me = playerName.trim() || "Founder";
  const reel = useRef<HTMLDivElement>(null), rest = useRef(0);
  useEffect(() => () => clearTimeout(rest.current), []);

  // The card in the middle is the chosen one, by tapping as well as by sliding.
  const settle = () => {
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => {
      const el = reel.current; if (!el) return;
      const mid = el.scrollLeft + el.clientWidth / 2;
      const best = [...el.children].map((x, i) => ({ i, d: Math.abs((x as HTMLElement).offsetLeft - el.offsetLeft + (x as HTMLElement).offsetWidth / 2 - mid) })).sort((a, b) => a.d - b.d)[0]!;
      setCity(CITY_ORDER[best.i]!);
    }, 90);
  };

  const c = CITIES[city], { good, bad } = traitsOf(c);
  return (
    <main className="newgame">
      <div className="ng-scroll">
        <header className="ng-head"><button className="icon-btn" onClick={() => go("title")} aria-label="Back"><Icon name="back" size={20} /></button><h2>New game</h2><span /></header>
        <section><h3>Where do you open your first café?</h3></section>
        <div className="city-reel" ref={reel} onScroll={settle} role="radiogroup" aria-label="Starting city">
          {CITY_ORDER.map((id) => (
            <button key={id} role="radio" aria-checked={id === city} className={`city-tile ${id === city ? "on" : ""}`} onClick={(e) => { setCity(id); e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}>
              <Art name={`city-${id}`} />
              {id === city && <span className="tick"><Icon name="check" size={18} /></span>}
              <span className="name"><span className="flag">{CITIES[id].flag}</span>{CITIES[id].name}</span>
            </button>
          ))}
        </div>
        <div className="reel-dots" aria-hidden>{CITY_ORDER.map((id) => <i key={id} className={id === city ? "on" : ""} />)}</div>
        <section>
          <div className="card">
            <div className="row between"><strong>{c.name}, {c.country}</strong><span className={`level d${c.difficulty}`}>{LEVEL[c.difficulty]}<span aria-hidden>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= c.difficulty ? "on" : ""} />)}</span></span></div>
            <p className="small muted">{c.blurb}</p>
            {(c.difficulty === 1 || c.difficulty >= 4) && <p className={`ng-tip ${c.difficulty === 1 ? "good" : "hard"}`}><Icon name={c.difficulty === 1 ? "thumb_up" : "warning"} size={19} />{c.difficulty === 1 ? "Good for your first game" : "Your first game? Start somewhere easier, like Lisbon"}</p>}
            <div className="traits">
              {[...good.map((x) => ({ ...x, ok: true })), ...bad.map((x) => ({ ...x, ok: false }))].map(({ t, ok }) => (
                <div key={t.icon} className="trait"><IconTile name={t.icon} size={36} tone={ok ? "pos" : "neg"} /><span>{ok ? t.good : t.bad}<small>{t.show(c)}</small></span></div>
              ))}
            </div>
          </div>
          <h3>And who are you?</h3>
          <div className="ng-you">
            <button className="av-you" onClick={() => setMirror(true)} aria-label="Choose how you look"><Portrait name={me} role="player" size={84} look={look ?? avatarFor(me)} /><i><Icon name="edit" size={16} /></i></button>
            <label className="field"><span>Your name</span><input value={playerName} maxLength={24} placeholder="Founder" autoComplete="off" onChange={(e) => setPlayerName(e.target.value)} /></label>
          </div>
          <label className="field"><span>Name of your company</span><input value={companyName} maxLength={28} placeholder="Bean & Co." autoComplete="off" onChange={(e) => setCompanyName(e.target.value)} /></label>
        </section>
      </div>
      <footer className="ng-foot">
        <button className="btn primary" onClick={() => start({ city, companyName: companyName.trim() || "Bean & Co.", playerName: me, avatar: look ?? avatarFor(me) })}>Start in {c.name}</button>
      </footer>
      {mirror && <AvatarEditor name={me} from={look} onClose={() => setMirror(false)} onDone={(x) => { setLook(x); setMirror(false); }} />}
    </main>
  );
}
