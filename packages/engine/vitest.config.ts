import { defineConfig } from "vitest/config";

// Several tests play years of the game. That takes up to 5 seconds here and longer on a busy build machine,
// where the standard limit of 5 seconds stopped a release although nothing was wrong.
export default defineConfig({ test: { testTimeout: 30_000 } });
