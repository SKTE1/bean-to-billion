import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { PARTY_MARKS, partnerCafes, rankOn, richList, netWorth, type GameState } from "@b2b/engine";
import { useApp } from "../store";
import { usdShort } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Portrait } from "../ui/Portrait";
import { plural } from "../places/office/parts";

const COLORS = ["#e2674c", "#f0b24d", "#3f8f86", "#5b86b8", "#e88aa0", "#fffaf0"];
const TEXT: Record<number, { big: string; line: string }> = {
  1e8: { big: "$1 million", line: "Your first million. It started with one cup of coffee." },
  1e9: { big: "$10 million", line: "Ten million. People in town start to know your face." },
  1e10: { big: "$100 million", line: "A hundred million. Only one more zero to go." },
  1e11: { big: "$1 billion", line: "From one café to a billion." },
  1e12: { big: "$10 billion", line: "Ten billion. There are only a few people left above you." },
};

/** What you built, in numbers that fit this game. */
function story(g: GameState): { icon: string; value: string; label: string }[] {
  const best = Math.max(0, ...(g.stats ?? []).map((p) => p.profit)), open = Object.values(g.shops).filter((s) => s.status === "open"), partners = partnerCafes(g), rooms = Object.values(g.restaurants ?? {}).filter((r) => r.status !== "closed").length, rank = rankOn(richList(g), netWorth(g));
  const years = g.week / 52;
  return [
    { icon: "calendar", value: years < 1 ? `${g.week}` : years.toFixed(1).replace(".0", ""), label: years < 1 ? "weeks" : "years" }, { icon: "cup", value: `${open.length}`, label: "cafés" }, { icon: "world", value: `${g.cities.length}`, label: g.cities.length === 1 ? "city" : "cities" },
    { icon: "team", value: open.reduce((a, s) => a + s.staff.length, 0).toLocaleString("en-US"), label: "baristas" }, { icon: "trophy", value: usdShort(best), label: "best week" },
    ...(partners ? [{ icon: "handshake", value: `${partners}`, label: "of partners" }] : rooms ? [{ icon: "restaurant", value: `${rooms}`, label: "restaurants" }] : []), ...(rank ? [{ icon: "crown", value: `#${rank}`, label: "rich list" }] : []),
  ].slice(0, 6);
}

/** Your net worth passed a round number: a moment to look back. The billion gets the whole screen. */
export function Party() {
  const game = useApp((s) => s.game)!, act = useApp((s) => s.act), mark = game.party!.mark, t = TEXT[mark] ?? { big: usdShort(mark), line: "Another round number." }, big = mark >= PARTY_MARKS[3]!, done = () => act({ type: "partySeen" });
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { card.current?.focus({ preventScroll: true }); }, []);
  const bits = useMemo(() => Array.from({ length: big ? 70 : 36 }, (_, i) => ({ left: `${(i * 61.8) % 100}%`, background: COLORS[i % COLORS.length], borderRadius: i % 4 ? 2 : 9, animationDelay: `${((i * 37) % (big ? 300 : 90)) / 100}s`, "--x": `${((i * 53) % 90) - 45}px`, "--r": `${(i * 97) % 720}deg` }) as CSSProperties), [big]);
  const first = (game.timeline ?? []).find((m) => m.week > 0) ?? null, hist = (game.stats ?? []).map((p) => p.netWorth), step = Math.max(1, Math.floor(hist.length / 60)), pts = hist.filter((_, i) => i % step === 0 || i === hist.length - 1), top = Math.max(1, ...pts);
  const line = pts.map((v, i) => `${((i / Math.max(1, pts.length - 1)) * 300).toFixed(1)},${(86 - (Math.max(0, v) / top) * 78).toFixed(1)}`).join(" ");
  return (
    <div className={`party ${big ? "big" : ""}`} role="dialog" aria-modal="true" aria-label={`You are worth ${t.big}`} onClick={big ? undefined : done}>
      <div className="cafe-confetti" aria-hidden>{bits.map((s, i) => <i key={i} style={s} />)}</div>
      <div ref={card} tabIndex={-1} className="party-card" onClick={(e) => e.stopPropagation()}>
        <span className="party-face"><Portrait name={game.playerName || "You"} role="player" size={big ? 104 : 78} /><i><Icon name={big ? "crown" : "trophy"} size={big ? 30 : 23} /></i></span>
        <small>{game.playerName ? `${game.playerName}, you are worth` : "You are worth"}</small>
        <h2>{t.big}</h2>
        <p>{t.line}</p>
        {big && pts.length > 3 && <svg className="party-line" viewBox="0 0 300 90" role="img" aria-label="Your net worth over the years"><polygon points={`0,88 ${line} 300,88`} /><polyline points={line} /><circle cx={300} cy={86 - (Math.max(0, pts.at(-1)!) / top) * 78} r={5} /></svg>}
        <div className="party-facts">{story(game).map((x) => <div key={x.label}><Icon name={x.icon} size={20} /><b>{x.value}</b><small>{x.label}</small></div>)}</div>
        {big && first && <p className="small">{game.companyName} began {plural(Math.max(1, Math.round((game.week - first.week) / 52)), "year")} ago: “{first.text}”</p>}
        <button className="btn primary" onClick={done}>{big ? "Keep going" : "On to the next"}</button>
      </div>
    </div>
  );
}
