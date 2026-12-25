/** Whoever is on the river's bank, in its light (../actors.ts). */
import type { IUniform, Scene, WebGLRenderer } from "three";
import { createActors as createLit, type Steps } from "../actors";
import type { Ground } from "../contact";
import { shadowMap } from "./shaders";

export type { Steps };

const BANK = {
	name: "river-bank",
	shadow: shadowMap,
	beyond: 2.2,
	floor: [0.42, 0.4, 0.3],
} as const;

export const createActors = (
	renderer: WebGLRenderer,
	scene: Scene,
	/** What throws shadows on the land (../../parts/sun-shadows.ts). */
	casters: Scene,
	shared: Record<string, IUniform>,
	steps: Steps,
	ground: Ground,
) => createLit(renderer, scene, casters, shared, steps, BANK, ground);
