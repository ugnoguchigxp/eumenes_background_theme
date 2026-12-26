/** A street of shops in the old town of stone, as the walk comes through it (../../places/town); its plan is ./plan.ts. */
import { lampAt, plan as town, sections } from "../../parts/steamtown/kinds";
import { streetOnGlsl } from "../../parts/steamtown/light-glsl";
import { createCityScene } from "../../places/town/scene";
import { createPlot } from "../../places/town/street";
import { steamtown } from "../../places/town/views";
import { cutOut } from "../cut";
import { groundAt, lots, MIDDLE } from "./ground";
import { steamStreet } from "./plan";

export const createSteamStreet = cutOut({
	name: "steam-street",
	plan: steamStreet,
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
	// (As on the square its walls keep out much of the sun; of an evening it goes down behind the houses.)
	light: {
		sunset: 90,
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
	vec3 lamps = streetOn(at.x + ${MIDDLE.toFixed(1)}, at.z, at.y, vec2(${sections.galerie.closed.toFixed(1)}, ${sections.galerie.right.toFixed(1)}), ${lampAt.galerie.toFixed(2)}, way);
	way = way.xzy;
	// (Eyes that have got used to a flame no longer see it so red; and here houses are lit on either side.)
	return 2.2 * mix(vec3(dot(lamps, vec3(0.3, 0.6, 0.1))), lamps, 0.5);
}
`,
		uniforms: {
			uLamps: uLamps!,
			uGlowLeft: uGlowLeft!,
			uGlowRight: uGlowRight!,
		},
	}),
});
