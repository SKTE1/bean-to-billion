import type { ReactNode } from "react";
import { groupMoney, type Choice } from "@b2b/engine";
import { useApp } from "../store";
import { Head, usdShort } from "../places/parts";

/** Something came up, and it is your call: two or three ways to go, each with its price. */
export function ChoiceCard({ ask, until, who, foot, extra, onPick }: { ask: { icon: string; title: string; text: string; options: Omit<Choice, "run">[] }; until: number; /** Decides when you say nothing. */ who?: string; /** What happens then, in other words. */ foot?: ReactNode; /** Something to look at, above the answers. */ extra?: ReactNode; onPick: (i: number) => void }) {
  const game = useApp((s) => s.game)!, money = groupMoney(game), left = until - game.week;
  return (
    <div className="card st-ask"><Head icon={ask.icon} tone="accent" end={<small className="muted">{left <= 1 ? "this week" : `${left} weeks`}</small>}>{ask.title}</Head>
      <p>{ask.text}</p>{extra}
      {ask.options.map((o, i) => <button key={o.label} className="st-ask-opt" disabled={o.off || (o.cost ?? 0) > money} onClick={() => onPick(i)}><span className="grow"><b>{o.label}</b><small className="muted">{o.sub}</small>{o.warn && <small className="neg">{o.warn}</small>}</span>{!!o.cost && <b>{usdShort(o.cost)}</b>}</button>)}
      {(foot || who) && <small className="muted">{foot ?? <>Say nothing, and {who} decides.</>}</small>}</div>
  );
}
