import type { PlanCity } from "@b2b/plan";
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
import type { CityStyle } from "./types";

export type { CityStyle, DistrictLook, RoofKind, Mix, VehicleKind } from "./types";

export const STYLES: Record<PlanCity, CityStyle> = { lisbon, madrid, brussels, osaka, dubai, paris, sydney, london, los_angeles, new_york };
