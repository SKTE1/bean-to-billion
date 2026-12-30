import type { CityId } from "./types";

/** What your factories can make: exactly what your other companies buy somewhere else now. No imports of code here, so that every file can read it. */
export type ProductId = "stone" | "goods" | "chips" | "planes";
export const PRODUCT_IDS: readonly ProductId[] = ["stone", "goods", "chips", "planes"];

/** Dollars. `out` is what the factory makes in a week at this size, for the usual price. */
export interface FactorySize { name: string; cost: number; out: number; weeks: number }
export interface Product {
  name: string; /** The factory. */ one: string; icon: string; tone: "stone" | "green" | "violet" | "blue"; text: string;
  /** Which of your companies uses it. */ for: string; sizes: readonly [FactorySize, FactorySize, FactorySize];
  /** What a dollar of it costs to make. */ run: number;
  /** What the world buys from you in a week without asking for a lower price. */ market: number;
  /** Weeks of work that the store room holds. */ room: number;
  /** Competitors of yours who would like to buy it. */ rivals?: string;
  /** Others who send big orders. */ clients: readonly string[]; /** What an order is about. */ things: readonly string[];
}
export const PRODUCTS: Record<ProductId, Product> = {
  stone: {
    name: "Building material", one: "Steel and cement works", icon: "crane", tone: "stone", text: "Steel, cement and glass for everything you build", for: "Hotels, houses, AI halls and big projects",
    sizes: [{ name: "One oven", cost: 0.9e9, out: 11e6, weeks: 24 }, { name: "Three ovens", cost: 1.1e9, out: 27e6, weeks: 20 }, { name: "The whole valley", cost: 1.5e9, out: 49e6, weeks: 24 }],
    run: 0.66, market: 58e6, room: 16,
    clients: ["The port of Vantmeer", "Oriol Bridges", "Hartog Tunnels", "The city of Marrow Bay", "Kestrel Dams"], things: ["a bridge of three kilometres", "a dam in the mountains", "a new harbour wall", "eleven flyovers", "a tunnel below a lake"],
  },
  goods: {
    name: "Goods for stores", one: "Goods factory", icon: "box", tone: "green", text: "Pasta, soap and lamps for your shelves, with your own name on them", for: "Your chains of stores",
    sizes: [{ name: "Four lines", cost: 1.4e9, out: 20e6, weeks: 20 }, { name: "Twelve lines", cost: 1.7e9, out: 47e6, weeks: 18 }, { name: "A town of its own", cost: 2.2e9, out: 84e6, weeks: 22 }],
    run: 0.7, market: 100e6, room: 5, rivals: "chains next to yours",
    clients: ["Mundo Hostels", "The Blue Ferry Line", "Union of School Kitchens", "Parcel & Pine", "Northern Railways"], things: ["breakfast for a million people", "two hundred million bars of soap", "lunch boxes for a whole country", "towels for four hundred hotels", "a gift box for every home"],
  },
  chips: {
    name: "Chips", one: "Chip factory", icon: "chip", tone: "violet", text: "The most precise thing people make, in rooms cleaner than a hospital", for: "Your AI lab",
    sizes: [{ name: "One clean room", cost: 8e9, out: 100e6, weeks: 36 }, { name: "Three clean rooms", cost: 7.5e9, out: 210e6, weeks: 28 }, { name: "A city in white", cost: 9e9, out: 350e6, weeks: 32 }],
    run: 0.66, market: 390e6, room: 16, rivals: "AI labs",
    clients: ["Tessel Phones", "Marlow Motors", "The weather service", "Quill Hospitals", "Orbit Radio"], things: ["the brains of nine million cars", "a new kind of phone", "a computer for the weather", "scanners for six hundred hospitals", "a telescope as big as a village"],
  },
  planes: {
    name: "Planes", one: "Plane factory", icon: "plane", tone: "blue", text: "Halls so high that clouds form inside", for: "Your airline",
    sizes: [{ name: "One hall", cost: 4e9, out: 52e6, weeks: 32 }, { name: "Three halls", cost: 4.2e9, out: 112e6, weeks: 26 }, { name: "Halls to the horizon", cost: 5.2e9, out: 190e6, weeks: 30 }],
    run: 0.68, market: 210e6, room: 16, rivals: "airlines",
    clients: ["Parcelwind", "Coast Guard of the North", "Sunhop Holidays", "The Flying Doctors", "Meridian Freight"], things: ["planes that carry post at night", "planes that look for ships", "a holiday fleet", "hospitals with wings", "freighters for flowers"],
  },
};

/** Your own companies pay this part of the price: what it costs to make, and a little for the new machines. */
export const OWN_PRICE = 0.7;
/** An own factory first works for you: sites it covers are ready up to this much sooner. */
export const OWN_FASTER = 0.3;
/** You always need something from outside too, and people want other brands on the shelf. */
export const OWN_MOST = 0.9, SHELF_MOST = 0.5;

/** How good a city is for a factory: people who know the work, a port, ore in the ground. More or less output for the same money. */
export const CITY_WORKS: Record<CityId, { fit: Record<ProductId, number>; why: string }> = {
  lisbon: { fit: { stone: 1.04, goods: 1.08, chips: 0.94, planes: 0.96 }, why: "Good ports and people who make fine things by the million" },
  madrid: { fit: { stone: 1, goods: 1.1, chips: 0.94, planes: 1.05 }, why: "Fruit, cloth and a lot of flat land" },
  brussels: { fit: { stone: 0.96, goods: 1.04, chips: 1.08, planes: 0.96 }, why: "The best chip laboratory in Europe is next door" },
  osaka: { fit: { stone: 1.04, goods: 1, chips: 1.15, planes: 0.98 }, why: "Nobody works more precisely" },
  dubai: { fit: { stone: 1.12, goods: 0.94, chips: 0.92, planes: 0.98 }, why: "Cheap power, day and night" },
  paris: { fit: { stone: 0.96, goods: 1.04, chips: 0.98, planes: 1.12 }, why: "Half of the world's plane builders went to school here" },
  sydney: { fit: { stone: 1.15, goods: 0.98, chips: 0.92, planes: 0.94 }, why: "The ore comes out of the ground around the corner" },
  london: { fit: { stone: 0.94, goods: 1, chips: 1.02, planes: 1.08 }, why: "Engines have been made here for a hundred years" },
  los_angeles: { fit: { stone: 0.98, goods: 1, chips: 1.06, planes: 1.14 }, why: "They built planes here before there were airports" },
  new_york: { fit: { stone: 1, goods: 1.1, chips: 1.02, planes: 0.98 }, why: "Twenty million customers live around it" },
};

/** What a factory can stand still for, in a few words. */
export const HALT_WORD = { strike: "Strike", broken: "A machine is broken", raw: "No material", dirt: "Closed by the city", fire: "Fire", check: "Everything is being checked" } as const;
export type HaltWhy = keyof typeof HALT_WORD;

/** Which part of the price of a house, a hotel or an office is steel, cement and glass. */
export const HOUSE_USES: Partial<Record<ProductId, number>> = { stone: 0.3 };
