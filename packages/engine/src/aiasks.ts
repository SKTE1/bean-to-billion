import { aiCo, bestModel, dealGpus, totalGpus, type AiState, type EnterpriseDeal } from "./ai";
import { freePeople, isBuilding, kindOf, workNow, worksOut } from "./aiwork";
import { chipCount } from "./aichips";
import { expense, post } from "./ledger";
import type { Cents } from "./money";
import { Rng } from "./rng";
import { clamp, fmtM } from "./sisters";
import { groupMoney } from "./groupCash";
import { notLately, noteAsked, type Dilemma } from "./moments";
import type { Say } from "./features";
import type { Account, Entity, GameState } from "./types";

type Pnl = Partial<Record<Account, Cents>>;

/** What comes up while the lab works for a client: they want more, it takes longer, another lab is cheaper, a file lies on the street. */
export type AiAskKind = "more" | "late" | "wrong" | "cheaper" | "leak" | "broke" | "person" | "out" | "buy" | "press" | "protest" | "stuck" | "boss" | "both" | "prize" | "first" | "jobs" | "dialect" | "bill" | "voice";
export interface AiAsk { kind: AiAskKind; dealId: string; week: number; until: number; /** The researcher it is about. */ who?: string }
/** What the world thinks of the lab for a while: more or fewer customers. */
export interface AiMood { what: string; x: number; until: number }
export const AI_ASK_WEEKS = 4;
export const moodsOf = (s: GameState): AiMood[] => (s.ai?.moods ?? []).filter((m) => m.until > s.week);
export const moodFactor = (s: GameState): number => clamp(1 + moodsOf(s).reduce((x, m) => x + m.x, 0), 0.7, 1.2);

interface Here { s: GameState; a: AiState; e: Entity; d: EnterpriseDeal; x: AiAsk; rng: Rng; say: Say; /** The books of the week, when this happens during the week. */ pnl?: Pnl }
const round = (x: Cents) => Math.max(10_000_00, Math.round(x / 10_000_00) * 10_000_00);
const mood = (h: Here, what: string, x: number, weeks: number) => { (h.a.moods ??= []).push({ what, x, until: h.s.week + weeks }); };
const pay = (h: Here, cost: Cents) => { if (cost > 0) expense(h.e, "fees", cost, h.pnl); };
const get = (h: Here, x: Cents) => { if (x > 0) post(h.e, [["cash", x], ["other_income", -x]], h.pnl); };
const stop = (h: Here) => { h.d.status = "done"; };
const chipsFree = (h: Here) => totalGpus(h.a) - dealGpus(h.a);
const runs = (d: EnterpriseDeal) => d.status === "active" && !isBuilding(d) && !d.pause;
const lead = (s: GameState) => (bestModel(s)?.score ?? 0) - Math.max(...s.ai!.rivals.map((r) => r.score));
const topLab = (a: AiState) => a.rivals.reduce((x, r) => (r.score > x.score ? r : x)).name;
const pct = (x: number) => `${Math.round(x * 100)}%`;

const ASKS: Record<AiAskKind, { can: (d: EnterpriseDeal, a: AiState, s: GameState) => boolean; show: (h: Here) => Dilemma }> = {
  more: { can: (d) => runs(d) && d.weeksLeft > 8 && d.gpus > 0 && !["grow", "pilot", "results"].includes(kindOf(d)), show: (h) => {
    const { d } = h, chips = Math.round((d.gpus * 0.8) / 100) * 100, short = chips > chipsFree(h), no = `You need ${chipCount(h.a, chips).toLocaleString("en-US")} free chips for that`, bigger = (x: number) => { d.perWeek = Math.round((d.perWeek * x) / 1_000_00) * 1_000_00; d.gpus += chips; h.say(`📈 ${d.client} wants more: ${fmtM(d.perWeek)} a week now.`, "good"); };
    return { icon: "up", title: `${d.client} wants nearly twice as much`, text: `Everybody there uses it now. They have ${fmtM(d.perWeek)} a week with you today.`, quiet: 1, options: [
      { label: "At the normal price", sub: short ? no : `3 in 5 that they pay ${fmtM(d.perWeek * 1.8)} a week. Otherwise it stays as it is`, off: short, run: () => { if (h.rng.chance(0.6)) bigger(1.8); else h.say(`${d.client} finds it too dear, and leaves it as it is.`, "neutral"); } },
      { label: "Cheaper for more", sub: short ? no : `${fmtM(d.perWeek * 1.5)} a week, for sure`, off: short, run: () => bigger(1.5) },
      { label: "Leave it as it is", sub: "Your chips stay free for others", run: () => undefined }] };
  } },
  late: { can: (d) => isBuilding(d) && d.build!.left >= 3 && kindOf(d) !== "research", show: (h) => {
    const { d, a } = h, n = Math.max(2, Math.round(d.build!.people * 0.5)), few = n > freePeople(a);
    return { icon: "hourglass", title: `The AI of ${d.client} takes longer`, text: `Their data is a mess. In ${d.build!.left} weeks they expect it to work.`, quiet: 1, options: [
      { label: `${n} more people on it`, sub: few ? `Only ${freePeople(a)} can be missed` : "On time. They have no ideas for your next model until it is ready", off: few, run: () => { d.build!.people += n; } },
      { label: "Tell them now", sub: "4 weeks later, and they pay 10% less at the end", run: () => { d.build!.left += 4; d.build!.weeks += 4; d.reward = Math.round((d.reward ?? 0) * 0.9); h.say(`⏳ The AI of ${d.client} comes 4 weeks later.`, "neutral"); } },
      { label: "Say nothing and hope", sub: "Half a chance that it works out. If not: 6 weeks late and 40% less", run: () => { if (h.rng.chance(0.5)) return; d.build!.left += 6; d.build!.weeks += 6; d.reward = Math.round((d.reward ?? 0) * 0.6); h.say(`😠 ${d.client} finds out that its AI is late, and pays less.`, "bad"); } }] };
  } },
  wrong: { can: (d) => runs(d) && d.weeksLeft > 4, show: (h) => {
    const { d, a } = h, cost = round(d.perWeek * 5), few = freePeople(a) < 3;
    return { icon: "warning", title: `Wrong answers at ${d.client}`, text: "For two days your model told people nonsense, very politely. It was in the paper.", quiet: 0, options: [
      { label: "Give five weeks back", sub: "They stay half a year longer because of it", cost, run: () => { pay(h, cost); d.weeksLeft += 26; h.say(`🤝 ${d.client} likes how you solved it, and stays longer.`, "good"); } },
      { label: "Three people move in with them", sub: few ? "Not enough people can be missed" : "It never happens again. They are away for 8 weeks", off: few, run: () => { (a.lent ??= []).push({ n: 3, until: h.s.week + 8 }); h.say(`🧑‍🔬 Three researchers work at ${d.client} for 8 weeks.`, "neutral"); } },
      { label: "Blame their data", sub: "Half a chance that they believe it. If not, they leave", run: () => { if (h.rng.chance(0.5)) return; stop(h); mood(h, "Wrong answers", -0.02, 12); h.say(`👋 ${d.client} has had enough and leaves.`, "bad"); } }] };
  } },
  cheaper: { can: (d) => runs(d) && d.weeksLeft > 10, show: (h) => {
    const { d, a, s } = h, cost = round(d.perWeek * 3), stay = clamp(0.55 + lead(s) * 0.03, 0.1, 0.95), gone = () => { stop(h); h.say(`👋 ${d.client} goes to ${topLab(a)}.`, "bad"); };
    return { icon: "price", title: `${topLab(a)} is cheaper`, text: `They offer ${d.client} the same work for a fifth less. ${d.client} asks what you say to that.`, quiet: 0, options: [
      { label: "Fifteen percent off", sub: `${fmtM(d.perWeek * 0.85)} a week, and they stay`, run: () => { d.perWeek = Math.round((d.perWeek * 0.85) / 1_000_00) * 1_000_00; } },
      { label: "Show them what is new", sub: "Two days with your best people: 4 in 5 that they stay", cost, run: () => { pay(h, cost); if (h.rng.chance(0.8)) h.say(`🤝 ${d.client} stays, at the old price.`, "good"); else gone(); } },
      { label: "Let them compare", sub: `${pct(stay)} that they stay, with the model you have now`, run: () => { if (h.rng.chance(stay)) h.say(`🤝 ${d.client} compared, and stays.`, "good"); else gone(); } }] };
  } },
  leak: { can: (d) => runs(d), show: (h) => {
    const { d, a } = h, cost = round(workNow(a) * 2.5);
    return { icon: "lock", title: "A file of a client is on the street", text: `Somebody found a list of ${d.client} on the internet. It may have come from your lab.`, quiet: 0, options: [
      { label: "Tell everybody, and check it all", sub: "Costs money, and people trust you", cost, run: () => { pay(h, cost); mood(h, "Honest about a mistake", 0.01, 26); h.say(`🔒 ${h.e.name} tells its clients about a leak before the paper does.`, "good"); } },
      { label: "Tell only them", sub: "2 in 3 that it stays between you. Otherwise they leave", run: () => { if (h.rng.chance(2 / 3)) return; stop(h); mood(h, "The leak", -0.04, 16); h.say(`🔓 ${d.client} leaves after a leak, and tells why.`, "bad"); } },
      { label: "Say nothing", sub: "Maybe it was not you. Maybe a journalist knows better", run: () => { if (h.rng.chance(0.45)) return; stop(h); mood(h, "The hidden leak", -0.09, 26); h.say(`🔓 ${h.e.name} knew about a leak and said nothing. Customers walk away.`, "bad"); } }] };
  } },
  broke: { can: (d) => runs(d) && d.weeksLeft > 14, show: (h) => {
    const { d } = h;
    return { icon: "wallet", title: `${d.client} can't pay for now`, text: "A bad year. They want to keep the AI, it is the one thing that works there.", quiet: 0, options: [
      { label: "Give them time", sub: "Nothing for 10 weeks, then 15% more until the end", run: () => { d.pause = 10; d.perWeek = Math.round((d.perWeek * 1.15) / 1_000_00) * 1_000_00; h.say(`🤝 ${d.client} gets ten weeks of air.`, "good"); } },
      { label: "Half the price", sub: `${fmtM(d.perWeek * 0.55)} a week until the end`, run: () => { d.perWeek = Math.round((d.perWeek * 0.55) / 1_000_00) * 1_000_00; } },
      { label: "Then it stops", sub: d.gpus ? `${chipCount(h.a, d.gpus).toLocaleString("en-US")} chips are free again` : "The contract ends", run: () => { stop(h); h.say(`👋 The work for ${d.client} stops.`, "neutral"); } }] };
  } },
  person: { can: (d, a) => (runs(d) || isBuilding(d)) && a.researchers.length >= 4, show: (h) => {
    const { d, a, x } = h, r = a.researchers.find((y) => y.id === x.who) ?? a.researchers[0]!, first = r.name.split(" ")[0]!, fee = round(r.salaryWeek * 90), go = () => { a.researchers = a.researchers.filter((y) => y !== r); };
    return { icon: "person", title: `${d.client} wants ${r.name}`, text: `${first} has worked with them for months, and they want ${first} for themselves.`, quiet: 1, options: [
      { label: "Let them go", sub: `${d.client} pays you ${fmtM(fee)}, and the contract runs a year longer`, run: () => { get(h, fee); go(); d.weeksLeft += d.build ? 0 : 52; h.say(`👋 ${r.name} now works for ${d.client}, which pays ${fmtM(fee)}.`, "neutral"); } },
      { label: "A better pay", sub: `${fmtM(r.salaryWeek * 1.35)} a week instead of ${fmtM(r.salaryWeek)}. ${first} stays`, run: () => { r.salaryWeek = Math.round(r.salaryWeek * 1.35); } },
      { label: "No", sub: `Half a chance that ${first} goes anyway`, run: () => { if (h.rng.chance(0.5)) { go(); h.say(`👋 ${r.name} leaves for ${d.client}.`, "bad"); } } }] };
  } },
  out: { can: (d) => runs(d) && d.weeksLeft > 26 && kindOf(d) !== "pilot", show: (h) => {
    const { d } = h, half = round(d.perWeek * d.weeksLeft * 0.4);
    return { icon: "door", title: `${d.client} wants to stop early`, text: `A new boss there wants to do it all differently. The contract still runs for ${d.weeksLeft} weeks.`, quiet: 0, options: [
      { label: "Let them buy it off", sub: `${fmtM(half)} at once${d.gpus ? `, and ${chipCount(h.a, d.gpus).toLocaleString("en-US")} free chips` : ""}`, run: () => { get(h, half); stop(h); h.say(`💰 ${d.client} buys off its contract for ${fmtM(half)}.`, "good"); } },
      { label: "A deal is a deal", sub: "3 in 5 that they pay to the end. Otherwise it goes to court, and you get nothing", run: () => { if (h.rng.chance(0.6)) h.say(`${d.client} keeps to the contract.`, "neutral"); else { stop(h); h.say(`⚖️ The judge lets ${d.client} go.`, "bad"); } } },
      { label: "One more quarter", sub: "13 weeks at the full price, and they come back sooner", run: () => { d.weeksLeft = 13; } }] };
  } },
  buy: { can: (d) => runs(d) && kindOf(d) === "custom" && d.weeksLeft > 20, show: (h) => {
    const { d } = h, all = round(d.perWeek * Math.min(d.weeksLeft, 90) * 0.75), part = round(all * 0.5);
    return { icon: "key", title: `${d.client} wants to own its AI`, text: `You built it, they want to run it on computers of their own.`, quiet: 1, options: [
      { label: "Sell it", sub: `${fmtM(all)} at once. The contract ends, and your chips are free`, run: () => { get(h, all); stop(h); h.say(`🔑 ${d.client} buys its AI for ${fmtM(all)}.`, "good"); } },
      { label: "They can only rent it", sub: `${fmtM(d.perWeek)} a week goes on for ${d.weeksLeft} weeks`, run: () => undefined },
      { label: "Sell it, and look after it", sub: `${fmtM(part)} at once and ${fmtM(d.perWeek * 0.35)} a week, with hardly any chips`, run: () => { get(h, part); d.perWeek = Math.round((d.perWeek * 0.35) / 1_000_00) * 1_000_00; d.gpus = Math.round((d.gpus * 0.15) / 100) * 100; } }] };
  } },
  press: { can: (d) => d.status === "active", show: (h) => {
    const { d, a } = h;
    return { icon: "camera", title: "A film crew at the door", text: `They heard what you do for ${d.client}, and want to look inside for a week.`, quiet: 1, options: [
      { label: "Open every door", sub: `2 in 3: 4% more customers for 20 weeks. Otherwise ${topLab(a)} sees how you work`, run: () => { if (h.rng.chance(2 / 3)) { mood(h, "The film about your lab", 0.04, 20); h.say(`🎬 Millions watch the film about ${h.e.name}.`, "good"); } else { const r = a.rivals.reduce((x, y) => (y.score > x.score ? y : x)); r.score = Math.round((r.score + 1.2) * 10) / 10; h.say(`🎬 On a blackboard in the film stood an idea. ${r.name} could read it.`, "bad"); } } },
      { label: "Only the lobby", sub: "1% more customers for 12 weeks", run: () => { mood(h, "A nice story", 0.01, 12); } },
      { label: "No cameras", sub: "Nothing changes", run: () => undefined }] };
  } },
  protest: { can: (d) => runs(d) && kindOf(d) === "doubt", show: (h) => {
    const { d, a } = h, cost = round(d.perWeek * 4);
    return { icon: "megaphone", title: "People with signs in front of the lab", text: `They want you to stop the work for ${d.client}. Some of your own people stand among them.`, quiet: 1, options: [
      { label: "Stop the contract", sub: "2% more customers for half a year: people remember it", run: () => { stop(h); a.moods = (a.moods ?? []).filter((m) => m.what !== d.client); mood(h, "You listened", 0.02, 26); h.say(`🕊️ ${h.e.name} stops working for ${d.client}.`, "good"); } },
      { label: "Rules, and somebody who checks them", sub: "The contract goes on, and it gets quiet", cost, run: () => { pay(h, cost); } },
      { label: "Go on", sub: "5% fewer customers for half a year, and a third of a chance that somebody leaves", run: () => { mood(h, "The protest", -0.05, 26); const r = a.researchers.at(-1); if (r && a.researchers.length > 2 && h.rng.chance(1 / 3)) { a.researchers = a.researchers.filter((y) => y !== r); h.say(`👋 ${r.name} does not want to work for a lab like this.`, "bad"); } } }] };
  } },
  boss: { can: (d) => runs(d) && d.weeksLeft > 10 && d.gpus > 0, show: (h) => {
    const { d } = h, up = (x: number) => { d.perWeek = Math.round((d.perWeek * x) / 1_000_00) * 1_000_00; };
    return { icon: "suit", title: `Your AI runs ${d.client} now`, text: "Nobody meant it that way. First it wrote the letters, then it answered them, and since Monday it decides who gets a day off.", quiet: 1, options: [
      { label: "Let it, and ask more money", sub: `${fmtM(d.perWeek * 1.25)} a week. 1 in 4 that it goes wrong: they leave, and everybody hears why`, run: () => { if (h.rng.chance(0.25)) { stop(h); mood(h, "The boss in the computer", -0.04, 16); h.say(`👔 It gave everybody at ${d.client} a day off. The same day.`, "bad"); } else { up(1.25); h.say(`👔 ${d.client} never had a boss who listened so well.`, "good"); } } },
      { label: "Teach them to decide again", sub: "The contract runs half a year longer", run: () => { d.weeksLeft += 26; h.say(`🤝 At ${d.client} people hold meetings again. Short ones.`, "good"); } },
      { label: "It is their business", sub: "1 in 4 that they get tired of it, and leave", run: () => { if (h.rng.chance(0.25)) { stop(h); h.say(`👋 ${d.client} wants a boss with a face again.`, "bad"); } } }] };
  } },
  both: { can: (d, a) => runs(d) && d.weeksLeft > 8 && a.deals.filter((x) => runs(x)).length > 1, show: (h) => {
    const { d, a } = h, o = a.deals.filter((x) => runs(x) && x.id !== d.id).sort((x, y) => x.perWeek - y.perWeek)[0]!, cost = round(d.perWeek * 4);
    return { icon: "eye", title: `${d.client} saw ${o.client} at your door`, text: "They can't stand each other. It has to do with a boat, twenty years ago. Now they both want to know what the other one asks you.", quiet: 0, options: [
      { label: "A wall between the two", sub: "Two teams, two floors, two coffee machines. Both stay", cost, run: () => { pay(h, cost); h.say(`🧱 ${d.client} and ${o.client} never meet, not even at the coffee machine.`, "good"); } },
      { label: `Choose ${d.client}`, sub: `They pay ${fmtM(d.perWeek * 1.35)} a week. ${o.client} leaves, with ${fmtM(o.perWeek)}`, run: () => { d.perWeek = Math.round((d.perWeek * 1.35) / 1_000_00) * 1_000_00; o.status = "done"; h.say(`🤝 ${h.e.name} works for ${d.client}, and not for ${o.client} any more.`, "neutral"); } },
      { label: "It is none of their business", sub: "1 in 3 that one of them leaves", run: () => { if (h.rng.chance(1 / 3)) { const x = h.rng.chance(0.5) ? d : o; x.status = "done"; h.say(`👋 ${x.client} leaves. It is about the boat.`, "bad"); } } }] };
  } },
  prize: { can: (d) => runs(d) && d.weeksLeft > 6, show: (h) => {
    const { d } = h, cost = round(d.perWeek * 2);
    return { icon: "medal", title: `${d.client} wins a big prize`, text: "For an idea that your model had, at night, between two questions about parking. They thanked their mothers. They did not thank you.", quiet: 1, options: [
      { label: "Put it on every wall in town", sub: "\"Guess who helped.\" 3% more customers for 20 weeks", cost, run: () => { pay(h, cost); mood(h, "The prize", 0.03, 20); h.say(`🏅 Everybody knows now who helped ${d.client}.`, "good"); } },
      { label: "Send flowers", sub: "They blush, and stay half a year longer", run: () => { d.weeksLeft += 26; } },
      { label: "Send a bill", sub: `1 in 2 that they pay ${fmtM(cost * 3)}. If not, they leave when the contract ends`, run: () => { if (h.rng.chance(0.5)) { get(h, cost * 3); h.say(`🏅 ${d.client} pays ${fmtM(cost * 3)} for a very good idea.`, "good"); } else { d.weeksLeft = Math.min(d.weeksLeft, 6); h.say(`🏅 ${d.client} finds a bill between the flowers of others.`, "bad"); } } }] };
  } },
  first: { can: (d, a) => runs(d) && d.weeksLeft > 8 && a.models.length > 0, show: (h) => {
    const { d, a } = h, sum = round(d.perWeek * 5);
    return { icon: "hourglass", title: `${d.client} can't wait`, text: "They heard that something new is cooking in your lab. They want to taste it now, before anybody else, and they brought a spoon.", quiet: 2, options: [
      { label: "Let them, for a good price", sub: `${fmtM(sum)}. 1 in 3 that ${topLab(a)} hears how it works`, run: () => { get(h, sum); if (h.rng.chance(1 / 3)) { const r = a.rivals.reduce((x, y) => (y.score > x.score ? y : x)); r.score = Math.round((r.score + 0.9) * 10) / 10; h.say(`🥄 Somebody at ${d.client} talked about it on a train. ${r.name} was sitting behind them.`, "bad"); } } },
      { label: "Let them, for free", sub: "They tell you what is wrong with it, and stay 20 weeks longer", run: () => { d.weeksLeft += 20; mood(h, "They tasted it first", 0.005, 12); } },
      { label: "It is ready when it is ready", sub: "They put the spoon back", run: () => undefined }] };
  } },
  jobs: { can: (d) => runs(d) && d.weeksLeft > 12 && kindOf(d) !== "doubt", show: (h) => {
    const { d } = h, cost = round(d.perWeek * 5), x = (k: number) => Math.round((d.perWeek * k) / 1_000_00) * 1_000_00;
    return { icon: "team", title: `Four hundred people at ${d.client}`, text: "Your AI does their work in an afternoon. The director asks you to come along when she tells them. You don't have to say anything.", quiet: 2, options: [
      { label: "Teach them something new first", sub: "A year of school for all of them. 3% more customers for half a year", cost, run: () => { pay(h, cost); mood(h, "A year of school", 0.03, 26); h.say(`🎓 Four hundred people of ${d.client} go back to school, and ${h.e.name} pays.`, "good"); } },
      { label: "Come along", sub: `${fmtM(x(1.2))} a week from now on. 3% fewer customers for 20 weeks`, run: () => { d.perWeek = x(1.2); mood(h, "Four hundred people", -0.03, 20); } },
      { label: "Not with our AI", sub: `They keep their work. ${fmtM(x(0.88))} a week`, run: () => { d.perWeek = x(0.88); } }] };
  } },
  dialect: { can: (d, a) => runs(d) && d.weeksLeft > 6 && freePeople(a) >= 2, show: (h) => {
    const { d, a } = h;
    return { icon: "book", title: "It has to speak like grandmother", text: `${d.client} works on an island where nine thousand people speak a language that nobody ever wrote down. Your AI thinks they are singing.`, quiet: 0, options: [
      { label: "Two of your people move there", sub: "For 8 weeks. The contract runs half a year longer", run: () => { (a.lent ??= []).push({ n: 2, until: h.s.week + 8 }); d.weeksLeft += 26; h.say("🏝️ Two researchers live on an island for 8 weeks. They asked if it can take longer.", "good"); } },
      { label: "Ask a grandmother", sub: "1 in 2 that she likes computers. Then the whole world hears about it", run: () => { if (h.rng.chance(0.5)) { mood(h, "The grandmother", 0.03, 14); d.weeksLeft += 13; h.say("👵 She taught it nine hundred words, and eleven that we can't print.", "good"); } else h.say("👵 She only wanted to talk about her neighbour.", "neutral"); } },
      { label: "They can learn English", sub: "1 in 3 that they leave", run: () => { if (h.rng.chance(1 / 3)) { stop(h); h.say(`👋 ${d.client} says goodbye. We think it was goodbye.`, "bad"); } } }] };
  } },
  bill: { can: (d) => runs(d) && d.weeks - d.weeksLeft > 6, show: (h) => {
    const { d } = h, cost = round(d.perWeek * 3);
    return { icon: "receipt", title: `${d.client} paid too much`, text: `For months. It is your mistake: ${fmtM(cost)}. A young woman in the office found it, and nobody else knows.`, quiet: 0, options: [
      { label: "Send it back, with a cake", sub: "They tell everybody. 1.5% more customers for 20 weeks", cost, run: () => { pay(h, cost); mood(h, "The honest bill", 0.015, 20); d.weeksLeft += 8; h.say(`🎂 ${d.client} gets ${fmtM(cost)} back, and a cake.`, "good"); } },
      { label: "Give it as a discount next year", sub: "They stay 13 weeks longer, for 10% less", run: () => { d.weeksLeft += 13; d.perWeek = Math.round((d.perWeek * 0.9) / 1_000_00) * 1_000_00; } },
      { label: "Put the paper back in the drawer", sub: "2 in 5 that they find it too, and leave", run: () => { if (h.rng.chance(0.4)) { stop(h); mood(h, "The paper in the drawer", -0.03, 16); h.say(`🗄️ ${d.client} can count too. They leave.`, "bad"); } } }] };
  } },
  voice: { can: (d) => runs(d) && d.gpus > 0, show: (h) => {
    const { d } = h, cost = round(d.perWeek * 1.5);
    return { icon: "mic", title: "Everybody at the desk has the same voice", text: `${d.client} gave your AI the voice of its founder, who died in 1974. Customers like it. His children don't.`, quiet: 0, options: [
      { label: "Give it a voice of its own", sub: "Somebody friendly, from the canteen. The children thank you", cost, run: () => { pay(h, cost); d.weeksLeft += 13; mood(h, "The voice from the canteen", 0.01, 14); } },
      { label: "Ask the children what they want", sub: "2 in 3 that they say yes, for a part of the money", run: () => { if (h.rng.chance(2 / 3)) d.perWeek = Math.round((d.perWeek * 0.95) / 1_000_00) * 1_000_00; else { d.perWeek = Math.round((d.perWeek * 0.8) / 1_000_00) * 1_000_00; h.say(`🎙️ ${d.client} is silent for weeks, and pays you less.`, "bad"); } } },
      { label: "He had a nice voice", sub: "1 in 3 that it ends up in the paper: 3% fewer customers for 12 weeks", run: () => { if (h.rng.chance(1 / 3)) { mood(h, "The voice from 1974", -0.03, 12); h.say("🎙️ \"My father did not know the word 'app'\", says his daughter on the front page.", "bad"); } } }] };
  } },
  stuck: { can: (d) => isBuilding(d) && kindOf(d) === "research" && d.build!.left >= 3, show: (h) => {
    const { d, a } = h, now = clamp(worksOut(a) + (d.luck ?? 0), 0, 0.97);
    return { icon: "flask", title: `A dead end with ${d.client}`, text: `It does not work the way everybody thought. One of the young ones has another idea.`, quiet: 1, options: [
      { label: "Try the other idea", sub: `8 weeks more. The chance goes from ${pct(now)} to ${pct(clamp(now + 0.2, 0, 0.97))}`, run: () => { d.build!.left += 8; d.build!.weeks += 8; d.luck = (d.luck ?? 0) + 0.2; } },
      { label: "Go on like this", sub: `The chance drops to ${pct(clamp(now - 0.1, 0, 0.97))}`, run: () => { d.luck = (d.luck ?? 0) - 0.1; } },
      { label: "Stop here", sub: "You keep what they paid, and your people are free", run: () => { stop(h); h.say(`🔬 The research with ${d.client} stops.`, "neutral"); } }] };
  } },
};

function here(s: GameState, say: Say, pnl?: Pnl): Here | null {
  const a = s.ai, e = aiCo(s), x = a?.ask, d = x && a!.deals.find((y) => y.id === x.dealId);
  return a && e && x && d && d.status === "active" ? { s, a, e, d, x, say, pnl, rng: Rng.fromSeed(s.seed, `aianswer:${x.kind}:${x.week}`) } : null;
}
/** The question about one of the contracts, or null. */
export function labMoment(s: GameState): (Dilemma & { until: number; client: string }) | null {
  const h = here(s, () => undefined);
  return h && ASKS[h.x.kind].can(h.d, h.a, s) ? { ...ASKS[h.x.kind].show(h), until: h.x.until, client: h.d.client } : null;
}
function settle(a: AiState, week: number, rng: Rng): void { delete a.ask; a.nextAsk = week + rng.int(5, 9); a.deals = a.deals.filter((d) => d.status !== "done").concat(a.deals.filter((d) => d.status === "done").slice(-4)); }
export function answerLab(s: GameState, pick: number, say: Say): string | null {
  const h = here(s, say), o = h && ASKS[h.x.kind].show(h).options[pick];
  if (!h || !o) return "This is already settled.";
  if (o.off) return `${o.sub}.`;
  if (o.cost && h.e.ledger.cash < o.cost) return `This costs ${fmtM(o.cost)}.`;
  o.run(); settle(h.a, s.week, h.rng);
  return null;
}
/** Once a week, after the contracts: a new question now and then, and the chief who answers when you don't. */
export function runLabAsks(s: GameState, a: AiState, e: Entity, say: Say, pnl: Pnl): void {
  const rng = Rng.fromSeed(s.seed, `aiasks:${s.week}`);
  if (a.moods?.length) a.moods = a.moods.filter((m) => m.until > s.week);
  if (a.lent?.length) a.lent = a.lent.filter((x) => x.until > s.week);
  if (a.ask) {
    const h = here(s, say, pnl);
    if (!h || !ASKS[h.x.kind].can(h.d, a, s)) settle(a, s.week, rng);
    else if (s.week >= h.x.until) {
      const m = ASKS[h.x.kind].show(h), can = (i: number) => { const o = m.options[i]; return !!o && !o.off && (o.cost ?? 0) <= Math.min(e.ledger.cash, groupMoney(s) * 0.1); }, i = a.scientist && can(m.quiet) ? m.quiet : [2, 1, 0].find(can) ?? -1;
      if (i >= 0) { say(`🤖 ${a.scientist ? `${a.scientist.name} decides` : "Nobody decided"}, ${h.d.client}: ${m.options[i]!.label.toLowerCase()}.`, "neutral"); m.options[i]!.run(); }
      settle(a, s.week, h.rng);
    }
    return;
  }
  const active = a.deals.filter((d) => d.status === "active");
  if (!active.length) return;
  a.nextAsk ??= s.week + rng.int(2, 5);
  if (s.week < a.nextAsk) return;
  const open = notLately((Object.keys(ASKS) as AiAskKind[]).map((k) => ({ k, at: active.filter((d) => ASKS[k].can(d, a, s)) })).filter((x) => x.at.length), a.lastAsks);
  if (!open.length) { a.nextAsk = s.week + 3; return; }
  const { k, at } = rng.pick(open), d = rng.pick(at);
  a.ask = { kind: k, dealId: d.id, week: s.week, until: s.week + AI_ASK_WEEKS, ...(k === "person" ? { who: [...a.researchers].sort((x, y) => y.skill - x.skill)[rng.int(0, Math.min(2, a.researchers.length - 1))]!.id } : {}) };
  a.lastAsks = noteAsked(a.lastAsks, k);
}
/** Everything that can come up here, to check it. */
export { ASKS as LAB_ASKS };
