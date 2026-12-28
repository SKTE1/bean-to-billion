import type { CityId, GameState, ModKind, RivalChain, Shop } from "../types";
import type { Rng } from "../rng";

/** Who did you wrong. Decides the picture, and what suing them does to your name. */
export type CaseTarget = "supplier" | "rival" | "guest" | "staff" | "builder" | "press" | "landlord" | "city" | "money" | "partner";

/** What a case changes in the game besides money. Percentages are whole numbers. */
export type Turn =
  | { t: "guests"; pct: number; weeks: number }
  | { t: "name"; pct: number }
  | { t: "cost"; kind: Extract<ModKind, "beanCost" | "milkCost" | "cupCost" | "foodCost" | "utilityCost">; pct: number; weeks: number }
  | { t: "mood"; delta: number }
  | { t: "stars"; delta: number }
  | { t: "slow"; pct: number; weeks: number }
  | { t: "rent"; pct: number }
  | { t: "works"; weeks: number }
  | { t: "rivalName"; pct: number }
  | { t: "rivalTaste"; delta: number }
  | { t: "rivalShuts" }
  | { t: "copyShuts" }
  | { t: "sueBack"; pct: number };

/** What a scenario can look at before it happens. */
export interface CaseScene {
  s: GameState;
  city: CityId;
  shop: Shop;
  /** Your open cafés. */
  cafes: number;
  /** A named chain with a store in this city. */
  rival?: RivalChain;
  /** Building works that are going on now. */
  site?: { id: string; name: string; city: CityId; perWeek: number };
  rng: Rng;
}

export interface CaseDef {
  id: string;
  who: CaseTarget;
  title: string;
  /** One is picked: {p} who, {shop}, {city}, {co} your company, {site} the building. */
  texts: string[];
  /** Who it can be. Empty = the rival chain. */
  names: string[];
  /** Dollars at a small chain in Lisbon. */
  range: [number, number];
  /** How much the amount grows with the number of cafés: 0 = not at all, 1 = like a business contract. */
  grow: number;
  /** Chance to win without a lawyer. */
  strength: [number, number];
  /** Weeks in court. */
  weeks: [number, number];
  minCafes?: number;
  /** About the whole group: rare, and worth about a week of what it earns. No letters, only the court. */ big?: true;
  when?: (c: CaseScene) => boolean;
  /** Dollars, for cases that depend on something of yours instead of `range`. */
  amount?: (c: CaseScene) => number;
  /** The moment you go to court, win or lose. */
  start: Turn[];
  win: Turn[];
  lose: Turn[];
  /** When you let it go. */
  drop?: Turn[];
}

const guests = (pct: number, weeks: number): Turn => ({ t: "guests", pct, weeks });
const name = (pct: number): Turn => ({ t: "name", pct });
const cost = (kind: Extract<Turn, { t: "cost" }>["kind"], pct: number, weeks: number): Turn => ({ t: "cost", kind, pct, weeks });
const mood = (delta: number): Turn => ({ t: "mood", delta });
const stars = (delta: number): Turn => ({ t: "stars", delta });
const slow = (pct: number, weeks: number): Turn => ({ t: "slow", pct, weeks });
const rent = (pct: number): Turn => ({ t: "rent", pct });
const works = (weeks: number): Turn => ({ t: "works", weeks });
const rivalName = (pct: number): Turn => ({ t: "rivalName", pct });
const sueBack = (pct: number): Turn => ({ t: "sueBack", pct });

const PEOPLE = ["Oscar Lindqvist", "Nadia Benali", "Victor Almeida", "Clara Jansen", "Theo Marchetti", "Ruth Adeyemi", "Felix Novak", "Yuki Tanabe", "Elena Costa", "Marcus Hale", "Sofie Peeters", "Omar Rahimi", "Julia Kowal", "Dev Kapoor"];
const rivalHere = (c: CaseScene) => !!c.rival;

export const CASES: CaseDef[] = [
  // ───────────── Suppliers ─────────────
  { id: "bad_beans", who: "supplier", title: "Old beans in new bags", names: ["Moreno Coffee Trade", "Blue Harbour Beans", "Santos & Vale", "Highland Green Coffee"],
    texts: ["{p} sold you last year's beans as fresh. Your guests in {city} tasted it before you did.", "A lab test shows it: half of the bags of {p} hold a cheaper bean than the label says."],
    range: [6_000, 45_000], grow: 1, strength: [0.45, 0.75], weeks: [7, 12],
    start: [cost("beanCost", 4, 12)], win: [], lose: [cost("beanCost", 3, 12)] },
  { id: "short_milk", who: "supplier", title: "Milk that never came", names: ["Meadow Lane Dairy", "Alpina Milk Co.", "Three Farms Dairy"], minCafes: 2,
    texts: ["{p} billed you for ten crates a week and brought eight. For months.", "Your manager at {shop} counted the crates: {p} has been short every single week."],
    range: [4_000, 30_000], grow: 1, strength: [0.5, 0.8], weeks: [6, 10],
    start: [cost("milkCost", 6, 8)], win: [], lose: [cost("milkCost", 4, 8)] },
  { id: "leaky_cups", who: "supplier", title: "Cups that leak", names: ["Papermill Packaging", "Cupline Europe", "Folded & Co."], minCafes: 2,
    texts: ["{p} sent a whole batch of cups with a bad seam. Coffee on shirts, bags and one very white dress.", "The lids of {p} pop off. You paid for the ruined clothes of your guests."],
    range: [5_000, 35_000], grow: 1, strength: [0.45, 0.75], weeks: [6, 10],
    start: [cost("cupCost", 8, 10)], win: [cost("cupCost", -6, 16)], lose: [cost("cupCost", 5, 10)] },
  { id: "price_pact", who: "supplier", title: "Bakers with a secret pact", names: ["The Bakers' Circle", "Golden Crust Group", "United Pastry"], minCafes: 6,
    texts: ["Two bakeries of {p} agreed on one high price for every café in {city}. An old email proves it.", "A driver told your buyer: {p} fixes prices with its biggest rival over lunch."],
    range: [40_000, 220_000], grow: 1, strength: [0.25, 0.55], weeks: [12, 20],
    start: [cost("foodCost", 5, 12)], win: [cost("foodCost", -8, 40)], lose: [cost("foodCost", 4, 16)] },
  { id: "bad_machine", who: "supplier", title: "The machine with a fault", names: ["Vaporetto Machines", "Nordbrew Technik", "Corva Espresso Works"],
    texts: ["{p} knew that the boiler of your espresso machine can crack, and said nothing.", "Three repairs in one year at {shop}, and {p} says the guarantee does not count for cafés."],
    range: [5_000, 28_000], grow: 0.6, strength: [0.45, 0.8], weeks: [7, 13],
    start: [slow(8, 2)], win: [], lose: [] },
  { id: "power_bill", who: "supplier", title: "The power bill is wrong", names: ["CityGrid Energy", "Lumen Power", "Northlight Utilities"], minCafes: 3,
    texts: ["{p} billed you at the rate for factories. For two years.", "Your meter at {shop} belongs to the cinema next door. {p} will not pay the money back."],
    range: [8_000, 60_000], grow: 1, strength: [0.5, 0.8], weeks: [9, 16],
    start: [], win: [cost("utilityCost", -10, 26)], lose: [cost("utilityCost", 5, 12)] },

  // ───────────── Rival chains ─────────────
  { id: "copycat", who: "rival", title: "They copied your look", names: [], when: rivalHere, minCafes: 2,
    texts: ["The new cups of {p} look just like yours. Guests in {city} mix the two of you up.", "{p} opened with your colours, your font and nearly your slogan."],
    range: [20_000, 160_000], grow: 1, strength: [0.3, 0.65], weeks: [10, 18],
    start: [sueBack(25)], win: [rivalName(12), name(3)], lose: [rivalName(-5)] },
  { id: "false_ad", who: "rival", title: "An ad that lies about you", names: [], when: rivalHere,
    texts: ["\"At least we don't reheat it.\" {p} put your café on a poster, all over {city}.", "In a radio ad, {p} says your milk comes from a powder. It does not."],
    range: [10_000, 80_000], grow: 1, strength: [0.45, 0.75], weeks: [7, 12],
    start: [sueBack(15)], win: [rivalName(8), guests(4, 8)], lose: [guests(-4, 6)] },
  { id: "bought_reviews", who: "rival", title: "Bad reviews, bought by the dozen", names: [], when: rivalHere,
    texts: ["Forty one-star reviews of {shop} in one night. The trail leads to {p}.", "A student admits it: {p} paid for every nasty review of {shop}."],
    range: [8_000, 50_000], grow: 0.7, strength: [0.35, 0.7], weeks: [7, 12],
    start: [], win: [stars(0.2), rivalName(6)], lose: [stars(-0.08)] },
  { id: "stolen_site", who: "rival", title: "They stole your corner", names: [], when: rivalHere, minCafes: 4,
    texts: ["You had a signed deal for a corner in {city}. {p} paid the owner to forget about it.", "{p} got the building you had reserved, with a letter that names you. The letter is false."],
    range: [30_000, 200_000], grow: 1, strength: [0.3, 0.6], weeks: [12, 20],
    start: [sueBack(20)], win: [{ t: "rivalShuts" }], lose: [name(-2)] },
  { id: "spy", who: "rival", title: "A spy behind the counter", names: [], when: rivalHere, minCafes: 5,
    texts: ["A new barista at {shop} took photos of every recipe card. {p} still pays their wage.", "{p} sent someone to work for you for six weeks. They left with your price lists."],
    range: [25_000, 180_000], grow: 1, strength: [0.3, 0.65], weeks: [10, 16],
    start: [mood(-0.03)], win: [{ t: "rivalTaste", delta: -0.02 }, rivalName(5)], lose: [sueBack(30)] },

  // ───────────── Guests ─────────────
  { id: "fake_story", who: "guest", title: "A false story goes around", names: PEOPLE,
    texts: ["{p} posted that there was glass in the cake at {shop}. The photo is from another café.", "A video by {p} says you throw away the tips. A million people saw it, and it is not true."],
    range: [3_000, 14_000], grow: 0.3, strength: [0.45, 0.8], weeks: [6, 10],
    start: [guests(-4, 6)], win: [stars(0.12), name(2)], lose: [guests(-4, 8), stars(-0.1)], drop: [name(1)] },
  { id: "staged_fall", who: "guest", title: "The fall was staged", names: PEOPLE,
    texts: ["{p} got money from you after a fall at {shop}. The camera shows them pouring the water first.", "You paid {p} for a hurt back. Last week they won a dance contest in {city}."],
    range: [4_000, 18_000], grow: 0.3, strength: [0.5, 0.85], weeks: [6, 10],
    start: [guests(-2, 4)], win: [], lose: [guests(-4, 6), name(-2)], drop: [name(1)] },
  { id: "broken_window", who: "guest", title: "A party that got out of hand", names: PEOPLE,
    texts: ["{p} danced on the counter of {shop}. The counter lost.", "The birthday of {p} at {shop} ended with two broken windows and no goodbye."],
    range: [2_500, 11_000], grow: 0.2, strength: [0.55, 0.85], weeks: [5, 8],
    start: [guests(-2, 4)], win: [], lose: [guests(-3, 6)], drop: [name(1)] },
  { id: "unpaid_party", who: "guest", title: "Coffee for two hundred, not paid", names: ["Brightside Events", "Lofty Ideas Agency", "Summit Seminars", "The Startup Fair"],
    texts: ["{p} ordered coffee for two hundred people and does not answer the phone any more.", "You served {p} for three days. Their bank card did not work, and now nor does their number."],
    range: [3_500, 20_000], grow: 0.5, strength: [0.6, 0.85], weeks: [5, 9],
    start: [], win: [], lose: [name(-1)] },

  // ───────────── People who worked for you ─────────────
  { id: "till", who: "staff", title: "Money gone from the till", names: PEOPLE, minCafes: 2,
    texts: ["{p} ran the evening shift at {shop}. The till was short every time, and only then.", "{p} gave friends a discount of 100%. For eight months."],
    range: [4_000, 24_000], grow: 0.4, strength: [0.45, 0.8], weeks: [6, 11],
    start: [mood(-0.04)], win: [], lose: [mood(-0.05)], drop: [mood(0.02)] },
  { id: "recipes", who: "staff", title: "Your recipes walked out the door", names: PEOPLE, when: rivalHere, minCafes: 3,
    texts: ["{p} left you for a rival and took the recipe book. Their new menu looks very familiar.", "Your secret house blend is on sale down the street. {p} knows how that happened."],
    range: [15_000, 90_000], grow: 0.8, strength: [0.35, 0.7], weeks: [9, 15],
    start: [mood(-0.05)], win: [{ t: "rivalTaste", delta: -0.03 }], lose: [mood(-0.04), name(-2)], drop: [mood(0.02)] },
  { id: "copy_cafe", who: "staff", title: "Your café, but around the corner", names: PEOPLE,
    texts: ["{p} worked at {shop} for a year. Now they run the same café, two doors away.", "Same tables, same menu, same music. {p} even hung up your old sign."],
    range: [6_000, 40_000], grow: 0.4, strength: [0.35, 0.65], weeks: [8, 14],
    start: [mood(-0.04), guests(-2, 6)], win: [{ t: "copyShuts" }], lose: [guests(-3, 8)], drop: [name(1)] },

  // ───────────── Builders ─────────────
  { id: "late_builder", who: "builder", title: "The builders are late again", names: ["Pilar & Sons Construction", "Straightline Builders", "Cobalt Contractors", "Orme Building Group"],
    when: (c) => !!c.site, amount: (c) => (c.site!.perWeek / 100) * c.rng.range(4, 10),
    texts: ["{p} promised to work six days a week on {site}. You counted three.", "{p} sent half of your crew at {site} to another job, and still sends you the full bill."],
    range: [0, 0], grow: 0, strength: [0.4, 0.75], weeks: [7, 12],
    start: [works(2)], win: [], lose: [works(2)] },
  { id: "bad_floor", who: "builder", title: "The new floor is sinking", names: ["Hearth & Hammer", "QuickFit Interiors", "Tilia Woodworks"],
    texts: ["{p} laid the floor of {shop}. A cup now rolls to the door by itself.", "Behind the new wall of {shop}, {p} left a leaking pipe. And a lunch box."],
    range: [6_000, 32_000], grow: 0.4, strength: [0.5, 0.8], weeks: [7, 12],
    start: [slow(12, 2)], win: [], lose: [] },
  { id: "bad_design", who: "builder", title: "The architect used the wrong plan", names: ["Studio Kestrel", "Atelier Noor", "Lindgren & Park"], minCafes: 4,
    texts: ["{p} drew the kitchen of {shop} for a different building. You paid twice to fix it.", "The door of {shop} opens into a pillar. {p} calls it a statement."],
    range: [9_000, 55_000], grow: 0.6, strength: [0.45, 0.75], weeks: [8, 14],
    start: [], win: [], lose: [name(-1)] },

  // ───────────── Press and online ─────────────
  { id: "newspaper", who: "press", title: "The paper got it wrong", names: ["The Morning Post Box", "City Ledger", "The Evening Lamp", "The Daily Corner"], minCafes: 2,
    texts: ["\"Rats at {co}\", says {p}. The photo shows a hamster, in a pet shop.", "{p} wrote that you pay no tax. Your tax office wrote them a letter to say you do."],
    range: [15_000, 110_000], grow: 0.9, strength: [0.3, 0.65], weeks: [9, 16],
    start: [name(-1)], win: [name(6), guests(4, 8)], lose: [guests(-6, 10), name(-4)] },
  { id: "influencer", who: "press", title: "Paid, but never posted", names: ["@latte.lena", "@foodwithfinn", "@citybites", "@mornings.with.mo"],
    texts: ["{p} took your money for ten posts about {shop}. You got one, with the name spelled wrong.", "You flew {p} to {city} for a campaign. They posted about the hotel pool."],
    range: [3_500, 22_000], grow: 0.6, strength: [0.55, 0.85], weeks: [5, 9],
    start: [guests(-3, 5)], win: [], lose: [guests(-3, 6)] },
  { id: "delivery_app", who: "partner", title: "The delivery app keeps your money", names: ["Zipbite", "Hoppr", "Dashdish"], minCafes: 3,
    texts: ["{p} holds back three months of your sales and blames \"a small update\".", "{p} raised its share of every order from 20% to 35%, and told nobody."],
    range: [10_000, 75_000], grow: 1, strength: [0.4, 0.75], weeks: [8, 14],
    start: [guests(-3, 6)], win: [guests(3, 10)], lose: [guests(-3, 6)] },
  { id: "billboards", who: "partner", title: "Posters that never hung", names: ["Loud & Clear Media", "Skyline Posters", "Big Letter Agency"], minCafes: 3,
    texts: ["{p} billed you for sixty posters in {city}. You found four, and one was upside down.", "The campaign of {p} ran in the wrong country."],
    range: [8_000, 60_000], grow: 0.9, strength: [0.5, 0.8], weeks: [6, 11],
    start: [], win: [name(2)], lose: [name(-1)] },
  { id: "web_name", who: "partner", title: "Someone took your web address", names: ["DomainKing", "Parked Names Ltd.", "Oldlink Holdings"],
    texts: ["{p} owns the web address of {co} and sells tea on it.", "People who look for {co} online end up at {p}, which asks for their card number."],
    range: [4_000, 26_000], grow: 0.6, strength: [0.5, 0.8], weeks: [6, 12],
    start: [], win: [guests(2, 12), name(2)], lose: [] },
  { id: "consultant", who: "partner", title: "Advice worth nothing", names: ["Peakfield Advisors", "Bright Slide Partners", "Northstar Strategy"], minCafes: 5,
    texts: ["{p} charged you for a growth plan. It still has the name of a shoe shop in it.", "Eighty pages of {p} say one thing: \"sell more coffee\". The bill was longer."],
    range: [15_000, 95_000], grow: 0.9, strength: [0.35, 0.65], weeks: [8, 14],
    start: [], win: [], lose: [name(-1)] },

  // ───────────── Landlords, the city, money ─────────────
  { id: "roof", who: "landlord", title: "The landlord will not fix the roof", names: ["Castell Estates", "Harrow Property", "Van Loon Real Estate", "Madame Girard"], when: (c) => c.shop.rentPerWeek > 0,
    texts: ["It rains in {shop}. {p} suggests a bucket.", "The heating of {shop} has been off since autumn. {p} says a café should be warm by itself."],
    range: [4_000, 26_000], grow: 0.3, strength: [0.55, 0.85], weeks: [6, 11],
    start: [rent(2)], win: [rent(-6)], lose: [rent(3)] },
  { id: "roadworks", who: "city", title: "The street was closed for months", names: ["The city hall"], when: (c) => c.cafes >= 2,
    texts: ["{p} of {city} dug up the street in front of {shop}, went home, and forgot about it.", "{p} promised two weeks of roadworks at {shop}. That was last season."],
    range: [8_000, 50_000], grow: 0.4, strength: [0.25, 0.6], weeks: [12, 22],
    start: [], win: [name(2)], lose: [name(-2)] },
  { id: "bank_fees", who: "money", title: "The bank charged too much", names: ["Your bank"], when: (c) => c.s.entities[c.s.mainCompanyId]!.loans.length > 0, minCafes: 3,
    texts: ["{p} took a fee for closing a loan that you never closed.", "An old loan of yours was paid off twice. {p} calls the second time \"a gift\"."],
    range: [10_000, 80_000], grow: 0.9, strength: [0.35, 0.65], weeks: [10, 18],
    start: [], win: [], lose: [name(-1)] },
  { id: "insurer", who: "money", title: "The insurer will not pay", names: ["Safeharbour Insurance", "Evergreen Mutual", "Umbra Insurance"], when: (c) => Object.keys(c.s.insurance?.policies ?? {}).length > 0,
    texts: ["A storm broke the windows of {shop}. {p} says it was \"wind\", which is not in the contract.", "{p} found a comma on page 41 and will not pay for the damage at {shop}."],
    range: [7_000, 48_000], grow: 0.6, strength: [0.45, 0.75], weeks: [8, 14],
    start: [slow(6, 2)], win: [], lose: [] },

  // ───────────── Your other companies ─────────────
  { id: "hotel_guest", who: "guest", title: "The band took the bathtub", names: ["The Velvet Comets", "Rosa and the Tins", "DJ Marlow"], when: (c) => Object.values(c.s.hotels ?? {}).some((h) => h.status === "open"),
    texts: ["{p} stayed one night in your best suite. The piano is in the pool.", "After {p} left your hotel, the room had to be painted. The ceiling too."],
    range: [15_000, 90_000], grow: 0.3, strength: [0.5, 0.85], weeks: [6, 11],
    start: [guests(-2, 5)], win: [name(1)], lose: [guests(-3, 6)], drop: [name(2)] },
  { id: "bad_tenant", who: "landlord", title: "A tenant left without paying", names: ["Orbit Offices", "Pixel & Pine", "Marlow Fashion", "Gym Colossus"], when: (c) => Object.values(c.s.buildings ?? {}).some((b) => b.status === "let"),
    texts: ["{p} rented a floor from you, stopped paying in spring and left at night.", "{p} knocked down two walls of your building. They were holding something up."],
    range: [25_000, 160_000], grow: 0.4, strength: [0.55, 0.85], weeks: [8, 14],
    start: [], win: [], lose: [name(-1)] },
  { id: "ai_client", who: "money", title: "A client uses your AI for free", names: ["Quillworks", "Tandem Robotics", "Mirelle Fashion House"], when: (c) => !!c.s.ai, minCafes: 3,
    texts: ["{p} copied your model and sells it under its own name.", "{p} used your AI lab for four months and says the bill was \"written by a robot\"."],
    range: [60_000, 400_000], grow: 0.4, strength: [0.35, 0.7], weeks: [10, 18],
    start: [sueBack(20)], win: [name(2)], lose: [name(-2)] },
  { id: "fake_wine", who: "supplier", title: "Grand wine, cheap grapes", names: ["Maison Delorme", "Cellar Eleven", "Bodega del Rey"], when: (c) => Object.keys(c.s.restaurants ?? {}).length > 0,
    texts: ["{p} sold your restaurants a famous wine. A guest who owns the vineyard sent it back.", "The labels of {p} are printed in a garage in {city}. The wine is too, more or less."],
    range: [12_000, 85_000], grow: 0.5, strength: [0.45, 0.75], weeks: [7, 13],
    start: [cost("foodCost", 3, 8)], win: [name(2)], lose: [name(-2)] },

  // ── Big ones: about the whole group, once in a long while. Hard to win without good lawyers.
  { id: "lab_copied", big: true, who: "money", title: "Another lab copied your model", names: ["Tessera Labs", "Bluewick Research"], when: (c) => !!c.s.ai?.models.length,
    texts: ["The new model of {p} makes the same three mistakes as yours. It even says sorry the same way.", "Somebody asked the model of {p} who made it. It said: {co}."],
    range: [0, 0], grow: 0, strength: [0.2, 0.45], weeks: [11, 18], start: [], win: [name(2)], lose: [name(-2)] },
  { id: "soft_steel", big: true, who: "builder", title: "The steel in your buildings is too soft", names: ["Halvorsen Steel", "Corvo Metalworks"], when: (c) => Object.keys(c.s.hotels ?? {}).length + Object.keys(c.s.buildings ?? {}).length >= 5,
    texts: ["{p} sold you the good steel and sent the cheap kind. All your buildings need extra beams.", "An engineer bent a beam of {p} by hand. She is strong, but not that strong."],
    range: [0, 0], grow: 0, strength: [0.25, 0.5], weeks: [12, 18], start: [], win: [name(1)], lose: [name(-2)] },
  { id: "paid_lies", big: true, who: "press", title: "They bet on your fall, and then lied", names: ["Finch & Vulture Capital", "Nightjar Partners"], when: (c) => !!c.s.ownListing,
    texts: ["{p} bet that your share would fall. The next day it sent the papers a report full of made-up numbers.", "The shocking report about {co} was written by {p}, that got rich the day it came out."],
    range: [0, 0], grow: 0, strength: [0.2, 0.45], weeks: [10, 16], start: [guests(-1, 4)], win: [name(3)], lose: [name(-2)] },
  { id: "secret_price", big: true, who: "supplier", title: "Five suppliers, one secret price", names: ["The Tuesday Club", "Unimerca and four others"],
    texts: ["{p} met every Tuesday to agree what you pay for milk, paper and cups. The waiter wrote it all down.", "For six years {p} raised their prices on the same day, by the same cent. Now you know why."],
    range: [0, 0], grow: 0, strength: [0.3, 0.55], weeks: [12, 18], start: [], win: [cost("milkCost", -5, 26)], lose: [cost("milkCost", 3, 13)] },
  { id: "tv_money", big: true, who: "press", title: "The TV money never came", names: ["Channel Seven Sports", "Matchday TV"], when: (c) => Object.values(c.s.clubs ?? {}).some((x) => x.since !== undefined),
    texts: ["{p} showed every match of your clubs for two seasons, and says the bill was in the wrong language.", "{p} sold your matches to 40 countries and forgot to tell you."],
    range: [0, 0], grow: 0, strength: [0.3, 0.55], weeks: [10, 16], start: [], win: [name(1)], lose: [name(-1)] },
  { id: "dead_chips", big: true, who: "supplier", title: "A ship full of dead chips", names: ["Pacific Wafer", "Grand Lagoon Electronics"], when: (c) => (c.s.ai?.datacenters.length ?? 0) > 0,
    texts: ["{p} sent you chips that stop at lunch and never start again. It calls that a feature.", "One in four chips of {p} is an empty box with a nice sticker."],
    range: [0, 0], grow: 0, strength: [0.3, 0.55], weeks: [11, 17], start: [], win: [name(1)], lose: [name(-1)] },
  { id: "spy_office", big: true, who: "rival", title: "A spy in your head office", names: ["Copperfield Foods", "The Ostrander Group"],
    texts: ["The new man on the third floor sent all your plans to {p}. His plant was a camera.", "{p} opened next to every place you were about to open. Now you know who told them."],
    range: [0, 0], grow: 0, strength: [0.2, 0.5], weeks: [11, 18], start: [], win: [name(2)], lose: [name(-1)] },
  { id: "no_payout", big: true, who: "money", title: "The insurer does not pay", names: ["Polder & Partners", "Seven Seas Insurance"],
    texts: ["A storm hit your warehouses. {p} says that wind is not weather.", "After eleven years of paying {p}, you asked for something back. They found page 214."],
    range: [0, 0], grow: 0, strength: [0.3, 0.55], weeks: [10, 16], start: [], win: [name(1)], lose: [name(-1)] },
];
