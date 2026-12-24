import type { ListedBump } from "../exchange";
import type { CoTag, ListedSector } from "./listed";

/**
 * Everything that can happen on the exchange. A jump is what the news does to the share price in
 * the week it is out; a bump is what it does to the company itself, so it comes back in the
 * results later. In texts: {co} the company, {rival} another one in its sector, {boss} who runs
 * it, {city} a city, {n2-9} a number, {m2-6} money worth 2 to 6% of a year's sales.
 */

/** Text with a picked city, number and so on in it. */
export type Text = string;

export interface NewsDef {
  id: string;
  /** Only for companies with one of these; without it anyone can get this news. */
  tags?: readonly CoTag[];
  /** 1 = good for the share, −1 = bad. */
  tone: 1 | -1;
  jump: readonly [number, number];
  bump?: ListedBump;
  /** How often against the others (1 = normal). */
  weight?: number;
  /** Only when the company has cash, is short of it, or is small. */
  need?: "cash" | "poor" | "small";
  /** Someone else runs the company after this. */
  newBoss?: boolean;
  /** Paid out on every share, as part of the price. */
  extra?: number;
  /** Hype: the price sinks back later. */
  fades?: boolean;
  head: Text;
  body: Text;
}

export const COMPANY_NEWS: readonly NewsDef[] = [
  // ───────────── Any company ─────────────
  { id: "buy_advice", tone: 1, jump: [0.02, 0.05], weight: 1.6, head: "Analysts turn positive on {co}", body: "A big bank now tells its clients to buy the share. It expects better years ahead." },
  { id: "sell_advice", tone: -1, jump: [0.02, 0.05], weight: 1.6, head: "Analysts say: sell {co}", body: "The share has become too expensive for what the company earns, a big bank writes." },
  { id: "boss_buys", tone: 1, jump: [0.015, 0.04], head: "The boss of {co} buys shares", body: "{boss} puts private savings into the company. People who know a company from inside rarely do that without a reason." },
  { id: "boss_sells", tone: -1, jump: [0.015, 0.045], head: "The boss of {co} sells shares", body: "{boss} says it is only to buy a house. Investors wonder if there is more to it." },
  { id: "better_year", tone: 1, jump: [0.05, 0.11], bump: { growth: 0.015 }, weight: 1.2, head: "{co} expects a better year", body: "Sales grow faster than the company itself thought, so it raises its forecast." },
  { id: "warning", tone: -1, jump: [0.09, 0.19], bump: { growth: -0.015, margin: -0.008 }, weight: 1.1, head: "{co} warns: profit will be lower", body: "Clients order less and costs go up. The company tells the market now, before the results are out." },
  { id: "saves", tone: 1, jump: [0.025, 0.06], bump: { margin: 0.008 }, head: "{co} saves more than planned", body: "One system instead of eleven, and cheaper buying. It saves {m1-3} a year." },
  { id: "jobs_cut", tone: 1, jump: [0.02, 0.055], bump: { margin: 0.01, growth: -0.008, quality: -0.02 }, head: "{co} cuts {n4-12}% of its jobs", body: "Shareholders like it. The people who work there do not." },
  { id: "new_boss", tone: 1, jump: [0.02, 0.06], bump: { quality: 0.1 }, newBoss: true, head: "A new boss for {co}", body: "{boss} goes. The new one ran a bigger company and is known for tidy books." },
  { id: "boss_quits", tone: -1, jump: [0.04, 0.1], bump: { quality: -0.06 }, newBoss: true, head: "The boss of {co} quits overnight", body: "{boss} leaves without a word about why. The board looks for someone new." },
  { id: "extra_dividend", tone: 1, jump: [0.01, 0.03], extra: 0.03, need: "cash", weight: 0.7, head: "An extra dividend at {co}", body: "There is more cash in the bank than the company can use, so every shareholder gets some." },
  { id: "buyback", tone: 1, jump: [0.02, 0.045], bump: { buyback: 0.02 }, need: "cash", head: "{co} buys back its own shares", body: "Fewer shares means more profit for each one that is left." },
  { id: "dividend_cut", tone: -1, jump: [0.05, 0.1], bump: { payout: -0.2 }, need: "poor", weight: 2, head: "{co} cuts its dividend", body: "The company wants to keep its cash. Many people held the share just for that dividend." },
  { id: "big_list", tone: 1, jump: [0.025, 0.055], weight: 0.6, head: "{co} joins the list of top shares", body: "Funds that copy that list now have to buy it, whatever it costs." },
  { id: "small_buy", tone: 1, jump: [0.01, 0.04], bump: { growth: 0.012, cashQ: -0.12 }, need: "cash", head: "{co} buys a smaller rival in {city}", body: "It pays {m1-4} and gets new clients in one go." },
  { id: "back_tax", tone: -1, jump: [0.02, 0.05], bump: { cashQ: -0.08 }, weight: 0.7, head: "{co} has to pay back tax", body: "The tax office wants {m1-3} for the last five years. The company does not agree, but pays." },
  { id: "dear_loans", tone: -1, jump: [0.02, 0.045], bump: { margin: -0.004 }, need: "poor", weight: 1.4, head: "Banks ask {co} for more interest", body: "Old loans run out and the new ones are dearer." },
  { id: "crowd", tone: 1, jump: [0.16, 0.34], need: "small", fades: true, weight: 0.35, head: "Small investors storm {co}", body: "Thousands of people on a forum buy the share together. Nothing changed at the company itself." },

  // ───────────── Coffee, food and drinks ─────────────
  { id: "bars_full", tags: ["cafes"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.012 }, head: "Queues at the new bars of {co}", body: "The {n8-30} bars that opened in {city} sell twice what was planned." },
  { id: "bars_close", tags: ["cafes"], tone: -1, jump: [0.03, 0.08], bump: { sales: -0.03, margin: 0.004 }, head: "{co} closes {n12-60} coffee bars", body: "Rent went up and guests stayed home. The bars that stay should earn more." },
  { id: "iced_hit", tags: ["cafes", "drinks"], tone: 1, jump: [0.04, 0.1], bump: { sales: 0.02 }, head: "Everyone films the iced drink of {co}", body: "A short video was seen {n12-80} million times. Some shops sell out before noon." },
  { id: "beans_shelf", tags: ["roaster"], tone: 1, jump: [0.03, 0.08], bump: { sales: 0.02 }, head: "{co} gets into {n4-19}00 more supermarkets", body: "Its coffee will stand at eye level, right next to the big brands." },
  { id: "bad_batch", tags: ["roaster", "food"], tone: -1, jump: [0.03, 0.07], bump: { cashQ: -0.03 }, head: "A bad batch at {co}", body: "Customers taste something odd. The company takes back everything from one week in {city}." },
  { id: "new_snack", tags: ["food"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.01 }, head: "Everybody eats the new hit of {co}", body: "Shops in {city} let people take two packs at most." },
  { id: "shelf_fight", tags: ["food", "drinks"], tone: -1, jump: [0.04, 0.1], bump: { sales: -0.02 }, head: "Supermarkets throw out {co}", body: "They cannot agree on the price. Until they do, the shelves stay empty." },
  { id: "dear_stuff", tags: ["food", "drinks", "roaster"], tone: -1, jump: [0.025, 0.06], bump: { margin: -0.006 }, head: "Sugar and packs cost {co} more", body: "It cannot raise its own prices as fast, so it earns less on each pack." },
  { id: "hot_weeks", tags: ["drinks"], tone: 1, jump: [0.03, 0.07], bump: { sales: 0.02 }, head: "Hot weeks empty the fridges of {co}", body: "The factory in {city} runs day and night." },

  // ───────────── Shops, fashion and beauty ─────────────
  { id: "record_weekend", tags: ["shops"], tone: 1, jump: [0.03, 0.07], bump: { sales: 0.015 }, head: "A record weekend at {co}", body: "Queues from the door to the car park, also in {city}." },
  { id: "empty_aisles", tags: ["shops"], tone: -1, jump: [0.03, 0.08], bump: { growth: -0.01 }, head: "It is quiet in the shops of {co}", body: "Customers go to {rival}, which is cheaper and newer." },
  { id: "price_war", tags: ["shops"], tone: -1, jump: [0.03, 0.07], bump: { margin: -0.006, sales: 0.02 }, head: "Price war: {co} makes {n4-20}00 products cheaper", body: "More people come, but each basket earns less." },
  { id: "sunday", tags: ["online"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.015 }, head: "{co} wins {n2-9} million new users", body: "Most of them came through friends, so it hardly cost a thing." },
  { id: "app_down", tags: ["online", "payments", "booking"], tone: -1, jump: [0.02, 0.06], head: "{co} is down on a busy Saturday", body: "For {n3-9} hours nobody could order or pay. A cable, says the company." },
  { id: "star_wears", tags: ["fashion", "beauty"], tone: 1, jump: [0.03, 0.09], bump: { sales: 0.02 }, head: "A film star shows up in {co}", body: "By the next morning everything in the photo was sold out." },
  { id: "old_stock", tags: ["fashion"], tone: -1, jump: [0.05, 0.12], bump: { margin: -0.01 }, head: "Nobody wants the new line of {co}", body: "Warehouses are full. It all has to go at half the price." },
  { id: "rash", tags: ["beauty"], tone: -1, jump: [0.04, 0.09], bump: { cashQ: -0.04 }, head: "A cream of {co} gives people a rash", body: "It leaves the shops today. The company pays the doctor's bills." },
  { id: "queue_cream", tags: ["beauty"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.012 }, head: "One little jar makes {co} rich", body: "The cream costs a few cents to make and sells for ninety times that." },

  // ───────────── Hotels and travel ─────────────
  { id: "full_house", tags: ["hotel", "booking"], tone: 1, jump: [0.03, 0.08], bump: { sales: 0.02 }, head: "{co} is booked out until autumn", body: "Rooms in {city} go for a third more than last year." },
  { id: "conversions", tags: ["hotel"], tone: 1, jump: [0.03, 0.07], bump: { growth: 0.015, cashQ: -0.08 }, head: "{co} turns {n5-16} old offices into hotels", body: "Cheaper than building new, and all in the middle of town." },
  { id: "bad_beds", tags: ["hotel"], tone: -1, jump: [0.03, 0.08], bump: { sales: -0.02 }, head: "Bed bugs at {co}", body: "One film from a room in {city}, and thousands cancel." },
  { id: "home_rules", tags: ["booking"], tone: -1, jump: [0.05, 0.11], bump: { growth: -0.015 }, head: "{city} limits holiday homes", body: "One in {n3-8} homes on {co} has to go. Other cities want the same rule." },
  { id: "new_routes", tags: ["airline"], tone: 1, jump: [0.04, 0.09], bump: { growth: 0.012 }, head: "Full planes: {co} adds {n6-20} routes", body: "Most of the new flights leave from {city}." },
  { id: "grounded", tags: ["airline"], tone: -1, jump: [0.06, 0.13], bump: { sales: -0.03, margin: -0.01 }, head: "{co} keeps {n8-30} planes on the ground", body: "The engines need a check. It can take months." },
  { id: "storms", tags: ["airline", "airport", "cruise"], tone: -1, jump: [0.025, 0.06], bump: { cashQ: -0.02 }, head: "Storm costs {co} a week", body: "Passengers sleep on the floor in {city}. They all get their money back." },
  { id: "cabins", tags: ["cruise"], tone: 1, jump: [0.04, 0.1], bump: { sales: 0.03 }, head: "{co} already sold next year's cabins", body: "Older guests book longer trips, and spend more on board." },
  { id: "sick_ship", tags: ["cruise"], tone: -1, jump: [0.05, 0.11], bump: { sales: -0.02 }, head: "A ship of {co} turns back", body: "{n2-9}00 guests are ill. No harbour wants to let the ship in." },
  { id: "terminal", tags: ["airport"], tone: 1, jump: [0.03, 0.07], bump: { growth: 0.012 }, head: "{co} opens a new terminal", body: "Room for {n4-12} million more travellers, and a lot more shops." },
  { id: "night_flights", tags: ["airport"], tone: -1, jump: [0.03, 0.07], bump: { growth: -0.01 }, head: "No more night flights at {co}", body: "People who live near the runway won. Freight planes move to another airport." },

  // ───────────── Tech and media ─────────────
  { id: "switch", tags: ["software"], tone: 1, jump: [0.04, 0.09], bump: { growth: 0.015 }, head: "{n2-9}0,000 firms move to {co}", body: "They leave {rival}, which raised its prices." },
  { id: "bad_update", tags: ["software", "cyber"], tone: -1, jump: [0.05, 0.12], bump: { growth: -0.012 }, head: "An update of {co} locks clients out", body: "Shops could not open their tills this morning. Lawyers are calling already." },
  { id: "price_up", tags: ["software", "phone", "press"], tone: 1, jump: [0.03, 0.07], bump: { margin: 0.008 }, head: "{co} asks more, and nobody leaves", body: "Prices went up {n6-14}%. Leaving is more trouble than paying." },
  { id: "chips_gone", tags: ["chips"], tone: 1, jump: [0.05, 0.13], bump: { growth: 0.02 }, head: "{co} cannot make chips fast enough", body: "Clients pay up front to stand first in line." },
  { id: "chips_left", tags: ["chips"], tone: -1, jump: [0.06, 0.13], bump: { growth: -0.02 }, head: "Phone makers want fewer chips from {co}", body: "They still have boxes full from last year." },
  { id: "ai_best", tags: ["ai"], tone: 1, jump: [0.06, 0.15], bump: { growth: 0.025 }, head: "The new AI of {co} beats all others", body: "It passed a test for doctors and one for judges on the same day." },
  { id: "ai_wrong", tags: ["ai"], tone: -1, jump: [0.05, 0.13], bump: { growth: -0.015 }, head: "The AI of {co} makes things up", body: "A client in {city} sent out {n2-9},000 letters full of nonsense." },
  { id: "guards", tags: ["cyber"], tone: 1, jump: [0.05, 0.11], bump: { growth: 0.02 }, head: "After a wave of hacks everyone calls {co}", body: "It hires {n3-9}00 people to answer the phone." },
  { id: "rack_space", tags: ["data"], tone: 1, jump: [0.04, 0.1], bump: { growth: 0.018 }, head: "{co} rents out a data centre before it is built", body: "One client takes all of it for ten years." },
  { id: "dark_centre", tags: ["data"], tone: -1, jump: [0.03, 0.08], bump: { cashQ: -0.03 }, head: "A data centre of {co} goes dark", body: "The power was gone for {n4-20} hours. Thousands of websites went with it." },
  { id: "film_hit", tags: ["film"], tone: 1, jump: [0.05, 0.12], bump: { sales: 0.03 }, head: "The new film of {co} breaks every record", body: "Cinemas in {city} add shows at seven in the morning." },
  { id: "film_flop", tags: ["film"], tone: -1, jump: [0.06, 0.12], bump: { cashQ: -0.1 }, head: "Nobody goes to the dearest film of {co}", body: "It cost {m3-8}. On Sunday some rooms had two people in them." },
  { id: "copies", tags: ["games"], tone: 1, jump: [0.06, 0.14], bump: { sales: 0.04 }, head: "{n3-14} million copies in a weekend for {co}", body: "Schools say half the class was tired on Monday." },
  { id: "game_late", tags: ["games"], tone: -1, jump: [0.08, 0.16], bump: { growth: -0.02 }, head: "{co} moves its big game to next year", body: "\"It is not good enough yet,\" says {boss}. Fans are angry, and so are investors." },
  { id: "readers", tags: ["press"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.01 }, head: "{co} wins {n1-6}00,000 readers", body: "A podcast about a lost ship brought most of them in." },
  { id: "ads_down", tags: ["press", "film"], tone: -1, jump: [0.03, 0.08], bump: { margin: -0.008 }, head: "Advertisers leave {co}", body: "They now spend their money on short videos." },
  { id: "stadiums", tags: ["live"], tone: 1, jump: [0.04, 0.1], bump: { sales: 0.03 }, head: "{co} sells {n4-16} stadiums in an hour", body: "Fans waited all night online for a ticket in {city}." },
  { id: "star_cancels", tags: ["live"], tone: -1, jump: [0.05, 0.11], bump: { cashQ: -0.06 }, head: "The star is ill: {co} pays back everyone", body: "{n2-9}00,000 people had a ticket for the tour." },
  { id: "hack", tags: ["online", "bank", "payments", "hotel", "phone", "hospital", "shops", "airline", "booking"], tone: -1, jump: [0.04, 0.09], bump: { cashQ: -0.04, quality: -0.02 }, weight: 1.1, head: "Hackers get into {co}", body: "Names and card numbers of {n2-9} million clients are out on the street." },

  // ───────────── Money and buildings ─────────────
  { id: "good_loans", tags: ["bank"], tone: 1, jump: [0.03, 0.06], bump: { margin: 0.006 }, head: "{co} lends more and loses less", body: "Almost everyone pays back on time." },
  { id: "bad_loans", tags: ["bank"], tone: -1, jump: [0.04, 0.09], bump: { cashQ: -0.06, margin: -0.006 }, head: "{co} puts {m2-6} aside for bad loans", body: "More shops and builders cannot pay it back." },
  { id: "bank_fine", tags: ["bank", "payments", "asset"], tone: -1, jump: [0.03, 0.07], bump: { cashQ: -0.05 }, head: "{co} gets a fine of {m1-3}", body: "It did not check well enough where money came from." },
  { id: "savings_in", tags: ["asset"], tone: 1, jump: [0.03, 0.07], bump: { growth: 0.01 }, head: "Savers bring {co} their money", body: "Its funds did better than most, for the third year in a row." },
  { id: "savings_out", tags: ["asset"], tone: -1, jump: [0.03, 0.08], bump: { growth: -0.012 }, head: "Clients take their money out of {co}", body: "A pension fund with {n2-9}0,000 members goes to {rival}." },
  { id: "hail", tags: ["insurer"], tone: -1, jump: [0.03, 0.08], bump: { cashQ: -0.08 }, head: "Hail and floods cost {co} {m2-5}", body: "Around {city} hardly a car or a roof is whole." },
  { id: "quiet_year", tags: ["insurer"], tone: 1, jump: [0.025, 0.06], bump: { cashQ: 0.06 }, head: "No storms: a good year for {co}", body: "People paid as usual and claimed little." },
  { id: "tap", tags: ["payments"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.015 }, head: "Market stalls now pay with {co}", body: "Even the flower seller in {city} no longer takes coins." },
  { id: "homes_full", tags: ["homes"], tone: 1, jump: [0.025, 0.055], bump: { margin: 0.008 }, head: "Not one home of {co} is empty", body: "For each flat in {city} there are {n20-90} people in line." },
  { id: "rent_cap", tags: ["homes"], tone: -1, jump: [0.04, 0.09], bump: { growth: -0.012 }, head: "{city} puts a cap on rents", body: "{co} owns thousands of flats there and will earn less on them." },
  { id: "floors_let", tags: ["offices"], tone: 1, jump: [0.03, 0.07], bump: { sales: 0.02 }, head: "One tenant takes {n6-20} floors of {co}", body: "The tower in {city} was half empty for two years." },
  { id: "home_work", tags: ["offices"], tone: -1, jump: [0.03, 0.08], bump: { sales: -0.02 }, head: "Tenants of {co} give back their floors", body: "People work from home on Fridays, and on Mondays too." },
  { id: "sheds_wanted", tags: ["sheds"], tone: 1, jump: [0.03, 0.07], bump: { growth: 0.012 }, head: "Every web shop wants a shed of {co}", body: "New ones near {city} are let before the roof is on." },

  // ───────────── Energy, industry and telecom ─────────────
  { id: "good_wind", tags: ["renewable"], tone: 1, jump: [0.03, 0.08], bump: { growth: 0.012 }, head: "{co} gets land for a new energy park", body: "Good for the power of {n1-9}00,000 homes." },
  { id: "still_days", tags: ["renewable"], tone: -1, jump: [0.03, 0.07], bump: { sales: -0.02 }, head: "No wind, no sun, no money for {co}", body: "It was grey and still for weeks. {co} had to buy power from others." },
  { id: "oil_find", tags: ["oil"], tone: 1, jump: [0.06, 0.14], bump: { growth: 0.02 }, head: "{co} finds oil under the sea", body: "Enough for twenty years, says the company. Protesters are on their way by boat." },
  { id: "oil_leak", tags: ["oil"], tone: -1, jump: [0.06, 0.13], bump: { cashQ: -0.1 }, head: "A leak shuts down a platform of {co}", body: "Volunteers wash birds on the beach. The clean-up will cost {m2-6}." },
  { id: "tariff_up", tags: ["grid"], tone: 1, jump: [0.02, 0.05], bump: { margin: 0.006 }, head: "{co} may ask more for its lines", body: "The state wants stronger cables and lets the users pay." },
  { id: "cable", tags: ["grid", "phone", "sat"], tone: -1, jump: [0.02, 0.05], bump: { cashQ: -0.03 }, head: "A ship breaks a cable of {co}", body: "The repair boat has to come from the other side of the world." },
  { id: "big_order", tags: ["steel", "machines", "aero", "cement"], tone: 1, jump: [0.04, 0.09], bump: { sales: 0.025 }, head: "{co} gets the biggest order in its history", body: "Work for three years, worth {m8-25}." },
  { id: "orders_off", tags: ["steel", "machines", "cement"], tone: -1, jump: [0.04, 0.09], bump: { growth: -0.012 }, head: "Clients put off their orders at {co}", body: "They want to see first where the economy goes." },
  { id: "cheap_import", tags: ["steel", "cement"], tone: -1, jump: [0.03, 0.08], bump: { margin: -0.007 }, head: "Cheap steel and cement from abroad hurt {co}", body: "Full ships arrive in {city} every week." },
  { id: "lands", tags: ["aero", "sat"], tone: 1, jump: [0.05, 0.12], bump: { growth: 0.018 }, head: "Up and safely down: a perfect flight for {co}", body: "{n4-40} satellites are in the right place." },
  { id: "explodes", tags: ["aero", "sat"], tone: -1, jump: [0.07, 0.15], bump: { cashQ: -0.06 }, head: "Rocket with goods of {co} explodes", body: "Nobody was hurt. {n4-40} satellites are gone." },
  { id: "callers_go", tags: ["phone"], tone: -1, jump: [0.03, 0.07], bump: { sales: -0.02 }, head: "{co} loses {n2-9}00,000 clients", body: "A new network is half the price." },
  { id: "factory_fire", tags: ["food", "machines", "chips", "steel", "roaster", "cars", "sheds", "drinks"], tone: -1, jump: [0.03, 0.08], bump: { sales: -0.02, cashQ: -0.03 }, head: "Fire at {co}", body: "The site in {city} is closed for {n3-12} weeks. Nobody was hurt." },

  // ───────────── Health and transport ─────────────
  { id: "clinics", tags: ["hospital"], tone: 1, jump: [0.025, 0.06], bump: { growth: 0.012 }, head: "{co} opens {n5-20} new clinics", body: "Most are in towns that have not had a hospital for years." },
  { id: "nurses", tags: ["hospital", "care"], tone: -1, jump: [0.03, 0.07], bump: { margin: -0.008 }, head: "Nurses walk away from {co}", body: "It has to hire people by the hour now, at twice the pay." },
  { id: "blood_test", tags: ["labs"], tone: 1, jump: [0.06, 0.14], bump: { growth: 0.02 }, head: "A drop of blood is enough for {co}", body: "Its new test finds an illness two years sooner." },
  { id: "wrong_test", tags: ["labs"], tone: -1, jump: [0.05, 0.11], bump: { cashQ: -0.05 }, head: "{co} mixed up test results", body: "{n3-9},000 people have to come back. Some got pills they did not need." },
  { id: "waiting", tags: ["care"], tone: 1, jump: [0.02, 0.05], bump: { growth: 0.01 }, head: "Long waiting lists fill the homes of {co}", body: "It builds {n4-12} more." },
  { id: "inspectors", tags: ["care"], tone: -1, jump: [0.05, 0.11], bump: { quality: -0.04, cashQ: -0.03 }, head: "Inspectors are shocked at {co}", body: "Two homes near {city} have to close at once." },
  { id: "doctors_choose", tags: ["pharma"], tone: 1, jump: [0.04, 0.1], bump: { sales: 0.025 }, head: "Doctors choose the medicine of {co}", body: "It works as well as the one of {rival} and has fewer side effects." },
  { id: "copycat", tags: ["pharma"], tone: -1, jump: [0.06, 0.13], bump: { sales: -0.04 }, head: "A cheap copy of the best medicine of {co}", body: "The patent has run out. The copy costs a fifth." },
  { id: "full_trams", tags: ["transit"], tone: 1, jump: [0.025, 0.06], bump: { sales: 0.015 }, head: "{co} carries more people than ever", body: "Petrol is dear and parking in {city} even dearer." },
  { id: "late", tags: ["transit"], tone: -1, jump: [0.025, 0.06], bump: { cashQ: -0.03 }, head: "Always late: {co} gets a fine", body: "One in {n4-9} rides did not come at all." },
  { id: "car_of_year", tags: ["cars"], tone: 1, jump: [0.05, 0.12], bump: { sales: 0.025 }, head: "The small car of {co} is car of the year", body: "Order now and you have it in ten months." },
  { id: "discount_cars", tags: ["cars"], tone: -1, jump: [0.05, 0.11], bump: { margin: -0.012 }, head: "{co} has to give big discounts", body: "Fields full of new cars wait near {city}." },
  { id: "full_ships", tags: ["shipping"], tone: 1, jump: [0.05, 0.12], bump: { margin: 0.015 }, head: "{co} asks double for a container", body: "There are not enough ships, and everyone wants their goods on time." },
  { id: "empty_ships", tags: ["shipping"], tone: -1, jump: [0.05, 0.11], bump: { margin: -0.012 }, head: "Half empty ships at {co}", body: "Too many new ones came at the same time." },
];

// ───────────────────────── Stories with an ending ─────────────────────────

export interface ArcEnd {
  chance: number;
  /** Signed: −0.2 = the share loses 20%. */
  jump: readonly [number, number];
  bump?: ListedBump;
  newBoss?: boolean;
  /** Another story starts here. */
  then?: string;
  head: Text;
  body: Text;
}
export interface ArcDef {
  kind: string;
  tags?: readonly CoTag[];
  /** 0 = only as the next step of another story. */
  weight: number;
  weeks: readonly [number, number];
  /** What everyone waits for, for the list of what is coming. */
  waits: Text;
  start: { jump: readonly [number, number]; head: Text; body: Text };
  ends: readonly ArcEnd[];
}

/**
 * First the news, weeks later how it ends. The date is known, the ending is not. The endings are
 * balanced: on average waiting for one earns next to nothing, so it is a bet and not a trick.
 */
export const ARCS: readonly ArcDef[] = [
  {
    kind: "trial", tags: ["pharma"], weight: 5, weeks: [4, 9], waits: "Does the new medicine of {co} work?",
    start: { jump: [0.02, 0.05], head: "Last big test for a medicine of {co}", body: "{n2-9},000 patients take part. If it works, sales can double. If not, six years of work are lost." },
    ends: [
      { chance: 0.5, jump: [0.2, 0.42], bump: { growth: 0.05 }, then: "approval", head: "It works! {co} has a new medicine", body: "Patients got better twice as fast. Now the medicines agency has to say yes." },
      { chance: 0.5, jump: [-0.36, -0.2], bump: { growth: -0.04, cashQ: -0.2 }, head: "The medicine of {co} does not work", body: "Patients with a sugar pill did just as well. The company stops the project." },
    ],
  },
  {
    kind: "approval", weight: 0, weeks: [5, 9], waits: "Yes or no for the medicine of {co}",
    start: { jump: [0, 0], head: "", body: "" },
    ends: [
      { chance: 0.78, jump: [0.04, 0.1], bump: { sales: 0.05 }, head: "The medicine of {co} may be sold", body: "Pharmacies in {city} have it from next month." },
      { chance: 0.22, jump: [-0.32, -0.18], bump: { growth: -0.03 }, head: "No for the medicine of {co}", body: "The agency worries about the heart. The company has to test it again." },
    ],
  },
  {
    kind: "probe", weight: 0.8, weeks: [3, 7], waits: "Are the books of {co} right?",
    start: { jump: [-0.2, -0.1], head: "{short}: the numbers of {co} do not add up", body: "A report of {n40-120} pages says the company sells far less than it claims. {co} calls it lies. An accountant will look at everything." },
    ends: [
      { chance: 0.6, jump: [0.09, 0.2], bump: { quality: 0.02 }, head: "Nothing wrong at {co}", body: "The accountant checked every bill. Whoever sold in panic is sorry now." },
      { chance: 0.4, jump: [-0.38, -0.2], bump: { quality: -0.25, margin: -0.035, cashQ: -0.3 }, newBoss: true, head: "{co} did cook the books", body: "Clients that never existed, bills that were never paid. {boss} is gone and the police took the computers." },
    ],
  },
  {
    kind: "recall", tags: ["food", "drinks", "roaster", "cars", "beauty", "machines"], weight: 1.6, weeks: [2, 5], waits: "How bad is the fault at {co}?",
    start: { jump: [-0.11, -0.05], head: "{co} takes a product back from the shops", body: "Something is wrong with it, and nobody knows yet how much of it is out there. Tests will tell." },
    ends: [
      { chance: 0.6, jump: [0.04, 0.09], head: "The fault at {co} turns out small", body: "Only one day of production was bad. Everything is back on sale." },
      { chance: 0.4, jump: [-0.13, -0.06], bump: { cashQ: -0.12, sales: -0.03 }, head: "The fault at {co} is everywhere", body: "Every product of the last year has to come back. The bill: {m3-8}." },
    ],
  },
  {
    kind: "strike", tags: ["shops", "airline", "transit", "shipping", "steel", "cars", "hospital", "airport", "sheds", "care"], weight: 1.6, weeks: [1, 4], waits: "Does the strike at {co} end?",
    start: { jump: [-0.07, -0.03], head: "Strike at {co}", body: "People want {n5-12}% more pay. In {city} nothing moves." },
    ends: [
      { chance: 0.65, jump: [0.03, 0.06], bump: { margin: -0.004 }, head: "The strike at {co} is over", body: "Both sides got half of what they wanted, and a very long night." },
      { chance: 0.35, jump: [-0.09, -0.04], bump: { sales: -0.03, margin: -0.006 }, head: "No deal at {co}", body: "The talks broke down. Clients look for someone else, and some will not come back." },
    ],
  },
  {
    kind: "launch", tags: ["software", "cars", "games", "chips", "ai", "online", "fashion", "beauty", "sat", "drinks"], weight: 1.7, weeks: [3, 8], waits: "The big launch of {co}",
    start: { jump: [0.02, 0.06], head: "{co} shows something new", body: "\"The most important thing we ever made,\" says {boss}. Soon buyers decide." },
    ends: [
      { chance: 0.5, jump: [0.09, 0.2], bump: { growth: 0.03 }, head: "A hit for {co}", body: "Sold out in {n2-9} hours. The factory adds a night shift." },
      { chance: 0.5, jump: [-0.18, -0.08], bump: { growth: -0.02, cashQ: -0.05 }, head: "Buyers shrug at {co}", body: "Nice, but too dear. In {city} the boxes stay on the shelf." },
    ],
  },
  {
    kind: "tender", tags: ["aero", "transit", "machines", "grid", "cement", "steel", "data", "cyber", "payments", "phone", "renewable", "hospital"], weight: 1.6, weeks: [3, 7], waits: "Who gets the big contract, {co} or not?",
    start: { jump: [0.01, 0.03], head: "{co} is in the race for a giant contract", body: "{city} chooses between {co} and {rival}. The job is worth {m15-40}." },
    ends: [
      { chance: 0.45, jump: [0.07, 0.15], bump: { sales: 0.04, growth: 0.01 }, head: "{co} gets the contract", body: "Work for ten years. {rival} goes home with nothing." },
      { chance: 0.55, jump: [-0.1, -0.05], head: "{co} loses the contract to {rival}", body: "It was a little too dear. Months of work for nothing." },
    ],
  },
  {
    kind: "court", weight: 0.9, weeks: [5, 12], waits: "The judge rules on {co}",
    start: { jump: [-0.08, -0.03], head: "{rival} takes {co} to court", body: "It says {co} copied an idea, and wants {m3-9}." },
    ends: [
      { chance: 0.55, jump: [0.04, 0.09], head: "{co} wins in court", body: "\"An idea that is a hundred years old belongs to everyone,\" says the judge." },
      { chance: 0.45, jump: [-0.11, -0.05], bump: { cashQ: -0.15 }, head: "{co} loses in court", body: "It has to pay {m3-9} and change its product." },
    ],
  },
  {
    kind: "activist", weight: 0.7, weeks: [4, 9], waits: "Does {co} give in to {activist}?",
    start: { jump: [0.05, 0.1], head: "{activist} buys into {co} and wants change", body: "\"This company can earn twice as much,\" it writes in an open letter. It wants another boss and fewer meetings." },
    ends: [
      { chance: 0.55, jump: [0.05, 0.11], bump: { quality: 0.12, margin: 0.01 }, newBoss: true, head: "{co} gives in to {activist}", body: "{boss} leaves. Two units nobody understood are for sale." },
      { chance: 0.45, jump: [-0.1, -0.05], head: "{activist} gives up on {co}", body: "The other shareholders did not go along. It sells its shares again." },
    ],
  },
  {
    kind: "permit", tags: ["renewable", "sheds", "offices", "homes", "airport", "oil", "data", "hotel"], weight: 1.6, weeks: [3, 8], waits: "May {co} build?",
    start: { jump: [-0.05, -0.02], head: "Neighbours fight a plan of {co}", body: "The biggest project of the company, near {city}, now hangs on one vote in the town hall." },
    ends: [
      { chance: 0.55, jump: [0.05, 0.1], bump: { growth: 0.015 }, head: "{co} may build", body: "The town said yes, with {n1-3} votes more than it needed." },
      { chance: 0.45, jump: [-0.1, -0.05], bump: { growth: -0.012 }, head: "{co} may not build", body: "The town said no. Years of plans go into the bin." },
    ],
  },
];

// ───────────────────────── News for the whole market ─────────────────────────

export type SectorMoves = Partial<Record<ListedSector, number>>;
export interface MacroDef {
  id: string;
  weight: number;
  /** What it does to all shares, and on top of that to each sector. */
  market: number;
  sectors: SectorMoves;
  /** How nervous it makes everyone (0..1). */
  fear?: number;
  head: Text;
  body: Text;
}
export const MACRO_NEWS: readonly MacroDef[] = [
  { id: "oil_up", weight: 1, market: -0.01, sectors: { energy: 0.08, travel: -0.08, industry: -0.03, mobility: -0.04 }, fear: 0.1, head: "Oil shoots up after trouble at sea", body: "Energy companies earn more. Airlines, ships and factories pay the bill." },
  { id: "oil_down", weight: 1, market: 0.005, sectors: { energy: -0.08, travel: 0.07, mobility: 0.03 }, head: "Oil has not been this cheap for years", body: "Good for airlines and drivers, bad for whoever pumps it up." },
  { id: "prices_up", weight: 1, market: -0.025, sectors: { property: -0.03, tech: -0.025, retail: -0.02, finance: 0.03 }, fear: 0.15, head: "Prices rise faster than anyone thought", body: "Investors fear that loans get dearer. Banks earn on that, home builders do not." },
  { id: "prices_calm", weight: 1, market: 0.022, sectors: { property: 0.03, tech: 0.025, retail: 0.02 }, head: "Prices hardly rise any more", body: "A relief for shoppers, and for everyone with a loan." },
  { id: "ai_wave", weight: 1, market: 0.008, sectors: { tech: 0.09, energy: 0.025 }, head: "Every company wants AI, now", body: "Orders for chips and computer power pour in. Tech shares fly." },
  { id: "ai_doubt", weight: 0.9, market: -0.012, sectors: { tech: -0.1, media: -0.02 }, fear: 0.15, head: "Is the AI party over?", body: "A study says most firms do not earn a cent on it yet. Tech shares fall together." },
  { id: "chips_short", weight: 0.8, market: -0.006, sectors: { tech: -0.02, mobility: -0.07, industry: -0.03 }, head: "Not enough chips in the world", body: "Car makers stop the line because one tiny part is missing." },
  { id: "bank_scare", weight: 0.6, market: -0.03, sectors: { finance: -0.13, property: -0.05 }, fear: 0.4, head: "A foreign bank is about to fall", body: "Nobody knows who still gets money from it. All bank shares get hit, also the healthy ones." },
  { id: "travel_boom", weight: 1, market: 0.004, sectors: { travel: 0.09, hotels: 0.07, luxury: 0.025 }, head: "Everybody wants to go away", body: "Airlines and hotels count more bookings than ever before." },
  { id: "flu", weight: 0.3, market: -0.05, sectors: { travel: -0.15, hotels: -0.11, luxury: -0.05, media: -0.02, health: 0.1, tech: 0.03 }, fear: 0.5, head: "A new flu closes borders", body: "People stay at home. Hotels and planes stand empty, and laboratories work day and night." },
  { id: "import_tax", weight: 0.9, market: -0.022, sectors: { industry: -0.05, luxury: -0.05, retail: -0.03, mobility: -0.03 }, fear: 0.2, head: "A new tax on goods from abroad", body: "Steel, cars, bags and shoes get dearer. Other countries are thinking about an answer." },
  { id: "trade_deal", weight: 0.9, market: 0.018, sectors: { industry: 0.05, luxury: 0.045, mobility: 0.03 }, head: "Two big countries make a trade deal", body: "Goods can cross the border without tax. Factories and ports cheer." },
  { id: "frost", weight: 0.8, market: 0, sectors: { coffee: -0.08, food: -0.025 }, head: "Frost on the coffee farms", body: "A cold night took part of the harvest. Every coffee company will pay more for its beans." },
  { id: "good_harvest", weight: 0.8, market: 0, sectors: { coffee: 0.07, food: 0.025 }, head: "The best coffee harvest in ten years", body: "Beans get cheaper, so each cup earns more." },
  { id: "spending", weight: 1, market: 0.01, sectors: { retail: 0.06, luxury: 0.05, media: 0.025, coffee: 0.02 }, head: "People dare to spend again", body: "Shops, cinemas and jewellers all have a good month." },
  { id: "wallets_shut", weight: 1, market: -0.012, sectors: { retail: -0.06, luxury: -0.06, media: -0.025, hotels: -0.03, coffee: -0.015 }, fear: 0.08, head: "Shoppers keep their wallets shut", body: "Everyone waits for the sales. The dearest shops feel it most." },
  { id: "homes_up", weight: 0.8, market: 0.003, sectors: { property: 0.07, finance: 0.02, industry: 0.025 }, head: "Homes get dearer every week", body: "Whoever owns buildings gets richer while they sleep. Builders are busy too." },
  { id: "homes_down", weight: 0.8, market: -0.01, sectors: { property: -0.08, finance: -0.03, industry: -0.025 }, fear: 0.15, head: "Homes for sale, and nobody calls", body: "Prices fall for the first time in years. Banks and builders worry." },
  { id: "sea_cable", weight: 0.6, market: -0.004, sectors: { telecom: -0.05, tech: -0.025, media: -0.025 }, head: "A broken cable slows down half the internet", body: "It lies four kilometres deep. Ships are on their way." },
  { id: "care_money", weight: 0.8, market: 0, sectors: { health: 0.07 }, head: "Billions extra for hospitals", body: "Governments want shorter waiting lists. Health companies will do the work." },
  { id: "green_plan", weight: 0.8, market: 0.004, sectors: { energy: 0.06, industry: 0.03, mobility: 0.025 }, head: "A giant plan for clean power", body: "Wind farms, cables, trams: orders for years." },
  { id: "port_shut", weight: 0.7, market: -0.01, sectors: { mobility: -0.05, retail: -0.035, industry: -0.035, food: -0.02 }, fear: 0.1, head: "The biggest port in the world is closed", body: "A storm sank a ship right in the entrance. Containers pile up everywhere." },
  { id: "cup", weight: 0.5, market: 0.002, sectors: { media: 0.05, food: 0.03, hotels: 0.03 }, head: "The big tournament starts", body: "Screens, snacks and hotel rooms sell like never before." },
  { id: "more_work", weight: 0.8, market: 0.018, sectors: { retail: 0.02, finance: 0.015 }, head: "More people have a job than ever", body: "They all have something to spend." },
  { id: "hot_summer", weight: 0.6, market: -0.002, sectors: { energy: 0.04, food: 0.025, finance: -0.015, property: -0.015 }, head: "The hottest week ever measured", body: "Air conditioners and iced drinks run day and night." },
  { id: "panic", weight: 0.16, market: -0.12, sectors: { travel: -0.05, tech: -0.04, finance: -0.05, food: 0.04, telecom: 0.03 }, fear: 0.85, head: "Panic on the exchange", body: "Everybody sells at the same time, and nobody knows who started. Even the best companies are thrown out." },
  { id: "rally", weight: 0.35, market: 0.055, sectors: { tech: 0.02, travel: 0.02, luxury: 0.02 }, head: "Investors buy as if it is free", body: "People who sat on their cash for months are afraid to miss it." },
];

/** Dates everyone knows, with two ways it can go. */
export interface DateDef { id: string; waits: Text; weeks: readonly [number, number]; start: { head: Text; body: Text }; ends: readonly { market: number; sectors: SectorMoves; fear?: number; head: Text; body: Text }[] }
export const MARKET_DATES: readonly DateDef[] = [
  {
    id: "oil_meeting", weeks: [3, 6], waits: "Oil countries meet",
    start: { head: "Oil countries come together", body: "If they pump less, oil gets dearer: good for energy, bad for airlines. If they fight, it is the other way round." },
    ends: [
      { market: -0.006, sectors: { energy: 0.07, travel: -0.06, mobility: -0.025 }, head: "Oil countries will pump less", body: "Oil goes up at once. Airlines pay the bill." },
      { market: 0.006, sectors: { energy: -0.07, travel: 0.06, mobility: 0.025 }, head: "Oil countries leave the table angry", body: "Everyone pumps as much as they like. Oil gets cheap, and airlines are happy." },
    ],
  },
  {
    id: "election", weeks: [5, 9], waits: "A big country votes",
    start: { head: "A big country goes to vote", body: "One side wants lower taxes for companies, the other side higher ones. It is neck and neck." },
    ends: [
      { market: 0.03, sectors: { finance: 0.025, industry: 0.02, energy: 0.015 }, head: "The winner wants lower taxes", body: "Companies would keep more of their profit." },
      { market: -0.028, sectors: { finance: -0.025, luxury: -0.02, health: 0.02 }, fear: 0.15, head: "The winner wants higher taxes", body: "Companies would keep less of their profit. Hospitals get more money." },
    ],
  },
  {
    id: "privacy_law", weeks: [4, 8], waits: "Vote on a privacy law",
    start: { head: "A vote on what apps may know about you", body: "With the new law tech and media companies could no longer sell what they know. They lobby day and night." },
    ends: [
      { market: -0.006, sectors: { tech: -0.07, media: -0.05 }, head: "The privacy law is there", body: "Tech and media companies lose a part of their income." },
      { market: 0.006, sectors: { tech: 0.065, media: 0.045 }, head: "No privacy law after all", body: "Three votes short. Tech companies open the champagne." },
    ],
  },
  {
    id: "medicine_prices", weeks: [4, 8], waits: "Vote on medicine prices",
    start: { head: "Should medicines be cheaper by law?", body: "Patients say yes. Health companies say there will be no new medicines then. Parliament decides soon." },
    ends: [
      { market: 0, sectors: { health: -0.08 }, head: "Medicines get cheaper by law", body: "Good for patients, bad for whoever makes them." },
      { market: 0, sectors: { health: 0.075 }, head: "Medicine prices stay free", body: "Health shares jump. Patients are angry." },
    ],
  },
  {
    id: "trade_talks", weeks: [3, 7], waits: "Trade talks between two giants",
    start: { head: "Two giants talk about trade", body: "A deal opens borders for factories, luxury brands and shipping. Without one a new import tax starts." },
    ends: [
      { market: 0.016, sectors: { industry: 0.05, luxury: 0.045, mobility: 0.035 }, head: "A deal, late at night", body: "The new import tax is off the table." },
      { market: -0.016, sectors: { industry: -0.05, luxury: -0.045, mobility: -0.035 }, fear: 0.15, head: "The trade talks fail", body: "The import tax starts on Monday." },
    ],
  },
  {
    id: "home_tax", weeks: [4, 8], waits: "Vote on a tax on buildings",
    start: { head: "A new tax on buildings?", body: "Whoever owns many homes or offices would pay more. The vote will be close." },
    ends: [
      { market: -0.004, sectors: { property: -0.07, hotels: -0.025 }, head: "The tax on buildings is coming", body: "Owners of homes, offices and hotels pay more from next year." },
      { market: 0.004, sectors: { property: 0.065, hotels: 0.025 }, head: "No new tax on buildings", body: "Property shares make up for months of worry." },
    ],
  },
];

// ───────────────────────── Results ─────────────────────────

/** {p} the profit, {s} the sales, {x} how far from the forecast. */
export const RESULT_HEADS = {
  beat: ["{co} earns more than expected", "A strong quarter for {co}", "{co} surprises everyone", "{co} beats its forecast"],
  miss: ["{co} earns less than expected", "A weak quarter for {co}", "{co} disappoints", "{co} misses its forecast"],
  even: ["{co} does what it promised", "No surprises at {co}"],
} as const;
