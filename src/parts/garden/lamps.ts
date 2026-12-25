import { type IUniform, Vector4 } from "three";
import { add, type V } from "../vector";
import type { GardenModel, Thing } from "./models";

/** The flames that burn in a garden's lanterns by night, and what they throw on what stands round them. */

/** So many of them at the most light a picture. */
const MOST = 12;
/** From how much of the night on (0 to 1) they are seen. */
const LIT = 0.05;
/** How high a lantern's flame burns, for how high it was made (scripts/garden/lanterns.py), and how bright. */
const flames: Partial<
	Record<
		GardenModel,
		{ readonly at: number; readonly high: number; readonly bright: number }
	>
> = {
	"lantern-tall": { at: 1.378, high: 1.8, bright: 1 },
	"lantern-planted": { at: 1.121, high: 1.3, bright: 0.6 },
	"lantern-snow": { at: 0.347, high: 0.6, bright: 0.75 },
	"lantern-hanging": { at: 0.1, high: 0.35, bright: 0.7 },
};
/** Where a flame burns, and how bright it is: 1 as in a tall lantern of stone. */
export type Flame = { at: V; bright: number };
export const flamesOf = (things: readonly Thing[]): Flame[] =>
	things.flatMap(({ model, at, up, size }) => {
		const own = flames[model];
		if (!own) return [];
		const by = size ? size[1] / own.high : 1;
		return { at: add(at, up, own.at * by), bright: own.bright * by * by };
	});

/** `lampsOn(world, n)`: their light on a face there that looks along `n`. Needs `uNight`, `uClock` and `uLamps` (`createLamps`). */
export const lampsOnGlsl = /* glsl */ `
/** Where each burns in the scene, and how bright; 0: there is none. */
uniform vec4 uLamps[${MOST}];
vec3 lampsOn(vec3 world, vec3 n) {
	if (uNight < ${LIT}) return vec3(0.0);
	float sum = 0.0;
	for (int k = 0; k < ${MOST}; k++) {
		vec3 to = uLamps[k].xyz - world;
		float far = dot(to, to);
		if (uLamps[k].w <= 0.0 || far > 81.0) continue;
		// (Its housing is a hand wide: right by it nothing is brighter than there.)
		float faces = 0.16 + 0.84 * max(dot(n, to) / sqrt(far + 0.02), 0.0);
		float ends = 1.0 - far / 81.0;
		float flickers = 1.0 + 0.05 * sin(uClock * 7.3 + float(k) * 2.1) * sin(uClock * 2.9 + float(k));
		sum += uLamps[k].w * faces * ends * ends * flickers / (0.75 + 0.5 * far);
	}
	return vec3(1.0, 0.63, 0.32) * (1.7 * uNight * sum);
}
`;
/** `lampsRound(world, way)`: the same on what has faces to all sides, from none in particular; `way`: to them, the shorter the more sides they are on. */
export const lampsRoundGlsl = /* glsl */ `
vec3 lampsRound(vec3 world, out vec3 way) {
	way = vec3(0.0);
	float sum = 0.0;
	for (int k = 0; k < ${MOST}; k++) {
		vec3 to = uLamps[k].xyz - world;
		float far = length(to);
		float much = uLamps[k].w * pow(max(1.0 - far * far / 81.0, 0.0), 2.0) / (0.75 + 0.5 * far * far);
		way += much * to / max(far, 0.05);
		sum += much;
	}
	way /= max(sum, 1e-4);
	return lampsOn(world, vec3(0.0));
}
`;
/** The same after `common`; and `litWith` has it too from there on, in any shader whose place in the scene is `vWorld`. */
export const lampsGlsl = /* glsl */ `${lampsOnGlsl}
// (What is not put in again by itself: within, the name stands for the function above.)
#define litWith(n, occ) (litWith(n, occ) + lampsOn(vWorld, n))
`;

/** The flames of all that stands by now, for `lampsGlsl`: those nearest to where one looks. */
export function createLamps() {
	const uniforms: Record<"uLamps", IUniform<Vector4[]>> = {
		uLamps: { value: Array.from({ length: MOST }, () => new Vector4()) },
	};
	return {
		uniforms,
		/** Before each picture, by `night` (0 to 1): `all` of them by their places on the land, whose `base` the scene's origin is at. */
		light(
			night: number,
			all: Iterable<Flame>,
			[x, z]: readonly [number, number],
			base: { x: number; y: number },
		) {
			if (night < LIT) return;
			const near = [...all]
				.map((one) => ({
					...one,
					off: Math.hypot(one.at[0] - x, one.at[2] - z),
				}))
				.sort((a, b) => a.off - b.off);
			/** (The last one there is room for goes out before another takes its place.) */
			const last = near[MOST]?.off ?? Infinity;
			uniforms.uLamps.value.forEach((lamp, k) => {
				const one = near[k];
				if (!one) lamp.set(0, 0, 0, 0);
				else
					lamp.set(
						one.at[0] - base.x,
						one.at[1],
						one.at[2] - base.y,
						one.bright * Math.min(1, Math.max(0, (last - one.off) / 4)),
					);
			});
		},
	};
}
