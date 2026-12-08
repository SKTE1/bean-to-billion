import { newGame, resolveWeek, formatUSD } from "@b2b/engine";

// Placeholder balancing run; real strategies arrive in M1.
const weeks = Number(process.argv[2] ?? 52);
let state = newGame({ seed: 20270104, startCity: "lisbon", playerName: "Sim", companyName: "Sim Co" });
for (let i = 0; i < weeks; i++) state = resolveWeek(state, []).state;
console.log(`After ${weeks} weeks: cash ${formatUSD(state.entities[state.holdingId]!.cash)}`);
