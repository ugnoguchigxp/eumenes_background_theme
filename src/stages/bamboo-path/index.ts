/** The grove of bamboo in a temple's garden, as the walk comes through it (../../places/town); its plan is ./plan.ts. */
import { lampsOnGlsl, lampsRoundGlsl } from "../../parts/garden/lamps";
import { plan as garden } from "../../parts/garden/tour";
import { createCityScene } from "../../places/town/scene";
import { createPlot } from "../../places/town/street";
import { garden as view } from "../../places/town/views";
import { cutOut } from "../cut";
import { groundAt, lots, MIDDLE } from "./ground";
import { bambooPath } from "./plan";

export const createBambooPath = cutOut({
	name: "bamboo-path",
	plan: bambooPath,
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
	light: {
		sunset: 0,
		night: { sky: 1.7, moon: 1 },
		lamps: 0.35,
		least: [0, 1.2],
	},
	floor: [0.4, 0.35, 0.27],
	lamps: ({ uNight, uClock, uLamps }) => ({
		glsl: /* glsl */ `
uniform float uNight;
uniform float uClock;
${lampsOnGlsl}${lampsRoundGlsl}
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) { return 4.0 * lampsRound(at, way); }
`,
		uniforms: { uNight: uNight!, uClock: uClock!, uLamps: uLamps! },
	}),
});
