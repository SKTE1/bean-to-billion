import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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
