/**
 * Typecheck and test everything at the same time; prints only what is wrong.
 *   node tools/check.mjs              all packages
 *   node tools/check.mjs city plan    only these (types of the app are checked with "app")
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const want = process.argv.slice(2), on = (p) => !want.length || want.includes(p);
const jobs = [];
for (const p of ["plan", "engine", "city", "app"]) if (on(p)) {
  jobs.push([`types ${p}`, ["tsc", "-p", `packages/${p}`, "--noEmit"]]);
  if (p !== "app") jobs.push([`tests ${p}`, ["vitest", "run", "--root", `packages/${p}`, "--reporter=dot"]]);
}
const t0 = Date.now();
const run = ([name, args]) => new Promise((done) => {
  let out = "";
  const p = spawn("npx", args, { cwd: root, env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } });
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
  p.on("close", (code) => {
    const sum = out.match(/Tests\s+.*/)?.[0].trim() ?? "";
    console.log(`${code ? "FAIL" : "ok  "} ${name} ${sum} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    if (code) console.log(out.split("\n").filter((l) => l.trim()).slice(-60).join("\n"));
    done(code);
  });
});
const codes = await Promise.all(jobs.map(run));
process.exit(codes.some(Boolean) ? 1 : 0);
