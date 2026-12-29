import { EXTRA, EXTRA_IDS, extraCost, labKind, labShares, ownIdeas, raceMoment, researchPerWeek, rumour, weekToDate, bestModel, type ExtraResearch, type RivalLab } from "@b2b/engine";
import { useApp } from "../store";
import { ChoiceCard } from "../components/ChoiceCard";
import { pct } from "../lib/format";
import { Icon } from "../ui/Icon";
import { LineChart } from "../ui/LineChart";
import { Facts, Head, Picks, plural, usdShort } from "./parts";

/** Another lab goes after what you sell: your answer, or it happens. */
export function RaceQuestion() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), q = raceMoment(game);
  return q && <ChoiceCard ask={q} until={q.until} foot="Nobody answers this for you. Say nothing, and it happens." onPick={(pick) => act({ type: "answerRace", pick })} />;
}

/** Everybody in the race: how good their model is, who has the customers, and who comes with something new. */
export function RaceCard() {
  const game = useApp((s) => s.game)!, a = game.ai!, m = bestModel(game), share = new Map(labShares(game).map((x) => [x.id, x.share]));
  const rows = [...a.rivals.map((r) => ({ id: r.id as string | null, name: r.name, icon: r.icon, score: r.score, r: r as RivalLab | null })), ...(m ? [{ id: null, name: m.name, icon: "ai", score: m.score, r: null }] : [])].sort((x, y) => y.score - x.score), most = Math.max(...share.values());
  const seen = a.history.filter((h) => h.rivals), mine = (week: number) => a.models.reduce((x, y) => (y.week <= week ? Math.max(x, y.score) : x), 0), line = seen.map((h) => [h.week, Math.max(...h.rivals!)] as const);
  return (
    <div className="card"><Head icon="trophy" tone="gold" end={<small className="muted">customers · score</small>}>The race</Head>
      <div className="pg-board ai-race">{rows.map((x, i) => {
        const soon = x.r && rumour(game, x.r), s = share.get(x.id) ?? 0;
        return <div key={x.name} className={x.r ? "" : "you"}><span className="rank">{i + 1}</span>
          <span className="who"><b><Icon name={x.icon} size={16} /> {x.name}</b><small>{!x.r ? "Your best model" : x.r.pull ? <span className="neg">Half the price now</span> : soon ? <span className="ai-soon">New model: ~{plural(soon, "week")}</span> : labKind(x.r).line}</small></span>
          <span className="part"><i><u style={{ width: `${(100 * s) / Math.max(0.01, most)}%` }} /></i><small>{pct(s)}</small></span><em>{x.score.toFixed(1)}</em></div>;
      })}</div>
      {m && line.length >= 12 && <LineChart height={130} format={(v) => String(Math.round(v))} label={weekToDate} series={[{ name: "You", color: "var(--violet)", step: true, points: line.map(([w]) => [w, mine(w)] as const) }, { name: "Best of the others", color: "var(--s-work)", step: true, points: line }]} />}
      <p className="tiny muted">{m ? "Labs behind you hurry, and the bigger you are the harder they try. Customers go to the best model and the best price." : "Train your first model to join them and start selling."}</p></div>
  );
}
/** Money for universities and small labs that think along: the way to stay in front. */
export function ResearchCard() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), a = game.ai!, own = ownIdeas(a), now = a.extra;
  if (!a.researchers.length && !a.scientist) return null;
  const set = (extra: ExtraResearch | "none") => act({ type: "setAi", patch: { extra } });
  return (
    <div className="card"><Head icon="bulb" tone="violet">Research outside your lab</Head>
      <Picks cols={4} value={now ?? "none"} onPick={set} options={[{ id: "none", label: "None", sub: "$0" }, ...EXTRA_IDS.map((id) => ({ id, label: EXTRA[id].label, sub: usdShort(extraCost(a, id)) }))]} />
      {now && a.extraMissed === game.week - 1 && <p className="small neg">Not paid last week: there was no money left. It goes on as soon as there is.</p>}
      {now ? <Facts rows={[["Costs", `${usdShort(extraCost(a))} a week`], ["Ideas a week", `${Math.round(own)} + ${Math.round(researchPerWeek(a) - own)}`, "pos"], ["Steps of your models", `${pct(Math.sqrt(1 + EXTRA[now].x) - 1)} bigger`, "pos"]]} />
        : <p className="tiny muted">Universities and small labs work for you. More ideas, so every new model is a bigger step. The price goes with your sales.</p>}
    </div>
  );
}
