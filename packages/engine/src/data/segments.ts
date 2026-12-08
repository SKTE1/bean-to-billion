import type { MenuItemId, SegmentId } from "../types";

export interface SegmentDef {
  id: SegmentId;
  label: string;
  /** Café visits per person passing per day (willingness to stop). */
  occasionRate: number;
  priceSensitivity: number;
  qualityWeight: number;
  speedWeight: number;
  ambianceWeight: number;
  /** Probability of adding food at reference price. */
  foodAttach: number;
  /** Fraction that wants to sit down. */
  sitIn: number;
  /** Relative appeal of each drink. */
  drinkAppeal: Partial<Record<MenuItemId, number>>;
}

export const SEGMENTS: Record<SegmentId, SegmentDef> = {
  students: {
    id: "students", label: "Students", occasionRate: 0.11, priceSensitivity: 1.4, qualityWeight: 0.6,
    speedWeight: 0.6, ambianceWeight: 1.1, foodAttach: 0.25, sitIn: 0.7,
    drinkAppeal: { espresso: 0.6, cappuccino: 1, latte: 1.3, filter: 0.9, cold_brew: 1.1, tea: 0.7 },
  },
  office: {
    id: "office", label: "Office workers", occasionRate: 0.14, priceSensitivity: 0.8, qualityWeight: 0.8,
    speedWeight: 1.5, ambianceWeight: 0.4, foodAttach: 0.35, sitIn: 0.2,
    drinkAppeal: { espresso: 0.9, cappuccino: 1.2, latte: 1, filter: 1.2, cold_brew: 0.7, tea: 0.5 },
  },
  tourists: {
    id: "tourists", label: "Tourists", occasionRate: 0.09, priceSensitivity: 0.6, qualityWeight: 0.7,
    speedWeight: 0.5, ambianceWeight: 1.3, foodAttach: 0.45, sitIn: 0.65,
    drinkAppeal: { espresso: 0.8, cappuccino: 1.3, latte: 1, filter: 0.4, cold_brew: 0.9, tea: 0.6 },
  },
  snobs: {
    id: "snobs", label: "Coffee snobs", occasionRate: 0.12, priceSensitivity: 0.45, qualityWeight: 1.8,
    speedWeight: 0.4, ambianceWeight: 0.8, foodAttach: 0.2, sitIn: 0.5,
    drinkAppeal: { espresso: 1.3, cappuccino: 1, latte: 0.6, filter: 1.4, cold_brew: 1, tea: 0.2 },
  },
  families: {
    id: "families", label: "Families", occasionRate: 0.07, priceSensitivity: 1.1, qualityWeight: 0.6,
    speedWeight: 0.7, ambianceWeight: 1, foodAttach: 0.6, sitIn: 0.75,
    drinkAppeal: { espresso: 0.4, cappuccino: 1, latte: 1.2, filter: 0.6, cold_brew: 0.5, tea: 1 },
  },
};

export const SEGMENT_IDS: SegmentId[] = ["students", "office", "tourists", "snobs", "families"];
