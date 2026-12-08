import type { CityId } from "../types";

/**
 * City economics. Figures are rough real-world approximations (USD, 2026)
 * and are tuned during balancing (see docs/BALANCING.md once it exists).
 */
export interface CityDef {
  id: CityId;
  name: string;
  country: string;
  flag: string;
  /** 1 = easy … 5 = brutal. Derived from costs vs. demand. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  blurb: string;
  /** VAT / sales tax applied to café sales. */
  salesTaxFoodService: number;
  corporateTax: number;
  /** Employer social contributions on top of gross wages. */
  employerPayrollTax: number;
  /** Entry-level hourly wage for café staff, USD. */
  baristaWageHourly: number;
  /** Typical cappuccino price, USD — anchors customer price expectations. */
  cappuccinoPrice: number;
  /** Monthly retail rent per m² in a good (not prime) street, USD. */
  retailRentM2Month: number;
  purchasingPower: number; // 0..1
  tourism: number; // 0..1
  coffeeCulture: number; // 0..1
  hemisphere: "north" | "south";
  /** Multiplier on fit-out / construction costs. */
  constructionIndex: number;
  /** Multiplier on ingredient (beans, milk, cups, food) costs. */
  ingredientIndex: number;
  /** Scales competitor counts (bigger city = more rivals). */
  sizeFactor: number;
  /** Pedestrian traffic multiplier (car-centric cities are lower). */
  walkability: number;
}

export const CITIES: Record<CityId, CityDef> = {
  lisbon: {
    id: "lisbon", walkability: 1, constructionIndex: 0.7, ingredientIndex: 0.85, sizeFactor: 0.8, name: "Lisbon", country: "Portugal", flag: "🇵🇹", difficulty: 1,
    blurb: "Cheap rent and wages, strong espresso culture, low prices.",
    salesTaxFoodService: 0.13, corporateTax: 0.21, employerPayrollTax: 0.2375,
    baristaWageHourly: 6.5, cappuccinoPrice: 2.2, retailRentM2Month: 28,
    purchasingPower: 0.45, tourism: 0.8, coffeeCulture: 0.85, hemisphere: "north",
  },
  madrid: {
    id: "madrid", walkability: 1, constructionIndex: 0.8, ingredientIndex: 0.9, sizeFactor: 1, name: "Madrid", country: "Spain", flag: "🇪🇸", difficulty: 1,
    blurb: "Affordable, lively café scene, reduced hospitality VAT.",
    salesTaxFoodService: 0.10, corporateTax: 0.25, employerPayrollTax: 0.30,
    baristaWageHourly: 8.5, cappuccinoPrice: 2.6, retailRentM2Month: 32,
    purchasingPower: 0.55, tourism: 0.7, coffeeCulture: 0.75, hemisphere: "north",
  },
  brussels: {
    id: "brussels", walkability: 1, constructionIndex: 1, ingredientIndex: 1, sizeFactor: 0.9, name: "Brussels", country: "Belgium", flag: "🇧🇪", difficulty: 2,
    blurb: "Mid-priced EU capital with office crowds — but heavy labour costs.",
    salesTaxFoodService: 0.12, corporateTax: 0.25, employerPayrollTax: 0.27,
    baristaWageHourly: 13, cappuccinoPrice: 3.8, retailRentM2Month: 30,
    purchasingPower: 0.7, tourism: 0.55, coffeeCulture: 0.6, hemisphere: "north",
  },
  osaka: {
    id: "osaka", walkability: 1.05, constructionIndex: 1, ingredientIndex: 1.05, sizeFactor: 1.2, name: "Osaka", country: "Japan", flag: "🇯🇵", difficulty: 2,
    blurb: "Low wages, demanding customers who pay for quality.",
    salesTaxFoodService: 0.10, corporateTax: 0.30, employerPayrollTax: 0.15,
    baristaWageHourly: 8, cappuccinoPrice: 3.8, retailRentM2Month: 45,
    purchasingPower: 0.65, tourism: 0.7, coffeeCulture: 0.7, hemisphere: "north",
  },
  dubai: {
    id: "dubai", walkability: 0.65, constructionIndex: 1.1, ingredientIndex: 1.1, sizeFactor: 1, name: "Dubai", country: "UAE", flag: "🇦🇪", difficulty: 3,
    blurb: "Tiny taxes, wealthy customers, eye-watering rents and visa costs.",
    salesTaxFoodService: 0.05, corporateTax: 0.09, employerPayrollTax: 0.12,
    baristaWageHourly: 8, cappuccinoPrice: 5.2, retailRentM2Month: 105,
    purchasingPower: 0.85, tourism: 0.9, coffeeCulture: 0.55, hemisphere: "north",
  },
  paris: {
    id: "paris", walkability: 1.1, constructionIndex: 1.2, ingredientIndex: 1.1, sizeFactor: 1.25, name: "Paris", country: "France", flag: "🇫🇷", difficulty: 3,
    blurb: "Huge tourist demand, but the highest employer charges in Europe.",
    salesTaxFoodService: 0.10, corporateTax: 0.25, employerPayrollTax: 0.42,
    baristaWageHourly: 13, cappuccinoPrice: 4.5, retailRentM2Month: 75,
    purchasingPower: 0.75, tourism: 1, coffeeCulture: 0.7, hemisphere: "north",
  },
  sydney: {
    id: "sydney", walkability: 0.9, constructionIndex: 1.2, ingredientIndex: 1.15, sizeFactor: 1.1, name: "Sydney", country: "Australia", flag: "🇦🇺", difficulty: 4,
    blurb: "World-class coffee snobs, high wages. Seasons are reversed.",
    salesTaxFoodService: 0.10, corporateTax: 0.25, employerPayrollTax: 0.17,
    baristaWageHourly: 17, cappuccinoPrice: 3.9, retailRentM2Month: 70,
    purchasingPower: 0.8, tourism: 0.7, coffeeCulture: 1, hemisphere: "south",
  },
  london: {
    id: "london", walkability: 1.1, constructionIndex: 1.35, ingredientIndex: 1.15, sizeFactor: 1.4, name: "London", country: "United Kingdom", flag: "🇬🇧", difficulty: 4,
    blurb: "Massive market, brutal rent and fierce chains everywhere.",
    salesTaxFoodService: 0.20, corporateTax: 0.25, employerPayrollTax: 0.15,
    baristaWageHourly: 16.5, cappuccinoPrice: 4.6, retailRentM2Month: 110,
    purchasingPower: 0.85, tourism: 0.9, coffeeCulture: 0.75, hemisphere: "north",
  },
  los_angeles: {
    id: "los_angeles", walkability: 0.6, constructionIndex: 1.3, ingredientIndex: 1.2, sizeFactor: 1.2, name: "Los Angeles", country: "United States", flag: "🇺🇸", difficulty: 5,
    blurb: "Trend-driven, car-centric, high minimum wage.",
    salesTaxFoodService: 0.095, corporateTax: 0.28, employerPayrollTax: 0.10,
    baristaWageHourly: 18, cappuccinoPrice: 5.7, retailRentM2Month: 65,
    purchasingPower: 0.9, tourism: 0.75, coffeeCulture: 0.7, hemisphere: "north",
  },
  new_york: {
    id: "new_york", walkability: 1.15, constructionIndex: 1.5, ingredientIndex: 1.25, sizeFactor: 1.5, name: "New York", country: "United States", flag: "🇺🇸", difficulty: 5,
    blurb: "If you can make it here… Highest rents and taxes, deepest pockets.",
    salesTaxFoodService: 0.08875, corporateTax: 0.34, employerPayrollTax: 0.10,
    baristaWageHourly: 17, cappuccinoPrice: 5.8, retailRentM2Month: 140,
    purchasingPower: 1, tourism: 0.95, coffeeCulture: 0.8, hemisphere: "north",
  },
};

export const CITY_ORDER: CityId[] = [
  "lisbon", "madrid", "brussels", "osaka", "dubai", "paris", "sydney", "london", "los_angeles", "new_york",
];
