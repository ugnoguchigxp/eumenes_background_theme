/** The light, the sky and the air of a stage under the open sky, and the shadows on it: what all that is drawn there reads. */
import {
	DoubleSide,
	Matrix4,
	ShaderMaterial,
	Vector2,
	Vector3,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../parts/climate/atmosphere";
import {
	common,
	groundNoise,
	landLight,
	skyFragment,
	skyVertex,
} from "../parts/climate/glsl";
import { createNoiseMap } from "../parts/climate/noise-map";
import { createClimateUniforms } from "../parts/climate/three";
import { createMeadowUniforms } from "../parts/grass/uniforms";
import { createHalfSky } from "../parts/sky/half";
import { createSceneSky } from "../parts/sky/three";
import { shadowGlsl, type ShadowMap } from "../parts/sun-shadows";
import { plantAt } from "../parts/undergrowth/kinds";
import { createCanopy } from "../parts/woodland/canopy";

/** The shadows of all that stands about those who act, the trees too: a texel to 2.1 cm. */
export const shadowMap: ShadowMap = {
	size: 2560,
	half: 27,
	away: 95,
	far: 195,
	soft: 0.05,
	lift: 0.03,
	bias: 0.02,
};
/** Nearer than this a tree is built whole; further off its picture stands for it. */
export const WHOLE = 42;

/** The light, the haze and the shadows, for what is lit by itself (../parts). */
export const lighting = `${common}\n${groundNoise}\n${shadowGlsl(shadowMap)}\n${landLight}`;
/** For plants, too small for one to see how soft a shadow on them is. */
export const lightingPlants = `${common}\n${groundNoise}\n${shadowGlsl(shadowMap, 5)}\n${landLight}`;

export type Shared = Record<string, { value: any }>;

/**
 * The values that all shaders of an open stage read. `clear`: how far one sees, as a part of how far one does out at sea;
 * `grass`: how high it grows, in metres.
 */
export function createOpenLight(
	renderer: WebGLRenderer,
	{ clear, grass }: { clear: number; grass: number },
) {
	const heaven = createSceneSky(renderer);
	const climate = createClimateUniforms();
	const meadow = createMeadowUniforms({ beds: false });
	const shared: Shared = {
		...heaven.map,
		...climate.uniforms,
		...meadow.uniforms,
		uWaves: { value: 0 },
		uBase: { value: [0, 0] },
		uCardNear: { value: WHOLE },
		uShadowMap: { value: null },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
		uFlowering: { value: new Vector3() },
		uSilver: { value: new Vector2() },
		uShaded: { value: 0 },
		uNoiseMap: { value: createNoiseMap() },
		uCanopy: { value: createCanopy() },
	};
	const skyUniforms = {
		...shared,
		uUnproject: { value: new Matrix4() },
		uHaze: { value: 0 },
		uRidgeSea: { value: 0 },
		uRidgeSide: { value: 1 },
		// (What stands beyond the hills is land that the stage makes itself.)
		uSkyline: { value: null },
		uSkylineShown: { value: 0 },
		uTravel: { value: new Vector2() },
	};
	const sky = createHalfSky(
		renderer,
		heaven,
		new ShaderMaterial({
			uniforms: skyUniforms,
			vertexShader: skyVertex,
			fragmentShader: skyFragment,
			side: DoubleSide,
		}),
	);
	return {
		shared,
		sky,
		unproject: skyUniforms.uUnproject.value,
		set(day: Atmosphere, clock: number) {
			climate.set(day, clock);
			meadow.set(day);
			// (Grazed and mown, as a bank is that people use; young as it is in April.)
			shared.uGrassHeight!.value = grass;
			const [white, violet, yellow] = (
				["white", "violet", "yellow"] as const
			).map((name) => plantAt(name, day.season).flowering);
			shared.uFlowering!.value.set(white, violet, yellow);
			const silver = plantAt("silver", day.season);
			shared.uSilver!.value.set(
				Math.max(silver.flowering, silver.withered),
				silver.height,
			);
			shared.uWaves!.value = day.waves;
			shared.uFogDistance!.value = day.visibility * clear;
			skyUniforms.uHaze.value = day.haze;
		},
		dispose() {
			shared.uNoiseMap!.value.dispose();
			shared.uCanopy!.value.dispose();
			meadow.dispose();
			sky.dispose();
		},
	};
}
