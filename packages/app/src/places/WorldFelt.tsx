import { BARREL, PHASE_LABEL, USUAL_OIL, economyFelt, loansFelt, oilOff, oilPrice, type Cents, type Feels, type GameState } from "@b2b/engine";
import { Icon, IconTile, type Tone } from "../ui/Icon";
import { Head, goodBad, signed } from "./parts";
import "../css/world.css";

const WHO: Record<Feels, [icon: string, tone: Tone, name: string, why: string]> = {
  coffee: ["cup", "accent", "Coffee", "Light and heating"], dining: ["dining", "rose", "Restaurants", "Kitchens and heating"], hotels: ["hotel", "violet", "Hotels", "Heating and light"], property: ["building", "blue", "Property", "Heating"], stores: ["cart", "rose", "Stores", "Trucks and cooling"],
  sports: ["trophy", "blue", "Clubs", "Stadium lights"], ai: ["ai", "teal", "AI lab", "Power for the chips"], air: ["plane", "teal", "Airline", "Fuel and ticket prices"], airports: ["plane", "blue", "Airports", "Passengers and power"], mega: ["crane", "violet", "Big works", "People on the train"], industry: ["factory", "gold", "Factories", "Materials and power"], energy: ["bolt", "green", "Energy", "What you sell"],
};
const pc = (x: number) => `${x < 0 ? "−" : "+"}${Math.abs(x * 100) < 9.95 ? (Math.abs(x) * 100).toFixed(1) : Math.round(Math.abs(x) * 100)}%`;
/** Who wins and who loses by the oil price of last week. To the right is good. */
export function OilRows({ game, top = 12 }: { game: GameState; top?: number }) {
  const all = (Object.entries(game.felt?.oil ?? {}) as [Feels, Cents][]).filter(([, v]) => Math.abs(v) >= 100_00).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), most = Math.max(1, ...all.map(([, v]) => Math.abs(v)));
  return <div className="wf-rows">{all.slice(0, top).map(([k, v]) => { const [icon, tone, name, why] = WHO[k]; return (
    <div key={k}><IconTile name={icon} tone={tone} size={32} /><span><b>{name}</b><small>{why}</small></span><i className={v < 0 ? "down" : "up"}><u style={{ width: `${Math.max(3, (Math.abs(v) / most) * 50)}%` }} /></i><strong className={goodBad(v)}>{signed(v)}</strong></div>); })}</div>;
}
export const oilSum = (game: GameState): Cents => Object.values(game.felt?.oil ?? {}).reduce((a, x) => a + (x ?? 0), 0);
export function oilLine(game: GameState): string {
  const x = Math.round(oilOff(game) * 100);
  return `$${Math.round(oilPrice(game) * BARREL)} a barrel, ${Math.abs(x) < 4 ? "about as usual" : `${Math.abs(x)}% ${x < 0 ? "cheaper" : "dearer"} than usual`}`;
}

export function OilFelt({ game }: { game: GameState }) {
  const sum = oilSum(game);
  if (!game.oil || !game.felt || !Object.keys(game.felt.oil).length) return null;
  return (
    <div className="card"><Head icon="fire" tone="rose" end={<b className={goodBad(sum)}>{signed(sum)}</b>}>What oil does to you</Head>
      <p className="small">{oilLine(game)}.</p>
      <OilRows game={game} />
      <p className="tiny muted">Last week, against a week with oil at ${Math.round(USUAL_OIL * BARREL)}. Planes, trucks, plastic and power plants all burn it.</p></div>
  );
}
/** The economy and the price of loans: what every company feels of them. */
export function EconomyFelt({ game }: { game: GameState }) {
  const list = economyFelt(game), loans = loansFelt(game), w = game.economy?.world ?? 0;
  if (!game.economy || (!list.length && loans === null)) return null;
  return (
    <div className="card"><Head icon="chart" tone="blue" end={<b className={w > 0.05 ? "pos" : w < -0.2 ? "neg" : ""}>{PHASE_LABEL[game.economy.phase]}</b>}>What the economy does to you</Head>
      {list.length > 0 ? <div className="wf-chips">{list.map(({ who, x }) => <span key={who} className={x < 0 ? "down" : "up"}><Icon name={WHO[who][0]} size={20} /><small>{WHO[who][2]}</small><b>{pc(x)}</b></span>)}</div> : <p className="small">Everybody spends as in an ordinary year.</p>}
      <p className="tiny muted">Sales now, against an ordinary year.{loans !== null && Math.abs(loans) >= 0.005 && ` Loans are ${loans > 0 ? "cheap" : "dear"}, so buyers pay ${pc(Math.abs(loans)).slice(1)} ${loans > 0 ? "more" : "less"} for buildings and hotels.`}</p></div>
  );
}
