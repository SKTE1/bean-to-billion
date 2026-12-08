import { useState } from "react";
import type { GameState } from "@b2b/engine";
import { useApp, type Tab } from "../store";

interface Tip { id: string; title: string; text: string; tab?: Tab; action?: string }

/** Picks the most useful next tip from the game state. */
function nextTip(g: GameState, lastProfit: number | null): Tip | null {
  const shops = Object.values(g.shops);
  const open = shops.filter((s) => s.status === "open");
  const cash = g.entities[g.mainCompanyId]!.ledger.cash;
  if (shops.length === 0) return { id: "find", title: "Find your first spot", text: "Open the City tab. Busy districts bring customers but cost more rent. Check the forecast before you sign — a cheap side street can beat an expensive main road.", tab: "city", action: "Open the map" };
  if (open.length === 0) return { id: "fitout", title: "Fit-out in progress", text: "Builders are working for two weeks and you already pay rent. Meanwhile, check your menu prices in the Shop tab — they start at the city norm.", tab: "shop", action: "Look at the shop" };
  const s = open[0]!;
  const k = s.history.at(-1);
  if (s.history.length <= 2) return { id: "opened", title: "You're open!", text: "Few people know you yet — awareness grows week by week with visibility, good reviews and marketing. Expect losses for the first weeks; watch the week report.", };
  if (g.pendingEvents.length) return { id: "events", title: "Decisions wait for you", text: "Some events ask for a choice. If you don't answer before playing the next week, the default option is taken.", };
  if (k && k.stockoutRate > 0.05) return { id: "stock", title: "Running out of stock", text: "Raise 'Beans & cups stock' under Operations so you don't turn customers away.", tab: "shop", action: "Fix stock" };
  if (k && k.utilization > 0.9) return { id: "busy", title: "Your bar is overloaded", text: "Peak hours exceed capacity — customers walk out. Hire another barista or upgrade the espresso machine.", tab: "shop", action: "Go to team" };
  if (s.staff.some((b) => b.morale < 0.4)) return { id: "morale", title: "Unhappy staff", text: "Low morale means slower service and people quitting. Pay a bit above the city wage or avoid overworking them.", tab: "shop" };
  if (lastProfit !== null && lastProfit < 0 && s.history.length > 12) return { id: "loss", title: "Still losing money", text: "Compare your prices with the city norm, check quality (beans, machine, skill) and consider local marketing. Rent too high? Sometimes the honest answer is a better location.", tab: "shop" };
  if (cash > 4_500_000 && shops.length === 1) return { id: "expand", title: "Ready for café number two?", text: "You have a healthy cash buffer. A second café doubles the upside — and the risk. Keep 2–3 months of costs in reserve.", tab: "city", action: "Browse properties" };
  return null;
}

export function Mentor() {
  const game = useApp((s) => s.game)!;
  const report = useApp((s) => s.lastReport);
  const setTab = useApp((s) => s.setTab);
  const [hidden, setHidden] = useState(() => localStorage.getItem("b2b.mentor.off") === "1");
  const [dismissed, setDismissed] = useState<string[]>(() => JSON.parse(localStorage.getItem("b2b.mentor.seen") ?? "[]"));
  if (hidden || game.gameOver) return null;
  const tip = nextTip(game, report?.netProfit ?? null);
  if (!tip || dismissed.includes(tip.id + game.seed)) return null;
  const dismiss = () => {
    const next = [...dismissed, tip.id + game.seed];
    setDismissed(next);
    localStorage.setItem("b2b.mentor.seen", JSON.stringify(next.slice(-60)));
  };
  return (
    <div className="card mentor">
      <div className="row">
        <span className="mentor-face" aria-hidden>👵🏽</span>
        <div className="grow">
          <div className="tiny muted">Rosa, your mentor</div>
          <strong>{tip.title}</strong>
        </div>
      </div>
      <p className="small">{tip.text}</p>
      <div className="row">
        {tip.tab && <button className="mini dark" onClick={() => setTab(tip.tab!)}>{tip.action ?? "Show me"}</button>}
        <button className="mini" onClick={dismiss}>Got it</button>
        <span className="grow" />
        <button className="link tiny" onClick={() => { localStorage.setItem("b2b.mentor.off", "1"); setHidden(true); }}>Turn off tips</button>
      </div>
    </div>
  );
}
