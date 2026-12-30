import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { groupMoney } from "./groupCash";
import { payTaxNow } from "./finance";
import { bestModel } from "./ai";
import { chainWorth } from "./stores";
import { clubWorth } from "./clubs";
import { airportName, airportWorth } from "./airports";
import { PLANTS } from "./energydata";
import { PRODUCTS } from "./industrydata";
import { factoryWorth } from "./industry";
import { plantWorth } from "./plants";
import { megaTitle, megaWorth } from "./mega";
import { CITIES } from "./data/cities";
import { LABEL, type GroupKind } from "./bids";
import { counselEdge } from "./legal";
import { lately } from "./scale";
import { clamp, fmtM } from "./sisters";
import { remember } from "./trophies";
import { BLOCS, BLOC_IDS, LEAD, VOTES, topReigns, blocOf, coOf, lead, lose, mainCo, partIn, politicsStory, reignText, votesOf, unit, yearSales, type BlocId, type PoliticsState } from "./politics";
import type { Pnl } from "./energy";
import type { Dilemma } from "./moments";
import type { Say } from "./features";
import type { CityId, Decision, Entity, GameState } from "./types";

/**
 * An investigation: a letter, something that comes up, a hearing where you answer three questions, and a vote. The seats against
 * you stay against you; those who don't know yet are the ones to win. More than half against you costs money, and far more than
 * half costs you a part of a company.
 */

export type HearKind = "facts" | "plain" | "joke" | "promise" | "praise";
export interface Member { name: string; note: string; likes: HearKind; cant: HearKind }
export interface Question { by: number; text: string; answers: { text: string; kind: HearKind }[]; pick?: number; mood?: -1 | 0 | 1 }
export interface Hearing { members: Member[]; asks: Question[] }
export type ProbeStep = { kind: "letter" | "witness"; until: number; what?: WitnessKind } | { kind: "hearing"; until: number; hearing: Hearing };
/** `mood` is the part of the doubters that is for you now, `heavy` how hard it lands. */
export interface Probe { id: string; bloc: BlocId; sector: GroupKind; week: number; vote: number; mood: number; heavy: number; next: number; done: ("letter" | "witness" | "hearing")[]; step?: ProbeStep }
export type Ruling = "free" | "fine" | "tax" | "split";
export interface Verdict { id: string; bloc: BlocId; sector: GroupKind; week: number; until: number; forYou: number; against: number; /** Out of the doubters: who went which way. */ came: number; left: number; ruling: Ruling; fine: Cents }
export interface PastProbe { bloc: BlocId; sector: GroupKind; week: number; ruling: Ruling | "deal" | "stopped"; sum: Cents }
/** Something of this company there has to go. */
export interface SaleOrder { bloc: BlocId; sector: GroupKind; week: number; until: number }

const TAX = 0.16, RULE_WEEKS = 104, ORDER_WEEKS = 26, WAIT = 4;
const pct = (x: number) => `${Math.round(x * 100)}%`;
export const theirName = (s: GameState, k: GroupKind): string => coOf(s, k)?.name ?? `your ${LABEL[k]}`;

// ───────────────────────── The letter, and what comes up ─────────────────────────

interface Here { s: GameState; P: PoliticsState; p: Probe; u: Cents; rng: Rng; say: Say; pnl?: Pnl }
const pay = (h: Here, x: Cents) => { const main = mainCo(h.s), c = Math.min(x, Math.max(0, main.ledger.cash)); if (c > 0) expense(main, "fees", c, h.pnl); };
const sway = (h: Here, x: number) => { h.p.mood = clamp(h.p.mood + x, 0.05, 0.95); };
/** What a part of the sales there costs in a normal week. */
export const ruleWeek = (s: GameState, k: GroupKind, b: BlocId, part: number): Cents => Math.round(lately(coOf(s, k), 8).sales * partIn(s, k, b) * part);
/** What a deal costs: more with more seats against you, and more again when they know that you always pay. */
export const dealPart = (s: GameState, P: PoliticsState, p: Pick<Probe, "bloc">): number => Math.round((0.06 + clamp(lead(P.blocs[p.bloc]) - LEAD, 0, 30) * 0.003) * (1 + 0.5 * P.past.filter((x) => x.bloc === p.bloc && x.ruling === "deal" && s.week - x.week < 260).length) * 100) / 100;
const judge = (h: Here) => clamp(0.12 + counselEdge(h.s), 0.1, 0.5);

const letter = (h: Here): Dilemma => ({
  icon: "gavel", title: `${BLOCS[h.p.bloc].label} opens an investigation`, quiet: 0,
  text: `Forty people with empty boxes stand in the hall of ${theirName(h.s, h.p.sector)}. ${reignText(h.s, h.p.sector)}, and they want to know how. The vote is in ${h.p.vote - h.s.week} weeks.`,
  options: [
    { label: "Open every door", sub: "The doubters like it, and it lands softer", run: () => { sway(h, 0.1); h.p.heavy *= 0.75; h.say("🏛️ They get coffee, a room with a window, and all the keys.", "neutral"); } },
    { label: "Send forty lawyers", sub: `${pct(judge(h))} that a judge stops it. Otherwise it lands harder`, cost: h.u * 3, run: () => {
      pay(h, h.u * 3);
      if (h.rng.chance(judge(h))) { close(h.s, h.P, "stopped", 60); lose(h.P.blocs[h.p.bloc], 3); h.say("⚖️ A judge finds a mistake on page 3. The boxes go home empty.", "good", politicsStory(h.s, "Investigation stopped over a stamp", `It had the wrong date. ${BLOCS[h.p.bloc].label} is furious, and will be more careful the next time.`, 84)); }
      else { sway(h, -0.08); h.p.heavy *= 1.2; h.say("⚖️ The judge lets them go on. They are not in a better mood now.", "bad"); }
    } },
    { label: "Make a deal today", sub: `${pct(dealPart(h.s, h.P, h.p))} of the sales there for two years: about ${fmtM(ruleWeek(h.s, h.p.sector, h.p.bloc, dealPart(h.s, h.P, h.p)))} a week. Then it is over`, run: () => {
      h.P.rules.push({ bloc: h.p.bloc, sector: h.p.sector, part: dealPart(h.s, h.P, h.p), until: h.s.week + RULE_WEEKS, why: "promise" }); close(h.s, h.P, "deal", 130);
      h.say(`🤝 You shake hands with ${BLOCS[h.p.bloc].label}. The investigation is over.`, "good", politicsStory(h.s, "A deal before breakfast", `${mainCo(h.s).name} pays for two years, and nobody has to read 11,000 pages.`, 84));
    } },
  ],
});

export type WitnessKind = "box" | "mail" | "rival" | "report" | "queue" | "dinner" | "teacher" | "tape" | "farmer" | "robot" | "bill";
const WITNESS: Record<WitnessKind, { fits: (h: Here) => boolean; show: (h: Here) => Dilemma }> = {
  box: { fits: () => true, show: (h) => ({ icon: "box", title: "A box with 11,000 pages", quiet: 0, text: "Somebody who worked for you until May has brought it to the parliament. By bike.", options: [
    { label: "Explain every page", sub: "Slow and dear, but the doubters see that you do it", cost: h.u * 2, run: () => { pay(h, h.u * 2); sway(h, 0.07); } },
    { label: "Offer a settlement", sub: "3 in 4 that the box gets lost. If not, everybody hears about it", cost: h.u * 3, run: () => { pay(h, h.u * 3); if (h.rng.chance(0.75)) { sway(h, 0.14); h.say("📦 The box fell into a canal. How sad.", "good"); } else { sway(h, -0.18); h.say("📦 The offer was page 11,001 of the box.", "bad"); } } },
    { label: "“That is not our box”", sub: "It has your logo on it", run: () => sway(h, -0.1) },
  ] }) },
  mail: { fits: () => true, show: (h) => ({ icon: "mail", title: "An e-mail of yours: “We will eat them all”", quiet: 1, text: "It is from three years ago, at 23:41. It is on every front page, with a photo of you with your mouth open.", options: [
    { label: "It was about cookies", sub: "Half a chance that they laugh", run: () => { if (h.rng.chance(0.5)) { sway(h, 0.12); h.say("🍪 They laugh. Somebody sends you a box of cookies.", "good"); } else { sway(h, -0.12); h.say("🍪 Nobody laughs. There were no cookies in that week.", "bad"); } } },
    { label: "Say sorry", sub: "On television, in a sweater", run: () => sway(h, 0.03) },
    { label: "Say nothing", sub: "They will think the rest", run: () => sway(h, -0.07) },
  ] }) },
  rival: { fits: () => true, show: (h) => ({ icon: "swords", title: "A competitor cries on television", quiet: 1, text: `He had a nice company, he says, and then you came. He has brought his dog. ${pct(0.62)} of those who watch feel sorry for the dog.`, options: [
    { label: "Give him a contract", sub: "He stops crying at once", cost: h.u * 3, run: () => { pay(h, h.u * 3); sway(h, 0.1); h.say("🐕 He works with you now. The dog has a cushion in your office.", "good"); } },
    { label: "Let him cry", sub: "It passes", run: () => sway(h, -0.05) },
    { label: "Show what he earns", sub: "Half a chance that it turns against him, and else against you", run: () => { if (h.rng.chance(0.5)) { sway(h, 0.13); h.say("🐕 He has a boat with a smaller boat in it. Nobody feels sorry any more.", "good"); } else { sway(h, -0.13); h.say("🐕 People find it very low of you.", "bad"); } } },
  ] }) },
  report: { fits: () => true, show: (h) => ({ icon: "book", title: "A professor has a question", quiet: 2, text: "She writes the report they vote on. She asks for all your prices of ten years, and she reads fast.", options: [
    { label: "Give her everything", sub: "What is in it helps you, or it doesn't: 3 in 5 that it does", run: () => { if (h.rng.chance(0.6)) { sway(h, 0.13); h.say("📘 Her report: your prices went down more often than up.", "good"); } else { sway(h, -0.12); h.say("📘 Her report has a graph. It goes up very steeply.", "bad"); } } },
    { label: "Pay for a report of your own", sub: "900 pages, and a nicer graph", cost: h.u * 2, run: () => { pay(h, h.u * 2); sway(h, 0.06); } },
    { label: "Send her half of it", sub: "She will notice", run: () => sway(h, -0.05) },
  ] }) },
  teacher: { fits: () => true, show: (h) => ({ icon: "school", title: "Your old teacher takes the stand", quiet: 1, text: "She is 84, she has brought your drawings, and she looks at you over her glasses. The whole room sits up straight.", options: [
    { label: "“Good morning, miss”", sub: "3 in 5 that she says something kind", run: () => { if (h.rng.chance(0.6)) { sway(h, 0.12); h.say("🍎 “Always gave half of the sandwich away,” she says. Two members look for a handkerchief.", "good"); } else { sway(h, -0.09); h.say("🍎 “Never gave the ball back,” she says. The whole room writes it down.", "bad"); } } },
    { label: "Let her talk", sub: "It takes an hour, and it is mostly about her cat", run: () => sway(h, 0.02) },
    { label: "Ask to hear somebody else", sub: "She heard that", run: () => sway(h, -0.08) },
  ] }) },
  tape: { fits: () => true, show: (h) => ({ icon: "mic", title: "There is a tape of a meeting", quiet: 0, text: "Forty minutes, from two years ago. Most of it is somebody who can't find the light. At minute thirty-one it gets interesting.", options: [
    { label: "Play all of it", sub: "The light is found at minute nine. It helps that you hide nothing", run: () => { if (h.rng.chance(0.65)) { sway(h, 0.09); h.say("📼 By minute thirty-one everybody was asleep.", "good"); } else { sway(h, -0.1); h.say("📼 Nobody was asleep at minute thirty-one.", "bad"); } } },
    { label: "Your lawyers say it may not be used", sub: "It costs money. The judge agrees, and everybody wonders", cost: h.u * 1.5, run: () => { pay(h, h.u * 1.5); sway(h, -0.01); } },
    { label: "“That is not my voice”", sub: "You sneeze exactly like that", run: () => sway(h, -0.12) },
  ] }) },
  farmer: { fits: () => true, show: (h) => ({ icon: "leaf", title: "A farmer came by tractor", quiet: 0, text: "Nine hours, for three sentences. He sells you beans, milk or land, he can't remember which, and he wants to say something about it.", options: [
    { label: "Thank him, and pay for the diesel", sub: "The three sentences are kind", cost: Math.round(h.u * 0.1), run: () => { pay(h, Math.round(h.u * 0.1)); sway(h, 0.06); } },
    { label: "Tell all farmers they get more", sub: "It is true from tomorrow on", cost: h.u * 3, run: () => { pay(h, h.u * 3); sway(h, 0.15); h.say("🚜 Forty tractors blow their horns in front of the parliament. It is meant nicely.", "good"); } },
    { label: "Ask who sent him", sub: "His wife. She is watching", run: () => sway(h, -0.07) },
  ] }) },
  robot: { fits: (h) => h.p.sector === "ai", show: (h) => ({ icon: "ai", title: "They want to hear the machine itself", quiet: 1, text: "It gets a chair, a glass of water and a name tag. Everybody is a bit nervous, except the machine.", options: [
    { label: "Let it say what it wants", sub: "2 in 3 that it goes well", run: () => { if (h.rng.chance(2 / 3)) { sway(h, 0.16); h.say("🤖 “I would also like some rules,” it says. They clap.", "good"); } else { sway(h, -0.15); h.say("🤖 It corrected the president. Three times.", "bad"); } } },
    { label: "Read out something you wrote", sub: "It is polite, and a bit dull", run: () => sway(h, 0.03) },
    { label: "It is not well today", sub: "They have never heard that one before", run: () => sway(h, -0.06) },
  ] }) },
  bill: { fits: () => true, show: (h) => ({ icon: "receipt", title: "Somebody kept every receipt", quiet: 1, text: "A woman from a village has bought from you every week for nineteen years. She puts four shoe boxes on the table.", options: [
    { label: "Go through them with her", sub: "It takes the whole afternoon. 3 in 5 that it helps", run: () => { if (h.rng.chance(0.6)) { sway(h, 0.13); h.say("🧾 It got cheaper, all in all. She is as surprised as everybody.", "good"); } else { sway(h, -0.1); h.say("🧾 There is a graph on the last shoe box. She drew it herself.", "bad"); } } },
    { label: "Give her nineteen years of discount", sub: "She blushes. Some members think it is a trick", cost: Math.round(h.u * 0.3), run: () => { pay(h, Math.round(h.u * 0.3)); sway(h, 0.04); } },
    { label: "Ask if she is a member of the club", sub: "She has never heard of a club. That is the problem", run: () => sway(h, -0.06) },
  ] }) },
  queue: { fits: (h) => h.p.sector !== "mega", show: (h) => ({ icon: "team", title: "Your customers want to help", quiet: 0, text: "Two thousand of them stand in front of the parliament. They made their own signs, and most of the words are spelled right.", options: [
    { label: "Bring them soup", sub: "That is all", cost: Math.round(h.u * 0.2), run: () => { pay(h, Math.round(h.u * 0.2)); sway(h, 0.05); } },
    { label: "Pay for flags and buses", sub: "Twenty thousand of them. 1 in 3 that a paper asks who paid", cost: h.u, run: () => { pay(h, h.u); if (h.rng.chance(1 / 3)) { sway(h, -0.14); h.say("🚌 A driver talks. “We were paid with sandwiches.”", "bad"); } else { sway(h, 0.14); h.say("🚩 It looks like a holiday. Even two members wave a flag.", "good"); } } },
    { label: "Ask them to go home", sub: "A parliament should decide in peace", run: () => sway(h, 0.02) },
  ] }) },
  dinner: { fits: () => true, show: (h) => ({ icon: "call", title: "“We could talk about this”", quiet: 2, text: "One of the doubters knows a small restaurant with no windows. He would bring four friends.", options: [
    { label: "Go, and only talk", sub: "It helps a little", run: () => sway(h, 0.05) },
    { label: "Go, and bring a present", sub: "It helps a lot. 1 in 3 that somebody takes a photo", cost: h.u, run: () => { pay(h, h.u); if (h.rng.chance(1 / 3)) { sway(h, -0.2); h.p.heavy *= 1.1; lose(h.P.blocs[h.p.bloc], 4); h.say("📸 The waiter was from a newspaper.", "bad", politicsStory(h.s, "A watch for five friends", `Five members of the parliament suddenly know what time it is. ${mainCo(h.s).name} says it was a birthday.`, 90)); } else sway(h, 0.18); } },
    { label: "Stay at home", sub: "Nobody can take a photo of that", run: () => undefined },
  ] }) },
};
const WITNESSES = Object.keys(WITNESS) as WitnessKind[];

const here = (s: GameState, P: PoliticsState, say: Say, pnl?: Pnl): Here | null => (P.probe ? { s, P, p: P.probe, u: unit(s), say, pnl, rng: Rng.fromSeed(s.seed, `probe:${P.probe.id}:${P.probe.step?.kind ?? ""}`) } : null);
const dilemma = (h: Here): Dilemma | null => (h.p.step?.kind === "letter" ? letter(h) : h.p.step?.kind === "witness" ? WITNESS[h.p.step.what!].show(h) : null);
/** What the investigation asks from you this week, or null. */
export function probeMoment(s: GameState): (Dilemma & { until: number; kind: "letter" | "witness" }) | null {
  const P = s.politics, h = P && here(s, P, () => undefined), d = h && dilemma(h);
  return d ? { ...d, until: h!.p.step!.until, kind: h!.p.step!.kind as "letter" | "witness" } : null;
}
export function answerProbe(s: GameState, P: PoliticsState, pick: number, say: Say, pnl?: Pnl): string | null {
  const h = here(s, P, say, pnl), d = h && dilemma(h), o = d?.options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.cost && mainCo(s).ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  const kind = h.p.step!.kind; delete h.p.step; h.p.done.push(kind);
  h.p.next = s.week + (kind === "letter" ? h.rng.int(4, 6) : h.rng.int(4, 6));
  o.run();
  return null;
}

// ───────────────────────── The hearing ─────────────────────────

const MEMBERS: Record<BlocId, Member[]> = {
  europe: [
    { name: "Agathe Vermeire", note: "Reads every page, and the footnotes", likes: "facts", cant: "joke" }, { name: "Otto Kessel", note: "Has been here for 31 years, and likes to hear that", likes: "praise", cant: "plain" },
    { name: "Lucía Farrant", note: "Laughs easily, and forgets nothing", likes: "joke", cant: "praise" }, { name: "Teodor Wicks", note: "There are elections in May", likes: "promise", cant: "facts" }, { name: "Marit Holm", note: "Hates difficult words", likes: "plain", cant: "facts" },
  ],
  america: [
    { name: "Walt Dunmore", note: "Was a farmer. Says it often", likes: "plain", cant: "facts" }, { name: "Bell Carraway", note: "Is on television tonight, and knows it", likes: "praise", cant: "facts" },
    { name: "June Abara", note: "Was a professor of numbers", likes: "facts", cant: "praise" }, { name: "Chuck Ellery", note: "Tells a joke first", likes: "joke", cant: "plain" }, { name: "Rosa Quintero", note: "Wants to bring something home for her voters", likes: "promise", cant: "joke" },
  ],
  asia: [
    { name: "Hiro Tanabe", note: "Says little, writes everything down", likes: "facts", cant: "joke" }, { name: "Noor Al Sahra", note: "Built half of her city, and loves to hear it", likes: "praise", cant: "plain" },
    { name: "Bruce Whitlam-Oakes", note: "Came in shorts", likes: "joke", cant: "praise" }, { name: "Mei Tachibana", note: "Asks what is in it for the villages", likes: "promise", cant: "praise" }, { name: "Des Corrigan", note: "Wants an answer his mother understands", likes: "plain", cant: "facts" },
  ],
};
type Q = { of?: GroupKind; text: string; answers: Partial<Record<HearKind, string>> };
const QUESTIONS: Q[] = [
  { text: "How much is enough for you?", answers: { facts: "“We earn eleven cents on every dollar. Here is the table.”", plain: "“I like to work. That is all.”", joke: "“My mother asks me the same thing every Sunday.”", promise: "“Enough to build a hospital here. We start in spring.”", praise: "“You ask what nobody dares to ask.”" } },
  { text: "Why do all the small ones disappear next to you?", answers: { facts: "“212 closed and 340 opened. It is on page 6.”", plain: "“Because people like it with us. Sorry about that.”", joke: "“I was a small one. I had one coffee machine, and it leaked.”", promise: "“We put up a fund for small companies. This year.”" } },
  { text: "My phone shows an advertisement the moment I think of something. Is that you?", answers: { facts: "“No. We keep eight things about you, and that is not one of them.”", plain: "“No. I have that too, and I hate it.”", joke: "“What were you thinking of? Then I can check.”", praise: "“With a mind like yours, I would also want to know.”" } },
  { text: "Who tells you no?", answers: { facts: "“A board of nine. They said no 14 times last year.”", plain: "“You do, today.”", joke: "“My cat. Every morning.”", praise: "“People like you, and that is how it should be.”" } },
  { text: "What do you pay in tax here?", answers: { facts: "“It is in the green folder, week by week.”", plain: "“A lot, and I don't like it more than you do.”", promise: "“From now on every cent is on a website.”", praise: "“You wrote that law yourself, didn't you? It is very good.”" } },
  { text: "If you stop tomorrow, what happens to my town?", answers: { facts: "“4,200 jobs, and 61 bakeries that sell to us.”", plain: "“It would be bad. So we don't stop.”", promise: "“We sign for twenty years. I have a pen with me.”", joke: "“Then finally somebody finds a place to park.”" } },
  { text: "What did the last thing you bought cost?", answers: { facts: "“Four dollars twenty. I have the receipt here.”", plain: "“A coffee. I paid for it, yes.”", joke: "“It depends. Is this parliament for sale?”", praise: "“Less than what this building gives to people.”" } },
  { text: "Would your own grandmother buy from you?", answers: { facts: "“She does. On Thursdays, for 38 dollars.”", plain: "“She does, and she complains.”", joke: "“Only with a discount. I taught her that.”", promise: "“I will ask her tonight, and I do what she says.”" } },
  { text: "Why did you need four lawyers to come here today?", answers: { facts: "“They read 6,100 pages. I read 900.”", plain: "“Because I am a bit afraid of you.”", joke: "“The fifth one is parking the car.”", praise: "“Because you ask better questions than most people.”" } },
  { text: "What will you do differently next year?", answers: { facts: "“Three things. They are on page 2, with a date.”", plain: "“Listen earlier. This is no fun.”", promise: "“I will come back here in a year, without being asked.”", praise: "“Exactly what you wrote in your letter of March.”" } },
  { of: "ai", text: "Can you switch it off?", answers: { facts: "“Yes. Four people have a key, and it takes nine seconds.”", plain: "“Yes. There is a plug.”", joke: "“I asked it. It said: ask me after lunch.”", promise: "“You get a red button of your own, in this room.”" } },
  { of: "ai", text: "Does it know what I ate yesterday?", answers: { facts: "“No. Conversations are deleted after 30 days.”", plain: "“Only if you told it.”", joke: "“No, but the sauce on your tie does.”", praise: "“No. And you look like somebody who eats very well.”" } },
  { of: "ai", text: "My daughter lets it do her homework. Is that normal?", answers: { facts: "“41% of all children do. Their marks went up by half a point.”", plain: "“Mine too. We talk about it at home.”", promise: "“It will ask her a question back, from Monday on.”", joke: "“Is she looking for a job?”" } },
  { of: "stores", text: "Why is milk cheaper with you than at the farm?", answers: { facts: "“We lose two cents on every litre. Page 14.”", plain: "“Because we buy a lot of it.”", promise: "“Farmers get five cents more, from tomorrow on.”", joke: "“We asked the cow, and she was fine with it.”" } },
  { of: "sports", text: "What if two of your clubs play each other?", answers: { facts: "“It happened 6 times. They won 3 each.”", plain: "“Then I sit at home, and I am nervous twice.”", joke: "“Then I always win, and I always lose.”", praise: "“You saw that match? You really know football.”" } },
  { of: "air", text: "My flight was 11 hours late. Was that you?", answers: { facts: "“92.4% leave on time. Yours was the other one.”", plain: "“Yes. I am sorry.”", promise: "“Everybody who waits three hours flies free the next time.”", joke: "“You had eleven hours of holiday more.”" } },
  { of: "industry", text: "Everything around me was made by you. Even this chair?", answers: { facts: "“The steel, yes. The wood is from somebody else.”", plain: "“Yes. Is it comfortable?”", joke: "“Don't lean back too far.”", promise: "“From next year on, a third of what we make is for small companies.”" } },
  { of: "energy", text: "Why does my mother pay more for light than for bread?", answers: { facts: "“62% of the bill is tax and cables.”", plain: "“She shouldn't.”", promise: "“Everybody over 70 gets a fixed price.”", praise: "“She must be proud that you ask.”" } },
];
function stage(s: GameState, p: Probe): Hearing {
  const rng = Rng.fromSeed(s.seed, `hearing:${p.id}`), mix = <T,>(l: T[]): T[] => { const from = [...l], out: T[] = []; while (from.length) out.push(from.splice(rng.int(0, from.length - 1), 1)[0]!); return out; }, left = [...MEMBERS[p.bloc]], members = Array.from({ length: 3 }, () => left.splice(rng.int(0, left.length - 1), 1)[0]!), pool = QUESTIONS.filter((q) => !q.of || q.of === p.sector), asks: Question[] = [];
  members.forEach((m, by) => {
    const fit = pool.filter((q) => q.answers[m.likes] && !asks.some((a) => a.text === q.text)), own = fit.filter((q) => q.of), q = by === 0 && own.length ? rng.pick(own) : rng.pick(fit.length ? fit : pool);
    // One answer they love, one they can't stand if there is one, and one in between.
    const kinds = Object.keys(q.answers) as HearKind[], rest = kinds.filter((k) => k !== m.likes && k !== m.cant), bad = q.answers[m.cant] ? m.cant : undefined;
    const three = mix([m.likes, ...(bad ? [bad] : []), ...mix(rest)].slice(0, 3));
    asks.push({ by, text: q.text, answers: three.filter((k) => q.answers[k]).map((kind) => ({ kind, text: q.answers[kind]! })) });
  });
  return { members, asks };
}
export const hearingNow = (s: GameState): Hearing | null => { const x = s.politics?.probe?.step; return x?.kind === "hearing" ? x.hearing : null; };
/** An answer to the next question. After the third one it is over. */
export function sayAtHearing(s: GameState, P: PoliticsState, pick: number): string | null {
  const p = P.probe, step = p?.step;
  if (!p || step?.kind !== "hearing") return "Nobody asks you anything now.";
  const q = step.hearing.asks.find((x) => x.pick === undefined), a = q?.answers[pick];
  if (!q || !a) return "Nobody asks you anything now.";
  const m = step.hearing.members[q.by]!, mood = a.kind === m.likes ? 1 : a.kind === m.cant ? -1 : 0;
  q.pick = pick; q.mood = mood; p.mood = clamp(p.mood + (mood > 0 ? 0.13 : mood < 0 ? -0.12 : 0.01), 0.05, 0.95);
  return null;
}
const hearingOver = (h: Hearing) => h.asks.every((q) => q.pick !== undefined);

// ───────────────────────── The vote ─────────────────────────

/** How many votes against you it takes for each ruling. */
export const RULINGS: { ruling: Ruling; from: number }[] = [{ ruling: "split", from: 44 }, { ruling: "tax", from: 38 }, { ruling: "fine", from: 31 }, { ruling: "free", from: 0 }];
export const rulingFor = (against: number): Ruling => RULINGS.find((x) => against >= x.from)!.ruling;
/** What it looks like now: the seats when the doubters vote as they feel today. */
export function forecast(s: GameState, p: Probe): { against: number; ruling: Ruling } { const x = votesOf(s.politics!.blocs[p.bloc]), against = Math.round(x.against + x.open * (1 - p.mood)); return { against, ruling: rulingFor(against) }; }
const niceSum = (x: number): Cents => { const v = Math.max(1_000_000_00, x), p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
export const fineFor = (s: GameState, p: Pick<Probe, "sector" | "heavy">, against: number): Cents => { const x = Math.max(yearSales(s, p.sector) * 0.07, unit(s) * 4); return niceSum(x * (0.8 + clamp(against - 31, 0, 13) * 0.09) * p.heavy); };

function close(s: GameState, P: PoliticsState, ruling: PastProbe["ruling"], quiet: number, sum: Cents = 0): void {
  const p = P.probe; if (!p) return;
  P.past = [...P.past, { bloc: p.bloc, sector: p.sector, week: s.week, ruling, sum }].slice(-12);
  P.blocs[p.bloc].quiet = s.week + quiet; delete P.blocs[p.bloc].warned; P.nextProbe = s.week + 26; delete P.probe;
}
function vote(s: GameState, P: PoliticsState, p: Probe, say: Say): void {
  const B = P.blocs[p.bloc], x = votesOf(B), rng = Rng.fromSeed(s.seed, `vote:${p.id}`), left = clamp(Math.round(x.open * (1 - p.mood) + rng.normal(0, 1.4)), 0, x.open), against = x.against + left, ruling = rulingFor(against), where = BLOCS[p.bloc].label, who = theirName(s, p.sector);
  const fine = ruling === "free" ? 0 : Math.round(fineFor(s, p, against) * (ruling === "fine" ? 1 : 0.6));
  P.verdict = { id: p.id, bloc: p.bloc, sector: p.sector, week: s.week, until: s.week + WAIT, forYou: x.forYou, against: x.against, came: x.open - left, left, ruling, fine };
  if (ruling === "tax") P.rules.push({ bloc: p.bloc, sector: p.sector, part: Math.round(TAX * p.heavy * 100) / 100, until: s.week + RULE_WEEKS, why: "tax" });
  if (ruling === "split") P.order = { bloc: p.bloc, sector: p.sector, week: s.week, until: s.week + ORDER_WEEKS };
  if (ruling === "free") remember(s, { kind: "verdict", head: `${where} lets you go`, sub: `${against} of ${VOTES} against you` });
  B.cross = Math.max(0, B.cross - (ruling === "free" ? 6 : 9));
  close(s, P, ruling, ruling === "free" ? 156 : 117, fine);
  say(ruling === "free" ? `🏛️ ${where} votes: ${against} of ${VOTES} against you. That is not enough. ${who} is free to go.` : `🏛️ ${where} votes: ${against} of ${VOTES} against you. ${ruling === "fine" ? `A fine of ${fmtM(fine)}` : ruling === "tax" ? `A fine of ${fmtM(fine)}, and a tax for giants` : `A fine of ${fmtM(fine)}, and a part of ${who} has to be sold`}.`, ruling === "free" ? "good" : "bad",
    politicsStory(s, ruling === "free" ? `${where} finds nothing` : ruling === "fine" ? `A fine of ${fmtM(fine)}` : ruling === "tax" ? `${where} invents a tax for giants` : `${where} cuts ${who} in two`, ruling === "free" ? "The boxes are carried back. One of them is missing, and so are the biscuits." : ruling === "split" ? "Nobody should be that big, says the chair. Then the lights went out: the bill was not paid." : "“It hurts, and it should”, says the chair of the committee.", 97));
}
export function settleFine(s: GameState, P: PoliticsState, how: "now" | "weeks" | "appeal", say: Say): string | null {
  const v = P.verdict;
  if (!v) return "There is nothing to pay.";
  const f = { id: v.id, bloc: v.bloc, sector: v.sector, total: v.fine, left: v.fine, perWeek: Math.ceil(v.fine / 52) }, main = mainCo(s);
  if (!v.fine) { delete P.verdict; return null; }
  if (how === "now") { const sum = Math.round(v.fine * 0.9); if (main.ledger.cash < sum) return `This costs ${fmtM(sum)}.`; expense(main, "fees", sum); say(`🏛️ You pay ${fmtM(sum)} at once, and get a receipt with a stamp.`, "neutral"); }
  else if (how === "weeks") P.fines.push(f);
  else {
    const cost = Math.round(v.fine * 0.03); if (main.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
    expense(main, "fees", cost); P.fines.push({ ...f, appeal: s.week + Rng.fromSeed(s.seed, `court:${v.id}`).int(14, 22), odds: appealOdds(s) }); say("⚖️ You go to a judge. Nothing is paid until they have read it.", "neutral");
  }
  delete P.verdict;
  return null;
}
export const appealOdds = (s: GameState): number => clamp(0.18 + counselEdge(s) * 0.8, 0.15, 0.5);

// ───────────────────────── What has to go ─────────────────────────

export interface Piece { icon: string; label: string; sub: string; price: Cents; decision?: Decision; run?: () => void }
/** Sold because you have to: a buyer knows that. */
const HASTE = 0.8;
const LOST = 0.5;
/** Three ways to make a company smaller, the dearest first. */
export function pieces(s: GameState): Piece[] {
  const o = s.politics?.order; if (!o) return [];
  const where = BLOCS[o.bloc].label, at = (c: CityId) => blocOf(c) === o.bloc;
  if (o.sector === "ai" && s.ai) {
    const a = s.ai, e = coOf(s, "ai")!, part = BLOCS[o.bloc].ai * LOST, price = niceSum(yearSales(s, "ai") * part * 0.45), P = s.politics!;
    const halls = a.datacenters.filter((d) => d.status === "online" && !d.works && !d.to && !a.datacenters.some((x) => x.to === d.id)).sort((x, y) => y.gpus - x.gpus), all = halls.reduce((x, d) => x + d.gpus, 0), out: typeof halls = [];
    for (const d of halls) { if (out.reduce((x, y) => x + y.gpus, 0) >= all * 0.3) break; out.push(d); }
    const chips = out.reduce((x, d) => x + d.gpus, 0), book = out.reduce((x, d) => x + d.cost - d.depreciated, 0), best = bestModel(s)?.score ?? 0;
    return [
      { icon: "team", label: `Half of your customers in ${where}`, sub: `${pct(part)} of all customers go to somebody else. They come back slowly, over years`, price, run: () => { sell(e, price, 0, 0); P.lost = Math.min(0.5, (P.lost ?? 0) + part); } },
      ...(chips ? [{ icon: "chip", label: `${chips.toLocaleString("en-US")} chips`, sub: `${out.length === 1 ? "The largest hall" : `The ${out.length} largest halls`} you have, for less than you paid`, price: Math.round(book * HASTE), run: () => { sell(e, Math.round(book * HASTE), out.reduce((x, d) => x + d.cost, 0), out.reduce((x, d) => x + d.depreciated, 0)); a.datacenters = a.datacenters.filter((d) => !out.includes(d)); } }] : []),
      { icon: "book", label: "The secret of your best model", sub: `Every other lab may read it. They come close: ${Math.round(best - 3)} points and more`, price: 0, run: () => { for (const r of a.rivals) r.score = Math.max(r.score, Math.round((best - 3 - (best - r.score) * 0.12) * 10) / 10); } },
    ];
  }
  const list: Piece[] = o.sector === "stores" ? Object.values(s.chains ?? {}).filter((c) => c.since !== undefined && at(c.city)).map((c) => ({ icon: "cart", label: c.name, sub: `${CITIES[c.city].name}, ${c.stores} stores`, price: chainWorth(s, c), decision: { type: "sellChain", chainId: c.id } as Decision }))
    : o.sector === "sports" ? Object.values(s.clubs ?? {}).filter((c) => c.since !== undefined && at(c.city)).map((c) => ({ icon: "trophy", label: c.name, sub: CITIES[c.city].name, price: clubWorth(s, c), decision: { type: "sellClub", clubId: c.id } as Decision }))
      : o.sector === "air" && s.air ? (Object.keys(s.air.airports) as CityId[]).filter(at).map((c) => ({ icon: "plane", label: airportName(c), sub: CITIES[c].name, price: airportWorth(s, c), decision: { type: "sellAirport", city: c } as Decision }))
        : o.sector === "energy" && s.energy ? s.energy.plants.filter((p) => at(p.city) && p.ready <= s.week).map((p) => ({ icon: "bolt", label: PLANTS[p.kind].name, sub: CITIES[p.city].name, price: plantWorth(s, p), decision: { type: "sellPlant", id: p.id } as Decision }))
          : o.sector === "industry" && s.industry ? s.industry.factories.filter((f) => at(f.city) && f.level > 0 && !f.works).map((f) => ({ icon: "factory", label: PRODUCTS[f.product].one, sub: CITIES[f.city].name, price: factoryWorth(s, f), decision: { type: "sellFactory", id: f.id } as Decision }))
          : o.sector === "mega" && s.mega ? s.mega.projects.filter((p) => at(p.city)).map((p) => ({ icon: "crane", label: megaTitle(p), sub: CITIES[p.city].name, price: megaWorth(s, p), decision: { type: "sellMega", kind: p.kind } as Decision })) : [];
  return list.sort((x, y) => y.price - x.price).slice(0, 3).map((x) => ({ ...x, price: Math.round(x.price * HASTE) }));
}
/** Cash in, books out, and the tax on what it made. */
function sell(e: Entity, price: Cents, cost: Cents, worn: Cents): void { post(e, [["cash", price], ["fixed_assets", -cost], ["accum_depreciation", worn], ["other_income", cost - worn - price]]); payTaxNow(e); }
export function letGo(s: GameState, P: PoliticsState, pick: number, say: Say, run: (d: Decision) => void, late?: boolean): string | null {
  const o = P.order, x = pieces(s)[pick];
  if (!o) return "Nobody asks you to sell anything.";
  if (!x) return "This is already gone.";
  if (x.run) x.run();
  else { const e = coOf(s, o.sector), was = groupMoney(s); run(x.decision!); const got = groupMoney(s) - was; if (e && got > 0) { expense(e, "fees", Math.round(got * (1 - HASTE))); payTaxNow(e); } }
  delete P.order; const B = P.blocs[o.bloc]; B.cross = Math.max(0, B.cross - 4); B.quiet = Math.max(B.quiet, s.week + 156);
  say(`✂️ ${late ? "You waited too long, so they chose" : "You let go"}: ${x.label.replace(/^(Half|The) /, (w) => w.toLowerCase())}${x.price ? `, for about ${fmtM(x.price)}` : ""}.`, late ? "bad" : "neutral", politicsStory(s, "Smaller, because it had to", `${theirName(s, o.sector)} lets go of a part. ${BLOCS[o.bloc].label} is satisfied, for now.`, 90));
  return null;
}

/** How many things from a parliament wait for an answer. */
export const politicsWaits = (s: GameState): number => { const P = s.politics; return !P ? 0 : (P.ask ? 1 : 0) + (P.order ? 1 : 0) + (P.verdict?.fine ? 1 : 0) + (P.probe?.step && !(P.probe.step.kind === "hearing" && hearingOver(P.probe.step.hearing)) ? 1 : 0); };

// ───────────────────────── Every week ─────────────────────────

export function runProbe(s: GameState, P: PoliticsState, say: Say, pnlFor: (e: Entity) => Pnl, run: (d: Decision) => void): void {
  const pnl = pnlFor(mainCo(s)), v = P.verdict, p = P.probe;
  if (v && s.week >= v.until) settleFine(s, P, "weeks", say);
  // Whoever waits too long loses the largest part.
  if (P.order && !pieces(s).length) delete P.order;
  else if (P.order && s.week >= P.order.until) letGo(s, P, 0, say, run, true);
  if (!p) {
    if (P.verdict || P.order || s.week < P.nextProbe) return;
    for (const b of BLOC_IDS) {
      const B = P.blocs[b], x = lead(B), rng = Rng.fromSeed(s.seed, `opens:${b}:${s.week}`);
      if (x < LEAD || s.week < B.quiet || B.warned === undefined || s.week - B.warned < 8 || !rng.chance(0.006 + ((x - LEAD) / VOTES) * 0.075)) continue;
      const cans = topReigns(s, b).filter((k) => k.x >= 0.3 && !P.rules.some((r) => r.bloc === b && r.sector === k.kind)), t = cans[0];
      if (!t) continue;
      P.probe = { id: `${b}:${s.week}`, bloc: b, sector: t.kind, week: s.week, vote: s.week + rng.int(21, 26), mood: clamp(0.36 + counselEdge(s) * 0.35 + rng.normal(0, 0.05), 0.2, 0.6), heavy: 1, next: s.week, done: [], step: { kind: "letter", until: s.week + WAIT } };
      say(`🏛️ ${BLOCS[b].label} opens an investigation into ${theirName(s, t.kind)}.`, "bad", politicsStory(s, `${BLOCS[b].label} knocks on the door`, `${reignText(s, t.kind)}. Forty people with empty boxes want to know how that came about.`, 96));
      return;
    }
    return;
  }
  const h = here(s, P, say, pnl)!;
  if (p.step) {
    if (p.step.kind === "hearing") {
      if (hearingOver(p.step.hearing)) { p.done.push("hearing"); delete p.step; }
      else if (s.week >= p.step.until) { p.mood = clamp(p.mood - 0.1, 0.05, 0.95); p.done.push("hearing"); delete p.step; say("🏛️ Your chair at the hearing stayed empty. They took a photo of it.", "bad", politicsStory(s, "The empty chair", "Three members asked a chair what it had to say. It said nothing.", 86)); }
    } else if (s.week >= p.step.until) {
      const d = dilemma(h)!, can = (i: number) => (d.options[i]?.cost ?? 0) <= Math.max(0, mainCo(s).ledger.cash), i = can(d.quiet) ? d.quiet : [2, 1, 0].find(can) ?? d.quiet;
      say(`🏛️ ${s.executives?.gc ? `${s.executives.gc.name} decides` : "Nobody answered, so"}: ${d.options[i]!.label.toLowerCase()}.`, "neutral"); answerProbe(s, P, i, say, pnl);
    }
    return;
  }
  if (p.done.includes("hearing")) { if (s.week >= p.vote) vote(s, P, p, say); return; }
  if (s.week < p.next) return;
  if (!p.done.includes("witness")) {
    const told = P.asked.filter((x) => x.startsWith("w:")).slice(-7), cans = WITNESSES.filter((k) => WITNESS[k].fits(h) && !told.includes(`w:${k}`)), what = Rng.fromSeed(s.seed, `witness:${p.id}`).pick(cans);
    p.step = { kind: "witness", what, until: s.week + WAIT }; P.asked = [...P.asked, `w:${what}`].slice(-30);
  } else {
    p.step = { kind: "hearing", until: s.week + WAIT, hearing: stage(s, p) }; say(`🏛️ ${BLOCS[p.bloc].label} invites you to a hearing. You can't send anybody else.`, "neutral");
  }
}
/** Everybody who can take the stand, to check it. */
export { WITNESS as PROBE_WITNESS };
