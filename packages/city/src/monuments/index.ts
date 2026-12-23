import type { LandmarkId } from "@b2b/plan";
import type { ModelFn } from "../models/types";
import { lisbon } from "./lisbon";
import { madrid } from "./madrid";
import { brussels } from "./brussels";
import { osaka } from "./osaka";
import { dubai } from "./dubai";
import { paris } from "./paris";
import { sydney } from "./sydney";
import { london } from "./london";
import { los_angeles } from "./los_angeles";
import { new_york } from "./new_york";

/** A plinth with a column, until the real monument is modelled. */
const placeholder: ModelFn = (b, c) => { b.paint(c.style.trim, "stone").box(0, 0, 0, c.w * 0.8, 0.25, c.d * 0.8).cyl(0, 0.25, 0, Math.min(c.w, c.d) * 0.16, 2.4, { seg: 12 }).ball(0, 2.9, 0, Math.min(c.w, c.d) * 0.2, 12, 8); };

const ALL: Partial<Record<LandmarkId, ModelFn>> = { ...lisbon, ...madrid, ...brussels, ...osaka, ...dubai, ...paris, ...sydney, ...london, ...los_angeles, ...new_york };
export const monument = (id: LandmarkId): ModelFn => ALL[id] ?? placeholder;
