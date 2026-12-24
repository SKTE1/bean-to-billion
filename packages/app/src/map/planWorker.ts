import { planFor, type PlanCity } from "@b2b/plan";

/** Makes the plan of a city away from the screen, so that the map keeps moving smoothly. */
const me = self as unknown as DedicatedWorkerGlobalScope;
me.onmessage = (e: MessageEvent<PlanCity>) => me.postMessage(planFor(e.data));
