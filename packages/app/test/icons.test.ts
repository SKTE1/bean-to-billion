import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { iconFor } from "../src/ui/Icon";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : []));

describe("icons", () => {
  it("every icon that the game or a page asks for has a drawing", () => {
    const missing: string[] = [], root = join(import.meta.dirname, "..", ".."); let seen = 0;
    for (const f of [...files(join(root, "engine", "src")), ...files(join(root, "app", "src"))]) for (const m of readFileSync(f, "utf8").matchAll(/\bicon(?:: |=)"([a-z][\w-]*)"|<Icon(?:Tile)? name="([a-z][\w-]*)"/g)) { seen++; const name = (m[1] ?? m[2])!; if (!iconFor(name)) missing.push(`${f.slice(root.length + 1)}: ${name}`); }
    expect(missing).toEqual([]); expect(seen).toBeGreaterThan(300);
  });
});
