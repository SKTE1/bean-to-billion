import { mkdirSync, rmdirSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Wait for one of `slots` places, so several people (or agents) do not draw at the same time. */
export async function lock(name, slots) {
  const dirs = Array.from({ length: slots }, (_, i) => join(tmpdir(), `b2b-${name}-${i}.lock`));
  for (;;) {
    for (const d of dirs) {
      try { mkdirSync(d); } catch { try { if (Date.now() - statSync(d).mtimeMs > 240000) rmdirSync(d); } catch { /* someone else was first */ } continue; }
      const beat = setInterval(() => { try { utimesSync(d, new Date(), new Date()); } catch { /* gone */ } }, 20000);
      beat.unref();
      const free = () => { clearInterval(beat); try { rmdirSync(d); } catch { /* already free */ } };
      process.on("exit", free); for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { free(); process.exit(1); });
      return free;
    }
    await new Promise((r) => setTimeout(r, 700 + Math.random() * 600));
  }
}
