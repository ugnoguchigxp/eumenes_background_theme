/** On the platform of a small station, as a train's window goes by it (../../places/railway); its plan is ./plan.ts. */
import { treeStock } from "../../parts/trees/stock";
import { createPlatform } from "../../places/railway/platform";
import { createHalt } from "../../places/railway/route";
import { platformLampsGlsl } from "../../places/railway/station-light";
import { cutOut } from "../cut";
import { groundAt, LONG, MIDDLE } from "./ground";
import { stationPlatform } from "./plan";

export const createStationPlatform = cutOut({
	name: "station-platform",
	plan: stationPlatform,
	async load(renderer, seed, sights) {
		const place = createPlatform(
			renderer,
			createHalt(seed, "sea", MIDDLE, LONG, sights),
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
	used: 1,
	light: ({ uNight, uPlatformLamps }) => ({
		glsl: /* glsl */ `
uniform float uNight;
${platformLampsGlsl}
vec3 stageLight(vec3 at, vec3 light) { return light + 1.6 * platformLamps(at); }
`,
		uniforms: { uNight: uNight!, uPlatformLamps: uPlatformLamps! },
	}),
});
