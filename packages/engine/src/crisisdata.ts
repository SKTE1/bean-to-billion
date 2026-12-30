import type { Cents } from "./money";
import type { GameState } from "./types";

/** Bad times for the whole world. Nobody can stop them; you can only be ready, and choose how you get through. */

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export type CrisisKind = "freeze" | "oil" | "banks" | "ai" | "home";
/** Everything that sells something, each hit in its own way. The stores apart per kind. */
export type HardSector = "coffee" | "dining" | "hotels" | "property" | "food" | "beauty" | "home" | "air" | "sports" | "ai" | "sights" | "mega";
export type CheapKind = "hotels" | "property" | "stores" | "sports";

export interface CrisisDef {
  name: string; icon: string; /** One line that says what goes on. */ line: string;
  /** Where the world economy goes, and what the exchange loses on top of that. */ world: number; market: number; weeks: [number, number];
  /** What is left of what the world burns, and so where the price of oil goes. */ burns?: number;
  /** What is left of the sales at the worst moment. */ hit: Partial<Record<HardSector, number>>;
  /** What is left of the price of things that are for sale. */ cheap: Partial<Record<CheapKind, number>>;
  /** Weeks of sales that customers never pay any more, on the first day. */ owed: number;
  /** The day it starts. */ head: string; text: string;
  /** The day it is over. */ over: string;
  /** Small things people notice before. */ signs: [head: string, body: string][];
  /** What you can do while the sun still shines. */ ready: { icon: string; title: string; sub: string; go: "bank" | "air" | "energy" | "property" | "exchange" | "aiSales" | "money" }[];
}

export const CRISIS_KINDS: readonly CrisisKind[] = ["freeze", "oil", "banks", "ai", "home"];
export const CRISES: Record<CrisisKind, CrisisDef> = {
  freeze: {
    name: "The great standstill", icon: "snow", line: "People keep their money in their pocket", world: -1.2, market: -0.24, weeks: [38, 62], burns: 0.88,
    hit: { coffee: 0.78, dining: 0.68, hotels: 0.68, property: 0.82, food: 0.95, beauty: 0.7, home: 0.64, air: 0.72, sports: 0.86, ai: 0.57, sights: 0.75, mega: 0.82 }, cheap: { hotels: 0.66, property: 0.7, stores: 0.72, sports: 0.78 }, owed: 1.2,
    head: "Nobody buys anything", text: "It started with a man who kept his old sofa for another year. Then his whole street did. Now shops close at three, because nobody came.",
    over: "A queue in front of a furniture shop. People take photos of it.",
    signs: [["Fewer lipsticks, more soup", "A supermarket sells three times as much soup as last year. Economists never like soup."], ["Taxi drivers have time to talk", "They wait forty minutes for a passenger. Last month it was four."], ["Nobody orders dessert", "Waiters in three cities say the same thing."]],
    ready: [{ icon: "wallet", title: "Keep cash", sub: "Everything for sale gets a third cheaper", go: "money" }, { icon: "tag", title: "Sell what you don't need", sub: "Today it still brings the full price", go: "property" }],
  },
  oil: {
    name: "The oil shock", icon: "oil", line: "Oil costs more than twice as much", world: -0.55, market: -0.14, weeks: [26, 46],
    hit: { coffee: 0.93, dining: 0.9, hotels: 0.86, food: 0.94, beauty: 0.9, home: 0.86, air: 0.86, sports: 0.96, ai: 0.93, sights: 0.86, mega: 0.93 }, cheap: { stores: 0.88, hotels: 0.86 }, owed: 0.3,
    head: "The taps are closed", text: "Two countries that sell a lot of oil no longer talk to each other. Their ships lie still, and everybody behind them waits.",
    over: "The ships are moving again. Somebody plays the horn for an hour.",
    signs: [["Ships that wait", "Forty tankers lie still in front of a harbour, and nobody says why."], ["Two ministers don't shake hands", "It lasted one second. The price of oil saw it too."], ["Farmers fill every tank they own", "“Just a feeling,” says one of them. He was right in the last two shocks."]],
    ready: [{ icon: "plane", title: "Fix the price of your fuel", sub: "Then your planes don't feel it", go: "air" }, { icon: "oil", title: "An oil field of your own", sub: "Its owner is the only one who smiles", go: "energy" }],
  },
  banks: {
    name: "The bank crash", icon: "bank", line: "Banks don't trust each other any more", world: -0.95, market: -0.4, weeks: [32, 52], burns: 0.92,
    hit: { coffee: 0.88, dining: 0.78, hotels: 0.78, property: 0.86, food: 0.97, beauty: 0.8, home: 0.72, air: 0.8, sports: 0.9, ai: 0.58, sights: 0.82, mega: 0.84 }, cheap: { hotels: 0.68, property: 0.62, stores: 0.7, sports: 0.74 }, owed: 0.8,
    head: "The machine gives no money", text: "One bank had lent money to people who had lent it to people who had none. On Monday it did not open. By Wednesday there were eleven.",
    over: "The first bank lends money to another bank. Both of them cry a little.",
    signs: [["A bank changes its locks", "It says that has nothing to do with anything."], ["Three bankers on the same night train", "They had no luggage, and did not want coffee."], ["Houses that nobody has seen inside", "They were sold four times this year, every time for more."]],
    ready: [{ icon: "bank", title: "Look at your loans", sub: "In a crash nobody lends you anything", go: "bank" }, { icon: "exchange", title: "Look at your shares", sub: "They fall first", go: "exchange" }],
  },
  ai: {
    name: "The AI bubble", icon: "ai", line: "Companies cancel the AI they never used", world: -0.25, market: -0.26, weeks: [34, 58],
    hit: { ai: 0.34, coffee: 0.96, hotels: 0.96, air: 0.96, property: 0.95, mega: 0.97 }, cheap: { property: 0.92 }, owed: 1.5,
    head: "“What do we use it for?”", text: "A director asked that at a meeting, and nobody knew. By Friday 4,000 other directors had asked it too. One order after the other is gone.",
    over: "A dentist says she can't do without it any more. Others say it too.",
    signs: [["A toaster with AI", "It costs $400, and it burns the bread. All of them are sold."], ["A startup without a product is worth 3 billion", "“We will think of something,” says its founder, who is nineteen."], ["Directors who don't know their password", "They pay for 9,000 seats. 212 people have ever logged in."]],
    ready: [{ icon: "handshake", title: "Contracts", sub: "Whoever signed keeps paying. Everybody else can leave tomorrow", go: "aiSales" }, { icon: "wallet", title: "Keep cash", sub: "Other labs fall over, and their customers need somebody", go: "money" }],
  },
  home: {
    name: "The empty streets", icon: "homes", line: "A flu goes around, and everybody stays at home", world: -0.6, market: -0.26, weeks: [30, 50], burns: 0.86,
    hit: { coffee: 0.62, dining: 0.5, hotels: 0.36, property: 0.88, food: 1.12, beauty: 0.66, home: 1.08, air: 0.3, sports: 0.6, ai: 1.04, sights: 0.25, mega: 0.6 }, cheap: { hotels: 0.58, property: 0.8, sports: 0.74 }, owed: 1,
    head: "The streets are empty", text: "Doctors ask everybody to stay in for a while. A fox walks across the busiest square of the city, and looks at the menu.",
    over: "The first full terrace. Everybody hugs the waiter.",
    signs: [["Too many people cough in the theatre", "The actors stop, wait, and start again."], ["A doctor buys a freezer", "Then her whole street buys one."], ["Schools with half of the children", "The other half has a fever, and is quite happy about it."]],
    ready: [{ icon: "ai", title: "AI and food go up", sub: "Everything with a door goes down", go: "aiSales" }, { icon: "wallet", title: "Keep cash", sub: "Hotels go for nearly half", go: "money" }],
  },
};

export type CrisisPlan = "hold" | "save" | "push";
export const CRISIS_PLANS: Record<CrisisPlan, { label: string; icon: string; sub: string; /** A part of the sales: what it brings or costs a week. */ money: number; /** Customers while it lasts, and in the year after. */ now: number; after: number }> = {
  hold: { label: "Keep everybody", icon: "handshake", sub: "Nobody has to go, and people remember that", money: 0, now: 0, after: 0.02 },
  save: { label: "Save money", icon: "scissors", sub: "Fewer people, less light, thinner soup", money: 0.07, now: -0.05, after: -0.03 },
  push: { label: "Take their place", icon: "megaphone", sub: "Others give up, and you are open on Sunday", money: -0.05, now: 0.045, after: 0.045 },
};
/** So many weeks you stay with a plan before you can change it. */
export const PLAN_WEEKS = 8;
/** In a crash this part of what you can miss is locked away, much less when it lies in many banks; and what many banks cost, a week. */
export const STUCK = 0.6, STUCK_SPREAD = 0.12, SPREAD_COST = 0.0003, SPREAD_WEEKS = 3;
export const STUCK_LINE = "Locked in a bank";
export const spreadOut = (s: Has): boolean => { const w = s.crises?.spread; return w !== undefined && s.week - w >= SPREAD_WEEKS; };
/** From this worth on you feel it. Smaller companies have their own troubles. */
export const CRISES_FROM: Cents = 1_000_000_000_00;

export interface Crisis {
  id: string; kind: CrisisKind; week: number; end: number;
  /** How bad it is now, 0..1, and how much of it reaches you: half for a small group, a quarter more than all of it for a giant. */ depth: number; bite: number;
  plan: CrisisPlan; planWeek: number; ran: Record<CrisisPlan, number>;
  /** Customers you won or lost by what you did, now and for the year after. */ extra: number; later: number;
  before: { sales: Cents; worth: Cents; by: Record<string, Cents> };
  /** Sales of the whole group, week by week, from before it started. */ line: Cents[]; start: number;
  missed: Cents; saved: Cents; spent: Cents; /** Bills that nobody pays any more. */ owed: Cents;
  /** Money that is locked in a bank until it opens again, per company. */ stuck?: Record<string, Cents>;
  ask?: { id: string; week: number; until: number }; nextAsk: number;
  /** Somebody told you when it ends. */ told?: number; /** The bank remembers that you stood by it. */ bankFriend?: true;
}
export interface PastCrisis { id: string; kind: CrisisKind; week: number; weeks: number; missed: Cents; saved: Cents; spent: Cents; plan: CrisisPlan; after: number; worth: [before: Cents, after: Cents] }
export interface CrisesState {
  since: number; /** Your money lies in many banks since this week. */ spread?: number; /** How it looks out there, 0 quiet to 1 bad, per kind. */ dials: Record<CrisisKind, number>;
  /** Something hangs in the air. It can also blow over. */ rumour?: { kind: CrisisKind; from: number; until: number; real: boolean };
  next: number; now?: Crisis; /** The report of the last one, until you have read it. */ done?: PastCrisis;
  after?: { until: number; x: number }; past: PastCrisis[]; asked: string[];
}
type Has = Pick<GameState, "crises" | "week">;

export const crisisNow = (s: Has): Crisis | undefined => s.crises?.now;
/** What is left of a normal week of sales, for this kind of company. */
export function hard(s: Has, k: HardSector): number {
  const C = s.crises, c = C?.now, a = C?.after && C.after.until > s.week ? C.after.x : 0;
  if (!C || (!c && !a)) return 1;
  const x = c ? (1 + ((CRISES[c.kind].hit[k] ?? 1) - 1) * c.depth * c.bite) * (1 + CRISIS_PLANS[c.plan].now * c.depth + c.extra) : 1;
  return Math.max(0.15, x * (1 + a));
}
/** What is left of the price when somebody has to sell. */
export const cheap = (s: Has, k: CheapKind): number => { const c = s.crises?.now; return c ? 1 + ((CRISES[c.kind].cheap[k] ?? 1) - 1) * c.depth : 1; };
/** How much of its normal loans the bank still gives. */
export const bankOpen = (s: Has): number => { const c = s.crises?.now; return !c || c.bankFriend ? 1 : 1 - (c.kind === "banks" ? 0.65 : 0.2) * c.depth; };
/** What a loan costs on top, as a rate a year. */
export const bankFear = (s: Has): number => { const c = s.crises?.now; return !c || c.bankFriend ? 0 : (c.kind === "banks" ? 0.03 : 0.008) * c.depth; };
/** What the exchange loses on top of the economy. */
export const marketFear = (s: Has): number => { const c = s.crises?.now; return c ? CRISES[c.kind].market * c.depth : 0; };

/** The same world without the bad times: for what something brings in the long run. */
export const calm = (s: GameState): GameState => (s.crises?.now ? { ...s, crises: undefined } : s);

/** "the great standstill": in the middle of a sentence. */
export const crisisName = (k: CrisisKind): string => CRISES[k].name.replace(/^The /, "the ");
export type DialMood = "quiet" | "watch" | "storm";
export const dialMood = (x: number): DialMood => (x >= 0.62 ? "storm" : x >= 0.42 ? "watch" : "quiet");
/** The worst of the five, for the little weather sign on the map. */
export const skyNow = (s: Has): { mood: DialMood | "crisis"; kind: CrisisKind; x: number } | null => { const C = s.crises; if (!C) return null; if (C.now) return { mood: "crisis", kind: C.now.kind, x: C.now.depth }; const kind = [...CRISIS_KINDS].sort((a, b) => C.dials[b] - C.dials[a])[0]!; return { mood: dialMood(C.dials[kind]), kind, x: C.dials[kind] }; };
export const depthAt = (t: number, weeks: number): number => { const back = weeks * 0.62; return t < 5 ? (t + 1) / 5 : t <= back ? 1 : clamp(1 - (0.9 * (t - back)) / (weeks - back), 0.1, 1); };
