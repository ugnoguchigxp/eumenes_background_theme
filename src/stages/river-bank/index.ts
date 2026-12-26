/**
 * A shallow place in a river, where washing is done, in April: a grassy bank, a path down it to a flat stone, the
 * water, woods and hills. The parts of the house draw it (../../parts), in the frame that all stages under the open sky
 * have (../open.ts); the plan of it that scripts go by is ./plan.ts.
 */
import { Vector3, type WebGLRenderer } from "three";
import { calm, type Finish } from "../../parts/post";
import type { MakeStage, StageDrawn } from "../../player/drawn";
import type { Steps } from "../actors";
import type { Own } from "../hours";
import { openStage } from "../open";
import { createMirrorWater } from "../open-water";
import { sorts, treesOf } from "./growing";
import { gridOf, standing as standingOn, WATER } from "./land";
import { createBank, MEADOW } from "./looks";
import { riverBank } from "./plan";
import { faceOf } from "./water";

/**
 * The evening's sun goes down over the river, and shines on the bank. Under the trees it is dim, and eyes get used to
 * that. The nights stand just before the moon is full, so that there is light to act in.
 */
const own: Own = {
	sunset: 165,
	day: 2,
	night: { sky: 3, moon: 3 },
	moon: 0.46,
	least: [0.76, 0.82],
};
/** Round the stones, and where the bank meets them, it is dark. */
const finish: Finish = {
	...calm,
	shade: { strength: 0.4, wide: 0.5, reach: 30, even: true },
};

/** The stage; `steps`: how much of its light whoever is on it is given, if not all, to compare. */
export const riverBankWith = (
	renderer: WebGLRenderer,
	asked: Parameters<MakeStage>[1],
	steps: Steps,
): StageDrawn =>
	openStage(renderer, asked, steps, {
		own,
		finish,
		middle: new Vector3(0, 0, -5),
		// The air of a river's valley is thicker than out at sea: the hills stand back in it.
		clear: 0.72,
		far: 6000,
		grass: MEADOW.high,
		surroundings: { name: "river-bank", beyond: 2.2, floor: [0.42, 0.4, 0.3] },
		shots: Object.values(riverBank.shots),
		sorts,
		land({ scene, shared, seed, sky }) {
			const grid = gridOf();
			const groundAt = standingOn(grid);
			const bank = createBank(scene, shared, seed, grid, groundAt);
			const water = createMirrorWater(scene, shared, faceOf(grid), true);
			return {
				groundAt,
				waterAt: () => WATER,
				casts: bank.casts,
				trees: () => ({ list: treesOf(seed, groundAt), sorts, sheds: true }),
				season: bank.season,
				keep: bank.keep,
				water({ camera, standing }) {
					water.wade(standing.flatMap(({ bulks }) => bulks));
					water.reflect(renderer, camera, sky.meshes);
				},
				dispose() {
					bank.dispose();
					water.dispose();
				},
			};
		},
	});

export const createRiverBank: MakeStage = (renderer, asked) =>
	riverBankWith(renderer, asked, { cast: true, shaded: true, lines: true });
