/** The ground's layers, and water's face: each a flat piece, laid side by side. */
import { Vector3, Vector4 } from "three";
import { common, groundNoise } from "../../../src/parts/climate/glsl";
import { grassColours, grassFloor } from "../../../src/parts/grass/glsl";
import { createGrassFloor } from "../../../src/parts/grass/mat";
import { grassOf, meadowOf } from "../../../src/parts/grass/season";
import { cobblesGlsl } from "../../../src/parts/woodland/floor";
import type { Skin } from "../skin";

const varyings = /* glsl */ `
varying vec3 vWorld;
varying vec3 vPlain;
varying vec3 vTint;
`;
/** `body`: sets `colour`, `lean` (how it falls, in x and z), `open`, `rough` and `there` at `p`, metres on the ground, of which a pixel covers `px`. */
const lying = (
	head: string,
	body: string,
	uniforms: Skin["uniforms"] = () => ({}),
): Skin => ({
	vertexHead: `attribute vec4 tint;\n${varyings}`,
	vertexBody: "vWorld = position; vPlain = normal; vTint = tint.rgb;",
	fragmentHead: /* glsl */ `
${common}
${groundNoise}
${varyings}
${head}
Skin skinned() {
	vec2 p = vWorld.xz;
	float px = max(length(dFdx(p)), length(dFdy(p)));
	vec3 colour = vec3(1.0);
	vec2 lean = vec2(0.0);
	float open = 1.0;
	float rough = 1.0;
	float there = 1.0;
${body}
	// (What is laid over it is in linear light.)
	colour *= pow(vTint, vec3(1.0 / 2.2));
	return Skin(colour, normalize(vec3(-lean.x, 1.0, -lean.y)), open, rough, 0.0, vec3(0.0), there);
}
`,
	uniforms,
	flat: { corner: () => ({ tint: [1, 1, 1, 1] }), lies: true },
});

/** A shore's sand, wet and dry alike pale, with grit in it and a few pebbles on it. */
export const sand = () =>
	lying(
		cobblesGlsl,
		/* glsl */ `
	float grit = noise2(p * 170.0) * 0.6 + noise2(p * 330.0 + 9.0) * 0.4;
	float drift = fbm2(p * 3.1);
	colour = mix(vec3(0.66, 0.6, 0.5), vec3(0.76, 0.71, 0.61), drift) * (0.86 + 0.28 * grit);
	float e = 0.004;
	vec2 q = p * vec2(5.0, 9.0) + 1.7 * drift;
	lean = 0.05 * (vec2(noise2(q + vec2(e * 5.0, 0.0)), noise2(q + vec2(0.0, e * 9.0))) - noise2(q)) / e * 0.35;
	vec2 lies;
	vec4 stones = strewnStones(p, 0.075, px, 3.0, lies);
	// Of the many places for one, only here and there one is taken.
	float some = max(lies.x, lies.y) * step(0.72, stones.y);
	vec3 stone = mix(vec3(0.5, 0.49, 0.47), vec3(0.7, 0.66, 0.6), fract(stones.y * 7.0));
	colour = mix(colour, stone * stones.x, some);
	lean = mix(lean, -stones.zw * 0.8, some);
	rough = mix(0.96, 0.8, some);
`,
	);

/** A meadow's turf in early summer; `there` is how high its blades stand, so that its edge is torn. */
export const turf = () =>
	lying(
		`${grassColours}${grassFloor}`,
		/* glsl */ `
	vec3 mat_ = texture2D(uGrassFloor, p / 1.1).rgb;
	colour = grassFloor(grassColour(0.4), p, 0.0);
	float e = 0.002;
	vec3 beside = vec3(mat_.r, texture2D(uGrassFloor, (p + vec2(e, 0.0)) / 1.1).r, texture2D(uGrassFloor, (p + vec2(0.0, e)) / 1.1).r);
	lean = 0.0035 * (beside.yz - beside.x) / e;
	open = 0.55 + 0.45 * smoothstep(0.2, 0.7, mat_.r);
	there = mix(0.66, 1.0, clamp(1.5 * mat_.r - 0.75 * mat_.b, 0.0, 1.0));
`,
		() => {
			const summer = 1.1;
			const { dry, young } = grassOf(summer);
			const { green, straw, dead, deadShare } = meadowOf(summer);
			return {
				uGrassDry: { value: dry },
				uGrassYoung: { value: young },
				uGrassGreen: { value: new Vector3(...green) },
				uGrassStraw: { value: new Vector3(...straw) },
				uDeadBlade: { value: new Vector4(...dead, deadShare) },
				uGrassFloor: { value: createGrassFloor() },
			};
		},
	);

/** Water that a light wind goes over; its colour is laid over it. */
export const ripples = () =>
	lying(
		/* glsl */ `
float swell(vec2 p) {
	vec2 q = vec2(0.8 * p.x + 0.6 * p.y, 0.8 * p.y - 0.6 * p.x);
	return noise2(p * vec2(1.3, 2.6)) + 0.45 * noise2(q * vec2(3.1, 5.3) + 7.0) + 0.2 * noise2(p * vec2(9.0, 13.0) + 3.0);
}
`,
		/* glsl */ `
	float e = 0.01;
	lean = 0.03 * (vec2(swell(p + vec2(e, 0.0)), swell(p + vec2(0.0, e))) - swell(p)) / e;
	rough = 0.12;
`,
	);
