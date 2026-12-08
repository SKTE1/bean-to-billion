import type { BeanTier, DecorTier, MachineTier, MenuItemId } from "../types";

export interface MenuItemDef {
  id: MenuItemId;
  label: string;
  kind: "drink" | "food";
  /** Reference price relative to the city's cappuccino price. */
  priceRatio: number;
  beansG: number;
  milkMl: number;
  cups: number;
  food: number;
  /** Barista seconds per item. */
  prepSeconds: number;
  enabledByDefault: boolean;
}

export const MENU: Record<MenuItemId, MenuItemDef> = {
  espresso: { id: "espresso", label: "Espresso", kind: "drink", priceRatio: 0.62, beansG: 9, milkMl: 0, cups: 0.3, food: 0, prepSeconds: 40, enabledByDefault: true },
  cappuccino: { id: "cappuccino", label: "Cappuccino", kind: "drink", priceRatio: 1, beansG: 18, milkMl: 150, cups: 0.6, food: 0, prepSeconds: 75, enabledByDefault: true },
  latte: { id: "latte", label: "Latte", kind: "drink", priceRatio: 1.1, beansG: 18, milkMl: 240, cups: 0.7, food: 0, prepSeconds: 80, enabledByDefault: true },
  filter: { id: "filter", label: "Filter coffee", kind: "drink", priceRatio: 0.8, beansG: 15, milkMl: 20, cups: 0.6, food: 0, prepSeconds: 30, enabledByDefault: true },
  cold_brew: { id: "cold_brew", label: "Cold brew", kind: "drink", priceRatio: 1.15, beansG: 22, milkMl: 0, cups: 0.8, food: 0, prepSeconds: 25, enabledByDefault: false },
  tea: { id: "tea", label: "Tea", kind: "drink", priceRatio: 0.75, beansG: 0, milkMl: 20, cups: 0.5, food: 0, prepSeconds: 30, enabledByDefault: true },
  pastry: { id: "pastry", label: "Pastry", kind: "food", priceRatio: 0.85, beansG: 0, milkMl: 0, cups: 0, food: 1, prepSeconds: 15, enabledByDefault: true },
  sandwich: { id: "sandwich", label: "Sandwich", kind: "food", priceRatio: 1.9, beansG: 0, milkMl: 0, cups: 0, food: 1.8, prepSeconds: 45, enabledByDefault: false },
};

export const MENU_IDS: MenuItemId[] = ["espresso", "cappuccino", "latte", "filter", "cold_brew", "tea", "pastry", "sandwich"];
export const DRINK_IDS = MENU_IDS.filter((id) => MENU[id].kind === "drink");
export const FOOD_IDS = MENU_IDS.filter((id) => MENU[id].kind === "food");

/** Base ingredient costs in USD before the city's ingredient index. */
export const INGREDIENT_COST = {
  milkPerL: 1.15,
  cup: 0.09,
  /** Cost of one food "unit" (a pastry). */
  foodUnit: 0.85,
};

export const BEAN_TIERS: Record<BeanTier, { label: string; costPerKg: number; quality: number }> = {
  commodity: { label: "Commodity blend", costPerKg: 11, quality: 0.3 },
  specialty: { label: "Specialty", costPerKg: 21, quality: 0.65 },
  single_origin: { label: "Single origin", costPerKg: 34, quality: 0.92 },
};

export const MACHINES: Record<MachineTier, { label: string; cost: number; drinksPerHour: number; quality: number; maintenancePerWeek: number }> = {
  1: { label: "1-group espresso", cost: 4500, drinksPerHour: 55, quality: 0.4, maintenancePerWeek: 15 },
  2: { label: "2-group espresso", cost: 12000, drinksPerHour: 110, quality: 0.65, maintenancePerWeek: 30 },
  3: { label: "3-group pro", cost: 24000, drinksPerHour: 170, quality: 0.88, maintenancePerWeek: 55 },
};

/** Fit-out cost per m² (before construction index) by decor tier. */
export const DECOR: Record<DecorTier, { label: string; costPerM2: number; ambiance: number }> = {
  0: { label: "Bare", costPerM2: 180, ambiance: 0.15 },
  1: { label: "Cosy", costPerM2: 380, ambiance: 0.45 },
  2: { label: "Stylish", costPerM2: 650, ambiance: 0.72 },
  3: { label: "Designer", costPerM2: 1100, ambiance: 0.95 },
};

export const SEAT_COST = 220;
export const GRINDER_AND_SMALLWARES = 3500;
/** Electricity, water, internet, insurance per m² per week (USD, before construction index). */
export const UTILITIES_PER_M2_WEEK = 1.6;
export const UTILITIES_BASE_WEEK = 60;
export const FIT_OUT_WEEKS = 2;
/** Months of rent held as deposit. */
export const DEPOSIT_MONTHS = 2;
/** Equipment and fit-out straight-line depreciation horizon in weeks (5 years). */
export const DEPRECIATION_WEEKS = 260;
