import type { MeshBuilder } from "../mesh";
import { food } from "./cafe";
import { estate } from "./estate";
import { sites } from "./sites";
import type { ModelCtx, ModelFn, ModelId } from "./types";

export type { ModelCtx, ModelFn, ModelId } from "./types";

export const MODELS: Record<ModelId, ModelFn> = { ...sites, ...estate, ...food };
export function drawModel(b: MeshBuilder, id: ModelId, c: ModelCtx): void { b.seed = Math.floor(c.seed * 255); MODELS[id](b, c); b.seed = 0; }
