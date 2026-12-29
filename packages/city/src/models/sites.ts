import type { SiteId } from "@b2b/plan";
import { bank, exchange, law } from "./civic";
import { air } from "./air";
import { airport } from "./airport";
import { energy } from "./energy";
import { industry } from "./factory";
import { isle, mega } from "./mega";
import { ai, fund, hub, office } from "./firms";
import { roastery } from "./industry";
import { palace } from "./hotel";
import { dining, property } from "./leisure";
import { sports, stores } from "./trade";
import type { ModelFn } from "./types";

/** The fixed places: your head office, the institutions of the city and the seats of your companies. */
export const sites: Record<SiteId, ModelFn> = { office, bank, exchange, hub, fund, law, dining, property, hotels: (b, c) => palace(b, c, 5, 5), ai, roastery, stores, sports, air, airport, energy, mega, industry, isle };
