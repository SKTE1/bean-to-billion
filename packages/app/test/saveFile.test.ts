import { describe, expect, it } from "vitest";
import { newGame, resolveWeek } from "@b2b/engine";
import { packSave, unpackSave } from "../src/lib/saveFile";

describe("the game as a file", () => {
  const game = resolveWeek(newGame({ seed: 5, startCity: "lisbon", playerName: "Zoë 🐟", companyName: "Café Ñandú" }), []).state, plain = JSON.stringify(game);
  it("comes back exactly the same, with every letter", () => { expect(JSON.stringify(unpackSave(packSave(game)))).toBe(plain); });
  it("is much smaller, and says whose game it is", () => { const file = packSave(game); expect(file.length).toBeLessThan(plain.length * 0.45); expect(JSON.parse(file)).toMatchObject({ beanToBillion: 1, company: "Café Ñandú", week: game.week + 1 }); });
  it("still reads the plain files from before", () => { expect(unpackSave(plain).companyName).toBe("Café Ñandú"); });
  it("refuses a file that is cut off", () => { expect(() => unpackSave(packSave(game).slice(0, -900) + '"}')).toThrow(); expect(() => unpackSave("hello")).toThrow(); });
});
