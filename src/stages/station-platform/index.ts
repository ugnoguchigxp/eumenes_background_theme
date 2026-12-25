/** On the platform of a small station, as a train's window goes by it (../../places/railway); its plan is ./plan.ts. */
import { treeStock } from "../../parts/trees/stock";
import { createPlatform } from "../../places/railway/platform";
import { createHalt } from "../../places/railway/route";
import {
	platformLampsGlsl,
	wayToLampsGlsl,
} from "../../places/railway/station-light";
import { cutOut } from "../cut";
import { groundAt, LONG, MIDDLE } from "./ground";
import { BENCH, stationPlatform } from "./plan";

export const createStationPlatform = cutOut({
	name: "station-platform",
	plan: stationPlatform,
	async load(renderer, seed, sights) {
		const place = createPlatform(
			renderer,
			createHalt(seed, "sea", MIDDLE, LONG, sights, BENCH),
			await treeStock(),
		);
		try {
			await new Promise<void>((done, failed) => place.raise(done, failed));
		} catch (reason) {
			place.dispose();
			throw reason;
		}
		return place;
	},
	at: [MIDDLE, 0],
	along: MIDDLE,
	groundAt,
	waterAt: () => -Infinity,
	beyond: 1,
	light: { sunset: -90, night: { sky: 2, moon: 1 }, lamps: 0.35 },
	floor: [0.47, 0.46, 0.43],
	lamps: ({ uNight, uPlatformLamps }) => ({
		glsl: /* glsl */ `
uniform float uNight;
${platformLampsGlsl}${wayToLampsGlsl}
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) {
	way = wayToLamps(at);
	return 1.6 * platformLamps(at);
}
`,
		uniforms: { uNight: uNight!, uPlatformLamps: uPlatformLamps! },
	}),
});
