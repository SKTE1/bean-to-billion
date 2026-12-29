import type { PlanCity } from "./types";

/**
 * The airports. Every city has its own: how big the field is, how it is laid out, what stands there on the first day and what
 * can still be added. Places are measured from the middle of the field: x along the runways, z towards the viewer, halls at the back.
 */
export interface AirHall { kind: "hall" | "pier" | "round"; x: number; z: number; /** Along the front, and deep. */ w: number; d: number; /** The front looks to +x instead of +z. */ side?: true }
export interface AirStrip { x: number; z: number; length: number; /** Runs along z instead of x. */ side?: true }
export interface Airfield {
  w: number; d: number;
  /** In the order they are built; the first is the main hall. */
  halls: readonly AirHall[]; strips: readonly AirStrip[];
  tower: readonly [number, number]; train: readonly [x: number, z: number, side?: true];
  /** What the city has built already. */
  start: { halls: number; strips: number; tower?: true; train?: true };
}
/** Width of a runway, and where the planes roll between the halls and the first runway (from the back edge). */
export const STRIP_WIDTH = 0.95;
export const taxiZ = (f: Airfield): number => -f.d / 2 + (f.d > 16 ? 8.2 : f.d > 13.5 ? 6.6 : 6.45);

const hall = (x: number, z: number, w: number, d = 2.1): AirHall => ({ kind: "hall", x, z, w, d });
const arm = (x: number, z: number, w: number, d = 2): AirHall => ({ kind: "hall", x, z, w, d, side: true });
const pier = (x: number, z: number, d: number): AirHall => ({ kind: "pier", x, z, w: 0.6, d });
const round = (x: number, z: number, r = 0.95): AirHall => ({ kind: "round", x, z, w: r * 2, d: r * 2 });
const row = (z: number, x0: number, x1: number): AirStrip => ({ x: (x0 + x1) / 2, z, length: x1 - x0 });
const col = (x: number, z0: number, z1: number): AirStrip => ({ x, z: (z0 + z1) / 2, length: z1 - z0, side: true });

export const AIRFIELDS: Record<PlanCity, Airfield> = {
  // Small ones, close to the city: one hall, one runway and an old tower.
  lisbon: {
    w: 20, d: 13, halls: [hall(-1.6, -4.15, 5.6), hall(3, -4.15, 3), pier(-1.6, -2, 2.2), round(-7.4, -3.4)], strips: [row(1.15, -9.3, 9.3), row(3.25, -9.3, 9.3), row(5.35, -9.3, 9.3)],
    tower: [-5.4, -2.9], train: [-7.5, -5.95], start: { halls: 1, strips: 1 },
  },
  brussels: {
    w: 20, d: 13, halls: [hall(2, -4.2, 4.6), pier(2, -2.05, 2.2), hall(-2.7, -4.2, 3.8), pier(-2.7, -2.05, 2.2)], strips: [row(1.3, -7.6, 9.4), row(3.7, -7.6, 9.4), col(-9, -6, 6)],
    tower: [-6, -3.1], train: [-5.2, -5.95], start: { halls: 1, strips: 1 },
  },
  // In between: they have a second hall, or a second runway.
  madrid: {
    w: 23, d: 14, halls: [hall(1.9, -4.65, 8.6, 2), pier(3.6, -2.45, 2.4), pier(0.2, -2.45, 2.4), hall(-5.6, -4.65, 4.6, 2)], strips: [row(1.1, -10.8, 10.8), row(5.9, -10.8, 10.8), row(3.5, -10.8, 10.8)],
    tower: [-9, -3.5], train: [-9.1, -6.45], start: { halls: 2, strips: 2 },
  },
  sydney: {
    w: 23, d: 14, halls: [hall(2.9, -4.65, 6), hall(-2.5, -4.65, 3.6), round(-6.4, -3.7), pier(2.9, -2.4, 2.3)], strips: [row(1.2, -8.9, 10.9), col(-10.4, -6.5, 6.5), row(3.9, -8.9, 10.9)],
    tower: [-8.8, -3.4], train: [-6.8, -6.45], start: { halls: 2, strips: 2, train: true },
  },
  osaka: {
    w: 23, d: 14, halls: [hall(0.4, -4.75, 11.2, 1.8), pier(3.6, -2.6, 2.6), pier(-2.8, -2.6, 2.6), round(-8.4, -3.2, 1.1)], strips: [row(1.1, -10.8, 10.8), row(5.8, -10.8, 10.8), row(3.5, -10.8, 10.8)],
    tower: [-6.1, -5], train: [-9, -6.45], start: { halls: 2, strips: 1, train: true },
  },
  // The giants of the world.
  dubai: {
    w: 28, d: 17, halls: [hall(2.2, -6, 12.6, 2.3), hall(2.2, -2.3, 12.6, 1.1), hall(-8, -6.1, 5.2), round(-7.8, -2.6, 1.1), round(-11.6, -3.4, 1.1)], strips: [row(1.1, -13.2, 13.2), row(5.6, -13.2, 13.2), row(3.35, -13.2, 13.2)],
    tower: [-5, -3.2], train: [-13.2, -6, true], start: { halls: 3, strips: 2, tower: true, train: true },
  },
  paris: {
    w: 28, d: 17, halls: [hall(5.2, -6.1, 6), round(-9.4, -5.1, 1.9), hall(-1.8, -6.1, 6), pier(-1.8, -3.5, 3), pier(5.2, -3.5, 3), round(-6.4, -2.6, 0.9)], strips: [row(1.1, -13.2, 13.2), row(3.25, -13.2, 13.2), row(5.4, -13.2, 13.2), row(7.5, -13.2, 13.2)],
    tower: [-5.6, -4.8], train: [-13.2, -6, true], start: { halls: 4, strips: 3, tower: true, train: true },
  },
  los_angeles: {
    w: 28, d: 17, halls: [hall(5.3, -6.15, 6), hall(-1.4, -6.15, 5.4), arm(-6.6, -4.3, 5), round(6.8, -2.6), round(-10.4, -5.9, 1.1), round(-10.6, -2.4, 1.1)], strips: [row(1.1, -13.2, 13.2), row(3.25, -13.2, 13.2), row(7.5, -13.2, 13.2), row(5.4, -13.2, 13.2)],
    tower: [-3.8, -3], train: [-13.2, -6, true], start: { halls: 4, strips: 3, tower: true },
  },
  london: {
    w: 28, d: 17, halls: [hall(4.5, -6.15, 8.2, 2.4), hall(4.5, -2.3, 8.2, 1), hall(-3.6, -6.15, 5), hall(-3.6, -2.3, 5, 1), hall(-9.6, -6.15, 4.6), hall(-9.6, -2.3, 4.6, 1)], strips: [row(1.1, -13.2, 13.2), row(4.9, -13.2, 13.2), row(7.4, -13.2, 13.2)],
    tower: [-0.35, -4.2], train: [-13.2, -6, true], start: { halls: 4, strips: 2, tower: true, train: true },
  },
  new_york: {
    w: 28, d: 17, halls: [hall(-0.8, -6.1, 5.8), hall(5.6, -6.15, 5), arm(-7.6, -4.4, 5), round(3.2, -2.9, 1.2), round(-3.4, -2.6, 1.1), round(7.4, -2.7)], strips: [row(1.1, -11, 13.3), col(-12.5, -7.6, 7.8), row(3.6, -11, 13.3), row(6.4, -11, 13.3)],
    tower: [-5, -5.2], train: [-9.8, -5, true], start: { halls: 4, strips: 3, tower: true },
  },
};
