/** The square of the old town of stone, as the walk comes through it (../../places/town); its plan is ./plan.ts. */
import { lampAt, plan as town, sections } from "../../parts/steamtown/kinds";
import { streetOnGlsl } from "../../parts/steamtown/light-glsl";
import { createCityScene } from "../../places/town/scene";
import { createPlot } from "../../places/town/street";
import { steamtown } from "../../places/town/views";
import { cutOut } from "../cut";
import { groundAt, lots, MIDDLE } from "./ground";
import { stoneSquare } from "./plan";

export const createStoneSquare = cutOut({
	name: "stone-square",
	plan: stoneSquare,
	async load(renderer, seed, sights) {
		return createCityScene(
			renderer,
			createPlot(town, seed, lots, sights),
			await steamtown(),
		);
	},
	at: [MIDDLE, 0],
	along: MIDDLE,
	groundAt,
	waterAt: () => -Infinity,
	beyond: 1,
	// (Its walls keep out much of the sun: a closed sky takes little from them.)
	light: {
		sunset: 0,
		dull: -0.1,
		least: [1.3, 0],
		night: { sky: 1.7, moon: 1 },
		lamps: 0.6,
	},
	floor: [0.42, 0.39, 0.33],
	lamps: ({ uLamps, uGlowLeft, uGlowRight }) => ({
		glsl: /* glsl */ `
${streetOnGlsl}
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) {
	vec3 lamps = streetOn(at.x + ${MIDDLE.toFixed(1)}, at.z, at.y, vec2(${sections.place.closed.toFixed(1)}, ${sections.place.far.toFixed(1)}), ${lampAt.place.toFixed(2)}, way);
	way = way.xzy;
	// (Eyes that have got used to a flame no longer see it so red.)
	return 3.2 * mix(vec3(dot(lamps, vec3(0.3, 0.6, 0.1))), lamps, 0.5);
}
`,
		uniforms: {
			uLamps: uLamps!,
			uGlowLeft: uGlowLeft!,
			uGlowRight: uGlowRight!,
		},
	}),
});
