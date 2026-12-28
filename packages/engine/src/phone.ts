import { CITIES } from "./data/cities";
import { listedStakes } from "./exchange";
import { activeFunds } from "./funds";
import { expense, post } from "./ledger";
import { counselEdge } from "./legal";
import { noteMoney } from "./moneyNotes";
import type { Cents } from "./money";
import { Rng } from "./rng";
import { groupWeek, weekWorth } from "./scale";
import type { CityId, Entity, GameState } from "./types";

/**
 * The phone rings. Somewhere in the group something is going on right now, and three answers are possible.
 * You see at once what yours did. Everything is counted in weeks of what that company earns, so it always matters.
 * Trouble costs about a third of such a week, whatever you say; how sure you want to be is up to you.
 */
export type CallOf = "coffee" | "dining" | "hotels" | "property" | "ai" | "stores" | "sports" | "group";
/** Money that keeps coming or going for a while after a call. */
export interface Aftermath { companyId: string; what: string; perWeek: Cents; until: number }
export interface Call {
  def: string; of: CallOf; companyId: string;
  /** Who calls, and what they are. */ who: string; role: string; job: string;
  title: string; text: string; city?: CityId; /** A hotel, a building, a club, a rival. */ ref?: string;
  /** What a week is worth there. */ week: Cents;
}
export interface Outcome { good: boolean | null; head: string; text: string }
export interface Answer { label: string; sub: string; cost?: Cents; run: () => Outcome }

interface Target { who?: string; job?: string; role?: string; city?: CityId; ref?: string; name?: string; n?: number }
interface Here { s: GameState; c: Call; e: Entity; W: Cents; rng: Rng; after: Aftermath[] }
export interface CallDef {
  of: CallOf; icon: string; tone: "accent" | "blue" | "gold" | "green" | "rose" | "teal" | "violet"; title: string; texts: string[];
  /** Who calls when nobody of yours does. */ who: string; job: string; role: string;
  when: (s: GameState) => Target | null;
  /** What happens when you don't pick up. Never costs more than you have ready. */ quiet: number;
  answers: (h: Here) => Answer[];
}

const nice = (c: Cents): Cents => { const p = 10 ** Math.max(2, Math.floor(Math.log10(Math.max(1, Math.abs(c)))) - 1); return Math.round(c / p) * p; };
export const short = (c: Cents): string => { const d = Math.abs(c) / 100; return d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e7 ? `$${Math.round(d / 1e6)}M` : d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1e3)}K` : `$${Math.round(d).toLocaleString("en-US")}`; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Money that goes now. */
const lose = (h: Here, part: number): string => { const x = nice(h.W * part); if (x > 0) { expense(h.e, "fees", x); noteMoney(h.s, h.c.title, -x); } return short(x); };
const win = (h: Here, part: number): string => { const x = nice(h.W * part); if (x > 0) { post(h.e, [["cash", x], ["other_income", -x]]); noteMoney(h.s, h.c.title, x); } return short(x); };
/** Money that comes or goes every week for a while. */
const later = (h: Here, part: number, weeks: number): string => { const x = nice(h.W * part); if (x) h.after.push({ companyId: h.e.id, what: h.c.title, perWeek: x, until: h.s.week + weeks }); return short(x); };
const known = (h: Here, by: number, city?: CityId) => { for (const c of city ? [city] : h.s.cities) h.s.brand[c] = Math.round(clamp((h.s.brand[c] ?? 0) + by, 0, 0.95) * 1000) / 1000; };
const guests = (h: Here, by: number, weeks: number, city?: CityId) => h.s.modifiers.push({ kind: "demand", value: 1 + by, weeksLeft: weeks, label: h.c.title, ...(city ? { city } : {}) });
/** A chance you see beforehand. */
const lucky = (h: Here, p: number, good: () => Outcome, bad: () => Outcome): Outcome => (h.rng.chance(p) ? good() : bad());
const yes = (head: string, text: string): Outcome => ({ good: true, head, text });
const no = (head: string, text: string): Outcome => ({ good: false, head, text });
const so = (head: string, text: string): Outcome => ({ good: null, head, text });
const m = (h: Here, part: number) => short(nice(h.W * part));
const cost = (h: Here, part: number) => ({ cost: nice(h.W * part) });

const biggest = <T,>(list: T[], f: (x: T) => number): T | undefined => list.reduce<T | undefined>((a, x) => (!a || f(x) > f(a) ? x : a), undefined);
const topHotel = (s: GameState) => biggest(Object.values(s.hotels ?? {}).filter((x) => x.status === "open"), (x) => x.rooms * x.stars);
const topHouse = (s: GameState) => biggest(Object.values(s.buildings ?? {}).filter((b) => b.status === "let"), (b) => b.m2);
const busyCity = (s: GameState): CityId | undefined => { const n = new Map<CityId, number>(); for (const x of Object.values(s.shops)) if (x.status === "open" && x.ownerId === s.mainCompanyId) n.set(x.city, (n.get(x.city) ?? 0) + 1); return biggest([...n], (x) => x[1])?.[0]; };
const rate = (s: GameState, id: string | undefined, by: number) => { const x = id ? s.hotels?.[id] : undefined; if (x) x.rating = clamp(x.rating + by, 1, 5); };
const mood = (h: Here, x: number, weeks: number) => { if (h.s.ai) (h.s.ai.moods ??= []).push({ what: h.c.title, x, until: h.s.week + weeks }); };
const caller = (x: { name: string } | null | undefined, job: string, role: string): Target => (x ? { who: x.name, job, role } : {});

export const CALLS: Record<string, CallDef> = {
  hack: {
    of: "ai", icon: "server", tone: "violet", title: "Somebody is inside our servers", who: "The night shift", job: "AI lab", role: "scientist", quiet: 0,
    texts: ["It is three at night. Somebody copies our files, one by one, and typed \"hello\" when we saw it.", "All screens in the lab show the same smiling face. It asks for money. It says please."],
    when: (s) => (s.ai?.models.length ? caller(s.ai.scientist, "Chief Scientist", "scientist") : null),
    answers: (h) => [
      { label: "Pull the plug", sub: `Two days without sales: ${m(h, 0.32)}`, run: () => so("Everything goes dark", `Their screens too. Two days of silence cost ${lose(h, 0.32)}, and they got nothing.`) },
      { label: "Pay what they ask", sub: "70% that they keep their word", ...cost(h, 0.15), run: () => { lose(h, 0.15); return lucky(h, 0.7, () => yes("They keep their word", "The files are back, with a thank-you card. The spelling was perfect."), () => no("They took the money and the files", `Now everybody can read them. Repairing it costs ${lose(h, 0.5)} more.`)); } },
      { label: "Leave it on and follow them", sub: "45% that you catch them. If not, customers leave", run: () => lucky(h, 0.45, () => { mood(h, 0.02, 10); return yes("Caught, in a laundry", "Four of them, between the washing machines. 2% more customers for ten weeks: people like a lab that bites back."); }, () => { mood(h, -0.05, 13); return no("They were faster", "The files are gone, and it is all over the news. 5% fewer customers for a quarter of a year."); }) },
    ],
  },
  heatwave: {
    of: "ai", icon: "bolt", tone: "gold", title: "The city has no power left", who: "The power company", job: "Grid control", role: "manager", quiet: 1,
    texts: ["A heat wave in {city}. They ask who can switch something off, and they look at your chips.", "In {city} every fan is on, and the lights go dim. You use as much power as a small town."],
    when: (s) => { const d = biggest((s.ai?.datacenters ?? []).filter((x) => x.status === "online"), (x) => x.gpus); return d ? { city: d.city } : null; },
    answers: (h) => [
      { label: "Buy power at any price", sub: "Nobody notices a thing", ...cost(h, 0.3), run: () => { lose(h, 0.3); return so("The lights stay on", "Yours, at least. Your customers slept right through it."); } },
      { label: "Switch off half", sub: `Your customers wait: ${m(h, 0.32)} less. The city is grateful`, run: () => { const x = lose(h, 0.32); known(h, 0.02, h.c.city); return so("The mayor thanks you on TV", `It cost ${x} of sales. In ${CITIES[h.c.city!].name} more people know your name.`); } },
      { label: "Start the old diesel engines", sub: `65% that they hold. If not: ${m(h, 0.85)}`, run: () => lucky(h, 0.65, () => yes("They cough, and they hold", "Black smoke, a lot of noise, and not one chip went down."), () => no("The third one caught fire", `It took a row of chips along. The bill: ${lose(h, 0.85)}.`)) },
    ],
  },
  schools: {
    of: "ai", icon: "school", tone: "green", title: "Your AI in every classroom", who: "The minister of education", job: "Government", role: "director", quiet: 2,
    texts: ["\"Every school in the country, from Monday. There is no money for it. There never is.\"", "Three million children want help with their homework. The minister wants it free, and quickly."],
    when: (s) => (s.ai?.models.length ? {} : null),
    answers: (h) => [
      { label: "Do it for free", sub: "1.5% more customers for half a year", ...cost(h, 0.3), run: () => { lose(h, 0.3); mood(h, 0.015, 26); return yes("Three million new fans", "Their parents pay for the big version. 1.5% more customers for half a year."); } },
      { label: "Ask a fair price", sub: `50% that they pay ${m(h, 0.32)}`, run: () => lucky(h, 0.5, () => yes("They found some money after all", `${win(h, 0.32)}, in a brown envelope with a stamp on it.`), () => so("The minister calls somebody else", "They do it for free. You will see their name in every classroom.")) },
      { label: "Not now", sub: "Nothing changes", run: () => so("The minister hangs up", "Somebody else will do the homework.") },
    ],
  },
  kitchen_fire: {
    of: "hotels", icon: "fire", tone: "accent", title: "The hotel is on fire", who: "The night porter", job: "Hotel", role: "manager", quiet: 0,
    texts: ["{name}, {city}. Flames in the kitchen. The cook says it is under control, from outside.", "Smoke on two floors of {name}. Half of the guests are in the bar and think it is a show."],
    when: (s) => { const x = topHotel(s); return x ? { ...caller(x.gm, "Hotel manager", "manager"), city: x.city, ref: x.id, name: x.name } : null; },
    answers: (h) => [
      { label: "Everybody out, now", sub: `Two weeks closed: ${m(h, 0.33)}`, run: () => { const x = lose(h, 0.33); rate(h.s, h.c.ref, 0.05); return so("Everybody is safe", `Four hundred people in bathrobes sing in the street. It costs ${x}.`); } },
      { label: "Let the cook put it out", sub: `60% that it works. If not: ${m(h, 0.8)}`, run: () => lucky(h, 0.6, () => yes("Out, with nine pans of soup", `Only the curtains are gone: ${lose(h, 0.03)}. The soup was not very good anyway.`), () => { rate(h.s, h.c.ref, -0.3); return no("It took the roof along", `Nobody is hurt, but it costs ${lose(h, 0.8)}, and guests don't forget it.`); }) },
      { label: "Out, and the best rooms in town on us", sub: "Dear, but people will talk about it", ...cost(h, 0.6), run: () => { lose(h, 0.6); rate(h.s, h.c.ref, 0.3); const x = later(h, 0.022, 14); return yes("The whole world tells the story", `Better rated than before the fire, and ${x} more a week for 14 weeks.`); } },
    ],
  },
  storm: {
    of: "hotels", icon: "plane", tone: "blue", title: "No plane leaves tonight", who: "The front desk", job: "Hotel", role: "staff", quiet: 1,
    texts: ["Snow in {city}. Nine hundred people stand in the lobby of {name}, and one of them has a goat.", "The airport of {city} is shut. The lobby of {name} is full of wet coats and tired children."],
    when: (s) => { const x = topHotel(s); return x ? { ...caller(x.gm, "Hotel manager", "manager"), city: x.city, ref: x.id, name: x.name } : null; },
    answers: (h) => [
      { label: "Open the ballroom, free soup", sub: "They won't forget it", ...cost(h, 0.12), run: () => { lose(h, 0.12); rate(h.s, h.c.ref, 0.2); const x = later(h, 0.02, 11); return yes("The best night of the year", `Somebody found a piano. ${x} more a week for 11 weeks, because everybody tells it at home.`); } },
      { label: "Normal price", sub: `Every bed is sold: ${m(h, 0.07)} extra`, run: () => yes("Every bed is sold", `${win(h, 0.07)} extra, also for the bath tubs.`) },
      { label: "Triple the price", sub: `${m(h, 0.24)} now. 50% that the papers hear it`, run: () => { const x = win(h, 0.24); return lucky(h, 0.5, () => yes("Nobody says a word", `${x} in one night. They paid, and they were too tired to complain.`), () => { rate(h.s, h.c.ref, -0.3); return no("\"$900 for a chair\"", `You got ${x}. Now it is on the front page, and it costs ${later(h, -0.03, 10)} a week for 10 weeks.`); }); } },
    ],
  },
  painting: {
    of: "hotels", icon: "palette", tone: "rose", title: "There is a lady behind the wallpaper", who: "The painter", job: "Hotel", role: "staff", quiet: 1,
    texts: ["Room 14 of {name} had seven layers of wallpaper. Behind the last one somebody looks at us, for four hundred years already.", "The painter at {name} stopped working and took off his hat. It seems to be a very old painting."],
    when: (s) => { const x = topHotel(s); return x ? { city: x.city, ref: x.id, name: x.name } : null; },
    answers: (h) => [
      { label: "Sell her", sub: `Somewhere between ${m(h, 0.1)} and ${m(h, 0.45)}`, run: () => { const p = h.rng.range(0.1, 0.45); return p > 0.27 ? yes("Two people wanted her very much", `They went on until ${win(h, p)}. The hammer broke.`) : so("It was her sister", `Not the famous one. Still ${win(h, p)}.`); } },
      { label: "Hang her in the lobby", sub: `About ${m(h, 0.018)} more a week for 14 weeks`, run: () => { rate(h.s, h.c.ref, 0.05); return yes("People come to say hello", `${later(h, 0.018, 14)} more a week for 14 weeks. She looks at everybody, also at the bill.`); } },
      { label: "Find out who lost her", sub: "50% that you find the family", ...cost(h, 0.03), run: () => { lose(h, 0.03); return lucky(h, 0.5, () => { rate(h.s, h.c.ref, 0.2); return yes("A grandmother in tears", `Every paper writes about it. ${later(h, 0.036, 16)} more a week for 16 weeks.`); }, () => so("Nobody knows her", "She goes to the museum, with your name in very small letters under it.")); } },
    ],
  },
  canal: {
    of: "stores", icon: "ship", tone: "blue", title: "Our ship is stuck in a canal", who: "The harbour master", job: "Harbour", role: "manager", quiet: 1,
    texts: ["Sideways. Nine hundred boxes for your stores, and a digger that looks very small next to it.", "The captain turned left. There was no left. Everything your stores sell this month is on board."],
    when: (s) => caller(s.storeGroup?.boss, "Head of the stores", "manager"),
    answers: (h) => [
      { label: "Fly everything in", sub: "The shelves stay full", ...cost(h, 0.38), run: () => { lose(h, 0.38); return so("Forty planes full of toothpaste", "The shelves stay full. Nobody knows what it cost, and you would like to forget it."); } },
      { label: "Sell what we have", sub: `About ${m(h, 0.055)} a week less for 6 weeks`, run: () => so("Half-empty shelves", `${later(h, -0.055, 6)} a week less for 6 weeks. People buy what is left, also the green ketchup.`) },
      { label: "Ask a rival for goods", sub: `55% that they help for ${m(h, 0.1)}`, run: () => lucky(h, 0.55, () => yes("They had too much anyway", `For ${lose(h, 0.1)} their boxes are on your shelves. With your sticker on them.`), () => no("They called the papers first", `"${h.s.companyName} has nothing to sell." It costs you ${lose(h, 0.62)}.`)) },
    ],
  },
  strike: {
    of: "stores", icon: "team", tone: "rose", title: "Nobody came to work", who: "The woman with the megaphone", job: "Your people", role: "staff", quiet: 1,
    texts: ["All stores are closed. In front of the head office stand two thousand people, and they brought drums.", "They want more money, better shoes and a chair behind the till. The chair is not up for discussion."],
    when: (s) => caller(s.executives?.chro, "Head of people", "chro"),
    answers: (h) => [
      { label: "Give them what they ask", sub: `${m(h, 0.022)} a week for 16 weeks`, run: () => { const x = later(h, -0.022, 16); known(h, 0.01); return so("They carry you on their shoulders", `It costs ${x} a week for 16 weeks. They are back within the hour, with chairs.`); } },
      { label: "Work with who is left", sub: `The office staff helps: ${m(h, 0.34)}`, run: () => so("The bookkeeper sold forty melons", `It lasted a week and cost ${lose(h, 0.34)}. Then both sides had seen enough.`) },
      { label: "Talk to them all night", sub: `60% that you agree. If not: ${m(h, 0.75)}`, run: () => lucky(h, 0.6, () => yes("At five in the morning you shake hands", `Better shoes for everybody, and that is it: ${lose(h, 0.06)}.`), () => no("You said the wrong thing about the shoes", `Two more weeks of drums: ${lose(h, 0.75)}.`)) },
    ],
  },
  toys: {
    of: "stores", icon: "box", tone: "gold", title: "A man with 80,000 toys", who: "A man in the harbour", job: "Would not say his name", role: "investor", quiet: 2,
    texts: ["The toy that every child wants is sold out everywhere. He has 80,000 of them. \"Cash only, my friend.\"", "\"You want the dancing duck? I have the dancing duck. Don't ask from where.\""],
    when: () => ({}),
    answers: (h) => [
      { label: "Take them all", sub: `60% that they are real: then ${m(h, 0.62)} comes in`, ...cost(h, 0.32), run: () => { lose(h, 0.32); return lucky(h, 0.6, () => yes("Lines around the block", `All gone by noon: ${win(h, 0.62)}.`), () => no("The ducks don't dance", "They only stare. Eighty thousand of them, in your warehouse, for ever.")); } },
      { label: "Take one box and look first", sub: `Safe: about ${m(h, 0.05)}`, run: () => yes("The first box was fine", `You sold it for ${win(h, 0.05)}. When you came back he was gone.`) },
      { label: "Too good to be true", sub: "Nothing changes", run: () => so("You hang up", "The next morning a rival opens with a big pile of ducks. Some of them dance.") },
    ],
  },
  lettuce: {
    of: "dining", icon: "salad", tone: "green", title: "Something was in the lettuce", who: "The head chef", job: "Restaurants", role: "chef", quiet: 0,
    texts: ["Eleven guests went home green. It came with the truck of Tuesday, and that truck went to all of us.", "The lab called back about the salad. They asked us to sit down first."],
    when: () => ({}),
    answers: (h) => [
      { label: "Throw everything away", sub: `Three days closed: ${m(h, 0.33)}`, run: () => so("The bins are full", `It cost ${lose(h, 0.33)}. Nobody else got ill, and you slept at night.`) },
      { label: "Only the kitchens that got it", sub: `60% that you have them all. If not: ${m(h, 0.72)}`, run: () => lucky(h, 0.6, () => yes("You found them all", `Only four kitchens had it: ${lose(h, 0.08)}.`), () => { known(h, -0.01); return no("You missed one", `And there it was somebody's wedding. ${lose(h, 0.72)}.`); }) },
      { label: "Say nothing", sub: "50% that nobody finds out", run: () => lucky(h, 0.5, () => so("Nobody finds out", "It cost nothing. You ate soup for a week."), () => { known(h, -0.03); return no("The doctor was also a guest", `And a talker. It costs ${lose(h, 0.72)} and a part of your good name.`); }) },
    ],
  },
  critic: {
    of: "dining", icon: "star", tone: "violet", title: "The man at table four", who: "The waiter", job: "Restaurants", role: "staff", quiet: 1,
    texts: ["\"He writes for the whole country. False moustache, but I know that nose.\"", "\"He smelled the bread for a full minute. He writes something down. What do I do?\""],
    when: () => ({}),
    answers: (h) => [
      { label: "The best of the house, no bill", sub: "60% that he likes it", ...cost(h, 0.06), run: () => { lose(h, 0.06); return lucky(h, 0.6, () => yes("Four stars out of five", `He took one off for the music. ${later(h, 0.028, 12)} more a week for 12 weeks.`), () => no("\"I was recognised\"", `He hates that. ${later(h, -0.02, 8)} a week less for 8 weeks.`)); } },
      { label: "Treat him like anybody", sub: "50% that he likes it, at no cost", run: () => lucky(h, 0.5, () => yes("\"Honest food, honest people\"", `${later(h, 0.022, 12)} more a week for 12 weeks.`), () => no("\"I waited forty minutes\"", `Like anybody. ${later(h, -0.016, 10)} a week less for 10 weeks.`)) },
      { label: "Cook for him yourself", sub: "30% that it goes well. Then he never stops talking", run: () => lucky(h, 0.3, () => yes("He asked for the recipe", `You have no idea what you did. ${later(h, 0.06, 14)} more a week for 14 weeks.`), () => no("He asked for a doctor", `He is fine again. The story costs ${lose(h, 0.18)}.`)) },
    ],
  },
  crack: {
    of: "property", icon: "building", tone: "accent", title: "It was not there yesterday", who: "The caretaker", job: "Properties", role: "manager", quiet: 0,
    texts: ["A crack in {name}, from the door to the third floor. A cat looks out of it.", "The people of {name} say their marbles all roll to the same corner since this morning."],
    when: (s) => { const b = topHouse(s); return b ? { city: b.city, ref: b.id, name: b.name } : null; },
    answers: (h) => [
      { label: "Everybody out, then look", sub: `Hotels for all of them: ${m(h, 0.33)}`, run: () => so("Everybody out", `It costs ${lose(h, 0.33)}. The wall is fixed, and the cat has a name now.`) },
      { label: "An engineer, tonight", sub: `65% that it is only paint. If not: ${m(h, 0.62)}`, ...cost(h, 0.12), run: () => { lose(h, 0.12); return lucky(h, 0.65, () => yes("\"Only paint\"", "She laughed, wrote a bill and went home."), () => no("She did not laugh", `She went very quiet, and then asked for forty beams: ${lose(h, 0.62)}.`)); } },
      { label: "Put a cupboard in front of it", sub: `55% that it stays like this. If not: ${m(h, 0.9)}`, run: () => lucky(h, 0.55, () => so("It is a nice cupboard", "Nobody asked. The marbles still roll, but nobody plays with them."), () => no("The cupboard fell into the crack", `Now it is a door. It costs ${lose(h, 0.9)}.`)) },
    ],
  },
  film: {
    of: "property", icon: "film", tone: "violet", title: "They want to blow up your building", who: "A famous director", job: "Films", role: "founder", quiet: 2,
    texts: ["\"Only in the film, of course. {name} has exactly the right face for the end of the world.\"", "\"Two weeks at {name}, one car through the window, and a small explosion. Very small.\""],
    when: (s) => { const b = topHouse(s); return b ? { city: b.city, ref: b.id, name: b.name } : null; },
    answers: (h) => [
      { label: "Yes, for a good price", sub: `${m(h, 0.26)}. 20% that they blow up too much`, run: () => { const x = win(h, 0.26); return lucky(h, 0.8, () => yes("\"Cut! Beautiful!\"", `${x}, and your building is in the poster.`), () => no("It was not very small", `You got ${x}, and a hole that costs ${lose(h, 0.7)}. It looks great in the film.`)); } },
      { label: "Yes, but no explosions", sub: `${m(h, 0.1)}, for sure`, run: () => yes("They blow up the car instead", `${win(h, 0.1)}, and one new window.`) },
      { label: "No", sub: "Nothing changes", run: () => so("They film it next door", "The bang broke your windows anyway. They paid for them.") },
    ],
  },
  sawdust: {
    of: "coffee", icon: "news", tone: "accent", title: "\"Sawdust in their coffee\"", who: "The night editor", job: "City Ledger", role: "director", quiet: 2,
    texts: ["\"We print it tomorrow, on page one. Do you want to say something? You have ten minutes.\"", "\"A man told us everything about your beans. He used to work for you. He was crying.\""],
    when: (s) => (busyCity(s) ? {} : null),
    answers: (h) => { const p = clamp(0.35 + counselEdge(h.s) * 1.2, 0.3, 0.8); return [
      { label: "Come and look in every kitchen", sub: "65% that they believe you", ...cost(h, 0.1), run: () => { lose(h, 0.1); return lucky(h, 0.65, () => { known(h, 0.02); return yes("\"We ate from the floor\"", "The story is now about how clean it is. More people know your name."); }, () => { guests(h, -0.04, 6); return no("They found one spoon", "One. It is on the front page. 4% fewer guests for 6 weeks."); }); } },
      { label: "Send the lawyers", sub: `${Math.round(p * 100)}% that they stop it`, ...cost(h, 0.15), run: () => { lose(h, 0.15); return lucky(h, p, () => yes("Page one is about a lost dog", "The dog is fine too."), () => { guests(h, -0.06, 6); return no("They printed the letter as well", "With a drawing of you. 6% fewer guests for 6 weeks."); }); } },
      { label: "Let them print it", sub: "4% fewer guests for 6 weeks", run: () => { guests(h, -0.04, 6); return so("People read it over a cup of coffee", "Mostly yours. 4% fewer guests for 6 weeks."); } }]; },
  },
  street_party: {
    of: "coffee", icon: "party", tone: "gold", title: "The city closes your street", who: "The mayor's office", job: "City hall", role: "director", quiet: 2,
    texts: ["A party in {city}, from Friday until somebody is tired. It starts in front of your cafés.", "Forty thousand people come to {city} to eat, dance and lose their shoes. All of them past your door."],
    when: (s) => { const city = busyCity(s); return city ? { city } : null; },
    answers: (h) => [
      { label: "Coffee for everybody, on us", sub: "The city will remember you", ...cost(h, 0.3), run: () => { lose(h, 0.3); known(h, 0.03, h.c.city); guests(h, 0.08, 3, h.c.city); return yes("The whole city held your cup", `More people in ${CITIES[h.c.city!].name} know you, and 8% more guests there for 3 weeks.`); } },
      { label: "Sell on the street", sub: `60% that the sun shines: then ${m(h, 0.32)}`, run: () => lucky(h, 0.6, () => yes("Sun until ten at night", `${win(h, 0.32)}. The shoes were never found.`), () => no("It rained for three days", `The cups filled up by themselves. ${lose(h, 0.2)} of cake is wet.`)) },
      { label: "Close for the weekend", sub: "3% fewer guests there for 2 weeks", run: () => { guests(h, -0.03, 2, h.c.city); return so("You hear the music from upstairs", "It was a good party, they say."); } },
    ],
  },
  tour_bus: {
    of: "coffee", icon: "cup", tone: "green", title: "Three buses, one coffee machine", who: "The barista", job: "Your busiest café", role: "barista", quiet: 2,
    texts: ["Three buses just stopped in front of the café. They have twenty minutes, and they all want something with foam.", "A hundred and eighty people, one toilet, twenty minutes. The first one asks for tea."],
    when: (s) => { const city = busyCity(s); return city ? { city } : null; },
    answers: (h) => [
      { label: "Everybody behind the counter", sub: `65% that you make it: + ${m(h, 0.35)}`, run: () => lucky(h, 0.65, () => yes("Nineteen minutes and a half", `${win(h, 0.35)}, and somebody left a sandal.`), () => no("The machine gave up at cup ninety", `It hissed, and then it was quiet. A new part costs ${lose(h, 0.25)}.`)) },
      { label: "Filter coffee for all, nothing else", sub: `For sure: + ${m(h, 0.12)}`, run: () => so("No foam, no choice, no line", `They paid ${win(h, 0.12)} and looked a little sad.`) },
      { label: "Lock the door until they are gone", sub: "2% fewer guests there for 3 weeks", run: () => { guests(h, -0.02, 3, h.c.city); return so("A hundred and eighty faces at the window", "One of them writes about cafés. 2% fewer guests there for 3 weeks."); } },
    ],
  },
  cat: {
    of: "coffee", icon: "heart", tone: "rose", title: "The cat lives here now", who: "The barista", job: "Your busiest café", role: "barista", quiet: 0,
    texts: ["A cat sleeps on the warm machine since Monday. The guests love it. The inspector comes at three.", "It walked in, chose the best chair and stayed. There is a line of people for the cat. And the inspector is on his way."],
    when: (s) => { const city = busyCity(s); return city ? { city } : null; },
    answers: (h) => [
      { label: "The cat has to go", sub: "3% fewer guests there for 5 weeks", run: () => { guests(h, -0.03, 5, h.c.city); return so("The guests signed a letter", "Four hundred names, and a paw. 3% fewer guests there for 5 weeks."); } },
      { label: "Hide it in the storeroom", sub: "60% that nobody hears it", run: () => lucky(h, 0.6, () => { guests(h, 0.05, 6, h.c.city); return yes("It slept through everything", "The inspector left hair on the form. 5% more guests there for 6 weeks."); }, () => no("It said hello at five past three", `In the milk. The fine is ${lose(h, 0.5)}.`)) },
      { label: "Give it a room of its own", sub: "Dear, but it is legal, and everybody will come and look", ...cost(h, 0.35), run: () => { lose(h, 0.35); known(h, 0.02, h.c.city); guests(h, 0.04, 8, h.c.city); return yes("Employee of the month", "4% more guests there for 8 weeks, and more people know your name."); } },
    ],
  },
  statue: {
    of: "sports", icon: "camera", tone: "rose", title: "Your star, at four in the morning", who: "The coach", job: "Sports", role: "manager", quiet: 0,
    texts: ["{name}. On the statue in front of the town hall, in the shirt of the club, singing. The film has four million views.", "It is {name}, and yes, that is a police horse. Everybody has seen it. My mother has seen it."],
    when: (s) => { const c = biggest(Object.values(s.clubs ?? {}).filter((x) => x.since !== undefined && (x.squad?.length ?? 0) > 0), (x) => x.fans * x.size), p = c && biggest(c.squad!, (x) => x.lvl); return c && p ? { ...caller(c.chair, "Chair of the club", "director"), city: c.city, ref: c.id, name: p.name } : null; },
    answers: (h) => { const c = h.s.clubs?.[h.c.ref!], fans = (x: number) => { if (c) c.fans = clamp(c.fans + x, 0.05, 1); }; return [
      { label: "On the bench, and say sorry", sub: `Fewer shirts: ${m(h, 0.32)}. Fans respect it`, run: () => { const x = lose(h, 0.32); fans(0.02); return so("A sad face on TV", `It cost ${x} of shirts. The fans think you did the right thing.`); } },
      { label: "Laugh about it", sub: "55% that the city laughs along", run: () => lucky(h, 0.55, () => { fans(0.03); return yes("The song is number one now", `${win(h, 0.4)} of shirts with the horse on it.`); }, () => { fans(-0.05); return no("The horse was called Princess", `And everybody loved her. A sponsor leaves: ${lose(h, 0.6)}.`); }) },
      { label: "Send flowers to the horse", sub: "People like that. Maybe", ...cost(h, 0.12), run: () => { lose(h, 0.12); return lucky(h, 0.5, () => { fans(0.04); return yes("The horse ate them, live on TV", "The whole country cried. The fans love your club more than before."); }, () => so("The horse is allergic", "She is fine again. Next time, carrots.")); } }]; },
  },
  wrong_key: {
    of: "group", icon: "exchange", tone: "blue", title: "Our trader pressed the wrong key", who: "The trading desk", job: "Head office", role: "cfo", quiet: 0,
    texts: ["We wanted 40 chickens for the canteen. We own 40 million, frozen, and the price is falling.", "He wanted to buy a little sugar. We now have all of it. All the sugar."],
    when: (s) => (listedStakes(s).length || activeFunds(s).length ? caller(s.executives?.cfo, "Finance chief", "cfo") : null),
    answers: (h) => [
      { label: "Sell it right away", sub: `You lose ${m(h, 0.1)}`, run: () => so("Gone within the hour", `It cost ${lose(h, 0.1)}. The canteen has soup today.`) },
      { label: "Wait until noon", sub: `50% that the price turns: + ${m(h, 0.13)} or − ${m(h, 0.34)}`, run: () => lucky(h, 0.5, () => yes("It turned at eleven", `You sold at noon with a profit of ${win(h, 0.13)}. The trader wants a raise.`), () => no("It did not turn", `At noon it was half the price: ${lose(h, 0.34)}. The trader sits outside, with a box of plants.`)) },
      { label: "Tell the exchange it was a mistake", sub: `35% that they undo it. If not: ${m(h, 0.16)}`, run: () => lucky(h, 0.35, () => yes("\"It happens to everybody\"", "They cancel it, and laugh. It cost you nothing."), () => no("\"A deal is a deal\"", `By then the price was lower: ${lose(h, 0.16)}.`)) },
    ],
  },
  truce: {
    of: "group", icon: "swords", tone: "rose", title: "Your rival calls", who: "", job: "Your rival", role: "investor", quiet: 2,
    texts: ["\"You and I, we are tired. Let's leave each other alone for a while.\"", "\"My people cost me money, and yours cost you money. A break, before somebody gets hurt?\""],
    when: (s) => { const r = rivalOf(s); return r ? { who: r.name, ref: r.id } : null; },
    answers: (h) => { const r = h.s.moguls!.list.find((x) => x.id === h.c.ref), keeps = r?.style === "sly" ? 0.6 : r?.style === "proud" ? 0.8 : 0.9, asks = r?.style === "sly" ? 0.5 : r?.style === "proud" ? 0.25 : 0.4, me = h.c.who.split(" ")[0], sum = Math.min(h.W * 0.25, (r?.purse ?? 0) * 0.3) / Math.max(1, h.W); return [
      { label: "Agreed", sub: `16 quiet weeks. ${Math.round(keeps * 100)}% that they keep their word`, run: () => { if (!r) return so("Nobody there", "The line is dead."); return lucky(h, keeps, () => { r.truce = Math.max(r.truce ?? 0, h.s.week + 16); return yes("A handshake over the phone", `${me} leaves you alone for 16 weeks.`); }, () => { h.s.moguls!.next = h.s.week + 1; return no("They only wanted time", `While you were on the phone, ${me} was busy with something else. You will see it soon.`); }); } },
      { label: "Only if you pay for it", sub: `${Math.round(asks * 100)}% that they pay ${m(h, sum)}. If not, they get angry`, run: () => { if (!r) return so("Nobody there", "The line is dead."); return lucky(h, asks, () => { r.truce = Math.max(r.truce ?? 0, h.s.week + 10); const x = win(h, sum); r.purse = Math.max(0, r.purse - Math.round(h.W * sum)); return yes("A long silence, and then a yes", `${me} pays you ${x}, and 10 quiet weeks.`); }, () => { h.s.moguls!.next = h.s.week + 1; return no("You heard the phone hit the wall", `${me} is on the way to you.`); }); } },
      { label: "Hang up", sub: "Nothing changes", run: () => so("You hang up", `Somewhere ${me} looks at a phone.`) }]; },
  },
};

/** The rival who could call: no fight going on, no peace yet. */
function rivalOf(s: GameState) { return s.moguls?.list.find((r) => !r.battle && !((r.truce ?? 0) > s.week) && r.you + r.them > 0); }

const companyOf = (s: GameState, of: CallOf): Entity | undefined => {
  const id = of === "coffee" || of === "group" ? s.mainCompanyId : of === "dining" ? s.dining?.companyId : of === "hotels" ? s.hotelGroup?.companyId : of === "property" ? s.property?.companyId : of === "ai" ? s.ai?.companyId : of === "stores" ? s.storeGroup?.companyId : s.sportGroup?.companyId;
  const e = id ? s.entities[id] : undefined;
  return e && !e.bankrupt ? e : undefined;
};
/** What is at stake there. A club lives from its name, so its shirts count too; a matter of the whole group is a slice of the whole. */
const stake = (s: GameState, of: CallOf, e: Entity): Cents => (of === "group" ? Math.round(groupWeek(s) * 0.5) : weekWorth(e));
/** Only companies that matter for the group: at least this part of what it earns. */
const MATTERS = 0.03;
export function callsNow(s: GameState): { id: string; week: Cents; target: Target; e: Entity }[] {
  const all = groupWeek(s);
  if (all <= 0) return [];
  return Object.entries(CALLS).flatMap(([id, d]) => {
    const e = companyOf(s, d.of), week = e ? stake(s, d.of, e) : 0;
    if (!e || week < Math.max(500_00, all * MATTERS)) return [];
    const target = d.when(s);
    return target ? [{ id, week, target, e }] : [];
  });
}

/** The same story does not come back within this many weeks: a small company gets fewer calls, not the same ones. */
const SAME = 40;
/** Somebody calls. The bigger the company, the more often it is about that one; the same story only comes back after a long time. */
export function newCall(s: GameState, rng: Rng, had: string[], only?: string, rang: Record<string, number> = {}): Call | null {
  const can = callsNow(s), n = Math.min(12, Math.max(0, can.length - 3)), told = n ? had.slice(-n) : [], list = only ? can.filter((x) => x.id === only) : can.filter((x) => !told.includes(x.id) && s.week - (rang[x.id] ?? -999) >= SAME), of = had.at(-1) ? CALLS[had.at(-1)!]?.of : undefined;
  if (!list.length) return null;
  const weights = list.map((x) => Math.sqrt(x.week) * (CALLS[x.id]!.of === of ? 0.35 : 1));
  let r = rng.next() * weights.reduce((a, x) => a + x, 0), i = 0;
  while (i < list.length - 1 && (r -= weights[i]!) > 0) i++;
  const { id, week, target: t, e } = list[i]!, d = CALLS[id]!, city = t.city;
  const fill = (x: string) => x.replaceAll("{name}", t.name ?? "").replaceAll("{city}", city ? CITIES[city].name : "");
  return { def: id, of: d.of, companyId: e.id, who: t.who ?? d.who, role: t.role ?? d.role, job: t.job ?? d.job, title: d.title, text: fill(rng.pick(d.texts)), week: nice(week), ...(city ? { city } : {}), ...(t.ref ? { ref: t.ref } : {}) };
}

const here = (s: GameState, c: Call, after: Aftermath[], pick: number): Here => ({ s, c, e: s.entities[c.companyId] ?? s.entities[s.mainCompanyId]!, W: c.week, rng: Rng.fromSeed(s.seed, `call:${c.def}:${s.week}:${pick}`), after });
/** The three answers, as they stand now. */
export const callAnswers = (s: GameState, c: Call): Answer[] => CALLS[c.def]?.answers(here(s, c, [], 0)) ?? [];
export function takeCall(s: GameState, c: Call, pick: number, after: Aftermath[]): Outcome | string {
  const list = CALLS[c.def]?.answers(here(s, c, after, pick)), a = list?.[pick];
  if (!a) return "That is not an answer.";
  if (a.cost && (s.entities[c.companyId]?.ledger.cash ?? 0) < a.cost) return `You need ${short(a.cost)} for that.`;
  return a.run();
}
