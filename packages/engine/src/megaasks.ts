import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupMoney } from "./groupCash";
import { payTaxNow } from "./finance";
import { MEGA, type MegaKind } from "./megadata";
import { inWork, megaStory, megaTitle, partName, projectOf, type MegaPart, type MegaProject, type MegaState } from "./mega";
import { fmtM } from "./sisters";
import type { Pnl } from "./energy";
import type { Dilemma } from "./moments";
import type { Say } from "./features";
import type { Entity, GameState } from "./types";

/** What comes out of the ground, or through the door, while the work goes on. Nearly always: money, weeks or luck. */
export type MegaAskKind = "bones" | "broke" | "strike" | "frog" | "stop" | "water" | "sink" | "sand" | "storm" | "film" | "noise" | "hair" | "grant" | "early" | "faster" | "song" | "bell" | "drawing" | "heir" | "paint" | "thirst" | "copy" | "wedding";
export interface MegaAsk { kind: MegaAskKind; week: number; until: number; on: MegaKind; part: string }
const WEEKS = 4;

interface Here { s: GameState; m: MegaState; e: Entity; x: MegaAsk; p: MegaProject; q: MegaPart; rng: Rng; say: Say; pnl?: Pnl }
const round = (x: number): Cents => Math.max(500_000_00, Math.round(x / 500_000_00) * 500_000_00);
const pay = (h: Here, cost: Cents) => { const c = Math.min(cost, Math.max(0, h.e.ledger.cash)); if (c > 0) expense(h.e, "fees", c, h.pnl); };
/** The work gets dearer by a part of its first price: paid week by week like the rest. */
const dearer = (h: Here, part: number) => { h.q.cost += Math.round(h.q.first * part); };
const later = (h: Here, weeks: number) => { h.q.weeks = Math.max(h.q.done + 2, h.q.weeks + weeks); };
const more = (h: Here, part: number) => `${fmtM(h.q.first * part)} more`;
const weeks = (n: number) => `${n} weeks later`;

const ASKS: Record<MegaAskKind, { fits: (p: MegaProject, q: MegaPart, m: MegaState) => boolean; show: (h: Here) => Dilemma }> = {
  bones: { fits: (_, q) => q.done > 2 && q.done < q.weeks * 0.6, show: (h) => ({
    icon: "search", title: h.p.kind === "rail" ? "A floor with dolphins on it" : h.p.kind === "isle" ? "A ship from 1640" : "Something with three rows of teeth", quiet: 0,
    text: h.p.kind === "rail" ? "The diggers hit a Roman villa. A professor lies down on the floor, and says nobody may pass." : h.p.kind === "isle" ? "It lies under your sand, with all its plates. Divers are crying in their masks." : "Its bones lie right under the pad. It was fourteen metres long, and nobody has a name for it yet.",
    options: [
      { label: "Dig it out with small brushes", sub: weeks(5), run: () => later(h, 5) },
      { label: "Build a museum around it", sub: `${weeks(2)}. Schools will come`, cost: round(h.q.first * 0.012), run: () => { pay(h, round(h.q.first * 0.012)); later(h, 2); h.say("🏺 The museum is full before it is open.", "good"); } },
      { label: "Pour the concrete", sub: "2 in 5 that somebody took a photo", run: () => { if (h.rng.chance(0.4)) { later(h, 10); pay(h, round(h.q.first * 0.03)); h.say("📸 Somebody took a photo. A judge stops the work: 10 weeks, and a fine.", "bad", megaStory(h.s, "They knew what was under there", `${h.e.name} poured concrete over it. A judge now wants to see all of it.`, 87)); } } },
    ] }) },
  broke: { fits: (p, q) => !p.own && q.builder !== "best" && q.done > 4, show: (h) => ({
    icon: "receipt", title: "The builder has no money left", quiet: 1, text: `He worked for less than it cost, on ${megaTitle(h.p)} and four other places. His phone is off, and his cranes are for sale.`, options: [
      { label: "Look for another one", sub: weeks(7), run: () => later(h, 7) },
      { label: "Pay his people yourself", sub: "The work goes on tomorrow", cost: round(h.q.first * 0.04), run: () => pay(h, round(h.q.first * 0.04)) },
      { label: "Buy the whole firm", sub: "Everything after this costs 6% less, and goes wrong less often", cost: round(h.q.first * 0.075), run: () => { pay(h, round(h.q.first * 0.075)); h.p.own = true; h.say(`🏗️ ${h.e.name} has builders of its own now.`, "good"); } },
    ] }) },
  strike: { fits: (_, q) => q.done > 3, show: (h) => ({
    icon: "team", title: "Nobody came to work", quiet: 1, text: "Two thousand people stand at the gate with soup and a drum. They want more money, and they know what you earn.", options: [
      { label: "Give them what they ask", sub: more(h, 0.04), run: () => dearer(h, 0.04) },
      { label: "Bring coffee, and talk", sub: weeks(4), run: () => { later(h, 4); h.say("☕ They drink your coffee, and shake hands.", "neutral"); } },
      { label: "Fly in other people", sub: "1 in 3 that everybody stops, everywhere", cost: round(h.q.first * 0.015), run: () => { pay(h, round(h.q.first * 0.015)); if (h.rng.chance(1 / 3)) { later(h, 9); h.say("🥁 Now everybody stops. 9 weeks later.", "bad"); } } },
    ] }) },
  frog: { fits: (p, q) => p.kind !== "isle" && q.done > 1 && q.done < q.weeks * 0.5, show: (h) => ({
    icon: "leaf", title: "The last forty frogs", quiet: 0, text: "They are green, they are small, and they live exactly here. They have a lawyer, and he is very good.", options: [
      { label: "Tunnels for frogs", sub: weeks(1), cost: round(h.q.first * 0.008), run: () => { pay(h, round(h.q.first * 0.008)); later(h, 1); h.say("🐸 The first frog walks through its own tunnel, on live television.", "good"); } },
      { label: "Move them to a better pond", sub: `1 in 3 that they walk back, and then ${weeks(6)}`, run: () => { if (h.rng.chance(1 / 3)) { later(h, 6); h.say("🐸 They walked back. All forty.", "bad"); } } },
      { label: "What frogs?", sub: "Half a chance that a judge has seen them", run: () => { if (h.rng.chance(0.5)) { later(h, 12); h.say("🐸 A judge visits the pond, and stops the work for 12 weeks.", "bad"); } } },
    ] }) },
  stop: { fits: (p) => p.kind === "rail", show: (h) => ({
    icon: "flag", title: "A station for 900 people", quiet: 1, text: "A minister was born there. He would like the fast train to stop, twice a day, in front of the bakery.", options: [
      { label: "A very small station", sub: `${more(h, 0.03)}, and every train is 6 minutes slower`, run: () => { dearer(h, 0.03); h.p.less = Math.min(0.2, (h.p.less ?? 0) + 0.02); h.say("🚉 The bakery sells croissants to people in a hurry.", "neutral"); } },
      { label: "A free bus to the next station", sub: "Half a chance that he accepts it", cost: round(h.q.first * 0.004), run: () => { pay(h, round(h.q.first * 0.004)); if (h.rng.chance(0.5)) { later(h, 5); h.say("🚌 The minister does not take buses. The papers take 5 weeks longer.", "bad"); } } },
      { label: "No", sub: `The papers take longer: ${weeks(4)}`, run: () => later(h, 4) },
    ] }) },
  water: { fits: (_, q) => (q.id === "madrid-paris" || q.id === "brussels-london") && q.done > q.weeks * 0.25 && q.done < q.weeks * 0.85, show: (h) => ({
    icon: "drop", title: "Water in the tunnel", quiet: 0, text: `First a drop, then a bucket, now a swimming pool a day. The engineers wear boots, and don't look at you.`, options: [
      { label: "Pumps and a coat of steel", sub: more(h, 0.06), run: () => dearer(h, 0.06) },
      { label: "Dig around it", sub: weeks(9), run: () => later(h, 9) },
      { label: "It is only a little", sub: "1 in 3 that it is not", run: () => { if (h.rng.chance(1 / 3)) { later(h, 14); dearer(h, 0.08); h.say("🌊 The tunnel fills up in one night. Everybody got out. 14 weeks later, and 8% dearer.", "bad", megaStory(h.s, "The tunnel is a river", `Everybody is safe. ${h.e.name} says it had seen a little water, yes.`, 91)); } } },
    ] }) },
  bell: { fits: (_, q) => q.done > 2 && q.done < q.weeks * 0.7, show: (h) => ({
    icon: "warning", title: "It ticks", quiet: 0, text: "Under the ground lies a bomb from an old war, as big as a cow. A man with a stethoscope listens to it, and asks for silence.", options: [
      { label: "Everybody out, for as long as it takes", sub: weeks(3), run: () => { later(h, 3); h.say("💣 It is out, on a very slow truck. The man with the stethoscope gets a cake.", "good"); } },
      { label: "Work on the other side", sub: more(h, 0.03), run: () => dearer(h, 0.03) },
      { label: "It has been quiet for eighty years", sub: "1 in 5 that it has waited for you", run: () => { if (h.rng.chance(0.2)) { later(h, 12); dearer(h, 0.05); h.say("💣 It had not been quiet for long enough. Nobody is hurt. There is a lake now.", "bad", megaStory(h.s, "There is a lake now", `${h.e.name} knew that something was ticking. Everybody was at lunch, luckily.`, 90)); } } },
    ] }) },
  drawing: { fits: (_, q) => q.done > 3 && q.done < q.weeks * 0.8, show: (h) => ({
    icon: "ruler", title: "The two halves don't meet", quiet: 0, text: "One team worked in metres and the other one in feet. They found out when they wanted to shake hands.", options: [
      { label: "Break off the wrong half", sub: `${more(h, 0.04)}, and ${weeks(4)}`, run: () => { dearer(h, 0.04); later(h, 4); } },
      { label: "Put a bend in it", sub: "People will ask about it for a hundred years", cost: round(h.q.first * 0.02), run: () => { pay(h, round(h.q.first * 0.02)); h.say("📐 There is a bend in it. Architects come to look, and nod.", "neutral"); } },
      { label: "Let the drawers pay", sub: `1 in 2 that they do. If not: ${weeks(8)}`, run: () => { if (h.rng.chance(0.5)) h.say("📐 The people who drew it pay for all of it. They use metres now.", "good"); else { later(h, 8); h.say("📐 The judge asks what a foot is. 8 weeks later.", "bad"); } } },
    ] }) },
  heir: { fits: (p, q) => p.kind !== "isle" && q.done > 1 && q.done < q.weeks * 0.5, show: (h) => ({
    icon: "home", title: "One small house in the way", quiet: 1, text: "An old man lives in it, with eleven chickens. He says that he will not move. The chickens look like they agree.", options: [
      { label: "Lift the house, and put it down over there", sub: "With him in it. He waves from the window", cost: round(h.q.first * 0.01), run: () => { pay(h, round(h.q.first * 0.01)); h.say("🏡 The house moved four hundred metres. The chickens laid eleven eggs on the way.", "good"); } },
      { label: "Go around him", sub: weeks(3), run: () => { later(h, 3); h.say("🏡 On the map there is a small curve now. It is named after him.", "neutral"); } },
      { label: "A letter from a lawyer", sub: "2 in 5 that the whole country takes his side", run: () => { if (h.rng.chance(0.4)) { later(h, 9); h.say("🐔 Forty thousand people stand around the house, with chickens. 9 weeks later.", "bad"); } } },
    ] }) },
  paint: { fits: (_, q) => q.done > q.weeks * 0.6, show: (h) => ({
    icon: "palette", title: "What colour is it going to be?", quiet: 1, text: "Forty people have been in a room for three weeks. On the table lie nine hundred kinds of white.", options: [
      { label: "Let the children of the city choose", sub: "It becomes orange. People love it, and they work faster too", cost: round(h.q.first * 0.006), run: () => { pay(h, round(h.q.first * 0.006)); h.q.weeks = Math.max(h.q.done + 2, h.q.weeks - 1); h.say("🎨 It is orange, with a dinosaur on it. You can see it from very far.", "good"); } },
      { label: "White. The first one", sub: "Everybody goes home", run: () => undefined },
      { label: "Gold", sub: more(h, 0.05), run: () => { dearer(h, 0.05); h.say("🎨 It is gold. Pilots ask if it can be a little less gold.", "neutral"); } },
    ] }) },
  thirst: { fits: (_, q) => q.done > 3, show: (h) => ({
    icon: "sun", title: "Forty-six degrees in the shade", quiet: 0, text: "There is no shade. The steel is too hot to touch, and somebody baked an egg on a crane.", options: [
      { label: "Work at night, with lamps", sub: more(h, 0.025), run: () => { dearer(h, 0.025); h.say("🌙 They work under the moon, and sleep when the sun is up.", "good"); } },
      { label: "Wait until it is over", sub: weeks(4), run: () => later(h, 4) },
      { label: "Give everybody a hat", sub: "1 in 4 that a hat is not enough", run: () => { if (h.rng.chance(0.25)) { later(h, 8); pay(h, round(h.q.first * 0.02)); h.say("🥵 Two hundred people lie in the hospital. The minister stops the work for 8 weeks.", "bad"); } } },
    ] }) },
  copy: { fits: (_, q) => q.done > q.weeks * 0.35, show: (h) => ({
    icon: "camera", title: "Somebody builds the same thing", quiet: 2, text: `A sheikh saw ${megaTitle(h.p)} on television, and wants one too. A bit bigger, with a waterfall. He asks for your drawings.`, options: [
      { label: "Sell them to him", sub: `${fmtM(round(h.q.first * 0.035))}`, run: () => { const x = round(h.q.first * 0.035); post(h.e, [["cash", x], ["other_income", -x]], h.pnl); payTaxNow(h.e); h.say(`🗺️ He pays ${fmtM(x)}, and asks who draws waterfalls.`, "good"); } },
      { label: "Swap: drawings for his builders", sub: "They are 800, and they are fast. 3 weeks sooner", run: () => { h.q.weeks = Math.max(h.q.done + 2, h.q.weeks - 3); } },
      { label: "There is only one of these", sub: "He understands. He is building it anyway", run: () => undefined },
    ] }) },
  wedding: { fits: (_, q) => q.done > q.weeks * 0.3, show: (h) => ({
    icon: "heart", title: "She works on the crane, he works in the hole", quiet: 1, text: "They want to get married up there, on Saturday, with everybody. There are two thousand people on the list.", options: [
      { label: "Bring cake for two thousand", sub: "On Monday everybody works like never before: 2 weeks sooner", cost: round(h.q.first * 0.006), run: () => { pay(h, round(h.q.first * 0.006)); h.q.weeks = Math.max(h.q.done + 2, h.q.weeks - 2); h.say("💍 She said yes, at ninety metres. You could hear it down in the hole.", "good"); } },
      { label: "Give them the day off", sub: "They send you a photo", run: () => undefined },
      { label: "Saturday is a working day", sub: "Nobody is ill, says everybody who is ill", run: () => { later(h, 2); h.say("🤧 On Saturday 1,900 people have the flu. 2 weeks later.", "bad"); } },
    ] }) },
  sink: { fits: (p, q) => p.kind === "isle" && q.done > 4, show: (h) => ({
    icon: "chartDown", title: "It sinks", quiet: 0, text: "Four centimetres a month. That is not much for a boat, and rather a lot for an island.", options: [
      { label: "More sand on top", sub: more(h, 0.07), run: () => dearer(h, 0.07) },
      { label: "Poles down to the rock", sub: `${more(h, 0.04)}, and ${weeks(5)}`, run: () => { dearer(h, 0.04); later(h, 5); } },
      { label: "It will stop by itself", sub: "2 in 5 that it doesn't", run: () => { if (h.rng.chance(0.4)) { dearer(h, 0.13); later(h, 6); h.say("📉 It did not stop. 13% dearer, and 6 weeks later.", "bad"); } else h.say("📈 It stopped sinking, by itself.", "good"); } },
    ] }) },
  sand: { fits: (p, q) => p.kind === "isle" && q.id === "sand" && q.done > 2, show: (h) => ({
    icon: "shovel", title: "They want their sand back", quiet: 1, text: "A country across the water counted its beaches, and misses one. Its army has a boat.", options: [
      { label: "Pay for it, properly", sub: more(h, 0.06), run: () => dearer(h, 0.06) },
      { label: "Sand from further away", sub: weeks(7), run: () => later(h, 7) },
      { label: "Take it at night", sub: "Half a chance that they wait for you", run: () => { if (h.rng.chance(0.5)) { later(h, 12); pay(h, round(h.q.first * 0.04)); h.say("🚤 Their boat was waiting. 12 weeks, and a fine.", "bad", megaStory(h.s, "Who steals a beach?", `${h.e.name} does, says a country with one beach less.`, 86)); } } },
    ] }) },
  storm: { fits: (p, q) => p.kind === "isle" && !p.wall && q.done > 3, show: (h) => ({
    icon: "sea", title: "A wave took a piece of it", quiet: 0, text: "One night of storm, and the island is a street shorter. A crane now stands in the water, up to its knees.", options: [
      { label: "Put it back", sub: `${more(h, 0.03)}, and ${weeks(2)}`, run: () => { dearer(h, 0.03); later(h, 2); } },
      { label: "A wall against the sea", sub: `${more(h, 0.07)}. No storm will do this again`, run: () => { dearer(h, 0.07); h.p.wall = true; } },
      { label: "Call it a beach", sub: "Half a chance that the sea stops there", run: () => { if (h.rng.chance(0.5)) { later(h, 8); dearer(h, 0.03); h.say("🌊 The sea did not stop there. 8 weeks later.", "bad"); } else h.say("🏖️ Everybody loves the new beach.", "good"); } },
    ] }) },
  film: { fits: (_, q) => q.done > 4, show: (h) => ({
    icon: "camera", title: "They want to blow it up", quiet: 1, text: "Only for a film. The hero drives through your building site on a horse, and everything behind him explodes.", options: [
      { label: "Let them", sub: `You get ${fmtM(40_000_000_00)}, and lose 2 weeks`, run: () => { post(h.e, [["cash", 40_000_000_00], ["other_income", -40_000_000_00]], h.pnl); payTaxNow(h.e); later(h, 2); h.say("🎬 The horse was very professional.", "good"); } },
      { label: "Only on Sundays", sub: `You get ${fmtM(12_000_000_00)}`, run: () => { post(h.e, [["cash", 12_000_000_00], ["other_income", -12_000_000_00]], h.pnl); payTaxNow(h.e); } },
      { label: "No horses", sub: "Nothing changes", run: () => undefined },
    ] }) },
  noise: { fits: (p, q) => p.kind === "space" && q.id !== "ground", show: (h) => ({
    icon: "megaphone", title: "Every window for 30 kilometres", quiet: 0, text: "They tested an engine for nine seconds. Eleven hundred windows broke, and one wedding cake.", options: [
      { label: "New windows for everybody", sub: "And a new cake", cost: round(h.q.first * 0.012), run: () => { pay(h, round(h.q.first * 0.012)); h.say("🪟 The new windows are better than the old ones.", "good"); } },
      { label: "Only test in the morning", sub: weeks(4), run: () => later(h, 4) },
      { label: "It was thunder", sub: "2 in 5 that nobody believes it", run: () => { if (h.rng.chance(0.4)) { pay(h, round(h.q.first * 0.03)); later(h, 4); h.say("⛈️ It was a clear day. A fine, and 4 weeks later.", "bad"); } } },
    ] }) },
  hair: { fits: (_, q) => (q.id === "rocket" || q.id === "big") && q.done > q.weeks * 0.35, show: (h) => ({
    icon: "warning", title: "A crack as thin as a hair", quiet: 0, text: "Somebody found it in the engine, with a lamp, on a Friday. It is probably nothing, says everybody who wants to go home.", options: [
      { label: "Make a new engine", sub: `${more(h, 0.05)}, and ${weeks(3)}`, run: () => { dearer(h, 0.05); later(h, 3); } },
      { label: "Weld it", sub: "1 in 4 that it explodes in the test", run: () => { if (h.rng.chance(0.25)) { dearer(h, 0.12); later(h, 9); h.say("💥 The engine explodes in the test. Nobody is hurt. 12% dearer, and 9 weeks later.", "bad", megaStory(h.s, "A very loud Tuesday", `The new engine of ${h.e.name} explodes on the test stand. It had been welded on Monday.`, 90, "💥")); } else h.say("🔥 It holds. The welder gets a very good bottle.", "good"); } },
      { label: "Look again on Monday", sub: weeks(2), run: () => { later(h, 2); if (h.rng.chance(0.4)) { dearer(h, 0.05); h.say("🔦 It was longer than they thought. 5% dearer.", "bad"); } } },
    ] }) },
  grant: { fits: (p, q, m) => p.kind === "rail" && !p.grant && q.done < q.weeks * 0.6, show: (h) => {
    const x = Math.round(h.q.first * 0.2);
    return { icon: "handshake", title: "Three ministers want to pay a part", quiet: 1, text: "Less planes, says the first. More tourists, says the second. The third only wants to be in the picture.", options: [
      { label: `Take ${fmtM(x)}`, sub: "Your tickets stay cheap for four years", run: () => { post(h.e, [["cash", x], ["fixed_assets", -x]]); h.p.paid -= x; h.q.paid -= x; h.q.cost -= x; h.p.grant = h.s.week + 208; h.p.fare = "low"; h.say(`🏛️ Three countries pay ${fmtM(x)} of your railway.`, "good"); } },
      { label: `Take ${fmtM(x * 0.35)}, and no promises`, sub: "They want their names on the first train", run: () => { const y = Math.round(x * 0.35); post(h.e, [["cash", y], ["fixed_assets", -y]]); h.p.paid -= y; h.q.paid -= y; h.q.cost -= y; h.p.grant = 1; } },
      { label: "It is my railway", sub: "Nothing changes", run: () => { h.p.grant = 1; } },
    ] };
  } },
  early: { fits: (p, q) => p.kind === "isle" && p.style !== "homes" && (q.id === "east" || q.id === "west") && q.done > 1, show: (h) => {
    const x = Math.round(h.q.first * 0.16);
    return { icon: "key", title: "Somebody wants a whole street", quiet: 1, text: "It is still sand and strings between sticks. They want to buy it today, all of it, and they brought a suitcase.", options: [
      { label: `Sell it for ${fmtM(x)}`, sub: "The island earns 9% less, for good", run: () => { post(h.e, [["cash", x], ["other_income", -x]], h.pnl); payTaxNow(h.e); h.p.less = Math.min(0.25, (h.p.less ?? 0) + 0.09); } },
      { label: "Everything stays yours", sub: "They take the suitcase home", run: () => undefined },
    ] };
  } },
  faster: { fits: (_, q) => q.done > 3 && q.done < q.weeks * 0.5, show: (h) => ({
    icon: "clock", title: "They can go faster", quiet: 2, text: "Lamps on poles, soup at midnight, and nobody sleeps. The builder says he has done it before.", options: [
      { label: "Day and night", sub: `${more(h, 0.07)}, and 6 weeks earlier`, run: () => { dearer(h, 0.07); later(h, -6); } },
      { label: "Only the weekends", sub: `${more(h, 0.03)}, and 2 weeks earlier`, run: () => { dearer(h, 0.03); later(h, -2); } },
      { label: "Let them sleep", sub: "Nothing changes", run: () => undefined },
    ] }) },
  song: { fits: (_, q) => q.done > q.weeks * 0.6, show: (h) => ({
    icon: "cake", title: "How do you open it?", quiet: 1, text: `${partName(h.p.kind, h.q.id)} is nearly ready. Somebody has to plan the party, and everybody has an idea.`, options: [
      { label: "The largest party of the year", sub: "Fireworks, and a singer everybody knows", cost: 60_000_000_00, run: () => { pay(h, 60_000_000_00); h.say("🎆 They sold out in four minutes.", "good", megaStory(h.s, "Everybody wants to be there", `${h.e.name} opens ${megaTitle(h.p)} with a party for two hundred thousand people.`, 80)); } },
      { label: "A ribbon and a brass band", sub: "As it should be", cost: 2_000_000_00, run: () => pay(h, 2_000_000_00) },
      { label: "Just open the door", sub: "Nobody knows how to clap for that", run: () => undefined },
    ] }) },
};
const KINDS = Object.keys(ASKS) as MegaAskKind[];
/** Told once in a game. */
const ONCE: MegaAskKind[] = ["grant", "film", "sand", "song", "noise"];

function here(s: GameState, say: Say, pnl?: Pnl): Here | null {
  const m = s.mega, e = m && s.entities[m.companyId], x = m?.ask, p = x && projectOf(s, x.on), q = p && inWork(p).find((y) => y.id === x!.part);
  return m && e && x && p && q ? { s, m, e, x, p, q, say, pnl, rng: Rng.fromSeed(s.seed, `megaanswer:${x.kind}:${x.week}`) } : null;
}
/** The question of this week, or null. */
export function megaMoment(s: GameState): (Dilemma & { until: number }) | null { const h = here(s, () => undefined); return h && { ...ASKS[h.x.kind].show(h), until: h.x.until }; }
/** A cheap builder calls more often. */
function settle(m: MegaState, week: number, rng: Rng): void {
  delete m.ask; const works = m.projects.flatMap(inWork), cheap = works.some((q) => q.builder === "cheap"), best = works.length > 0 && works.every((q) => q.builder === "best");
  m.nextAsk = week + rng.int(cheap ? 4 : best ? 8 : 5, cheap ? 8 : best ? 14 : 11);
}
export function answerMega(s: GameState, m: MegaState, e: Entity, pick: number, say: Say): string | null {
  const h = here(s, say), o = h && ASKS[h.x.kind].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.cost && e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(m, s.week, h.rng);
  return null;
}
/** Once a week: a new question now and then, and who answers when you don't. */
export function runMegaAsks(s: GameState, m: MegaState, e: Entity, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `megaasks:${s.week}`);
  if (m.ask) {
    const h = here(s, say, pnl);
    if (!h) settle(m, s.week, rng);
    else if (s.week >= h.x.until) {
      const d = ASKS[h.x.kind].show(h), can = (i: number) => { const o = d.options[i]; return !!o && (o.cost ?? 0) <= Math.min(e.ledger.cash, groupMoney(s) * 0.2); }, i = m.boss && can(d.quiet) ? d.quiet : [2, 1, 0].find(can) ?? -1;
      if (i >= 0) { say(`🏗️ ${m.boss ? `${m.boss.name} decides` : "Nobody decided"}: ${d.options[i]!.label.toLowerCase()}.`, "neutral"); d.options[i]!.run(); }
      settle(m, s.week, rng);
    }
    return;
  }
  if (s.week < m.nextAsk) return;
  const cans = m.projects.flatMap((p) => inWork(p).filter((q) => !q.paused && !q.dry).flatMap((q) => KINDS.filter((k) => ASKS[k].fits(p, q, m) && m.lastAsk !== k && !(m.asked ?? []).includes(`${k}:${p.kind}`) && !(m.asked ?? []).includes(`${k}:${q.id}`)).map((k) => ({ k, p, q }))));
  if (!cans.length) { m.nextAsk = s.week + 2; return; }
  const x = rng.pick(cans);
  m.ask = { kind: x.k, week: s.week, until: s.week + WEEKS, on: x.p.kind, part: x.q.id }; m.lastAsk = x.k;
  // The same thing never happens twice to one part, and some things only once.
  m.asked = [...(m.asked ?? []), ONCE.includes(x.k) ? `${x.k}:${x.p.kind}` : `${x.k}:${x.q.id}`];
}
export const megaAskWhere = (s: GameState): string | undefined => { const x = s.mega?.ask; return x && `${MEGA[x.on].own}: ${partName(x.on, x.part).toLowerCase()}`; };
/** Everything that can come up here, to check it. */
export { ASKS as MEGA_ASKS };
