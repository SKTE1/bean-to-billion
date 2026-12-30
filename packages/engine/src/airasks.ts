import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupMoney } from "./groupCash";
import { AIRPORTS, PLANES, type PlaneId } from "./airdata";
import { AIR_PAY, foeName, planesOn, routeName, type AirState, type Route } from "./air";
import { airportName } from "./airports";
import { clamp, fmtM } from "./sisters";
import { CITIES } from "./data/cities";
import { notLately, noteAsked, type Dilemma } from "./moments";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

type Pnl = Partial<Record<Account, Cents>>;
/** What comes up in the air. */
export type AirAskKind = "union" | "war" | "fault" | "snow" | "baby" | "places" | "film" | "video" | "trader" | "night" | "sings" | "suitcases" | "tray" | "pink" | "asleep" | "dog" | "shirt" | "ash" | "lives_here";
export interface AirAsk { kind: AirAskKind; week: number; until: number; /** The route, the city or the kind of plane it is about. */ id?: string }
/** More or fewer people who choose you, for a while. */
export interface AirMood { what: string; x: number; until: number }
export const AIR_ASK_WEEKS = 4;
export const airMoods = (s: GameState): AirMood[] => (s.air?.moods ?? []).filter((m) => m.until > s.week);
export const moodPull = (s: GameState): number => clamp(airMoods(s).reduce((x, m) => x + m.x, 0), -0.35, 0.25);

interface Here { s: GameState; a: AirState; e: Entity; x: AirAsk; rng: Rng; say: Say; pnl?: Pnl }
const round = (x: Cents) => Math.max(10_000_00, Math.round(x / 10_000_00) * 10_000_00);
const mood = (h: Here, what: string, x: number, weeks: number) => { (h.a.moods ??= []).push({ what, x, until: h.s.week + weeks }); };
const pay = (h: Here, cost: Cents) => { if (cost > 0) expense(h.e, "fees", cost, h.pnl); };
const weekSales = (a: AirState): Cents => a.routes.reduce((x, r) => x + (r.last?.sales ?? 0), 0);
const crewWeek = (a: AirState): Cents => a.routes.reduce((x, r) => x + (r.last?.crew ?? 0), 0);
const routeOf = (h: Pick<Here, "a" | "x">): Route | undefined => h.a.routes.find((r) => r.id === h.x.id);
const inWords = (p: number) => (p >= 0.8 ? "Nearly certain" : p >= 0.6 ? "2 in 3" : p >= 0.45 ? "Half a chance" : p >= 0.3 ? "1 in 3" : p >= 0.2 ? "1 in 4" : "A small chance");
const flying = (a: AirState) => a.routes.filter((r) => (r.last?.pax ?? 0) > 0);

const ASKS: Record<AirAskKind, { /** What it can be about now. */ about: (s: GameState, a: AirState) => string[]; show: (h: Here) => Dilemma }> = {
  union: { about: (s, a) => (flying(a).length && a.strike === undefined && a.mood < 0.66 ? ["crew"] : []), show: (h) => {
    const { a, s } = h, bonus = round(crewWeek(a) * 6), risk = clamp(0.95 - a.mood, 0.15, 0.85), more = a.pay === "low" ? "fair" : "good", top = a.pay === "good";
    return { icon: "megaphone", title: "The crew wants more", text: a.mood < 0.35 ? "The canteen went quiet when you came in. The union has a list of demands, and a date." : "The union says everybody else pays better. They want an answer this month.", quiet: 1, options: [
      { label: `Better pay from now on`, sub: top ? "They have the best pay already" : `The crew costs ${Math.round((AIR_PAY[more].x / AIR_PAY[a.pay].x - 1) * 100)}% more, and is happy again`, off: top, run: () => { a.pay = more; a.mood = clamp(a.mood + 0.2, 0, 0.95); h.say(`🤝 ${h.e.name} and the union shake hands.`, "good"); } },
      { label: "A bonus, once", sub: "It buys about half a year of peace", cost: bonus, run: () => { pay(h, bonus); a.mood = clamp(a.mood + 0.14, 0, 0.95); h.say("🤝 The crew takes the bonus.", "neutral"); } },
      { label: "No", sub: `${inWords(risk)} that nobody flies for 2 or 3 weeks`, run: () => { if (h.rng.chance(risk)) { const n = h.rng.int(2, 3); a.strike = s.week + n + (h.pnl ? 1 : 0); a.name = clamp(a.name - 0.04, 0.05, 1); h.say(`✊ Strike at ${h.e.name}: nothing flies for ${n} weeks.`, "bad", { headline: `Strike at ${h.e.name}`, body: "Thousands of people sleep on their suitcases. The union says it can wait.", company: h.e.name, logo: { icon: "✊", color: "#b8323f" }, tag: "Airline", badge: "you", section: "coffee", importance: 86, kind: "other" }); } else h.say("The crew grumbles, and flies on.", "neutral"); a.mood = clamp(a.mood - 0.05, 0.02, 1); } }] };
  } },
  war: { about: (s, a) => flying(a).filter((r) => r.war === undefined && s.week - r.since > 12 && (r.last?.profit ?? 0) > 0).sort((p, q) => q.last!.profit - p.last!.profit).slice(0, 3).map((r) => r.id), show: (h) => {
    const r = routeOf(h)!, foe = foeName(r.foe), cost = round((r.last?.sales ?? 0) * 1.5), low = Math.round(clamp(r.price * 0.8, 0.6, 1.7) * 100) / 100;
    return { icon: "price", title: `${foe} throws with prices`, text: `Tickets for ${routeName(r)} cost a third less there since Monday. This route brings you ${fmtM(r.last?.profit ?? 0)} a week.`, quiet: 1, options: [
      { label: "Go lower than they do", sub: "Your price drops by a fifth. Their purse is empty in about 6 weeks", run: () => { r.back = { price: r.price, ...(r.mine ? { mine: true as const } : {}) }; r.price = low; r.mine = true; r.war = h.s.week + h.rng.int(5, 8); r.foeX = clamp(r.foeX - 0.06, 0.7, 1.45); h.say(`⚔️ Price war with ${foe} between ${CITIES[r.a].name} and ${CITIES[r.b].name}.`, "neutral"); } },
      { label: "Be better, not cheaper", sub: "Hot meals and no queues. It takes about 10 weeks", cost, run: () => { pay(h, cost); r.war = h.s.week + h.rng.int(8, 12); r.foeX = clamp(r.foeX - 0.1, 0.7, 1.45); mood(h, "The good meals", 0.03, 20); } },
      { label: "Let them", sub: "It can take 20 weeks, and they keep some of your passengers", run: () => { r.war = h.s.week + h.rng.int(14, 22); r.foeX = clamp(r.foeX + 0.08, 0.7, 1.45); h.say(`📉 ${foe} flies ${routeName(r)} for next to nothing.`, "bad"); } }] };
  } },
  fault: { about: (s, a) => (Object.keys(PLANES) as PlaneId[]).filter((t) => a.planes.filter((p) => p.type === t && p.route && p.since <= s.week).length >= 2 && !a.checked), show: (h) => {
    const { a, s } = h, t = h.x.id as PlaneId, n = a.planes.filter((p) => p.type === t && p.since <= s.week).length, T = PLANES[t], cost = round(n * T.price * 0.6), names = `${T.name}s`;
    return { icon: "warning", title: `A small crack in a ${T.name}`, text: `A mechanic found it with a flashlight. You have ${n} ${names}, and nobody knows about the others.`, quiet: 0, options: [
      { label: "Check them all now", sub: `Two in three ${names} stay on the ground for 3 weeks`, run: () => { a.checked = { type: t, until: s.week + 3 }; a.name = clamp(a.name + 0.01, 0, 0.97); h.say(`🔧 ${h.e.name} checks all its ${names}.`, "neutral"); } },
      { label: "Check them at night", sub: "Everything keeps flying, with twice the mechanics", cost, run: () => { expense(h.e, "maintenance", cost, h.pnl); h.say(`🔧 All ${names} are checked at night, one by one.`, "good"); } },
      { label: "It is only paint", sub: "1 in 3 that the inspectors think otherwise: 7 weeks on the ground, and everybody hears it", run: () => { if (h.rng.chance(1 / 3)) { a.checked = { type: t, until: s.week + 7 }; a.name = clamp(a.name - 0.1, 0.05, 1); mood(h, "The crack", -0.12, 20); h.say(`🚨 It was not paint: inspectors keep the ${names} of ${h.e.name} on the ground.`, "bad"); } } }] };
  } },
  snow: { about: (_, a) => [...new Set(flying(a).flatMap((r) => [r.a, r.b]))], show: (h) => {
    const { a, s } = h, city = h.x.id as CityId, people = Math.max(200, Math.round(flying(a).filter((r) => r.a === city || r.b === city).reduce((x, r) => x + r.last!.pax, 0) / 14 / 10) * 10), own = Object.values(s.hotels ?? {}).some((x) => x.city === city && x.status === "open"), cost = round(people * (own ? 90_00 : 260_00)), fog = CITIES[city].id === "dubai" || CITIES[city].id === "sydney" || CITIES[city].id === "los_angeles";
    return { icon: fog ? "cloud" : "snow", title: `${CITIES[city].name} is closed`, text: `${fog ? "Fog so thick that the birds walk" : "Half a metre of snow in one night"}. ${people.toLocaleString("en-US")} of your passengers sit on the floor.`, quiet: 1, options: [
      { label: own ? "Beds in your own hotels" : "A bed for everybody", sub: own ? "It costs you a third of what others pay. They will tell it at home" : "They will tell it at home", cost, run: () => { pay(h, cost); a.name = clamp(a.name + 0.025, 0, 0.97); mood(h, `The night in ${CITIES[city].name}`, 0.03, 16); } },
      { label: "Blankets and soup", sub: "Nobody is happy, nobody is angry", cost: round(cost * 0.2), run: () => { pay(h, round(cost * 0.2)); } },
      { label: "It is only weather", sub: "Fewer people choose you for half a year", run: () => { a.name = clamp(a.name - 0.03, 0.05, 1); mood(h, `The night in ${CITIES[city].name}`, -0.05, 26); } }] };
  } },
  baby: { about: (_, a) => flying(a).filter((r) => PLANES[r.plane].range > 6_000).slice(0, 4).map((r) => r.id), show: (h) => {
    const r = routeOf(h)!, { a } = h;
    return { icon: "heart", title: "Born at eleven kilometres", text: `Somewhere between ${CITIES[r.a].name} and ${CITIES[r.b].name} there was suddenly one passenger more. Mother and daughter are fine. The pilot cried.`, quiet: 0, options: [
      { label: "She flies free for life", sub: "The whole world wants to hear the story", run: () => { mood(h, "The baby on board", 0.04, 14); a.mood = clamp(a.mood + 0.04, 0, 0.95); h.say(`👶 A girl was born on a plane of ${h.e.name}. She never has to buy a ticket.`, "good"); } },
      { label: "Name a plane after her", sub: "The crew loves it", run: () => { a.mood = clamp(a.mood + 0.1, 0, 0.95); mood(h, "The baby on board", 0.02, 10); h.say(`👶 One of the planes of ${h.e.name} carries the name of a girl who was born in it.`, "good"); } },
      { label: "Charge for one seat more", sub: "It is a joke. Half a chance that people get it", run: () => { if (h.rng.chance(0.5)) { mood(h, "The bill for the baby", 0.06, 12); h.say("😂 The bill for the baby was a joke, and the whole world laughs.", "good"); } else { mood(h, "The bill for the baby", -0.06, 16); h.say("😬 Nobody understood that the bill for the baby was a joke.", "bad"); } } }] };
  } },
  places: { about: (s, a) => s.cities.filter((c) => (a.free[c] ?? 0) < AIRPORTS[c].frees * 5 && !a.airports[c]), show: (h) => {
    const { a } = h, city = h.x.id as CityId, n = AIRPORTS[city].frees * 6, cost = round(n * AIRPORTS[city].slot * 100 * 0.6);
    const get = () => { a.slots[city] = (a.slots[city] ?? 0) + n; };
    return { icon: "flag", title: `An airline in ${CITIES[city].name} goes under`, text: `Its ${n} take-offs a week are up for grabs until Friday. They are worth ${fmtM(n * AIRPORTS[city].slot * 100)}.`, quiet: 2, options: [
      { label: "Buy them all", sub: "Four tenths under the normal price", cost, run: () => { post(h.e, [["fixed_assets", cost], ["cash", -cost]]); get(); h.say(`🛫 ${h.e.name} takes over ${n} take-offs a week in ${CITIES[city].name}.`, "good"); } },
      { label: "Offer half of that", sub: "1 in 3 that they say yes", cost: round(cost / 2), run: () => { if (h.rng.chance(1 / 3)) { const c = round(cost / 2); post(h.e, [["fixed_assets", c], ["cash", -c]]); get(); h.say(`🛫 They say yes: ${n} take-offs a week in ${CITIES[city].name} for ${fmtM(c)}.`, "good"); } else h.say(`${foeName("tern")} was faster in ${CITIES[city].name}.`, "neutral"); } },
      { label: "Leave it", sub: "Somebody else takes them", run: () => undefined }] };
  } },
  film: { about: (_, a) => (flying(a).length >= 2 ? ["film"] : []), show: (h) => {
    const { a } = h, sum = round(clamp(weekSales(a) * 0.05, 100_000_00, 3_000_000_00));
    return { icon: "camera", title: "A film wants one of your planes", text: "A love story in row 23. They need a plane, your colours and two weeks.", quiet: 1, options: [
      { label: "For free, with your name in view", sub: "2 in 3 that it is a hit: more passengers for 30 weeks", run: () => { if (h.rng.chance(2 / 3)) { mood(h, "The film", 0.06, 30); h.say(`🎬 Everybody wants to fly like in the film: with ${h.e.name}.`, "good"); } else h.say("🎬 The film was in the cinemas for four days.", "neutral"); } },
      { label: `Rent it out for ${fmtM(sum)}`, sub: "They paint over your name", run: () => { post(h.e, [["cash", sum], ["other_income", -sum]], h.pnl); } },
      { label: "No, we fly people", sub: "Nothing changes", run: () => undefined }] };
  } },
  video: { about: (_, a) => (flying(a).some((r) => r.last!.full > 0.9) ? ["video"] : []), show: (h) => {
    const { a } = h, cost = round(clamp(weekSales(a) * 0.04, 50_000_00, 2_000_000_00));
    return { icon: "phone", title: "Two people, one seat", text: "You sold a seat twice, and somebody was asked to leave with their cake in their hands. Eleven million people have seen it.", quiet: 0, options: [
      { label: "Say sorry, and mean it", sub: "A new cake, a holiday, and never sell a seat twice again", cost, run: () => { pay(h, cost); a.name = clamp(a.name + 0.01, 0, 0.97); h.say(`🎂 ${h.e.name} brings a new cake to the door. The film of that does well too.`, "good"); } },
      { label: "Let the lawyers write it", sub: "Fewer people choose you for 14 weeks", run: () => { mood(h, "The cake", -0.05, 14); } },
      { label: "Make a joke of it", sub: "Half a chance that it works. If not, it gets worse", run: () => { if (h.rng.chance(0.5)) { mood(h, "The cake", 0.03, 10); h.say(`🎂 ${h.e.name} now serves cake on every flight. People love it.`, "good"); } else { mood(h, "The cake", -0.1, 20); a.name = clamp(a.name - 0.03, 0.05, 1); h.say("🎂 The joke about the cake was not a good idea.", "bad"); } } }] };
  } },
  trader: { about: (s, a) => (a.fuel > 1.02 && !(a.fixed && a.fixed.until > s.week) && flying(a).length ? ["fuel"] : []), show: (h) => {
    const { a, s } = h, low = Math.round(a.fuel * 0.8 * 100) / 100, fine = round(clamp(weekSales(a) * 1.5, 2_000_000_00, 400_000_000_00));
    return { icon: "fire", title: "Cheap fuel, no questions", text: "A man in a very good coat has a ship full of it. The papers are nearly in order.", quiet: 2, options: [
      { label: "Buy it", sub: `A fifth cheaper for half a year. 1 in 3 that it comes out: ${fmtM(fine)} and your good name`, run: () => { a.fixed = { price: low, until: s.week + 26 }; if (h.rng.chance(1 / 3)) { pay(h, fine); a.name = clamp(a.name - 0.08, 0.05, 1); mood(h, "The ship", -0.06, 20); h.say(`⛽ The ship had no papers at all. ${h.e.name} pays ${fmtM(fine)}.`, "bad"); } } },
      { label: "Show him the door", sub: "And tell the others: people trust you a bit more", run: () => { a.name = clamp(a.name + 0.012, 0, 0.97); } },
      { label: "Say you will think about it", sub: "Nothing changes", run: () => undefined }] };
  } },
  sings: { about: (_, a) => (flying(a).length ? ["sings"] : []), show: (h) => {
    const { a } = h, cost = round(clamp(weekSales(a) * 0.03, 40_000_00, 1_500_000_00));
    return { icon: "mic", title: "Your captain is singing", text: "Opera, over the speakers, for three hours. Half of the plane cried. The other half had headphones.", quiet: 1, options: [
      { label: "Every captain sings on Fridays", sub: "Half a chance that people love it", run: () => { if (h.rng.chance(0.5)) { mood(h, "The singing captains", 0.05, 16); a.mood = clamp(a.mood + 0.04, 0, 0.95); h.say("🎶 People book Friday flights just to hear it.", "good"); } else { mood(h, "The singing captains", -0.04, 10); h.say("🎶 Not every captain can sing. We know that now.", "bad"); } } },
      { label: "Make a record with this one", sub: "The crew is proud", cost, run: () => { pay(h, cost); a.mood = clamp(a.mood + 0.07, 0, 0.95); mood(h, "The record of the captain", 0.02, 12); } },
      { label: "Take the microphone away", sub: "The crew hums, all day", run: () => { a.mood = clamp(a.mood - 0.08, 0.02, 1); } }] };
  } },
  suitcases: { about: (_, a) => [...new Set(flying(a).flatMap((r) => [r.a, r.b]))], show: (h) => {
    const { a } = h, city = h.x.id as CityId, n = Math.max(400, Math.round(flying(a).filter((r) => r.a === city || r.b === city).reduce((x, r) => x + r.last!.pax, 0) / 12 / 100) * 100), cost = round(n * 95_00);
    return { icon: "suitcase", title: `${n.toLocaleString("en-US")} suitcases, no people`, text: `They all went to ${CITIES[city].name}. Their owners did not. One of the suitcases is barking.`, quiet: 1, options: [
      { label: "Bring every one home by taxi", sub: "With a box of chocolates on top. People tell it on", cost, run: () => { pay(h, cost); a.name = clamp(a.name + 0.02, 0, 0.97); mood(h, "The suitcase with chocolates", 0.02, 12); h.say("🧳 Every suitcase is home. The one that barked too.", "good"); } },
      { label: "Send them with the next planes", sub: "Fewer people choose you for 9 weeks", cost: round(cost * 0.15), run: () => { pay(h, round(cost * 0.15)); mood(h, "The suitcases", -0.03, 9); } },
      { label: "They will come and ask", sub: "They will. Loudly, and for half a year", run: () => { mood(h, "The suitcases", -0.06, 26); a.name = clamp(a.name - 0.02, 0.05, 1); } }] };
  } },
  tray: { about: (_, a) => (flying(a).length ? ["tray"] : []), show: (h) => {
    const { a } = h, cost = round(weekSales(a) * 0.12), less = round(weekSales(a) * 0.06);
    return { icon: "dining", title: "Chicken or pasta?", text: "Eight thousand people were asked what they ate on your plane. Four thousand said chicken. It was the pasta.", quiet: 2, options: [
      { label: "A real cook for every menu", sub: "More people choose you for half a year", cost, run: () => { pay(h, cost); mood(h, "The food on board", 0.045, 26); h.say(`🍝 People photograph their tray at ${h.e.name}. On purpose.`, "good"); } },
      { label: "Only a sandwich from now on", sub: `It saves ${fmtM(less)}. Fewer people choose you for 14 weeks`, run: () => { post(h.e, [["cash", less], ["other_income", -less]], h.pnl); mood(h, "The sandwich", -0.03, 14); } },
      { label: "It is fuel, not dinner", sub: "Nothing changes, also not the pasta", run: () => undefined }] };
  } },
  pink: { about: (s, a) => (a.planes.some((p) => p.route && p.since <= s.week) ? ["pink"] : []), show: (h) => {
    const { a } = h, cost = round(clamp(weekSales(a) * 0.08, 60_000_00, 4_000_000_00));
    return { icon: "palette", title: "It should have been blue", text: "The painters mixed up two numbers. One of your planes is very, very pink, and it flies again in an hour.", quiet: 1, options: [
      { label: "Leave it, and give it a name", sub: "Half a chance that everybody wants to fly in it", run: () => { if (h.rng.chance(0.5)) { mood(h, "The pink plane", 0.06, 18); h.say("🌸 Children wave at the pink plane. So do ministers.", "good"); } else { mood(h, "The pink plane", -0.03, 10); h.say("🌸 People ask if the pilot is also new.", "bad"); } } },
      { label: "Paint it again tonight", sub: "Nobody will ever know", cost, run: () => { expense(h.e, "maintenance", cost, h.pnl); } },
      { label: "Let the painters pay", sub: `1 in 3 that you get ${fmtM(cost * 2)}. It stays pink until then`, run: () => { if (h.rng.chance(1 / 3)) { post(h.e, [["cash", cost * 2], ["other_income", -cost * 2]], h.pnl); h.say(`🎨 The painters pay ${fmtM(cost * 2)}.`, "good"); } else { mood(h, "The pink plane", -0.02, 12); } } }] };
  } },
  asleep: { about: (_, a) => (flying(a).length >= 2 ? ["asleep"] : []), show: (h) => {
    const { a } = h, cost = round(weekSales(a) * 0.28);
    return { icon: "laptop", title: "The computer fell asleep", text: "It knows no names, no seats and no times. At the desks they draw little planes on paper.", quiet: 1, options: [
      { label: "A new one, tonight", sub: "It never happens again. At least that is what they say", cost, run: () => { pay(h, cost); a.name = clamp(a.name + 0.01, 0, 0.97); h.say("💻 The new computer knows everybody by name.", "good"); } },
      { label: "Pens and paper, everybody helps", sub: "Fewer people choose you for 8 weeks. The crew likes the adventure", run: () => { mood(h, "The day of the pens", -0.035, 8); a.mood = clamp(a.mood + 0.03, 0, 0.95); } },
      { label: "Switch it off, and on again", sub: "1 in 3 that it works. If not, it takes a whole day", run: () => { if (h.rng.chance(1 / 3)) h.say("💻 It works. Nobody knows why, and nobody asks.", "good"); else { mood(h, "The long day", -0.09, 12); h.say("💻 It took a whole day, and the whole world saw the queues.", "bad"); } } }] };
  } },
  dog: { about: (_, a) => flying(a).filter((r) => PLANES[r.plane].range > 6_000).slice(0, 5).map((r) => r.id), show: (h) => {
    const r = routeOf(h)!, { a } = h, cost = round(clamp(weekSales(a) * 0.02, 60_000_00, 900_000_00));
    return { icon: "heart", title: `Biscuit is in ${CITIES[r.b].name}`, text: `He should have gone to his grandmother, twenty minutes away. He is eleven, he is brown, and he has seen ${CITIES[r.b].name} now.`, quiet: 1, options: [
      { label: "A plane of his own, right now", sub: "The whole world waits at the gate", cost, run: () => { pay(h, cost); mood(h, "The trip of Biscuit", 0.045, 14); h.say(`🐕 Biscuit is home. He had seat 1A.`, "good"); } },
      { label: "A steward flies home with him", sub: "The crew fights over who may go", run: () => { a.mood = clamp(a.mood + 0.04, 0, 0.95); mood(h, "The trip of Biscuit", 0.015, 8); } },
      { label: "Back with the freight, on Thursday", sub: "Half a chance that nobody hears it", run: () => { if (h.rng.chance(0.5)) h.say("🐕 Biscuit is home, and says nothing.", "neutral"); else { mood(h, "The trip of Biscuit", -0.07, 16); h.say("🐕 His grandmother writes for a newspaper.", "bad"); } } }] };
  } },
  shirt: { about: (_, a) => (flying(a).length >= 3 ? ["shirt"] : []), show: (h) => {
    const { a, s } = h, own = Object.values(s.clubs ?? {}).some((c) => c.since !== undefined), cost = round(weekSales(a) * (own ? 0.2 : 0.3));
    return { icon: "ball", title: "Your name on eleven backs", text: own ? "A club of your own asks if the airline wants to be on the shirt. For you it is cheaper." : "The champions look for a name on their shirt. They fly a lot, and they lose very little.", quiet: 2, options: [
      { label: "A whole season", sub: "2 in 3 that it goes well: more people choose you for 36 weeks", cost, run: () => { pay(h, cost); if (h.rng.chance(2 / 3)) { mood(h, "The name on the shirt", 0.05, 36); h.say(`⚽ Everybody sees ${h.e.name}, every Sunday.`, "good"); } else { mood(h, "The name on the shirt", 0.01, 36); h.say("⚽ They lose every Sunday now. Your name is on the photos.", "bad"); } } },
      { label: "Only the big match", sub: "More people choose you for 6 weeks", cost: round(cost * 0.2), run: () => { pay(h, round(cost * 0.2)); mood(h, "The big match", 0.03, 6); } },
      { label: "We already have a shirt", sub: "Nothing changes", run: () => undefined }] };
  } },
  ash: { about: (_, a) => (flying(a).length >= 2 ? ["ash"] : []), show: (h) => {
    const { a } = h, w = weekSales(a), long = round(w * 0.3), back = round(w * 0.42);
    return { icon: "cloud", title: "A mountain is coughing", text: "Somewhere in the north. Its ash hangs right where your planes want to be, up to eleven kilometres.", quiet: 0, options: [
      { label: "Fly around it", sub: "It takes four hours longer, and a lot of fuel", cost: long, run: () => { pay(h, long); } },
      { label: "Stay on the ground until it is over", sub: `Everybody gets their money back: ${fmtM(back)}. The crew thanks you`, run: () => { pay(h, Math.min(back, Math.max(0, h.e.ledger.cash))); a.mood = clamp(a.mood + 0.05, 0, 0.95); a.name = clamp(a.name + 0.01, 0, 0.97); } },
      { label: "It looks thin from here", sub: "1 in 6 that the engines think otherwise", run: () => { if (h.rng.chance(1 / 6)) { pay(h, Math.min(round(w * 1.2), Math.max(0, h.e.ledger.cash))); a.name = clamp(a.name - 0.09, 0.05, 1); a.mood = clamp(a.mood - 0.1, 0.02, 1); h.say(`🌋 Three planes of ${h.e.name} land with quiet engines. Everybody is safe, and nobody clapped.`, "bad"); } else h.say("🌋 It was thin. The pilots don't talk to you today.", "neutral"); } }] };
  } },
  lives_here: { about: (_, a) => Object.keys(a.airports), show: (h) => {
    const { a, s } = h, city = h.x.id as CityId, loved = (x: number) => { s.brand[city] = clamp((s.brand[city] ?? 0) + x, 0, 0.95); };
    return { icon: "sofa", title: "He has lived here for two years", text: `Between gate 14 and the plant, in ${airportName(city)}. He knows every flight by heart, and he waters the plant.`, quiet: 0, options: [
      { label: "Give him a job", sub: "Nobody knows the building better", run: () => { loved(0.02); a.mood = clamp(a.mood + 0.03, 0, 0.95); h.say(`🪴 The information desk of ${airportName(city)} never had it so easy. The plant is doing well.`, "good"); } },
      { label: "Sell his story to a film", sub: "1 in 3 that it becomes a hit. The city talks about it anyway", run: () => { if (h.rng.chance(1 / 3)) { mood(h, "The man at gate 14", 0.05, 22); loved(0.03); h.say("🎬 The whole world wants a coffee at gate 14.", "good"); } else { loved(-0.01); h.say("🎬 He did not like the actor. He says so, at every gate.", "neutral"); } } },
      { label: "Bring him to the exit", sub: "People have seen it. The plant looks sad", run: () => { loved(-0.03); } }] };
  } },
  night: { about: (_, a) => Object.keys(a.airports), show: (h) => {
    const { a, e } = h, city = h.x.id as CityId, cost = round(AIRPORTS[city].pax * 1.1e6 * 100);
    return { icon: "moon", title: "Nobody sleeps here", text: `Four thousand people around ${airportName(city)} signed it. The mayor lives there too.`, quiet: 0, options: [
      { label: "Pay for thick windows", sub: "Everybody sleeps, and nothing changes for the planes", cost, run: () => { expense(e, "maintenance", cost, h.pnl); h.say(`😴 The people around ${airportName(city)} sleep again.`, "good"); } },
      { label: "Close at night", sub: `You lose half of the free places in ${CITIES[city].name}. The city loves you for it`, run: () => { a.free[city] = Math.floor((a.free[city] ?? 0) / 2); h.s.brand[city] = Math.min(0.95, (h.s.brand[city] ?? 0) + 0.04); h.say(`🌙 It is quiet at night around ${airportName(city)}.`, "good"); } },
      { label: "An airport makes noise", sub: `Half a chance of a fine of ${fmtM(cost * 2)}`, run: () => { if (h.rng.chance(0.5)) { pay(h, cost * 2); h.say(`⚖️ The judge finds ${airportName(city)} too loud: ${fmtM(cost * 2)}.`, "bad"); } } }] };
  } },
};
const KINDS = Object.keys(ASKS) as AirAskKind[];

function here(s: GameState, say: Say, pnl?: Pnl): Here | null {
  const a = s.air, e = a && s.entities[a.companyId], x = a?.ask;
  return a && e && x && (x.id === undefined || ASKS[x.kind].about(s, a).length > 0) && !(["war", "baby", "dog"].includes(x.kind) && !a.routes.some((r) => r.id === x.id)) ? { s, a, e, x, say, pnl, rng: Rng.fromSeed(s.seed, `airanswer:${x.kind}:${x.week}`) } : null;
}
/** The question of this week, or null. */
export function airMoment(s: GameState): (Dilemma & { until: number }) | null { const h = here(s, () => undefined); return h && { ...ASKS[h.x.kind].show(h), until: h.x.until }; }
function settle(a: AirState, week: number, rng: Rng): void { delete a.ask; a.nextAsk = week + rng.int(6, 12); }
export function answerAir(s: GameState, a: AirState, e: Entity, pick: number, say: Say): string | null {
  const h = here(s, say), o = h && ASKS[h.x.kind].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.off) return `${o.sub}.`;
  if (o.cost && e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(a, s.week, h.rng);
  return null;
}
/** Once a week: a new question now and then, and the boss who answers when you don't. */
export function runAirAsks(s: GameState, a: AirState, e: Entity, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `airasks:${s.week}`);
  if (a.moods?.length) a.moods = a.moods.filter((m) => m.until > s.week);
  if (a.ask) {
    const h = here(s, say, pnl);
    if (!h) settle(a, s.week, rng);
    else if (s.week >= h.x.until) {
      const m = ASKS[h.x.kind].show(h), can = (i: number) => { const o = m.options[i]; return !!o && !o.off && (o.cost ?? 0) <= Math.min(e.ledger.cash, groupMoney(s) * 0.1); }, i = a.boss && can(m.quiet) ? m.quiet : [2, 1, 0].find(can) ?? -1;
      if (i >= 0) { say(`✈️ ${a.boss ? `${a.boss.name} decides` : "Nobody decided"}: ${m.options[i]!.label.toLowerCase()}.`, "neutral"); m.options[i]!.run(); }
      settle(a, s.week, rng);
    }
    return;
  }
  if (s.week < a.nextAsk || !flying(a).length) return;
  // An unhappy crew does not wait for its turn.
  const cans = KINDS.flatMap((k) => { const about = ASKS[k].about(s, a); return about.length ? [{ k, id: rng.pick(about) }] : []; }), open = notLately(cans, a.had), pick = a.mood < 0.36 && a.had?.at(-1) !== "union" ? cans.find((x) => x.k === "union") : undefined, x = pick ?? (open.length ? rng.pick(open) : undefined);
  if (!x) { a.nextAsk = s.week + 4; return; }
  a.ask = { kind: x.k, week: s.week, until: s.week + AIR_ASK_WEEKS, id: x.id }; a.had = noteAsked(a.had, x.k);
}
export const planesUsed = (a: AirState, type: PlaneId): number => a.routes.filter((r) => r.plane === type).reduce((x, r) => x + planesOn(a, r.id).length, 0);
/** Everything that can come up here, to check it. */
export { ASKS as AIR_ASKS };
