import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { payTaxNow } from "./finance";
import { bestModel } from "./ai";
import { BLOCS, BLOC_IDS, blocOf, coOf, lose, mainCo, politicsStory, unit, win, type Bloc, type BlocId, type PoliticsState } from "./politics";
import { fmtM } from "./sisters";
import type { Pnl } from "./energy";
import type { Dilemma } from "./moments";
import type { Say } from "./features";
import type { GameState } from "./types";

/** What people in a capital ask from somebody with a lot of money. A yes wins seats, a no costs some. */
export type StateAskId = "shop" | "bridge" | "school" | "factory" | "photo" | "summit" | "flood" | "roof" | "nephew" | "key" | "tax" | "statue" | "chair" | "robots" | "stamp" | "pandas" | "weather" | "train" | "power" | "museum" | "bees" | "hospital" | "song" | "wine" | "debate" | "clock" | "spy" | "island";
export interface StateAsk { id: StateAskId; bloc: BlocId; week: number; until: number }
const WEEKS = 4;

interface Here { s: GameState; P: PoliticsState; b: BlocId; B: Bloc; u: Cents; rng: Rng; say: Say; pnl?: Pnl }
const round = (x: number): Cents => { const v = Math.max(100_000_00, x), p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const pay = (h: Here, x: Cents) => { const e = mainCo(h.s), c = Math.min(x, Math.max(0, e.ledger.cash)); if (c > 0) expense(e, "fees", c, h.pnl); };
const plus = (n: number) => `+${n} seats`;
const minus = (n: number) => `${n} ${n === 1 ? "seat" : "seats"} turn${n === 1 ? "s" : ""} against you`;
const quiet = (x: string) => x.replace(/^./, (c) => c.toUpperCase());
/** An option that costs money and wins seats. */
const give = (h: Here, label: string, sub: string, k: number, n: number, then?: () => void) => { const cost = round(h.u * k); return { label, sub: sub ? `${sub}. ${plus(n)}` : plus(n), cost, run: () => { pay(h, cost); win(h.B, n); then?.(); } }; };
const no = (h: Here, label: string, sub: string, n: number) => ({ label, sub: n ? `${sub ? `${sub}. ` : ""}${quiet(minus(n))}` : sub, run: () => { if (n) lose(h.B, n); } });

const ASKS: Record<StateAskId, { fits?: (s: GameState, b: BlocId) => boolean; show: (h: Here) => Dilemma }> = {
  shop: { show: (h) => ({ icon: "cart", title: "The last shop of the village", quiet: 1, text: "800 people, one shop, and it closes on Friday. The minister grew up there. His mother still lives there, and she calls him every day.", options: [
    give(h, "Open one for them", "It will never earn a cent", 0.8, 4), give(h, "A van, twice a week", "With bread, milk and gossip", 0.2, 2), no(h, "Wish them luck", "His mother heard it", 2),
  ] }) },
  bees: { show: (h) => ({ icon: "leaf", title: "The last beekeeper", quiet: 1, text: "She is 71, she has 200 hives, and she speaks to the minister like a mother. If she stops, there will be no apples.", options: [
    give(h, "Hives on all your roofs", "With somebody who looks after them", 0.7, 4), give(h, "Buy her honey, all of it", "", 0.15, 1), no(h, "You like pears", "She remembers your face", 2),
  ] }) },
  hospital: { show: (h) => ({ icon: "heart", title: "One bed for nine hundred people", quiet: 1, text: "It is a good bed. The doctor drives two hours to it, and the road is bad too.", options: [
    give(h, "Build a hospital", "With a road to it", 6, 10, () => h.say("🏥 The first baby born there has your first name. The second one too.", "good", politicsStory(h.s, "A hospital, and a road to it", `${mainCo(h.s).name} builds what three governments promised. The doctor drives eleven minutes now.`, 83))),
    give(h, "A bus with a doctor in it", "It stops in every village on Tuesday", 1, 4), no(h, "Send plasters", "With little dogs on them", 3),
  ] }) },
  song: { show: (h) => ({ icon: "mic", title: "A song about you", quiet: 1, text: "It is number one, and it is not a kind song. The chorus is mostly your name. Even the president hums it.", options: [
    { label: "Sing along, on television", sub: `Half a chance: ${plus(5)}, or ${minus(3)}`, run: () => { if (h.rng.chance(0.5)) { win(h.B, 5); h.say("🎤 You knew all of the words. The singer asks you for a duet.", "good"); } else { lose(h.B, 3); h.say("🎤 You sang it a bit too high. There is a new song now.", "bad"); } } },
    { label: "Do nothing", sub: "It is gone by summer. 1 seat turns against you", run: () => lose(h.B, 1) },
    no(h, "Buy the record company", "Everybody buys the record first", 4),
  ] }) },
  wine: { show: (h) => ({ icon: "wine", title: "Nobody drinks their wine any more", quiet: 1, text: "Six thousand farmers, one very large lake of wine, and an election in spring. They have tractors, and they know where the capital is.", options: [
    give(h, "Pour it in all your restaurants", "It is better than it sounds", 1.4, 5), give(h, "Buy half of the lake", "", 0.6, 2), no(h, "Drink water", "The tractors stand in front of your office", 3),
  ] }) },
  debate: { fits: (s) => !!s.storeGroup || !!s.dining, show: (h) => ({ icon: "vote", title: "How much is a loaf of bread?", quiet: 1, text: "They ask it to every candidate on television, and all of them are wrong. They call you just before the show. You are the one who sells it.", options: [
    { label: "Tell all of them", sub: plus(2), run: () => win(h.B, 2) },
    { label: "Tell only the one who will win", sub: `3 in 5 that you guess right: ${plus(6)}. Otherwise ${minus(5)}`, run: () => { if (h.rng.chance(0.6)) { win(h.B, 6); h.say("🍞 \"Two dollars forty,\" and the room goes wild.", "good"); } else { lose(h.B, 5); h.say("🍞 The other one won, and knows now who called whom.", "bad"); } } },
    { label: "You don't know either", sub: "1 seat turns against you", run: () => lose(h.B, 1) },
  ] }) },
  clock: { show: (h) => ({ icon: "clock", title: "The clock of the parliament stands still", quiet: 1, text: "Since Tuesday it is ten to four, all day. The debates take much longer now, and nobody dares to say why.", options: [
    give(h, "Have it repaired", "A man of 80 climbs up, with a sandwich", 0.25, 2), give(h, "Give them a new one", "With your name, very small, on the long hand", 0.9, 4, () => { if (h.rng.chance(0.25)) { lose(h.B, 3); h.say("🕰️ The long hand points at your name at half past six. Somebody measured the letters.", "bad"); } }), no(h, "Ten to four is a good time", "", 1),
  ] }) },
  spy: { fits: (s) => !!s.air?.routes.length || !!s.ai, show: (h) => ({ icon: "eye", title: "A man in your canteen writes everything down", quiet: 1, text: "He has been there for six weeks, and he always takes the soup. He is from the ministry. He thinks that nobody noticed.", options: [
    { label: "Give him a desk", sub: `He blushes. ${plus(3)}`, run: () => { win(h.B, 3); h.say("🕵️ He has a desk, a plant and a badge now. His reports are very friendly.", "good"); } },
    { label: "Let him have his soup", sub: `1 in 3 that he heard something: ${minus(4)}`, run: () => { if (h.rng.chance(1 / 3)) { lose(h.B, 4); h.say("🕵️ He heard the joke about the minister.", "bad"); } } },
    { label: "Tell the newspapers", sub: `Half a chance: ${plus(5)}, or ${minus(5)}`, run: () => { if (h.rng.chance(0.5)) { win(h.B, 5); h.say("🕵️ The whole country laughs, and the minister has to laugh too.", "good", politicsStory(h.s, "He always took the soup", "For six weeks a man from the ministry wrote down what people said in a canteen. Most of it is about the soup.", 80)); } else { lose(h.B, 5); h.say("🕵️ He was there about the salt in the soup. It is a very serious ministry.", "bad"); } } },
  ] }) },
  island: { show: (h) => ({ icon: "island", title: "An island for sale", quiet: 2, text: "It belongs to the state, it has two goats on it, and nobody may know that they need the money. You may keep the goats.", options: [
    give(h, "Buy it, and say nothing", "It costs more than it is worth", 2.2, 6), give(h, "Buy it, and make it a park", "Everybody may walk there. The goats too", 3, 8), { label: "No, thank you", sub: "Nothing changes", run: () => undefined },
  ] }) },
  bridge: { show: (h) => ({ icon: "map", title: "Half a bridge", quiet: 1, text: "It starts on one side of the river, and stops in the middle. The money was gone. They would put your name on it.", options: [
    give(h, "Pay for the other half", "Your name in letters of two metres", 5, 8), give(h, "Pay for the lamps", "Then everybody sees where it stops", 0.8, 2), no(h, "A bridge is their job", "", 1),
  ] }) },
  school: { fits: (s) => !!s.ai && !!bestModel(s), show: (h) => ({ icon: "book", title: "Your AI in every school", quiet: 1, text: "Eleven million children, and one teacher for every thirty of them. They ask if they can have it for free.", options: [
    give(h, "For every child", "Chips and people for two years", 4, 8), give(h, "Only for the teachers", "They finally get home before dark", 1, 3), no(h, "At the normal price", "", 2),
  ] }) },
  factory: { show: (h) => ({ icon: "crane", title: "Three thousand people, on Monday", quiet: 1, text: "A car factory closes. The whole town works there, and the president calls you at home.", options: [
    give(h, "Take it over, with everybody", "They will make boxes for chips and cups", 8, 11, () => h.say("🏭 Three thousand people walk in on Monday as if nothing happened.", "good", politicsStory(h.s, "The lights stay on", `${mainCo(h.s).name} takes over a factory nobody wanted. The town gives everybody a day off, to celebrate that they have work.`, 84))),
    give(h, "Hire three hundred of them", "The ones with the best stories", 1.6, 4), no(h, "Send flowers", "They are eaten by a goat", 3),
  ] }) },
  photo: { show: (h) => ({ icon: "phone", title: "A photo, two weeks before the election", quiet: 1, text: "The prime minister would like to stand next to you, and laugh about something.", options: [
    { label: "Laugh with him", sub: `He wins 6 out of 10 times: ${plus(6)}. Otherwise ${minus(5)}`, run: () => { if (h.rng.chance(0.6)) { win(h.B, 6); h.say("🗳️ He wins. He still tells everybody about your joke.", "good"); } else { lose(h.B, 5); h.say("🗳️ He loses. The new one has the photo on her desk.", "bad"); } } },
    give(h, "Take one with everybody", "All fourteen parties, one long table", 0.4, 2), { label: "You are very busy", sub: "Nothing happens", run: () => undefined },
  ] }) },
  summit: { fits: (s, b) => Object.values(s.hotels ?? {}).some((x) => blocOf(x.city) === b), show: (h) => ({ icon: "bell", title: "Twelve presidents need a bed", quiet: 1, text: "They meet next week, and somebody forgot to book. They bring 900 guards, and one of them brings a horse.", options: [
    give(h, "Give them the whole hotel", "The horse gets a room on the ground floor", 1.5, 5), { label: "At the normal price", sub: "You earn a little, and nobody thanks you", run: () => { const e = mainCo(h.s), x = round(h.u * 0.3); post(e, [["cash", x], ["other_income", -x]], h.pnl); payTaxNow(e); } }, no(h, "You are full", "They saw the empty windows", 3),
  ] }) },
  flood: { show: (h) => ({ icon: "drop", title: "The river is in the streets", quiet: 1, text: "Forty thousand people sleep in sports halls. The army has boats, but no soup.", options: [
    give(h, "Send everything you have", "Trucks, beds, soup and coffee, for a month", 5, 9, () => h.say("🚚 The first thing people saw in the morning was your truck.", "good")), give(h, "Your trucks for a week", "", 1.2, 4), no(h, "Write something nice about it", "With a small heart", 4),
  ] }) },
  roof: { show: (h) => ({ icon: "monument", title: "The roof of the old opera", quiet: 1, text: "It fell down during the third act. Nobody was hurt, and most of the audience thought it was part of the play.", options: [
    give(h, "Build it up again", "With a seat that is always yours", 3.5, 6), give(h, "Pay for a tent", "It is loud when it rains", 0.5, 2), no(h, "You don't like opera", "", 1),
  ] }) },
  nephew: { show: (h) => ({ icon: "team", title: "A job for a nephew", quiet: 1, text: "He is 24, he is the nephew of a minister, and he would like to start as director.", options: [
    { label: "Make him director of something", sub: `${plus(4)}. 1 in 3 that a paper finds out, and then ${minus(7)}`, run: () => { win(h.B, 4); if (h.rng.chance(1 / 3)) { lose(h.B, 7); h.say("📰 A paper asks what the Director of Special Things does.", "bad", politicsStory(h.s, "The Director of Special Things", "He is 24, he has a very large desk, and his uncle decides about your permits.", 86)); } } },
    { label: "He may do the test, like everybody", sub: "He passes, to everyone's surprise. +1 seat", run: () => win(h.B, 1) }, no(h, "No", "", 2),
  ] }) },
  key: { fits: (s) => !!s.ai && !!bestModel(s), show: (h) => ({ icon: "lock", title: "Three people without a name", quiet: 1, text: "They would like to read along with your AI. Only a little, and only the bad people. They can't say who that is.", options: [
    { label: "Give them a key", sub: `${plus(9)}. Half a chance that it gets out: a tenth of your customers walks away for a year`, run: () => { win(h.B, 9); if (h.rng.chance(0.5)) { (h.s.ai!.moods ??= []).push({ what: "A key for the secret service", x: -0.1, until: h.s.week + 52 }); h.say("🔑 It got out. People ask who reads along.", "bad", politicsStory(h.s, "Somebody reads along", `${coOf(h.s, "ai")?.name ?? "The lab"} gave away a key. The three people without a name say they don't exist.`, 94)); } } },
    { label: "Only when a judge asks", sub: "+1 seat", run: () => win(h.B, 1) },
    { label: "Never, and say it out loud", sub: `${quiet(minus(4))}, but customers like it: 4% more for a year`, run: () => { lose(h.B, 4); (h.s.ai!.moods ??= []).push({ what: "You didn't give away the key", x: 0.04, until: h.s.week + 52 }); } },
  ] }) },
  tax: { show: (h) => ({ icon: "receipt", title: "“Less tax than a bakery”", quiet: 1, text: "A baker did the sums on television, with rolls. It is not quite true, but it was a very good film.", options: [
    give(h, "Pay more, because you want to", "Nobody has ever done that", 6, 9), { label: "Show how it works", sub: `60 pages. Half a chance: ${plus(3)}, or ${minus(3)}`, run: () => { if (h.rng.chance(0.5)) { win(h.B, 3); h.say("🥖 The baker read all of it. He says sorry, and gives you a bread.", "good"); } else { lose(h.B, 3); h.say("🥖 On page 41 is an island. Now everybody talks about the island.", "bad"); } } }, no(h, "Buy the bakery", "It looks exactly as bad as it sounds", 5),
  ] }) },
  statue: { show: (h) => ({ icon: "monument", title: "A statue of you", quiet: 2, text: "A mayor wants to put it on the square, four metres high. You would be pointing at something.", options: [
    give(h, "How kind", "1 in 3 that people put a cone on its head, every night", 0.3, 4, () => { if (h.rng.chance(1 / 3)) { lose(h.B, 4); h.say("🚧 The cone has its own fans now. 4 seats turn against you.", "bad"); } }),
    give(h, "Make it one of a nurse", "", 0.4, 3), { label: "Please don't", sub: "+1 seat", run: () => win(h.B, 1) },
  ] }) },
  chair: { fits: (s, b) => Object.values(s.clubs ?? {}).some((c) => c.since !== undefined && blocOf(c.city) === b), show: (h) => ({ icon: "trophy", title: "The king would like to see a match", quiet: 0, text: "He doesn't understand the rules, he says, but he likes the singing. He would sit next to you.", options: [
    give(h, "Explain it to him", "It takes 90 minutes", 0.1, 3), give(h, "Let him blow the whistle", "He does it four times, and all wrong", 0.2, 5, () => { if (h.rng.chance(0.4)) { lose(h.B, 3); h.say("👑 The other team lost because of the king. 3 seats turn against you.", "bad"); } }), no(h, "It is sold out", "", 2),
  ] }) },
  robots: { fits: (s) => !!s.ai && !!bestModel(s), show: (h) => ({ icon: "ai", title: "A law about robots", quiet: 1, text: "They don't know where to start. The draft has one line: “Robots must be nice.” They ask if you can help.", options: [
    { label: "Write it for them", sub: `Other labs get 10% fewer customers for a year. Half a chance: ${minus(6)}`, run: () => { for (const r of h.s.ai!.rivals) r.pull = { x: Math.min(r.pull && r.pull.until > h.s.week ? r.pull.x : 1, 0.9), until: h.s.week + 52 }; if (h.rng.chance(0.5)) { lose(h.B, 6); h.say("🤖 Somebody saw your logo on the draft of the law.", "bad"); } else h.say("🤖 The law passes. It is exactly as strict as you are.", "good"); } },
    give(h, "Send your best people to explain it", "Six weeks, and a lot of drawings", 0.8, 4), no(h, "Laws are not your job", "", 1),
  ] }) },
  stamp: { show: (h) => ({ icon: "mail", title: "Your face on a stamp", quiet: 1, text: "For your birthday. People will lick the back of it.", options: [
    give(h, "Pay for the party", "", 0.5, 3), { label: "Say thank you", sub: "+1 seat", run: () => win(h.B, 1) }, no(h, "Ask for a bigger one", "", 2),
  ] }) },
  pandas: { show: (h) => ({ icon: "heart", title: "Two pandas, on loan", quiet: 1, text: "The zoo can have them, but it needs a house for pandas, and pandas are difficult. A minister has already told his children.", options: [
    give(h, "Build the house", "Bamboo comes by plane, every day", 2, 5), give(h, "Pay for the bamboo", "", 0.6, 2), no(h, "Tell the children", "", 3),
  ] }) },
  weather: { fits: (s) => !!s.ai, show: (h) => ({ icon: "cloud", title: "The weather service has one computer", quiet: 1, text: "It is from 2031, and it says rain. It always says rain. They ask for a few of your chips.", options: [
    give(h, "Give them a whole hall", "Now they also know about Thursday", 1.8, 5), give(h, "Lend them some at night", "", 0.4, 2), no(h, "It usually rains anyway", "", 1),
  ] }) },
  train: { show: (h) => ({ icon: "train", title: "No trains until further notice", quiet: 1, text: "The drivers are on strike, and the president's own mother stands on platform 4. He asks if you know somebody with buses.", options: [
    give(h, "Buy six hundred buses", "And coffee on board", 3, 6), give(h, "Free coffee on every platform", "", 0.4, 3), no(h, "Tell her to take a taxi", "", 2),
  ] }) },
  power: { fits: (s, b) => !!s.energy?.plants.some((p) => blocOf(p.city) === b), show: (h) => ({ icon: "bolt", title: "The coldest week in forty years", quiet: 1, text: "They need all the power there is. You could ask any price you want, and they know that you know.", options: [
    { label: "Ask any price you want", sub: `You get ${fmtM(round(h.u * 3))}. ${quiet(minus(7))}`, run: () => { const e = coOf(h.s, "energy") ?? mainCo(h.s), x = round(h.u * 3); post(e, [["cash", x], ["other_income", -x]], h.pnl && e === mainCo(h.s) ? h.pnl : undefined); payTaxNow(e); lose(h.B, 7); } },
    { label: "The normal price", sub: plus(3), run: () => win(h.B, 3) }, give(h, "Free for hospitals and schools", "", 1.2, 7),
  ] }) },
  museum: { show: (h) => ({ icon: "monument", title: "A painting leaves the country", quiet: 1, text: "It is of a woman with a jug. A man with a boat has bought it. The whole country suddenly loves it.", options: [
    give(h, "Buy it, and hang it back", "", 4, 7), give(h, "Pay for a very good copy", "Nobody says it out loud", 0.3, 1), no(h, "Buy it for your own office", "It fits above the sofa", 6),
  ] }) },
};
const IDS = Object.keys(ASKS) as StateAskId[];

function here(s: GameState, P: PoliticsState, say: Say, pnl?: Pnl): Here | null {
  const x = P.ask;
  return x ? { s, P, b: x.bloc, B: P.blocs[x.bloc], u: unit(s), rng: Rng.fromSeed(s.seed, `stateanswer:${x.id}:${x.week}`), say, pnl } : null;
}
/** What a capital asks from you this week, or null. */
export function stateMoment(s: GameState): (Dilemma & { until: number; bloc: BlocId }) | null { const P = s.politics, h = P && here(s, P, () => undefined); return h ? { ...ASKS[P!.ask!.id].show(h), until: P!.ask!.until, bloc: h.b } : null; }
function settle(P: PoliticsState, week: number, rng: Rng): void { delete P.ask; P.nextAsk = week + rng.int(7, 15); }
export function answerState(s: GameState, P: PoliticsState, pick: number, say: Say): string | null {
  const h = here(s, P, say), o = h && ASKS[P.ask!.id].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.cost && mainCo(s).ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(P, s.week, h.rng);
  return null;
}
export function runStateAsks(s: GameState, P: PoliticsState, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `stateasks:${s.week}`);
  if (P.ask) {
    // Without an answer they have to do without you, and they remember it a little.
    if (s.week >= P.ask.until) { say(`🏛️ ${BLOCS[P.ask.bloc].label} never heard back from you.`, "neutral"); lose(P.blocs[P.ask.bloc], 1.5); settle(P, s.week, rng); }
    return;
  }
  if (s.week < P.nextAsk || P.probe?.step) return;
  const told = P.asked.filter((x) => !x.startsWith("w:")), cans = BLOC_IDS.flatMap((b) => IDS.filter((id) => (ASKS[id].fits?.(s, b) ?? true) && !told.slice(-Math.min(12, IDS.length - 6)).includes(id)).map((id) => ({ id, b })));
  if (!cans.length) { P.nextAsk = s.week + 4; return; }
  const x = rng.pick(cans);
  P.ask = { id: x.id, bloc: x.b, week: s.week, until: s.week + WEEKS }; P.asked = [...P.asked, x.id].slice(-30);
}

/** Everything that can come up here, to check it. */
export { ASKS as STATE_ASKS };
