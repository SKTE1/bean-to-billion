import { describe, expect, it } from "vitest";
import { newGame, resolveWeek } from "@b2b/engine";
import { iconFor } from "../src/ui/Icon";
import { feeling } from "../src/components/report/feeling";
import { PAPER_HUE } from "../src/components/report/pictures";
import { edition, printed, subject } from "../src/components/report/stories";
import { ART } from "../src/ui/iconArt";

describe("week report", () => {
  it("finds a drawing for every icon of the agenda and a sentence for every week", () => {
    let game = newGame({ seed: 5, startCity: "paris", playerName: "T", companyName: "C" });
    for (let i = 0; i < 25; i++) {
      const r = resolveWeek(game, []);
      game = r.state;
      for (const a of r.report.digest!.agenda) expect(iconFor(a.icon), a.icon).toBeTruthy();
      const f = feeling(game, r.report, r.report.digest);
      expect(Object.keys(ART)).toContain(f.icon);
      expect(f.title && f.text).toBeTruthy();
    }
    for (const k of ["cup", "chart", "bulb", "flask", "dining", "hotel", "building", "monument", "chip", "party", "bank", "clipboard", "vote", "fund", "handshake", "tag", "mail", "law", "hourglass", "warning", "trophy", "sun", "cloud", "rain", "sunrise", "hammer", "heartbreak"]) expect(iconFor(k), k).toBeTruthy();
  }, 30_000);

  it("prints every story once, with a drawing, and tells how the shares did", () => {
    let game = newGame({ seed: 8, startCity: "lisbon", playerName: "T", companyName: "C" }), stories = 0, weeks = 0;
    for (let i = 0; i < 40; i++) {
      const r = resolveWeek(game, []), { market, lead, ...parts } = edition(r.report), all = printed(r.report);
      game = r.state;
      expect(parts.pair.length % 2).toBe(0);
      const page = [...(lead ? [lead] : []), ...Object.values(parts).flat()], heads = page.map((s) => s.headline);
      expect(new Set(heads).size).toBe(heads.length);
      expect(new Set([...heads, ...(market ? [market.headline] : [])])).toEqual(new Set(all.map((s) => s.headline)));
      for (const s of page) { const x = subject(game, s); expect(Object.keys(PAPER_HUE)).toContain(x.picture); expect(x.label).toBeTruthy(); }
      if (market) { weeks++; expect(market.sides!.best.change).toBeGreaterThanOrEqual(market.sides!.worst.change); }
      stories += page.length;
    }
    expect(stories).toBeGreaterThan(80);
    expect(weeks).toBe(40);
  });
});
