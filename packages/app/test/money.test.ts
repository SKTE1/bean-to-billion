import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { realHeight } from "../src/lib/screen";

const src = join(import.meta.dirname, "../src");
/** Places that may show or use the cash of ONE company, because that is what they are about. */
const ONE_COMPANY = [/PurseCard/, /ledger\.cash < 0/, /"Money", usdShort/, /home = Math\.max/, /pg-purses/, /This company after/, /Wallet/, /holding\.ledger\.cash/, /totalDebt\(co\)/];

describe("the amount of money on the pages", () => {
  it("is always that of the group, the same as in the top bar", () => {
    const wrong = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).flatMap((f) =>
      readFileSync(join(src, f), "utf8").split("\n").flatMap((line, i) => (line.includes("ledger.cash") && !ONE_COMPANY.some((x) => x.test(line)) ? [`${f}:${i + 1}`] : [])));
    expect(wrong, "use groupMoney(game) here").toEqual([]);
  });
});

describe("the height of the screen", () => {
  const phone = { w: 393, h: 852 };
  it("goes to the real edge in an installed app that is told it is shorter", () => expect(realHeight(true, { w: 393, h: 793 }, phone)).toBe(852));
  it("stays as it is in a browser, on its side, with a keyboard, or when it already fits", () => {
    expect(realHeight(false, { w: 393, h: 793 }, phone)).toBeNull();
    expect(realHeight(true, { w: 852, h: 393 }, phone)).toBeNull();
    expect(realHeight(true, { w: 393, h: 500 }, phone)).toBeNull();
    expect(realHeight(true, phone, phone)).toBeNull();
  });
});
