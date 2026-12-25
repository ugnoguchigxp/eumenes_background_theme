/** The veranda of a temple's hall and the garden before it, as the walk comes along it (../../places/town); its plan is ./plan.ts. */
import { lampsOnGlsl } from "../../parts/garden/lamps";
import { plan as garden } from "../../parts/garden/tour";
import { createCityScene } from "../../places/town/scene";
import { createPlot } from "../../places/town/street";
import { garden as view } from "../../places/town/views";
import { cutOut } from "../cut";
import { groundAt, lots, MIDDLE } from "./ground";
import { templeVeranda } from "./plan";

export const createTempleVeranda = cutOut({
	name: "temple-veranda",
	plan: templeVeranda,
	async load(renderer, seed, sights) {
		return createCityScene(
			renderer,
			createPlot(garden, seed, lots, sights),
			await view(),
		);
	},
	at: [MIDDLE, 0],
	along: MIDDLE,
	groundAt,
	waterAt: () => -Infinity,
	beyond: 1,
	used: 0.7,
	light: ({ uNight, uClock, uLamps }) => ({
		glsl: /* glsl */ `
uniform float uNight;
uniform float uClock;
${lampsOnGlsl}
// (Who stands right before a room's lamp is no brighter than a face can be made out by.)
vec3 stageLight(vec3 at, vec3 light) {
	vec3 lamps = 7.0 * lampsOn(at, vec3(0.0));
	return light + lamps / (1.0 + 1.5 * lamps.r);
}
`,
		uniforms: { uNight: uNight!, uClock: uClock!, uLamps: uLamps! },
	}),
});
