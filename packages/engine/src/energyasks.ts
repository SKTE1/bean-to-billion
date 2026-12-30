import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupMoney } from "./groupCash";
import { payTaxNow } from "./finance";
import { ENERGY_FIRMS, PLANTS, oilPrice } from "./energydata";
import { energyStory, type EnergyState, type Pnl } from "./energy";
import { blockName, blockWorth, placeOf, spill, type Block } from "./oil";
import type { Plant } from "./plants";
import { clamp, fmtM } from "./sisters";
import { CITIES } from "./data/cities";
import { notLately, noteAsked, type Dilemma } from "./moments";
import type { Say } from "./features";
import type { Entity, GameState } from "./types";

/** What comes up in the energy company. */
export type EnergyAskKind = "leak" | "climb" | "storm" | "winter" | "birds" | "village" | "crack" | "half" | "steam" | "hack" | "school" | "whales" | "wreck" | "straw" | "sheep" | "still_air" | "jelly" | "prize" | "letter";
export interface EnergyAsk { kind: EnergyAskKind; week: number; until: number; /** The field or the plant it is about. */ id?: string }
const WEEKS = 4;

interface Here { s: GameState; a: EnergyState; e: Entity; x: EnergyAsk; rng: Rng; say: Say; pnl?: Pnl }
const round = (x: Cents) => Math.max(100_000_00, Math.round(x / 100_000_00) * 100_000_00);
const pay = (h: Here, cost: Cents) => { if (cost > 0) expense(h.e, "fees", cost, h.pnl); };
const like = (h: Here, x: number) => { h.a.image = clamp(h.a.image + x, 0, 1); };
const pumping = (a: EnergyState): Block[] => a.blocks.filter((b) => b.state === "pumping" && b.shut === undefined && !b.rest);
const working = (s: GameState, a: EnergyState, kind?: Plant["kind"]): Plant[] => a.plants.filter((p) => p.ready <= s.week && p.shut === undefined && (!kind || p.kind === kind));
const field = (h: Here): Block => h.a.blocks.find((b) => b.id === h.x.id)!;
const plant = (h: Here): Plant => h.a.plants.find((p) => p.id === h.x.id)!;
const weekOf = (b: Block): Cents => Math.max(0, b.last?.sales ?? 0);
const n = (x: number) => Math.round(x).toLocaleString("en-US");

const ASKS: Record<EnergyAskKind, { about: (s: GameState, a: EnergyState) => string[]; show: (h: Here) => Dilemma }> = {
  leak: { about: (_, a) => pumping(a).map((b) => b.id), show: (h) => {
    const b = field(h), cost = round(weekOf(b) * 0.6);
    return { icon: "drop", title: `Bubbles at ${blockName(b)}`, text: `A diver saw a thin line of them next to the pipe. It may be nothing. It has been nothing before.`, quiet: 0, options: [
      { label: "Stop and repair it", sub: "Nothing comes up for 3 weeks", cost, run: () => { pay(h, cost); b.shut = h.s.week + 3; h.say(`🔧 ${blockName(b)} stands still for a repair.`, "neutral"); } },
      { label: "Watch it with a camera", sub: "1 in 5 that it breaks", run: () => { if (h.rng.chance(0.2)) spill(h.s, h.a, h.e, b, 0.8, h.say, h.pnl); else h.say("📷 The bubbles stopped by themselves.", "good"); } },
      { label: "Nobody saw anything", sub: "The diver did. 2 in 5 that it breaks, and then everybody knows", run: () => { if (h.rng.chance(0.4)) { spill(h.s, h.a, h.e, b, 1.4, h.say, h.pnl); like(h, -0.05); } } }] };
  } },
  climb: { about: (_, a) => (a.image < 0.5 ? pumping(a).map((b) => b.id) : []), show: (h) => {
    const b = field(h), cost = round(2e9 + weekOf(b) * 0.4);
    return { icon: "flag", title: `Six people hang from ${blockName(b)}`, text: `They climbed the platform at night, with a banner of forty metres. They brought sandwiches for a week.`, quiet: 0, options: [
      { label: "Send tea, and talk", sub: "The platform stands still for 2 weeks. People like you for it", run: () => { b.shut = h.s.week + 2; like(h, 0.03); h.say("🍵 The climbers come down, and shake hands.", "good"); } },
      { label: "Promise money for the sea", sub: "They come down today, and tell everybody", cost, run: () => { pay(h, cost); like(h, 0.05); } },
      { label: "Call the police", sub: "Down in an hour. The pictures go around the world", run: () => { like(h, -0.07); h.say(`🚁 The pictures of ${blockName(b)} go around the world.`, "bad"); } }] };
  } },
  storm: { about: (_, a) => pumping(a).filter((b) => b.ground !== "desert").map((b) => b.id), show: (h) => {
    const b = field(h), risk = b.ground === "ice" ? 0.3 : 0.22, cost = round(b.paid * 0.05);
    return { icon: "cloud", title: `A storm heads for ${blockName(b)}`, text: `Waves of eighteen metres by Thursday, says the weather service. Two hundred people sleep on that platform.`, quiet: 0, options: [
      { label: "Bring everybody home", sub: "Nothing comes up for 2 weeks", run: () => { b.shut = h.s.week + 2; h.say(`🚁 Everybody is home from ${blockName(b)}.`, "neutral"); } },
      { label: "Half of them stay", sub: `1 in ${Math.round(1 / (risk / 2))} that it costs ${fmtM(cost)} of steel`, run: () => { if (h.rng.chance(risk / 2)) { pay(h, Math.min(cost, Math.max(0, h.e.ledger.cash))); b.shut = h.s.week + 5; h.say(`🌊 The storm breaks half of ${blockName(b)}. Everybody is safe.`, "bad"); } } },
      { label: "Keep pumping", sub: `1 in ${Math.round(1 / risk)} that it goes wrong, and then it goes very wrong`, run: () => { if (h.rng.chance(risk)) { pay(h, Math.min(cost, Math.max(0, h.e.ledger.cash))); like(h, -0.12); b.shut = h.s.week + 9; h.say(`🌊 ${blockName(b)} is hit with everybody on board. Eleven people are hurt.`, "bad", energyStory(h.s, `They knew the storm was coming`, `${h.e.name} kept pumping at ${blockName(b)}. Eleven people are in hospital.`, 93)); } } }] };
  } },
  winter: { about: (s, a) => (working(s, a).length && a.cheap === undefined && (oilPrice(s) > 1.15 || (s.week % 52 > 40 || s.week % 52 < 8)) ? ["winter"] : []), show: (h) => {
    const w = working(h.s, h.a).reduce((x, p) => x + Math.max(0, p.last?.sales ?? 0), 0);
    return { icon: "snow", title: "A cold winter, a high bill", text: "Ministers call. People heat one room and wear two coats. They ask you to be the first.", quiet: 1, options: [
      { label: "Cheap power until spring", sub: `A third less for 12 weeks, about ${fmtM(w * 0.3)} a week. Nobody forgets it`, run: () => { h.a.cheap = h.s.week + 12; like(h, 0.09); h.say(`🧣 ${h.e.name} makes power a third cheaper this winter.`, "good", energyStory(h.s, "Warm houses", `${h.e.name} makes power a third cheaper until spring. The others look at their shoes.`, 82)); } },
      { label: "Only for who needs it most", sub: "It costs a week of power", cost: round(w), run: () => { pay(h, round(w)); like(h, 0.03); } },
      { label: "A price is a price", sub: "They will remember that too", run: () => { like(h, -0.05); } }] };
  } },
  birds: { about: (s, a) => working(s, a, "wind").map((p) => p.id), show: (h) => {
    const p = plant(h), cost = round(p.paid * 0.012);
    return { icon: "wind", title: `Forty thousand storks`, text: `They fly right through your windmills near ${CITIES[p.city].name}, twice a year, and have done so for ten thousand years.`, quiet: 0, options: [
      { label: "Stop when they pass", sub: "The park stands still for 4 weeks", run: () => { p.shut = h.s.week + 4; like(h, 0.03); } },
      { label: "Radar that sees them", sub: "Only the right windmill stops, for a minute", cost, run: () => { pay(h, cost); like(h, 0.05); h.say("🦩 The storks pass, and one windmill at a time waits for them.", "good"); } },
      { label: "They will learn", sub: "They won't", run: () => { like(h, -0.06); } }] };
  } },
  village: { about: (s, a) => a.plants.filter((p) => p.kind !== "atom" && s.week - p.since < 60).map((p) => p.id), show: (h) => {
    const p = plant(h), cost = round(p.paid * 0.03), what = p.kind === "sun" ? "a sea of black glass" : "a forest of windmills";
    return { icon: "home", title: "The village looks out on it", text: `Ninety families near ${CITIES[p.city].name} woke up next to ${what}. They have a lawyer and a very good baker.`, quiet: 0, options: [
      { label: "Give them a part of it", sub: "Their power is free from now on", cost, run: () => { pay(h, cost); like(h, 0.05); h.say("🏡 The village paints one of them in its own colours.", "good"); } },
      { label: "A party with cake", sub: "Half of them come", cost: round(cost * 0.08), run: () => { pay(h, round(cost * 0.08)); like(h, 0.01); } },
      { label: "Let the judge decide", sub: "2 in 5 that you have to pay twice as much", run: () => { if (h.rng.chance(0.4)) { const x = Math.min(cost * 2, Math.max(0, h.e.ledger.cash)); pay(h, x); h.say(`⚖️ The village wins: ${fmtM(x)}.`, "bad"); } like(h, -0.03); } }] };
  } },
  crack: { about: (s, a) => a.plants.filter((p) => p.kind === "atom" && p.ready > s.week && s.week - p.since > 12 && p.ready - s.week > 4).map((p) => p.id), show: (h) => {
    const p = plant(h), cost = round(p.paid * 0.07);
    return { icon: "warning", title: `The concrete is not right`, text: `Somebody in ${CITIES[p.city].name} tapped on a wall of two metres thick, and it sounded wrong. The builders say it always sounds like that.`, quiet: 0, options: [
      { label: "Break it down, pour it again", sub: "14 weeks later than planned", cost, run: () => { pay(h, cost); p.ready += 14; p.late = (p.late ?? 0) + 14; h.say(`🚧 The plant in ${CITIES[p.city].name} is 14 weeks later.`, "neutral"); } },
      { label: "Two shifts, day and night", sub: "Only 3 weeks later, for nearly three times the money", cost: round(cost * 2.7), run: () => { pay(h, round(cost * 2.7)); p.ready += 3; p.late = (p.late ?? 0) + 3; } },
      { label: "It always sounds like that", sub: "1 in 3 that the inspectors close it later, for 40 weeks", run: () => { if (h.rng.chance(1 / 3)) { p.ready += 40; p.late = (p.late ?? 0) + 40; like(h, -0.1); h.say(`🚨 Inspectors stop the plant in ${CITIES[p.city].name}: 40 weeks later.`, "bad", energyStory(h.s, "It did not always sound like that", `Inspectors close the building site of ${h.e.name} in ${CITIES[p.city].name}.`, 90)); } } }] };
  } },
  half: { about: (_, a) => a.blocks.filter((b) => (b.state === "found" || b.state === "building") && b.share === 1).map((b) => b.id), show: (h) => {
    const b = field(h), firm = ENERGY_FIRMS[h.rng.int(0, 4)]!, worth = b.state === "found" ? blockWorth(h.s, b) / 0.62 : blockWorth(h.s, b), price = Math.round(worth * 0.5 * 1.12);
    return { icon: "handshake", title: `${firm.name} wants half`, text: `Half of ${blockName(b)}, for half of what it costs and a little more. Their boss flew in to say it.`, quiet: 1, options: [
      { label: "Half is enough", sub: `You get ${fmtM(price)} now, and half of the oil`, off: price <= 0, run: () => { const paid = Math.round(b.paid / 2); post(h.e, [["cash", price], ["fixed_assets", -paid], ["other_income", paid - price]], h.pnl); payTaxNow(h.e); b.paid -= paid; b.share = 0.5; h.say(`🤝 ${firm.name} owns half of ${blockName(b)} from now on.`, "neutral"); } },
      { label: "It is all mine", sub: "All of the oil, and all of the risk", run: () => undefined }] };
  } },
  steam: { about: (_, a) => a.blocks.filter((b) => b.state === "pumping" && b.left! < b.size! * 0.45 && b.left! > b.size! * 0.12 && b.k < 9).map((b) => b.id), show: (h) => {
    const b = field(h), more = Math.round(b.size! * 0.12), cost = round(b.paid * 0.09);
    return { icon: "fire", title: `There is more in ${blockName(b)}`, text: `An engineer wants to push hot steam into the ground. It worked twice, and once the ground pushed back.`, quiet: 1, options: [
      { label: "Push", sub: `3 in 4 that ${n(more * b.share)} million barrels more come up`, cost, run: () => { pay(h, cost); if (h.rng.chance(0.75)) { b.left = b.left! + more; b.size = Math.max(b.size!, b.left); h.say(`♨️ ${n(more * b.share)} million barrels more at ${blockName(b)}.`, "good"); } else h.say(`♨️ The steam comes out somewhere else at ${blockName(b)}.`, "bad"); } },
      { label: "Leave it there", sub: "What is easy comes up anyway", run: () => undefined }] };
  } },
  hack: { about: (s, a) => (pumping(a).length + working(s, a).length > 2 ? ["hack"] : []), show: (h) => {
    const w = Math.max(0, h.a.history.at(-1)?.sales ?? 0), ask = round(w * 0.5);
    return { icon: "lock", title: "All screens are pink", text: `Somebody is inside your computers. They want ${fmtM(ask)}, and they say please.`, quiet: 1, options: [
      { label: "Pay them", sub: "1 in 4 that they come back for more", cost: ask, run: () => { pay(h, ask); if (h.rng.chance(0.25)) { const x = Math.min(ask, Math.max(0, h.e.ledger.cash)); pay(h, x); h.say(`💻 They came back, and took ${fmtM(x)} more.`, "bad"); } } },
      { label: "Pull the plug and clean up", sub: "Your largest field or plant stands still for 2 weeks", run: () => { const b = pumping(h.a).sort((x, y) => weekOf(y) - weekOf(x))[0], p = working(h.s, h.a).sort((x, y) => (y.last?.sales ?? 0) - (x.last?.sales ?? 0))[0]; if (b) b.shut = h.s.week + 2; else if (p) p.shut = h.s.week + 2; h.say("💻 The screens are white again.", "neutral"); } }] };
  } },
  whales: { about: (_, a) => pumping(a).filter((b) => b.ground !== "desert").map((b) => b.id), show: (h) => {
    const b = field(h), cost = round(b.paid * 0.02);
    return { icon: "wave", title: `Whales under ${blockName(b)}`, text: "A mother and a child. They came for the quiet. They will be disappointed.", quiet: 0, options: [
      { label: "Be quiet for 3 weeks", sub: "Nothing comes up. People like you for it", run: () => { b.shut = h.s.week + 3; like(h, 0.045); h.say(`🐋 It is quiet at ${blockName(b)}. The little one waved, says the cook.`, "good"); } },
      { label: "A curtain of bubbles", sub: "They hear nothing, and you go on", cost, run: () => { pay(h, cost); like(h, 0.035); } },
      { label: "The sea is big enough", sub: "There is a boat with cameras next to them", run: () => { like(h, -0.06); } }] };
  } },
  wreck: { about: (_, a) => pumping(a).filter((b) => b.ground !== "desert").map((b) => b.id), show: (h) => {
    const b = field(h), sum = round(2e9 + b.paid * 0.015), cost = round(b.paid * 0.012);
    return { icon: "anchor", title: "There is a ship below us", text: `Three hundred years old, with its cups still on the table. It lies exactly where ${blockName(b)} wants its next pipe.`, quiet: 1, options: [
      { label: "Bring it up, piece by piece", sub: `Nothing comes up for 4 weeks. 1 in 2 that there is ${fmtM(sum)} of silver in it`, run: () => { b.shut = h.s.week + 4; like(h, 0.04); if (h.rng.chance(0.5)) { post(h.e, [["cash", sum], ["other_income", -sum]], h.pnl); h.say(`🏺 Silver, in every cabin: ${fmtM(sum)}. The cups go to a museum.`, "good"); } else h.say("🏺 It carried onions. A museum is very happy with them.", "neutral"); } },
      { label: "Lay the pipe around it", sub: "The captain can stay where he is", cost, run: () => { pay(h, cost); like(h, 0.01); } },
      { label: "What ship?", sub: "1 in 3 that somebody saw it", run: () => { if (h.rng.chance(1 / 3)) { like(h, -0.09); h.say("🏺 The diver has made a very good drawing of the ship. Before and after.", "bad"); } } }] };
  } },
  straw: { about: (_, a) => pumping(a).filter((b) => (b.left ?? 0) > 5).map((b) => b.id), show: (h) => {
    const b = field(h), lost = b.left! * 0.07, sum = round(weekOf(b) * 5), cost = round(weekOf(b) * 0.8);
    return { icon: "drill", title: "Somebody drinks from your glass", text: `The neighbours of ${blockName(b)} drill at an angle. A very long angle. It ends under your feet.`, quiet: 0, options: [
      { label: "Go to the judge", sub: `3 in 5 that they pay ${fmtM(sum)}. If not, they drink on`, cost, run: () => { pay(h, cost); if (h.rng.chance(0.6)) { post(h.e, [["cash", sum], ["other_income", -sum]], h.pnl); h.say(`⚖️ The neighbours of ${blockName(b)} pay ${fmtM(sum)}, and drill straight from now on.`, "good"); } else { b.left = b.left! - lost; h.say("⚖️ The judge says that oil has no borders.", "bad"); } } },
      { label: "Drill at an angle too", sub: "1 in 2 that you get back twice what they took. People find it childish", run: () => { like(h, -0.03); if (h.rng.chance(0.5)) { b.left = b.left! + lost * 2; h.say(`🥤 ${blockName(b)} has a very long straw now.`, "good"); } else b.left = b.left! - lost; } },
      { label: "There is enough for two", sub: `${n(lost * b.share)} million barrels are gone`, run: () => { b.left = b.left! - lost; } }] };
  } },
  sheep: { about: (s, a) => working(s, a, "sun").map((p) => p.id), show: (h) => {
    const p = plant(h), cost = round(p.paid * 0.004);
    return { icon: "leaf", title: "The grass wins", text: `It grew over the panels near ${CITIES[p.city].name}. A farmer knows somebody who eats grass. He knows four hundred of them.`, quiet: 0, options: [
      { label: "Hire the sheep", sub: "People come to look at them on Sundays", cost, run: () => { pay(h, cost); like(h, 0.035); h.say(`🐑 Four hundred sheep work for ${h.e.name} now. They start early.`, "good"); } },
      { label: "Robots that mow", sub: "Faster, and nobody gives them a name", cost: round(cost * 3), run: () => { pay(h, round(cost * 3)); like(h, 0.01); } },
      { label: "Wait for winter", sub: "The park stands in the shade for 5 weeks", run: () => { p.shut = h.s.week + 5; } }] };
  } },
  still_air: { about: (s, a) => (working(s, a, "wind").length ? working(s, a, "wind").map((p) => p.id) : []), show: (h) => {
    const p = plant(h), w = Math.max(0, p.last?.sales ?? 0), cost = round(w * 2);
    return { icon: "wind", title: "No wind, not even a little", text: `For nine days now. A flag near ${CITIES[p.city].name} fell asleep, and your customers want to cook.`, quiet: 0, options: [
      { label: "Buy power from the others", sub: "Everybody cooks. The others smile", cost, run: () => pay(h, cost) },
      { label: "Ask people to wash at night", sub: "2 in 3 that they do it, and are proud of it", run: () => { if (h.rng.chance(2 / 3)) { like(h, 0.03); h.say("🌙 Half a million washing machines run at midnight. It works.", "good"); } else { like(h, -0.03); pay(h, Math.min(cost, Math.max(0, h.e.ledger.cash))); h.say("🌙 They did it all at one minute past midnight. The lights went out.", "bad"); } } },
      { label: "Start the old diesel engines", sub: "It works, and everybody can see it", run: () => { like(h, -0.055); } }] };
  } },
  jelly: { about: (s, a) => working(s, a, "atom").map((p) => p.id), show: (h) => {
    const p = plant(h), cost = round(Math.max(0, p.last?.sales ?? 0) * 0.9);
    return { icon: "wave", title: "Eleven tons of jellyfish", text: `They swam into the pipe that keeps the plant in ${CITIES[p.city].name} cool. They mean no harm. They have no brain.`, quiet: 0, options: [
      { label: "Switch it off and clean the pipe", sub: "The plant stands still for 2 weeks", run: () => { p.shut = h.s.week + 2; h.say(`🪼 ${CITIES[p.city].name} switches to safe, and cleans.`, "neutral"); } },
      { label: "Nets, boats and forty divers", sub: "It keeps running", cost, run: () => { pay(h, cost); like(h, 0.01); } },
      { label: "Run it a bit warmer", sub: "1 in 7 that the inspectors close it for 12 weeks", run: () => { if (h.rng.chance(1 / 7)) { p.shut = h.s.week + 12; like(h, -0.13); h.say(`🚨 The inspectors have a thermometer too. The plant in ${CITIES[p.city].name} is closed for 12 weeks.`, "bad", energyStory(h.s, "A bit warmer", `${h.e.name} kept a nuclear plant running with jellyfish in the pipe. The inspectors did not laugh.`, 91)); } } }] };
  } },
  prize: { about: (_, a) => (a.image < 0.48 && pumping(a).length ? ["prize"] : []), show: (h) => {
    const cost = round(clamp((h.a.history.at(-1)?.sales ?? 0) * 0.12, 2e9, 6e10));
    return { icon: "trophy", title: "You won: dirtiest company of the year", text: "It is a small statue of a sad fish. They hand it over on Friday, live on TV, and there is a chair with your name on it.", quiet: 2, options: [
      { label: "Go, and take it with a smile", sub: "1 in 2 that people like you for it", run: () => { if (h.rng.chance(0.5)) { like(h, 0.06); h.say("🏆 You promised the fish that you will do better. It was the best speech of the evening.", "good"); } else { like(h, -0.03); h.say("🏆 You dropped the fish.", "bad"); } } },
      { label: "Bring a million trees along", sub: "It is not cheap, and it is not nothing", cost, run: () => { pay(h, cost); like(h, 0.075); h.say(`🌳 ${h.e.name} plants a million trees. The fish looks a bit less sad.`, "good"); } },
      { label: "Leave the chair empty", sub: "They put the fish on it", run: () => { like(h, -0.02); } }] };
  } },
  letter: { about: (_, a) => (pumping(a).length || a.plants.length ? ["letter"] : []), show: (h) => {
    const cost = round(clamp((h.a.history.at(-1)?.sales ?? 0) * 0.05, 1e9, 2e10));
    return { icon: "mail", title: "\"Dear boss, why is the sky brown?\"", text: "Written with a green pencil by somebody who is nine. The teacher made a copy for the newspaper.", quiet: 0, options: [
      { label: "Write back yourself, with a pencil", sub: "It takes an evening", run: () => { like(h, 0.02); h.say("✏️ Your letter hangs in the classroom. There are two mistakes in it, in red.", "good"); } },
      { label: "Build a windmill at her school", sub: "She gets to switch it on", cost, run: () => { pay(h, cost); like(h, 0.045); } },
      { label: "Let somebody answer it", sub: "1 in 2 that they send the letter for investors", run: () => { if (h.rng.chance(0.5)) { like(h, -0.035); h.say("✏️ She got eleven pages about growth. She read them out loud, on TV.", "bad"); } } }] };
  } },
  school: { about: (_, a) => (a.dry + a.found > 1 ? ["school"] : []), show: (h) => {
    const cost = 25_000_000_00;
    return { icon: "book", title: "A school for people who drill", text: "The best ones retire next year, and their children want to be singers. A university offers a building.", quiet: 2, options: [
      { label: "Pay for it, with your name on it", sub: "People like it", cost, run: () => { pay(h, cost); like(h, 0.03); } },
      { label: "Teach wind and sun there", sub: "People like it a lot", cost: cost * 2, run: () => { pay(h, cost * 2); like(h, 0.06); } },
      { label: "Let them sing", sub: "Nothing changes", run: () => undefined }] };
  } },
};
const KINDS = Object.keys(ASKS) as EnergyAskKind[];

function here(s: GameState, say: Say, pnl?: Pnl): Here | null {
  const a = s.energy, e = a && s.entities[a.companyId], x = a?.ask;
  return a && e && x && (ASKS[x.kind].about(s, a).includes(x.id ?? "") || ["winter", "climb", "village"].includes(x.kind) && (x.id === "winter" || a.blocks.some((b) => b.id === x.id) || a.plants.some((p) => p.id === x.id))) ? { s, a, e, x, say, pnl, rng: Rng.fromSeed(s.seed, `energyanswer:${x.kind}:${x.week}`) } : null;
}
/** The question of this week, or null. */
export function energyMoment(s: GameState): (Dilemma & { until: number }) | null { const h = here(s, () => undefined); return h && { ...ASKS[h.x.kind].show(h), until: h.x.until }; }
function settle(a: EnergyState, week: number, rng: Rng): void { delete a.ask; a.nextAsk = week + rng.int(6, 12); }
export function answerEnergy(s: GameState, a: EnergyState, e: Entity, pick: number, say: Say): string | null {
  const h = here(s, say), o = h && ASKS[h.x.kind].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.off) return `${o.sub}.`;
  if (o.cost && e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(a, s.week, h.rng);
  return null;
}
/** Once a week: a new question now and then, and the boss who answers when you don't. */
export function runEnergyAsks(s: GameState, a: EnergyState, e: Entity, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `energyasks:${s.week}`);
  if (a.cheap !== undefined && a.cheap <= s.week) delete a.cheap;
  if (a.ask) {
    const h = here(s, say, pnl);
    if (!h) settle(a, s.week, rng);
    else if (s.week >= h.x.until) {
      const m = ASKS[h.x.kind].show(h), can = (i: number) => { const o = m.options[i]; return !!o && !o.off && (o.cost ?? 0) <= Math.min(e.ledger.cash, groupMoney(s) * 0.1); }, i = a.boss && can(m.quiet) ? m.quiet : [2, 1, 0].find(can) ?? -1;
      if (i >= 0) { say(`⚡ ${a.boss ? `${a.boss.name} decides` : "Nobody decided"}: ${m.options[i]!.label.toLowerCase()}.`, "neutral"); m.options[i]!.run(); }
      settle(a, s.week, rng);
    }
    return;
  }
  if (s.week < a.nextAsk) return;
  const cans = KINDS.flatMap((k) => { const about = ASKS[k].about(s, a); return about.length ? [{ k, id: rng.pick(about) }] : []; }), open = notLately(cans, a.had);
  // A plant that is being built for years has the most to say.
  const late = open.find((x) => x.k === "crack"), x = late && rng.chance(0.5) ? late : open.length ? rng.pick(open) : undefined;
  if (!x) { a.nextAsk = s.week + 4; return; }
  a.ask = { kind: x.k, week: s.week, until: s.week + WEEKS, id: x.id }; a.had = noteAsked(a.had, x.k);
}
export const askWhere = (s: GameState): string | undefined => { const x = s.energy?.ask, b = x && s.energy!.blocks.find((y) => y.id === x.id), p = x && s.energy!.plants.find((y) => y.id === x.id); return b ? placeOf(b).where : p ? `${PLANTS[p.kind].name}, ${CITIES[p.city].name}` : undefined; };
/** Everything that can come up here, to check it. */
export { ASKS as ENERGY_ASKS };
