import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { payTaxNow } from "./finance";
import { valuation } from "./ownership";
import { BLOC_IDS, lose, win } from "./politics";
import { rivals } from "./moguls";
import { labShares } from "./airace";
import { CRISES, type CrisesState, type Crisis, type CrisisKind } from "./crisisdata";
import { stuckIn, unlock } from "./crisis";
import { fmtM } from "./sisters";
import type { Pnl } from "./energy";
import type { Choice, Dilemma } from "./moments";
import type { Say } from "./features";
import type { Entity, GameState, Story } from "./types";

/** What comes to your desk while the world stands still. Every answer moves money, customers now, or customers later. */
const WEEKS = 4;
interface Here { s: GameState; C: CrisesState; c: Crisis; e: Entity; u: Cents; rng: Rng; say: Say; pnl?: Pnl }
const nice = (x: number): Cents => { const v = Math.max(20_000_00, x), p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
/** What a question is about, in money: it grows with you. */
const unitOf = (s: GameState): Cents => valuation(s).equity * 0.0003;
const pct = (x: number) => `${Math.round(Math.abs(x) * 1000) / 10}%`;
const pay = (h: Here, x: Cents) => { const c = Math.min(x, Math.max(0, h.e.ledger.cash)); if (c > 0) { expense(h.e, "fees", c, h.pnl); h.c.spent += c; } };
const get = (h: Here, x: Cents) => { post(h.e, [["cash", x], ["other_income", -x]], h.pnl); payTaxNow(h.e); };
const now = (h: Here, x: number) => { h.c.extra = Math.max(-0.15, Math.min(0.15, h.c.extra + x)); };
const later = (h: Here, x: number) => { h.c.later += x; };
const friends = (h: Here, n: number) => { const P = h.s.politics; if (P) for (const b of BLOC_IDS) (n > 0 ? win : lose)(P.blocs[b], Math.abs(n)); };
const story = (h: Here, headline: string, body: string, importance = 82): Story => ({ headline, body, company: h.e.name, logo: { icon: "🌍", color: "#5a6786" }, tag: "Economy", section: "world", importance, kind: "other" });
const more = (x: number) => `+${pct(x)} customers now`, after = (x: number) => `${x > 0 ? "+" : "−"}${pct(x)} customers in the year after`, less = (x: number) => `−${pct(x)} customers now`;
const cost = (h: Here, k: number) => { const x = nice(h.u * k); return { cost: x }; };
const opt = (label: string, sub: string, run: () => void, x: Partial<Choice> = {}): Choice => ({ label, sub, run, ...x });

interface Ask { on?: readonly CrisisKind[]; fits?: (s: GameState, c: Crisis) => boolean; show: (h: Here) => Dilemma }
const ASKS: Record<string, Ask> = {
  hall: { on: ["freeze", "banks", "ai", "home"], show: (h) => ({ icon: "team", title: "1,200 people in your hall", quiet: 1, text: "Nobody called them together. They stand between the plants, very quiet, and look up at the balcony. They want to know if they still have a job in spring.", options: [
    opt("Promise it, in writing", after(0.015), () => { pay(h, nice(h.u * 6)); later(h, 0.015); friends(h, 2); h.say("✍️ You sign 1,200 letters by hand. Your wrist hurts for a week, and nobody leaves.", "good", story(h, "A signature under every letter", `${h.e.name} promises that nobody has to go. Other companies are asked why they don't.`)); }, cost(h, 6)),
    opt("Say that you don't know", "It is the truth", () => { h.say("🤷 “At least somebody is honest,” says a voice from the back.", "neutral"); }),
    opt("Let 400 of them go", `Brings ${fmtM(nice(h.u * 5))}. ${after(-0.02)}`, () => { get(h, nice(h.u * 5)); later(h, -0.02); friends(h, -2); h.say("📦 400 people carry a box to the bus stop. Somebody films it.", "bad", story(h, "400 boxes at the bus stop", `${h.e.name} lets 400 people go on a Tuesday. The plants stay.`)); }),
  ] }) },
  prophet: { show: (h) => ({ icon: "telescope", title: "She saw it coming", quiet: 2, text: "Professor Ilse Vandermeer said this would happen, three years ago, in an empty room. Now everybody calls her. She also knows when it ends, she says.", options: [
    opt("Buy her report", "You know the week. 1 in 5 that she is wrong", () => { pay(h, nice(h.u * 1.5)); h.c.told = Math.max(h.s.week + 2, h.rng.chance(0.2) ? h.c.end + h.rng.int(6, 14) * (h.rng.chance(0.5) ? 1 : -1) : h.c.end); h.say("📕 412 pages. The answer is on the last one.", "good"); }, cost(h, 1.5)),
    opt("Invite her for lunch", "1 in 3 that she tells you by the dessert", () => { pay(h, nice(h.u * 0.1)); if (h.rng.chance(1 / 3)) { h.c.told = h.c.end; h.say("🍮 She writes a date on a napkin, and asks for a second dessert.", "good"); } else h.say("🍮 She talks about her cat for two hours.", "neutral"); }, cost(h, 0.1)),
    opt("Nobody knows that", "Probably true", () => undefined),
  ] }) },
  coins: { on: ["banks", "freeze"], show: (h) => ({ icon: "coins", title: "A jar with 4,000 coins", quiet: 1, text: "A boy of eight puts it on your desk. It is all he has. He read that you are safe, and that the bank is not.", options: [
    opt("Look after it, and write him every week", after(0.01), () => { pay(h, nice(h.u * 0.2)); later(h, 0.01); h.say("🫙 You write him every week how his jar is doing. He finds the interest a bit low.", "good", story(h, "The jar on the desk", `A boy brought his 4,000 coins to ${h.e.name}. The boss counts them every Friday, and writes him a letter.`)); }, cost(h, 0.2)),
    opt("Bring him back to the bank, together", "You stand in line with him", () => { later(h, 0.004); if (h.c.kind === "banks") h.c.bankFriend = true; h.say("🏦 You stood in line for two hours. Behind you, people went home.", "good"); }),
    opt("Tell him that you are not a bank", after(-0.004), () => { later(h, -0.004); }),
  ] }) },
  rent: { on: ["freeze", "banks", "home"], fits: (s) => Object.keys(s.buildings ?? {}).length > 0, show: (h) => ({ icon: "building", title: "The tenants send one letter, together", quiet: 1, text: "Two hundred names stand under it. They can't pay next month. They hope, politely, that you can wait.", options: [
    opt("Wait, for as long as it takes", after(0.014), () => { pay(h, nice(h.u * 4)); later(h, 0.014); friends(h, 1); h.say("🏠 They painted a very large thank-you on the roof. You can see it from your plane.", "good"); }, cost(h, 4)),
    opt("Half now, half later", after(0.004), () => { pay(h, nice(h.u * 1.2)); later(h, 0.004); }, { sub: `Costs ${fmtM(nice(h.u * 1.2))}. ${after(0.004)}` }),
    opt("Rent is rent", `Brings ${fmtM(nice(h.u * 1))}. ${after(-0.014)}`, () => { get(h, nice(h.u * 1)); later(h, -0.014); friends(h, -1); h.say("🏠 Two hundred families move in with their parents. The parents write letters too.", "bad"); }),
  ] }) },
  garden: { show: (h) => ({ icon: "leaf", title: "Potatoes in the front garden", quiet: 1, text: "The people of your head office dug up the lawn. There are potatoes in it now, and one carrot. The gardener has not spoken since.", options: [
    opt("Give them the roof as well", after(0.008), () => { pay(h, nice(h.u * 0.4)); later(h, 0.008); h.say("🥔 There are tomatoes on the roof, and somebody saw a goat.", "good"); }, cost(h, 0.4)),
    opt("Let them", "It is a very good carrot", () => undefined),
    opt("Sell them in your cafés", `1 in 2 that people love it: ${more(0.02)}`, () => { if (h.rng.chance(0.5)) { now(h, 0.02); h.say("🍟 \"Grown by our bookkeepers.\" Sold out every day.", "good"); } else h.say("🍟 There were eleven potatoes.", "neutral"); }),
  ] }) },
  art: { fits: (_, c) => c.kind !== "home", show: (h) => ({ icon: "palette", title: "A painting for the price of a car", quiet: 2, text: "Last year she wanted forty times as much for it. The painter needs the money before Monday. It is three stripes, but they are very good stripes.", options: [
    opt("Buy it", `1 in 2 that you sell it for ${fmtM(nice(h.u * 5))}. If not, for half of what you paid`, () => { pay(h, nice(h.u * 2)); if (h.rng.chance(0.5)) { get(h, nice(h.u * 5)); h.say("🖼️ A museum cries on the phone. You sell the stripes.", "good"); } else { get(h, nice(h.u * 1)); h.say("🖼️ Everybody has stripes now.", "neutral"); } }, cost(h, 2)),
    opt("Pay what she wanted last year", `She tells it to everybody. ${after(0.012)}`, () => { pay(h, nice(h.u * 4)); later(h, 0.012); h.say("🖼️ The stripes hang in your hall. People stand in front of them, and say hm.", "good"); }, cost(h, 4)),
    opt("Wish her a good Monday", "Nothing changes", () => undefined),
  ] }) },
  bus: { on: ["oil"], show: (h) => ({ icon: "map", title: "Nobody can get to work", quiet: 1, text: "Fuel costs more than what people earn in a morning. Half of your people walked in today. One came on a cow.", options: [
    opt("Buses for everybody", more(0.02), () => { pay(h, nice(h.u * 2.5)); now(h, 0.02); later(h, 0.005); h.say("🚌 Your buses stop in every street. The neighbours ask if they can come too.", "good"); }, cost(h, 2.5)),
    opt("Who can, works at home", less(0.008), () => { now(h, -0.008); h.say("🏠 It is quiet in the hall. The plants grow a bit faster.", "neutral"); }),
    opt("They will find a way", after(-0.008), () => { later(h, -0.008); h.say("🐄 There are nine cows in the garage now.", "bad"); }),
  ] }) },
  factory_ai: { on: ["ai"], show: (h) => ({ icon: "chip", title: "Mountains of chips, for nearly nothing", quiet: 2, text: "They lie in a car park, under a sheet. A man in slippers sells them by the kilo, like potatoes. He was a director in spring.", options: [
    opt("Fill a truck", `2 in 3 that you sell them for ${fmtM(nice(h.u * 6))} later`, () => { pay(h, nice(h.u * 3)); if (h.rng.chance(2 / 3)) { get(h, nice(h.u * 6)); h.say("🖥️ Everybody wants chips again, and you have a truck full.", "good"); } else { get(h, nice(h.u * 0.8)); h.say("🖥️ The sheet was not waterproof.", "bad"); } }, cost(h, 3)),
    opt("Give them to schools", after(0.01), () => { pay(h, nice(h.u * 1.5)); later(h, 0.01); friends(h, 1); }, cost(h, 1.5)),
    opt("Give the man a job", "He knows all about chips, and a lot about falling", () => { later(h, 0.003); h.say("🩴 He starts on Monday. He keeps the slippers.", "neutral"); }),
  ] }) },
  soup: { on: ["freeze", "banks", "oil"], show: (h) => ({ icon: "bowl", title: "10,000 bowls of soup a day", quiet: 2, text: "A mayor calls at half past six in the morning. Her kitchens can't keep up any more, and you have kitchens.", options: [
    opt("Cook for all of them", `Your name is on every bowl. ${after(0.012)}`, () => { pay(h, nice(h.u * 4)); later(h, 0.012); friends(h, 2); h.say("🍲 10,000 bowls a day. The recipe is from your own grandmother.", "good", story(h, "The soup is good, too", `${h.e.name} cooks for a city that has nothing left. The mayor eats with everybody else.`)); }, cost(h, 4)),
    opt("Give what is left at night", "Fresh from an hour ago", () => { pay(h, nice(h.u * 0.8)); later(h, 0.004); }, cost(h, 0.8)),
    opt("Send her a card", "With a picture of soup", () => { later(h, -0.005); h.say("🃏 The mayor puts your card in the window, so that everybody can see it.", "bad"); }),
  ] }) },
  street: { on: ["freeze", "home", "banks"], show: (h) => ({ icon: "cup", title: "The lights go out across the street", quiet: 1, text: "Your neighbour made coffee there for 22 years. He puts his chairs outside with a sign: take one. His people stand next to them.", options: [
    opt("Take over his people and his place", more(0.03), () => { pay(h, nice(h.u * 5)); now(h, 0.03); h.say("☕ His regulars sit at your tables now, on their own old chairs.", "good"); }, cost(h, 5)),
    opt("Buy all of his chairs", `He can pay his rent. ${after(0.008)}`, () => { pay(h, nice(h.u * 1.2)); later(h, 0.008); h.say("🪑 You have 140 chairs that don't match. He is open again.", "good"); }, cost(h, 1.2)),
    opt("Hang up a poster: we are open", more(0.01), () => { now(h, 0.01); if (h.rng.chance(0.35)) { later(h, -0.008); h.say("📸 Your poster hangs next to his chairs. The photo goes around the world.", "bad"); } }, { warn: "1 in 3 that people find it cruel" }),
  ] }) },
  monday: { on: ["banks"], show: (h) => ({ icon: "bank", title: "Your bank calls at ten past seven", quiet: 0, text: "The director breathes very quietly. If you take your money out today, she says, there is no bank tomorrow. If you leave it, there probably is one.", options: [
    opt("Leave it there", `4 in 5 that all goes well, and she lends you as usual again. Otherwise ${h.c.stuck ? "a fifth of what is locked away is gone" : `you lose ${fmtM(nice(h.u * 9))}`}`, () => { if (h.rng.chance(0.8)) { h.c.bankFriend = true; h.say("🏦 The bank opens on Tuesday, a little late. She will never forget who stayed.", "good", story(h, "Somebody stayed", `${h.e.name} left its money in the bank on the worst day. It opened again.`)); } else { const gone = h.c.stuck ? Math.round(unlock(h.s, h.c, 0.2)) : nice(h.u * 9); pay(h, gone); h.say("🏦 The bank does not open. A part of your money is behind that door.", "bad"); } }),
    opt("Take out what you still can", h.c.stuck ? `Half of what is locked away comes back now: ${fmtM(stuckIn(h.c) / 2)}. A tenth of that goes to the man at the back door` : "She hangs up", () => { const back = unlock(h.s, h.c, 0.5); pay(h, Math.round(back * 0.1)); later(h, -0.004); h.say("💼 Four men carry it out through the kitchen.", "neutral"); }),
    opt("Bring more money, by the front door", "In a very slow car. 9 in 10 that people calm down", () => { pay(h, nice(h.u * 3)); if (h.rng.chance(0.9)) { h.c.bankFriend = true; later(h, 0.008); h.say("🚚 You carry a box inside. It takes you eleven minutes, and the queue goes home.", "good", story(h, "The slowest car in town", `${h.e.name} brings money to a bank that everybody runs away from. The queue goes home.`, 90)); } else h.say("🚚 You carry a box inside. Then somebody asks why you needed a box.", "bad"); }, cost(h, 3)),
  ] }) },
  boat: { fits: (s) => rivals(s).length > 0, show: (h) => { const m = h.rng.pick(rivals(h.s)); return { icon: "ship", title: `${m.name} sells a boat`, quiet: 2, text: "It has a cinema, two pools and a smaller boat inside. The price is written on it with chalk, and it was a higher number yesterday.", options: [
    opt("Buy it", `3 in 4 that you sell it for ${fmtM(nice(h.u * 8))} when all this is over`, () => { pay(h, nice(h.u * 5)); if (h.rng.chance(0.75)) { get(h, nice(h.u * 8)); h.say("🛥️ A film star pays the full price for the boat, in cash, without looking at the smaller boat.", "good"); } else h.say("🛥️ The smaller boat turns out to be the only one that floats.", "bad"); }, cost(h, 5)),
    opt("Lend the money instead", after(0.006), () => { pay(h, nice(h.u * 1.5)); later(h, 0.006); h.say(`🤝 ${m.name} says thank you. It takes a while, and it is not very loud.`, "neutral"); }, cost(h, 1.5)),
    opt("Wave from the shore", "It is free, and it feels good", () => undefined),
  ] }; } },
  ship: { on: ["oil"], show: (h) => ({ icon: "ship", title: "A ship full of oil looks for a harbour", quiet: 2, text: "The captain can't go left and can't go right. He offers you everything on board, and he would like to be home for a birthday.", options: [
    opt("Buy all of it", `3 in 5 that you sell it for ${fmtM(nice(h.u * 11))}`, () => { pay(h, nice(h.u * 6)); if (h.rng.chance(0.6)) { get(h, nice(h.u * 11)); h.say("🛢️ You sell the whole ship before it is empty.", "good"); } else { get(h, nice(h.u * 2)); h.say("🛢️ It is oil, but it is for salads.", "bad"); } }, cost(h, 6)),
    opt("Buy half, and drive on it yourself", "Your own lorries don't stop. " + more(0.015), () => { pay(h, nice(h.u * 3)); now(h, 0.015); }, cost(h, 3)),
    opt("Send him home for the birthday", "She turns six", () => { h.say("🎂 A photo arrives, with a cake and a very happy captain.", "neutral"); }),
  ] }) },
  queue: { on: ["oil"], show: (h) => ({ icon: "car", title: "Two kilometres of cars", quiet: 1, text: "They wait for the only pump that still has something. It takes four hours, nobody can leave, and it is cold.", options: [
    opt("Send girls and boys with coffee on a bike", more(0.025), () => { pay(h, nice(h.u * 1)); now(h, 0.025); h.say("🚲 They sell 9,000 cups before noon. One couple in the queue gets engaged.", "good", story(h, "Coffee in the longest queue", `${h.e.name} brings coffee by bike to people who can't drive away.`)); }, cost(h, 1)),
    opt("Let them wait", "They would do the same", () => undefined),
    opt("Buy the pump", `Brings ${fmtM(nice(h.u * 3))}. ${after(-0.012)}`, () => { pay(h, nice(h.u * 2)); get(h, nice(h.u * 5)); later(h, -0.012); h.say("⛽ You own the only pump, and four kilometres of people who know that.", "bad"); }, cost(h, 2)),
  ] }) },
  boxes: { on: ["home", "oil"], fits: (s) => !!s.air?.routes.length, show: (h) => ({ icon: "plane", title: "Planes with nobody in them", quiet: 1, text: "Your pilots fly forty empty rows across the sea, and make their announcements anyway. A mechanic asks if he may take the seats out.", options: [
    opt("Seats out, boxes in", `Brings about ${fmtM(nice(h.u * 5))}`, () => { pay(h, nice(h.u * 1.5)); get(h, nice(h.u * h.rng.range(4, 6))); h.say("📦 Row 14 is full of tomatoes, and nobody complains about the legroom.", "good"); }, cost(h, 1.5)),
    opt("Leave the seats in", "The pilots like the silence", () => undefined),
    opt("A teddy bear on every empty seat", after(0.012), () => { pay(h, nice(h.u * 2)); later(h, 0.012); h.say("🧸 The photo of row 23 goes around the world. The bears wear their belts.", "good", story(h, "Full, with bears", `Every empty seat of ${h.e.name} has a teddy bear in it. Children may keep them afterwards.`)); }, cost(h, 2)),
  ] }) },
  lab: { on: ["ai"], fits: (s) => !!s.ai && labShares(s).some((x) => x.id !== null), show: (h) => { const lab = [...labShares(h.s)].filter((x) => x.id !== null).sort((a, b) => a.share - b.share)[0]!, name = h.s.ai!.rivals.find((r) => r.id === lab.id)?.name ?? "A rival lab"; return { icon: "ai", title: `${name} can't pay on Friday`, quiet: 2, text: "Their coffee machine is already gone. The founder calls you from the stairs, because the chairs are gone too.", options: [
    opt("Take over their customers", more(0.06), () => { pay(h, nice(h.u * 14)); now(h, 0.06); later(h, 0.01); h.say(`🤝 The customers of ${name} wake up with you.`, "good", story(h, `${name} hands over the keys`, `${h.e.name} takes over the customers of a lab that ran out of money.`, 92)); }, cost(h, 14)),
    opt("Pay their people for a month", after(0.012), () => { pay(h, nice(h.u * 3)); later(h, 0.012); h.say("🪑 They sit on the floor, and work. The founder sends you a drawing.", "good"); }, cost(h, 3)),
    opt("Wish them luck", "Somebody else will take them", () => undefined),
  ] }; } },
  half: { on: ["ai"], fits: (s) => !!s.ai?.models.length, show: (h) => ({ icon: "handshake", title: "“Can we have it for half?”", quiet: 1, text: "Your twenty largest customers sit at one table, and that is new. They all have the same sheet of paper in front of them.", options: [
    opt("Half, until this is over", `${less(0.03)}, nobody leaves. ${after(0.015)}`, () => { now(h, -0.03); later(h, 0.015); h.say("🧾 They fold their sheet of paper, and ask if there is lunch.", "neutral"); }),
    opt("The price is the price", `Half a chance that some of them go: ${less(0.06)}`, () => { if (h.rng.chance(0.5)) { now(h, -0.06); h.say("🚪 Six of them stand up at the same time.", "bad"); } else h.say("☕ Nobody stands up. One of them asks for the sugar.", "good"); }),
    opt("Show them how to earn with it", `Two hundred of your people go to them for a month. ${more(0.02)}`, () => { pay(h, nice(h.u * 5)); now(h, 0.02); h.say("🧑‍🏫 A shipping company finds eleven lost ships.", "good"); }, cost(h, 5)),
  ] }) },
  paper: { on: ["home", "oil"], fits: (s) => !!s.storeGroup, show: (h) => ({ icon: "cart", title: "Somebody buys 400 rolls of toilet paper", quiet: 0, text: "He has two trolleys and a plan. Behind him stands a woman with one roll, and behind her the whole street.", options: [
    opt("One pack for each", after(0.006), () => { later(h, 0.006); h.say("🧻 He comes back with a moustache. And then with a hat.", "neutral"); }),
    opt("Make it three times as dear", `Brings ${fmtM(nice(h.u * 3))}. ${after(-0.015)}`, () => { get(h, nice(h.u * 3)); later(h, -0.015); h.say("🧻 The woman with one roll turns out to write for a newspaper.", "bad", story(h, "Six dollars a roll", `${h.e.name} finds out what people pay when they have to.`)); }),
    opt("Let him", "He has a plan, after all", () => { if (h.rng.chance(0.5)) { now(h, -0.012); h.say("🧻 The shelves are empty for a week.", "bad"); } }),
  ] }) },
  fans: { on: ["home"], fits: (s) => Object.values(s.clubs ?? {}).some((c) => c.since !== undefined), show: (h) => ({ icon: "stadium", title: "40,000 empty seats", quiet: 1, text: "The players hear their own shoes. The coach shouts something, and the whole country can hear what.", options: [
    opt("Cardboard fans, with your photo on them", `People pay for that: ${fmtM(nice(h.u * 1.6))}`, () => { get(h, nice(h.u * 1.6)); later(h, 0.004); h.say("🪧 11,000 cardboard people. Somebody sent a photo of his dog, and the dog is in row 2.", "good"); }),
    opt("Play loud music", "It is something", () => undefined),
    opt("Let nurses in, for free", after(0.008), () => { pay(h, nice(h.u * 0.8)); later(h, 0.008); friends(h, 1); h.say("👩‍⚕️ 300 nurses make more noise than 40,000 others.", "good"); }, cost(h, 0.8)),
  ] }) },
  beans: { on: ["home"], show: (h) => ({ icon: "beans", title: "Your baristas film themselves", quiet: 1, text: "One of them makes coffee in her own kitchen, for her grandmother. Four million people looked at it, and most of them ask about the grandmother.", options: [
    opt("Give them all a camera", more(0.03), () => { pay(h, nice(h.u * 1.5)); now(h, 0.03); h.say("🎥 The grandmother has her own programme now. She does not like oat milk.", "good"); }, cost(h, 1.5)),
    opt("Let her go on by herself", more(0.008), () => now(h, 0.008)),
    opt("Send beans to every customer", `With a recipe. ${after(0.012)}`, () => { pay(h, nice(h.u * 3)); later(h, 0.012); }, cost(h, 3)),
  ] }) },
  giants: { fits: (s) => !!s.politics, show: (h) => ({ icon: "monument", title: "A letter to everybody who still has money", quiet: 2, text: "It has no name on it, only a number of an account. Three governments signed it together, and that has not happened since 1951.", options: [
    opt("Give what they ask", "+3 seats in every parliament", () => { pay(h, nice(h.u * 10)); friends(h, 3); h.say("🏛️ A minister calls you herself. She sounds surprised.", "good"); }, cost(h, 10)),
    opt("Give a tenth of it", "+1 seat everywhere", () => { pay(h, nice(h.u * 1)); friends(h, 1); }, cost(h, 1)),
    opt("Say that you didn't get it", "2 in 3 that nobody believes you: seats against you", () => { if (h.rng.chance(2 / 3)) { friends(h, -2); h.say("📬 They show a photo of you, with the letter.", "bad"); } }),
  ] }) },
  walls: { show: (h) => ({ icon: "megaphone", title: "Every wall in town is empty", quiet: 2, text: "Nobody advertises any more. A man with a ladder offers you all of them, for a third of the price, for as long as it takes.", options: [
    opt("Take all the walls", more(0.035), () => { pay(h, nice(h.u * 5)); now(h, 0.035); h.say("🪜 Your cup is nine floors high. People say it cheers them up.", "good"); }, cost(h, 5)),
    opt("One wall, with a joke on it", `${more(0.008)}, if it is a good one`, () => { pay(h, nice(h.u * 0.5)); if (h.rng.chance(0.65)) { now(h, 0.008); h.say("😄 People take a detour to see it.", "good"); } else h.say("😐 It was not a good one.", "neutral"); }, cost(h, 0.5)),
    opt("Not now", "The man climbs down again", () => undefined),
  ] }) },
  broke: { show: (h) => ({ icon: "news", title: "They say that you are broke", quiet: 0, text: "It started with a photo of a closed door. It was a Sunday, and it was the door of a cupboard. By now everybody has seen it.", options: [
    opt("Open your books on television", "Everybody sees that it is not true. Your rivals look too", () => { now(h, 0.005); h.say("📺 Two hours of numbers. 3 million people look until the end.", "neutral"); }),
    opt("Post a photo of the cupboard", "2 in 3 that people laugh", () => { if (h.rng.chance(2 / 3)) { now(h, 0.015); h.say("🚪 The cupboard has 800,000 followers.", "good"); } else { now(h, -0.02); h.say("🚪 Now they say that you sleep in it.", "bad"); } }),
    opt("Throw a party", `Nobody who is broke does that. ${more(0.02)}`, () => { pay(h, nice(h.u * 2)); now(h, 0.02); if (h.rng.chance(0.3)) { later(h, -0.006); h.say("🥂 A photo with oysters. In these times.", "bad"); } }, cost(h, 2)),
  ] }) },
  pay: { show: (h) => ({ icon: "wallet", title: "Your own pay", quiet: 2, text: "Somebody at the back of the canteen asks what you will earn this year. It gets so quiet that you hear the soup.", options: [
    opt("One dollar", after(0.012), () => { pay(h, nice(h.u * 0.5)); later(h, 0.012); friends(h, 1); h.say("💵 You get it in a frame.", "good", story(h, "One dollar", `The boss of ${h.e.name} earns a dollar this year, and has to pay tax on it.`)); }, cost(h, 0.5)),
    opt("Half", after(0.005), () => { later(h, 0.005); }),
    opt("“How is the soup?”", after(-0.01), () => { later(h, -0.01); h.say("🥣 The soup was fine. That was not the question.", "bad"); }),
  ] }) },
};
const IDS = Object.keys(ASKS);
const here = (s: GameState, C: CrisesState, c: Crisis, say: Say, pnl?: Pnl): Here | null => (c.ask && ASKS[c.ask.id] ? { s, C, c, e: s.entities[s.mainCompanyId]!, u: unitOf(s), rng: Rng.fromSeed(s.seed, `hardask:${c.ask.id}:${c.ask.week}`), say, pnl } : null);
/** What lies on your desk in these times, or null. */
export function crisisMoment(s: GameState): (Dilemma & { until: number; kind: CrisisKind; name: string }) | null {
  const C = s.crises, c = C?.now, h = C && c && here(s, C, c, () => undefined);
  return h ? { ...ASKS[c!.ask!.id]!.show(h), until: c!.ask!.until, kind: c!.kind, name: CRISES[c!.kind].name } : null;
}
export function answerHard(s: GameState, C: CrisesState, c: Crisis, pick: number, say: Say, pnl?: Pnl): string | null {
  const h = here(s, C, c, say, pnl), o = h && ASKS[c.ask!.id]!.show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.cost && h.e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  // The same dice for the text and for what happens: start them again.
  h.rng = Rng.fromSeed(s.seed, `hardanswer:${c.ask!.id}:${c.ask!.week}`);
  o.run(); delete c.ask; c.nextAsk = s.week + h.rng.int(4, 9);
  return null;
}
export function runHardAsks(s: GameState, C: CrisesState, c: Crisis, say: Say, pnl: Pnl): void {
  if (c.ask) {
    if (s.week < c.ask.until) return;
    const h = here(s, C, c, say, pnl); if (!h) { delete c.ask; return; }
    const d = ASKS[c.ask.id]!.show(h), can = (i: number) => (d.options[i]?.cost ?? 0) <= Math.max(0, h.e.ledger.cash), i = can(d.quiet) ? d.quiet : [2, 1, 0].find(can) ?? d.quiet;
    answerHard(s, C, c, i, say, pnl); return;
  }
  if (s.week < c.nextAsk || c.end - s.week < 3) return;
  const rng = Rng.fromSeed(s.seed, `hardasks:${s.week}`), told = C.asked.slice(-14), fits = (id: string) => { const a = ASKS[id]!; return !told.includes(id) && (!a.on || a.on.includes(c.kind)) && (a.fits?.(s, c) ?? true); };
  const can = IDS.filter(fits), own = can.filter((id) => ASKS[id]!.on && ASKS[id]!.on!.length <= 2), id = own.length && rng.chance(0.6) ? rng.pick(own) : can.length ? rng.pick(can) : null;
  if (!id) { c.nextAsk = s.week + 6; return; }
  c.ask = { id, week: s.week, until: s.week + WEEKS }; C.asked = [...C.asked, id].slice(-24);
}
/** Everything that can come up here, to check it. */
export { ASKS as CRISIS_ASKS };
