/** The veranda of a temple's hall and the garden before it, as the walk comes along it (../../places/town); its plan is ./plan.ts. */
import { lampsOnGlsl, lampsRoundGlsl } from "../../parts/garden/lamps";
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
	light: { sunset: 150, night: { sky: 1.7, moon: 1 }, lamps: 0.35 },
	floor: [0.4, 0.32, 0.25],
	lamps: ({ uNight, uClock, uLamps }) => ({
		glsl: /* glsl */ `
uniform float uNight;
uniform float uClock;
${lampsOnGlsl}${lampsRoundGlsl}
// (Who stands right before a room's lamp is no brighter than a face can be made out by.)
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) {
	vec3 lamps = 7.0 * lampsRound(at, way);
	return lamps / (1.0 + 1.5 * lamps.r);
}
`,
		uniforms: { uNight: uNight!, uClock: uClock!, uLamps: uLamps! },
	}),
});
