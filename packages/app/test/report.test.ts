import { describe, expect, it } from "vitest";
import { newGame, resolveWeek } from "@b2b/engine";
import { iconFor } from "../src/ui/Icon";
import { feeling } from "../src/components/report/feeling";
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
  });
});
